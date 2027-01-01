//! Radio. Stations are plain streams, often without https and without leave for other pages to read them, so the page
//! can't play, analyse or record them. This fetches the one that is tuned in with Windows' own curl, takes the titles
//! out of it, hands the clean sound to the page from an address on this PC that only the page knows, and records it.

use std::{
    fs::{self, File},
    io::{self, Read, Seek, SeekFrom, Write},
    net::{IpAddr, Ipv4Addr, TcpListener, TcpStream},
    path::{Path, PathBuf},
    process::{Child, Stdio},
    sync::{Arc, Condvar, Mutex, MutexGuard, OnceLock},
    thread,
    time::{Duration, Instant},
};
use tauri::Url;

/// The only page that may read the sound.
const PAGE: &str = "https://music.youtube.com";
/// How much of the last sound is kept for who joins: 6 seconds of the biggest streams, 16 of a usual one.
const KEPT: usize = 256 << 10;
/// Who joins starts this many seconds back, so that the sound starts at once and bridges a short break.
const BACK: f64 = 6.0;
/// Without a listener or a recording for so long, the stream stops. It starts again when somebody listens.
const QUIET: Duration = Duration::from_secs(20);
const LONGEST: Duration = Duration::from_secs(6 * 3600);
/// A recording leaves this much room on the disk.
const SPARE: u64 = 500 << 20;
/// Room at the start of a recording for its title and the list of tracks, which is only known at the end.
const TAG: usize = 32 << 10;

#[derive(Clone, Copy, Debug, PartialEq)]
enum Kind {
    Mp3,
    Aac,
    Ogg,
}

impl Kind {
    fn ending(self) -> &'static str {
        match self {
            Kind::Mp3 => "mp3",
            Kind::Aac => "aac",
            Kind::Ogg => "ogg",
        }
    }

    fn mime(self) -> &'static str {
        match self {
            Kind::Mp3 => "audio/mpeg",
            Kind::Aac => "audio/aac",
            Kind::Ogg => "audio/ogg",
        }
    }
}

/// The MP3 or AAC frame that starts here: its kind, its length, and how many seconds it plays.
fn frame(bytes: &[u8]) -> Option<(Kind, usize, f64)> {
    let &[0xff, one, two, three, four, five, six, ..] = bytes else { return None };
    let rate = usize::from(two >> 2);
    if one & 0xf6 == 0xf0 {
        let rate = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350].get(rate & 15)?;
        let length = usize::from(three & 3) << 11 | usize::from(four) << 3 | usize::from(five >> 5);
        return (length > 7).then(|| (Kind::Aac, length, f64::from(1024 * (1 + i32::from(six & 3))) / f64::from(*rate)));
    }
    // Only layer 3, the others are not played.
    let halved = match one & 0xfe {
        0xfa => 0,
        0xf2 => 1,
        0xe2 => 2,
        _ => return None,
    };
    let rate = [44100, 48000, 32000].get(rate & 3)? >> halved;
    let speeds: [usize; 15] = if halved == 0 {
        [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
    } else {
        [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
    };
    let speed = *speeds.get(usize::from(two >> 4)).filter(|speed| **speed > 0)?;
    let samples = if halved == 0 { 1152 } else { 576 };
    Some((Kind::Mp3, samples / 8 * speed * 1000 / rate + usize::from(two >> 1 & 1), samples as f64 / rate as f64))
}

/// Where the first frame starts. Three in a row, because a few bytes of music can look like one.
fn sync(bytes: &[u8]) -> Option<(Kind, usize)> {
    (0..bytes.len()).find_map(|at| {
        let (kind, first, _) = frame(&bytes[at..])?;
        let (next, second, _) = frame(bytes.get(at + first..)?)?;
        let (last, ..) = frame(bytes.get(at + first + second..)?)?;
        (next == kind && last == kind).then_some((kind, at))
    })
}

/// The Ogg page that starts here: its length, whether it is the first of a stream, and the samples up to its end.
fn page(bytes: &[u8]) -> Option<(usize, bool, i64)> {
    if !bytes.starts_with(b"OggS\0") {
        return None;
    }
    let parts = usize::from(*bytes.get(26)?);
    let length = 27 + parts + bytes.get(27..27 + parts)?.iter().map(|part| usize::from(*part)).sum::<usize>();
    Some((length, bytes[5] & 2 > 0, i64::from_le_bytes(bytes[6..14].try_into().ok()?)))
}

fn find(bytes: &[u8], what: &[u8]) -> Option<usize> {
    bytes.windows(what.len()).position(|window| window == what)
}

/// Where somebody who joins now starts in the last sound, and how many seconds it goes back from the end.
fn join(kind: Kind, bytes: &[u8], rate: f64) -> (usize, f64) {
    let (mut pieces, mut at, mut last) = (vec![], 0, None);
    while at < bytes.len() {
        let piece = match kind {
            Kind::Ogg => page(&bytes[at..]).map(|(length, _, samples)| {
                if samples < 0 {
                    return (length, 0.0); // nothing ends on this page
                }
                let before = last.replace(samples).unwrap_or(samples);
                (length, (samples - before).max(0) as f64 / rate)
            }),
            _ => frame(&bytes[at..]).filter(|(now, ..)| *now == kind).map(|(_, length, seconds)| (length, seconds)),
        };
        match piece {
            Some((length, seconds)) => {
                pieces.push((at, seconds));
                at += length;
            }
            // In the middle of a frame, or something broken.
            None => match if kind == Kind::Ogg { find(&bytes[at..], b"OggS\0").filter(|more| *more > 0) } else { sync(&bytes[at + 1..]).map(|(_, more)| more + 1) } {
                Some(more) => at += more,
                None => break,
            },
        }
    }
    let mut left = pieces.iter().map(|(_, seconds)| seconds).sum::<f64>();
    for (at, seconds) in pieces {
        if left <= BACK {
            return (at, left.max(0.0));
        }
        left -= seconds;
    }
    (bytes.len(), 0.0)
}

/// Passes on whole pages, and keeps the ones at the start of the stream, without which nobody can play the rest.
#[derive(Default)]
struct Pages {
    rest: Vec<u8>,
    head: Vec<u8>,
    heading: bool,
}

impl Pages {
    /// Adds the pages to `out`. If a new stream started, as many stations do for each song, tells where its head ends there.
    fn split(&mut self, bytes: &[u8], out: &mut Vec<u8>) -> Option<usize> {
        let (mut at, mut ends) = (0, None);
        self.rest.extend_from_slice(bytes);
        loop {
            let rest = &self.rest[at..];
            let Some((length, first, samples)) = page(rest).filter(|(length, ..)| *length <= rest.len()) else {
                // Something broken, or only a part of the next one.
                match find(rest, b"OggS\0") {
                    Some(more) if more > 0 => at += more,
                    Some(_) => break,
                    None => {
                        at = self.rest.len() - rest.len().min(4);
                        break;
                    }
                }
                continue;
            };
            if first && !self.heading {
                self.heading = true;
                self.head.clear();
            }
            // The head has no samples yet, and a page on which nothing ends has -1. Not endless, if it never comes to music.
            if self.heading && samples <= 0 && self.head.len() < 1 << 20 {
                self.head.extend_from_slice(&rest[..length]);
            } else {
                if self.heading {
                    self.heading = false;
                    out.extend_from_slice(&self.head);
                    ends = Some(out.len());
                }
                out.extend_from_slice(&rest[..length]);
            }
            at += length;
        }
        self.rest.drain(..at);
        ends
    }
}

/// Samples per second of an Ogg stream, from its first page. Opus always counts 48000.
fn samples(head: &[u8]) -> f64 {
    let rate = find(head, b"\x01vorbis").and_then(|at| head.get(at + 12..at + 16)).map_or(48000, |rate| u32::from_le_bytes([rate[0], rate[1], rate[2], rate[3]]));
    f64::from(rate.max(8000))
}

/// "Artist - Title" from the head of an Ogg stream.
fn comments(head: &[u8]) -> Option<String> {
    fn take<'a>(rest: &mut &'a [u8]) -> Option<&'a [u8]> {
        let (length, more) = rest.split_first_chunk()?;
        let (piece, more) = more.split_at_checked(u32::from_le_bytes(*length) as usize)?;
        *rest = more;
        Some(piece)
    }
    let second = head.get(page(head)?.0..)?;
    let body = second.get(27 + usize::from(*second.get(26)?)..)?;
    let mut rest = body.strip_prefix(b"\x03vorbis").or_else(|| body.strip_prefix(b"OpusTags"))?;
    take(&mut rest)?; // the program that made it
    rest = rest.get(4..)?; // how many there are
    let (mut artist, mut title) = (None, None);
    while let Some(comment) = take(&mut rest) {
        let comment = text(comment);
        match comment.split_once('=') {
            Some((name, value)) if name.eq_ignore_ascii_case("artist") => artist = Some(value.to_string()),
            Some((name, value)) if name.eq_ignore_ascii_case("title") => title = Some(value.to_string()),
            _ => {}
        }
    }
    match (artist, title) {
        (Some(artist), Some(title)) => Some(format!("{artist} - {title}")),
        (artist, title) => title.or(artist),
    }
    .map(|track| track.chars().take(200).collect())
}

/// Takes the titles out of a stream: after every so many bytes of sound there is a block of text, mostly an empty one.
#[derive(Default)]
struct Icy {
    every: usize,
    sound: usize,
    missing: usize,
    block: Vec<u8>,
}

impl Icy {
    fn new(every: usize) -> Self {
        Icy { every, sound: every, ..Default::default() }
    }

    /// Adds the sound to `out`, and returns the last title that ended here.
    fn split(&mut self, mut bytes: &[u8], out: &mut Vec<u8>) -> Option<String> {
        let mut last = None;
        while let Some(first) = bytes.first() {
            if self.every == 0 {
                out.extend_from_slice(bytes);
                break;
            } else if self.sound > 0 {
                let (sound, rest) = bytes.split_at(self.sound.min(bytes.len()));
                out.extend_from_slice(sound);
                self.sound -= sound.len();
                bytes = rest;
            } else if self.missing > 0 {
                let (piece, rest) = bytes.split_at(self.missing.min(bytes.len()));
                self.block.extend_from_slice(piece);
                self.missing -= piece.len();
                bytes = rest;
                if self.missing == 0 {
                    last = title(&self.block).or(last);
                    self.block.clear();
                    self.sound = self.every;
                }
            } else {
                self.missing = usize::from(*first) * 16;
                bytes = &bytes[1..];
                if self.missing == 0 {
                    self.sound = self.every;
                }
            }
        }
        last
    }
}

/// The title in "StreamTitle='Artist - Title';StreamUrl='';". It may have quotes itself.
fn title(block: &[u8]) -> Option<String> {
    let start = find(block, b"StreamTitle='")? + 13;
    let rest = text(&block[start..]);
    let ends = |at: usize| {
        let after = rest[at + 2..].trim();
        after.is_empty() || after.split_once("='").is_some_and(|(name, _)| name.bytes().all(|letter| letter.is_ascii_alphanumeric() || letter == b'_'))
    };
    let end = rest.match_indices("';").map(|(at, _)| at).find(|at| ends(*at));
    let title = rest[..end.unwrap_or_else(|| rest.trim_end_matches([';', '\'']).len())].trim();
    // The stations of iHeart write Mia - text="One" length="00:03:20", or title="One",artist="Mia",url="". Without an artist it is an advertisement.
    let value = |name: &str| title.split_once(&format!("{name}=\""))?.1.split('"').next();
    let title = match value("text").map(|song| (title.split("- text=").next(), song)).or_else(|| Some((value("artist"), value("title")?))) {
        Some((Some(artist), song)) if !artist.is_empty() => format!("{} - {song}", artist.trim()),
        Some(_) => String::new(),
        None => title.into(),
    };
    Some(if title == "-" { String::new() } else { title.chars().take(200).collect() })
}

/// Stations write UTF-8, or Windows' western letters. Without the characters that nobody can see.
fn text(bytes: &[u8]) -> String {
    const OTHERS: &str = "\u{20ac} \u{201a}\u{192}\u{201e}\u{2026}\u{2020}\u{2021}\u{2c6}\u{2030}\u{160}\u{2039}\u{152} \u{17d}  \u{2018}\u{2019}\u{201c}\u{201d}\u{2022}\u{2013}\u{2014}\u{2dc}\u{2122}\u{161}\u{203a}\u{153} \u{17e}\u{178}";
    let western = |byte: &u8| if (0x80..0xa0).contains(byte) { OTHERS.chars().nth(usize::from(byte - 0x80)).unwrap_or(' ') } else { char::from(*byte) };
    let text = str::from_utf8(bytes).map_or_else(|_| bytes.iter().map(western).collect(), String::from);
    text.replace(|letter: char| letter.is_control() || turns(letter), "")
}

/// Letters that change the direction of the ones behind them, or that take no room: a name could pretend to be another one.
fn turns(letter: char) -> bool {
    matches!(letter, '\u{200b}' | '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{2069}' | '\u{feff}')
}

/// Writes text, which may come from a stranger, as a string for a script. Anything unusual becomes a number.
fn quote(text: &str) -> String {
    let mut out = String::from("\"");
    for unit in text.encode_utf16() {
        match u8::try_from(unit) {
            Ok(byte) if byte == b' ' || byte.is_ascii_alphanumeric() || b"!#$%()*+,-./:;=?@[]^_{|}~".contains(&byte) => out.push(byte.into()),
            _ => out += &format!("\\u{unit:04x}"),
        }
    }
    out + "\""
}

/// What a server says before the stream.
#[derive(Debug, Default, PartialEq)]
struct Answer {
    status: u32,
    /// Bytes of sound between two titles, or 0.
    every: usize,
    bitrate: u32,
    name: String,
    /// Another address to go to.
    moved: Option<String>,
}

/// Reads the answer, and tells where the stream starts. None if there is more to come.
fn answer(bytes: &[u8]) -> Option<(Answer, usize)> {
    let mut at = 0;
    loop {
        let rest = &bytes[at..];
        if rest.len() < 5 {
            return None;
        }
        if !rest.starts_with(b"HTTP/") && !rest.starts_with(b"ICY ") {
            return Some((Answer { status: 200, ..Default::default() }, at)); // a very old server that starts right away
        }
        let length = [&b"\r\n\r\n"[..], b"\n\n"].iter().filter_map(|end| Some(find(rest, end)? + end.len())).min()?;
        let mut answer = Answer::default();
        for (number, line) in rest[..length].split(|byte| *byte == b'\n').enumerate() {
            let line = text(line);
            if number == 0 {
                answer.status = line.split(' ').nth(1).and_then(|status| status.parse().ok()).unwrap_or(0);
            }
            let Some((name, value)) = line.split_once(':') else { continue };
            let value = value.trim();
            // "128", or "128,128"
            let first = || value.split(|letter: char| !letter.is_ascii_digit()).next().and_then(|number| number.parse::<u32>().ok()).unwrap_or(0);
            match name.trim().to_ascii_lowercase().as_str() {
                "location" => answer.moved = Some(value.into()),
                "icy-metaint" => answer.every = first() as usize,
                "icy-br" => answer.bitrate = first(),
                "icy-name" => answer.name = value.chars().take(200).collect(),
                _ => {}
            }
        }
        at += length;
        if !(100..200).contains(&answer.status) {
            return Some((answer, at));
        }
    }
}

/// The first address in a playlist file, which some stations have instead of the stream.
fn entry(list: &[u8]) -> Option<Url> {
    let list = text_lines(list);
    if list.iter().any(|line| line.starts_with("#EXT-X-")) {
        return None; // a stream that comes as many small files
    }
    list.iter().find_map(|line| {
        let address = line.split_once('=').filter(|(name, _)| name.to_ascii_lowercase().starts_with("file")).map_or(line.as_str(), |(_, address)| address);
        address.parse().ok().filter(is_web)
    })
}

fn text_lines(bytes: &[u8]) -> Vec<String> {
    bytes.split(|byte| matches!(byte, b'\r' | b'\n')).map(|line| text(line).trim().to_string()).collect()
}

fn is_web(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
}

/// Whether an address is out on the internet, not on this PC or in the home network.
fn is_outside(ip: IpAddr) -> bool {
    match ip.to_canonical() {
        IpAddr::V4(ip) => {
            let [first, second, ..] = ip.octets();
            let shared = first == 100 && (64..128).contains(&second);
            !(ip.is_private() || ip.is_loopback() || ip.is_link_local() || shared || first == 0 || first >= 224)
        }
        IpAddr::V6(ip) => ip.segments()[0] & 0xe000 == 0x2000,
    }
}

/// Looks up where a station is, as "name:port:address,address" for curl, so that it goes nowhere else.
/// None if that is not out on the internet: nobody's station may make this PC ask something in the home network.
fn place(url: &Url) -> Option<String> {
    let host = url.host_str()?;
    // curl gives other meanings to some signs here.
    if !host.starts_with(|letter: char| letter.is_ascii_alphanumeric() || letter == '[') || host.ends_with('.') {
        return None;
    }
    let found = url.socket_addrs(|| None).ok()?.into_iter().map(|address| address.ip()).filter(|ip| is_outside(*ip) || cfg!(test) && ip.is_loopback());
    let found: Vec<_> = found.map(|ip| if ip.is_ipv6() { format!("[{ip}]") } else { ip.to_string() }).collect();
    (!found.is_empty()).then(|| format!("{host}:{}:{}", url.port_or_known_default().unwrap_or(80), found.join(",")))
}

/// "Name_2027-01-31_18-05", without anything that Windows doesn't allow in a file name.
fn file_name(station: &str, date: &str) -> String {
    let allowed = |letter: char| if letter.is_control() || turns(letter) || r#"<>:"/\|?*"#.contains(letter) { ' ' } else { letter };
    let name: String = station.chars().map(allowed).collect();
    let name: String = name.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(80).collect();
    let name = name.trim_matches([' ', '.']);
    // Windows has devices with these names, whatever follows the first point.
    let first = name.split('.').next().unwrap_or_default().trim_end().to_ascii_uppercase();
    let device = ["CON", "PRN", "AUX", "NUL"].contains(&first.as_str()) || (first.len() == 4 && (first.starts_with("COM") || first.starts_with("LPT")));
    format!("{}{}_{date}", if device { "_" } else { "" }, if name.is_empty() { "Radio" } else { name })
}

/// The ID3 tag at the start of a recording, always equally long, so that it can be written again.
fn tag(title: &str, artist: &str, tracks: &str) -> Vec<u8> {
    let wide = |text: &str| [0xfeff].into_iter().chain(text.encode_utf16()).flat_map(u16::to_le_bytes).collect::<Vec<u8>>();
    let mut tag = b"ID3\x03\0\0".to_vec();
    tag.extend([21, 14, 7, 0].map(|shift| ((TAG - 10) >> shift & 127) as u8));
    for (name, start, text) in [("TIT2", &b""[..], title), ("TPE1", b"", artist), ("COMM", b"eng\xff\xfe\0\0", tracks)] {
        let mut text = wide(text);
        text.truncate((TAG - tag.len() - 11 - start.len()) & !1);
        tag.extend_from_slice(name.as_bytes());
        tag.extend(((1 + start.len() + text.len()) as u32).to_be_bytes());
        tag.extend([0, 0, 1]); // no flags, and two bytes for each letter
        tag.extend_from_slice(start);
        tag.extend(text);
    }
    tag.resize(TAG, 0);
    tag
}

struct Recording {
    file: File,
    path: PathBuf,
    kind: Kind,
    station: String,
    began: Instant,
    /// The tracks with the seconds at which they started.
    tracks: Vec<(u64, String)>,
    written: usize,
}

impl Recording {
    /// `back` is how many seconds of sound it starts with.
    fn new(folder: &Path, station: &str, kind: Kind) -> io::Result<Self> {
        fs::create_dir_all(folder)?;
        let name = file_name(station, &now());
        let (path, file) = (1..1000)
            .find_map(|number| {
                let path = folder.join(if number == 1 { format!("{name}.{}", kind.ending()) } else { format!("{name} ({number}).{}", kind.ending()) });
                match File::create_new(&path) {
                    Err(error) if error.kind() == io::ErrorKind::AlreadyExists => None,
                    made => Some(made.map(|file| (path, file))),
                }
            })
            .ok_or(io::ErrorKind::AlreadyExists)??;
        Ok(Recording { file, path, kind, station: station.into(), began: Instant::now(), tracks: vec![], written: 0 })
    }

    fn write(&mut self, bytes: &[u8]) -> io::Result<()> {
        self.written += bytes.len();
        self.file.write_all(bytes)
    }

    /// Writes the tag each time, so that the file is complete even if the app stops in between. Ogg has the titles in the stream.
    fn track(&mut self, track: &str, at: u64) -> io::Result<()> {
        if !track.is_empty() && self.tracks.len() < 1000 {
            self.tracks.push((at, track.into()));
        }
        if self.kind == Kind::Ogg {
            return Ok(());
        }
        let first = self.tracks.first().map_or("", |(_, track)| track);
        let name = if first.is_empty() { self.station.clone() } else { format!("{} - {first}", self.station) };
        let artist = first.split_once(" - ").map_or(self.station.as_str(), |(artist, _)| artist);
        let list: Vec<_> = self.tracks.iter().map(|(at, track)| format!("{}:{:02}:{:02} {track}", at / 3600, at / 60 % 60, at % 60)).collect();
        self.file.seek(SeekFrom::Start(0))?;
        self.file.write_all(&tag(&name, artist, &list.join("\n")))?;
        self.file.seek(SeekFrom::End(0)).map(|_| ())
    }

    /// Whether it has to stop by itself.
    fn is_full(&self, more: usize) -> bool {
        // Only looks at the disk after each megabyte.
        self.began.elapsed() > LONGEST || (self.written >> 20 != (self.written + more) >> 20 && room(&self.path).is_some_and(|room| room < SPARE))
    }
}

/// The local time, for a file name.
fn now() -> String {
    let now = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() };
    format!("{:04}-{:02}-{:02}_{:02}-{:02}", now.wYear, now.wMonth, now.wDay, now.wHour, now.wMinute)
}

/// How many bytes the disk with this file has left.
fn room(path: &Path) -> Option<u64> {
    let (folder, mut room) = (windows::core::HSTRING::from(path.parent()?), 0);
    unsafe { windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW(&folder, Some(&mut room), None, None) }.ok()?;
    Some(room)
}

/// Tells the page something, as a script.
type Tell = Box<dyn Fn(&str) + Send + Sync>;

struct Station {
    id: u64,
    address: Url,
    tell: Tell,
    state: Mutex<State>,
    /// There is more sound, or something else changed.
    news: Condvar,
}

struct State {
    /// Nobody wants this station any more, or it can't be played.
    over: bool,
    /// Whether a thread reads the stream. It stops while nobody listens.
    running: bool,
    curl: Option<Child>,
    kind: Option<Kind>,
    /// The last sound, and its place in all of it.
    recent: Vec<u8>,
    start: u64,
    /// The first pages of an Ogg stream, and where the music behind them starts.
    head: Vec<u8>,
    music: u64,
    listeners: u32,
    /// Since when nobody listens.
    quiet: Instant,
    told: bool,
    track: String,
    recording: Option<Recording>,
}

impl State {
    fn end(&self) -> u64 {
        self.start + self.recent.len() as u64
    }

    /// Where to start for somebody who joins now, and how many seconds back that is.
    fn join(&self, kind: Kind) -> (u64, f64) {
        let from = self.music.max(self.start);
        let (at, back) = join(kind, &self.recent[(from - self.start) as usize..], samples(&self.head));
        (from + at as u64, back)
    }

    fn is_quiet(&self) -> bool {
        self.told && self.listeners == 0 && self.recording.is_none() && self.quiet.elapsed() > QUIET
    }

    fn stop(&mut self) {
        if let Some(mut curl) = self.curl.take() {
            let _ = curl.kill();
        }
    }
}

enum Lost {
    /// The reason for the page.
    Because(&'static str),
    /// It leads to this address, or was a playlist with it.
    To(Url),
    /// Nobody wants it now.
    Quiet,
}

impl Station {
    fn new(id: u64, address: Url, tell: Tell) -> Arc<Self> {
        let state = State {
            over: false,
            running: false,
            curl: None,
            kind: None,
            recent: vec![],
            start: 0,
            head: vec![],
            music: 0,
            listeners: 0,
            quiet: Instant::now(),
            told: false,
            track: String::new(),
            recording: None,
        };
        Arc::new(Station { id, address, tell, state: Mutex::new(state), news: Condvar::new() })
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|broken| broken.into_inner())
    }

    fn say(&self, what: &str, value: &str) {
        (self.tell)(&format!("panel.radio({}, '{what}', {{ {value} }})", self.id));
    }

    /// Starts the stream, unless it runs.
    fn wake(self: &Arc<Self>) {
        let mut state = self.lock();
        if !state.running && !state.over {
            state.running = true;
            state.quiet = Instant::now();
            let station = self.clone();
            thread::spawn(move || station.run());
        }
    }

    fn run(&self) {
        let (mut address, mut led, mut tries) = (self.address.clone(), 0, 0);
        loop {
            let began = Instant::now();
            let lost = self.receive(&address);
            let mut state = self.lock();
            state.stop();
            // Somebody may have come just now.
            let quiet = matches!(lost, Lost::Quiet) && state.is_quiet();
            if state.over || quiet {
                state.running = false;
                state.start = state.end();
                state.recent.clear();
                return;
            }
            let why = match lost {
                Lost::Quiet => continue,
                Lost::To(next) if led < 10 => {
                    (address, led) = (next, led + 1);
                    continue;
                }
                Lost::To(_) => "answer",
                Lost::Because(why) => why,
            };
            if began.elapsed() > Duration::from_secs(30) {
                tries = 0;
            }
            if !state.told || tries == 5 {
                state.over = true;
                state.running = false;
                self.finish(&mut state);
                drop(state);
                self.news.notify_all();
                return self.say("failed", &format!("why: '{}'", if tries == 5 { "lost" } else { why }));
            }
            let _ = self.news.wait_timeout_while(state, Duration::from_secs(1 << tries), |state| !state.over);
            tries += 1;
            (address, led) = (self.address.clone(), 0); // where it led to may be over by now
        }
    }

    /// Reads the stream until it ends.
    fn receive(&self, address: &Url) -> Lost {
        let Some(place) = place(address) else { return Lost::Because("address") };
        let mut stream = {
            let mut state = self.lock();
            if state.over {
                return Lost::Quiet;
            }
            let Ok(mut curl) = crate::curl()
                .args(["--include", "--no-buffer", "--globoff", "--http0.9", "--suppress-connect-headers", "--ssl-revoke-best-effort"])
                .args(["--proto", "=http,https", "--resolve", &place])
                .args(["--connect-timeout", "10", "--speed-limit", "1", "--speed-time", "20"]) // gives up after 20 silent seconds
                .args(["--user-agent", "YTM Tray", "--header", "Icy-MetaData: 1", "--url", address.as_str()])
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::null())
                .spawn()
            else {
                return Lost::Because("address");
            };
            let Some(stream) = curl.stdout.take() else { return Lost::Because("address") };
            state.curl = Some(curl);
            stream
        };
        let (mut buffer, mut bytes, mut opening) = (vec![0; 32 << 10], vec![], vec![]);
        let mut read = |bytes: &mut Vec<u8>| {
            let count = stream.read(&mut buffer).unwrap_or(0);
            bytes.extend_from_slice(&buffer[..count]);
            count > 0
        };
        let answer = loop {
            if !read(&mut bytes) {
                return Lost::Because(if bytes.is_empty() { "address" } else { "answer" });
            }
            if let Some((answer, length)) = answer(&bytes) {
                bytes.drain(..length);
                break answer;
            }
            if bytes.len() > 64 << 10 {
                return Lost::Because("answer");
            }
        };
        if let (300..400, Some(next)) = (answer.status, &answer.moved) {
            return address.join(next).ok().filter(is_web).map_or(Lost::Because("answer"), Lost::To);
        }
        if !(200..300).contains(&answer.status) {
            return Lost::Because("answer");
        }
        let (mut icy, mut pages, mut kind) = (Icy::new(answer.every), Pages::default(), None);
        loop {
            let mut sound = vec![];
            if let Some(track) = icy.split(&bytes, &mut sound) {
                self.track(track);
            }
            if kind.is_none() {
                opening.append(&mut sound);
                // What it says about its kind is often wrong, so look.
                let found = if opening.starts_with(b"OggS\0") { Some((Kind::Ogg, 0)) } else { sync(&opening) };
                if let Some((now, at)) = found {
                    kind = Some(now);
                    sound = opening.split_off(at);
                }
            }
            if let Some(kind) = kind {
                let mut head = None;
                if kind == Kind::Ogg {
                    // Chromium doesn't start FLAC before it has some minutes of it.
                    if find(&sound, b"\x7fFLAC").is_some() {
                        return Lost::Because("format");
                    }
                    let bytes = std::mem::take(&mut sound);
                    head = pages.split(&bytes, &mut sound).map(|end| (pages.head.clone(), end));
                    if let Some(track) = head.as_ref().and_then(|(head, _)| comments(head)) {
                        self.track(track);
                    }
                }
                if !self.add(kind, &sound, head, &answer) {
                    return Lost::Quiet;
                }
            } else if opening.len() > 64 << 10 {
                return Lost::Because("format");
            }
            bytes.clear();
            if !read(&mut bytes) {
                return match entry(&opening) {
                    _ if kind.is_some() => Lost::Because("lost"),
                    Some(next) => Lost::To(next),
                    None => Lost::Because(if opening.is_empty() { "answer" } else { "format" }),
                };
            }
        }
    }

    /// Passes the sound on to the listeners and the recording. False once nobody wants it any more.
    fn add(&self, kind: Kind, sound: &[u8], head: Option<(Vec<u8>, usize)>, answer: &Answer) -> bool {
        let mut state = self.lock();
        if state.over {
            return false;
        }
        if state.kind.replace(kind).is_some_and(|before| before != kind) {
            self.finish(&mut state);
        }
        if let Some((head, end)) = head {
            state.music = state.end() + end as u64;
            state.head = head;
        }
        state.recent.extend_from_slice(sound);
        // Not each time, because it moves all of it.
        if state.recent.len() > KEPT + KEPT / 4 {
            let extra = state.recent.len() - KEPT;
            state.recent.drain(..extra);
            state.start += extra as u64;
        }
        if let Some(recording) = &mut state.recording && (recording.is_full(sound.len()) || recording.write(sound).is_err()) {
            self.finish(&mut state);
        }
        if state.is_quiet() {
            return false;
        }
        let ready = !state.recent.is_empty() && !std::mem::replace(&mut state.told, true);
        if ready {
            state.quiet = Instant::now(); // the page can only come from now on
            let (at, seconds) = state.join(kind);
            let measured = if kind == Kind::Ogg { 0.0 } else { (state.end() - at) as f64 / seconds / 1000.0 };
            drop(state);
            let address = server().map(|(port, token)| format!("http://127.0.0.1:{port}/{token}/{}", self.id)).unwrap_or_default();
            let bitrate = if answer.bitrate > 0 { answer.bitrate } else { measured.round() as u32 * 8 };
            self.say("ready", &format!("address: '{address}', type: '{}', bitrate: {bitrate}, name: {}", kind.mime(), quote(&answer.name)));
        }
        self.news.notify_all();
        true
    }

    fn track(&self, track: String) {
        let mut state = self.lock();
        if state.over || state.track == track {
            return;
        }
        if let Some(recording) = &mut state.recording {
            let _ = recording.track(&track, recording.began.elapsed().as_secs());
        }
        self.say("title", &format!("title: {}", quote(&track)));
        state.track = track;
        drop(state);
        thread::sleep(Duration::from_millis(50)); // a broken station could send thousands each second
    }

    fn record(self: &Arc<Self>, folder: &Path, name: &str) {
        self.wake();
        let kind = {
            let state = self.lock();
            if state.recording.is_some() {
                return;
            }
            state.kind.filter(|_| !state.over)
        };
        let Some(kind) = kind else { return self.say("recording", "on: false, why: 'off'") };
        // Without the lock, which the window's thread needs too: the disk may be slow.
        let made = Recording::new(folder, name, kind);
        let mut state = self.lock();
        if let Ok(mut recording) = made {
            if !state.over && state.recording.is_none() && state.kind == Some(kind) {
                let (at, back) = state.join(kind);
                recording.began = recording.began.checked_sub(Duration::from_secs_f64(back)).unwrap_or(recording.began);
                let head = if kind == Kind::Ogg { &state.head[..] } else { &[] };
                let started = recording.track(&state.track, 0).and_then(|_| recording.write(head)).and_then(|_| recording.write(&state.recent[(at - state.start) as usize..]));
                if started.is_ok() {
                    state.recording = Some(recording);
                    drop(state);
                    self.wake(); // it may have stopped meanwhile, because nobody listens
                    return self.say("recording", "on: true");
                }
            }
            let path = recording.path.clone();
            drop(recording);
            let _ = fs::remove_file(path);
        }
        if state.recording.is_none() {
            self.say("recording", "on: false, why: 'file'");
        }
    }

    /// Ends the recording, if there is one.
    fn finish(&self, state: &mut State) {
        let Some(recording) = state.recording.take() else { return };
        let (path, name) = (&recording.path, recording.path.file_name().unwrap_or_default());
        let folder = path.parent().unwrap_or(path).to_string_lossy();
        self.say("saved", &format!("file: {}, folder: {}, seconds: {}", quote(&name.to_string_lossy()), quote(&folder), recording.began.elapsed().as_secs()));
    }

    /// For good, unlike when nobody listens.
    fn stop(&self) {
        let mut state = self.lock();
        state.over = true;
        state.stop();
        self.finish(&mut state);
        self.news.notify_all();
    }

    /// Hands the sound to one listener until it leaves. Somebody who is too slow misses a part, and nobody waits for them.
    fn serve(self: &Arc<Self>, client: &mut TcpStream) -> io::Result<()> {
        self.wake();
        let (mut state, _) = self.news.wait_timeout_while(self.lock(), QUIET, |state| !state.over && state.recent.is_empty()).unwrap_or_else(|broken| broken.into_inner());
        let Some(kind) = state.kind.filter(|_| !state.over && !state.recent.is_empty()) else { return refuse(client) };
        let mut at = state.join(kind).0;
        let mut bytes = format!("HTTP/1.1 200 OK\r\nContent-Type: {}\r\nAccess-Control-Allow-Origin: {PAGE}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n", kind.mime()).into_bytes();
        bytes.extend_from_slice(&state.head);
        loop {
            if at < state.start {
                at = state.join(kind).0;
            }
            bytes.extend_from_slice(&state.recent[(at - state.start) as usize..]);
            at = state.end();
            drop(state);
            client.write_all(&bytes)?;
            bytes.clear();
            state = self.news.wait_while(self.lock(), |state| !state.over && state.end() == at).unwrap_or_else(|broken| broken.into_inner());
            if state.over || state.kind != Some(kind) {
                return Ok(());
            }
        }
    }
}

fn refuse(client: &mut TcpStream) -> io::Result<()> {
    client.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
}

/// The station that is tuned in.
static NOW: Mutex<Option<Arc<Station>>> = Mutex::new(None);

fn tuned() -> MutexGuard<'static, Option<Arc<Station>>> {
    NOW.lock().unwrap_or_else(|broken| broken.into_inner())
}

/// The port and the secret part of the address. Starts with the first station, and only this PC can reach it.
fn server() -> Option<&'static (u16, String)> {
    static SERVER: OnceLock<Option<(u16, String)>> = OnceLock::new();
    SERVER
        .get_or_init(|| {
            let token = format!("{:032x}", u128::from_ne_bytes(random()?));
            let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).ok()?;
            let port = listener.local_addr().ok()?.port();
            let secret = format!("/{token}/");
            thread::spawn(move || {
                for client in listener.incoming().flatten() {
                    let secret = secret.clone();
                    thread::spawn(move || welcome(client, &secret));
                }
            });
            Some((port, token))
        })
        .as_ref()
}

/// 128 bits that nobody can guess, from Windows.
fn random() -> Option<[u8; 16]> {
    #[link(name = "bcryptprimitives", kind = "raw-dylib")]
    unsafe extern "system" {
        fn ProcessPrng(data: *mut u8, length: usize) -> i32;
    }
    let mut bytes = [0; 16];
    (unsafe { ProcessPrng(bytes.as_mut_ptr(), bytes.len()) } != 0).then_some(bytes)
}

/// Reads what a client wants. Only the page knows the secret, so anybody else gets nothing.
fn welcome(mut client: TcpStream, secret: &str) -> io::Result<()> {
    client.set_read_timeout(Some(Duration::from_secs(5)))?;
    client.set_write_timeout(Some(QUIET))?; // a player that is paused takes nothing any more
    let (mut asked, mut buffer) = (vec![], [0; 2048]);
    while find(&asked, b"\r\n\r\n").is_none() {
        let count = client.read(&mut buffer)?;
        if count == 0 || asked.len() > 16 << 10 {
            return Ok(());
        }
        asked.extend_from_slice(&buffer[..count]);
    }
    let line = text(asked.split(|byte| *byte == b'\r').next().unwrap_or_default());
    let mut words = line.split(' ');
    let (method, path) = (words.next().unwrap_or_default(), words.next().unwrap_or_default());
    let id = path.strip_prefix(secret).and_then(|id| id.split('?').next()?.parse().ok());
    let station = tuned().clone().filter(|station| Some(station.id) == id);
    match (method, station) {
        ("GET", Some(station)) => {
            station.lock().listeners += 1;
            let served = station.serve(&mut client);
            let mut state = station.lock();
            state.listeners -= 1;
            state.quiet = Instant::now();
            served
        }
        // Chromium may ask first whether a page on the web may talk to this PC.
        ("OPTIONS", Some(_)) => client.write_all(format!("HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: {PAGE}\r\nAccess-Control-Allow-Methods: GET\r\nAccess-Control-Allow-Headers: range\r\nAccess-Control-Allow-Private-Network: true\r\nConnection: close\r\n\r\n").as_bytes()),
        _ => refuse(&mut client),
    }
}

/// Stops the last station and starts this one. What happens goes to `tell`, as scripts that call panel.radio(id, what, value).
pub fn tune(id: u64, address: &str, tell: Tell) {
    untune();
    let address: Option<Url> = address.parse().ok().filter(is_web);
    let Some(address) = address else { return tell(&format!("panel.radio({id}, 'failed', {{ why: 'address' }})")) };
    let station = Station::new(id, address, tell);
    station.wake();
    *tuned() = Some(station);
}

pub fn untune() {
    if let Some(station) = tuned().take() {
        station.stop();
    }
}

/// Starts to record what is tuned in, into this folder.
pub fn record(folder: PathBuf, name: String) {
    // Not on the window's thread: the folder may be on a slow disk.
    if let Some(station) = tuned().clone() {
        thread::spawn(move || station.record(&folder, &name));
    }
}

pub fn finish() {
    if let Some(station) = tuned().clone() {
        station.finish(&mut station.lock());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Silent frames: MP3 with 128 kbit/s, or AAC.
    fn frames(kind: Kind, count: usize) -> Vec<u8> {
        let (start, length) = if kind == Kind::Mp3 { (&[0xff, 0xfb, 0x94, 0x64][..], 384) } else { (&[0xff, 0xf1, 0x50, 0x80, 0x0c, 0x9f, 0xfc][..], 100) };
        let mut one = start.to_vec();
        one.resize(length, 7);
        one.repeat(count)
    }

    fn ogg(flags: u8, samples: i64, body: &[u8]) -> Vec<u8> {
        let mut page = [b"OggS\0", &[flags][..], &samples.to_le_bytes(), &[0; 12]].concat();
        page.push((body.len() / 255 + 1) as u8);
        page.extend(vec![255; body.len() / 255]);
        page.push((body.len() % 255) as u8);
        [page, body.to_vec()].concat()
    }

    /// A stream with its two first pages, and one page of music for each second.
    fn song(title: &str, pages: usize) -> Vec<u8> {
        let word = |text: &str| [&(text.len() as u32).to_le_bytes()[..], text.as_bytes()].concat();
        let comments = [&b"OpusTags"[..], &word("program"), &2u32.to_le_bytes(), &word("ARTIST=Mia"), &word(&format!("title={title}"))].concat();
        let music: Vec<_> = (1..=pages).flat_map(|second| ogg(0, 48000 * second as i64, &[9; 700])).collect();
        [ogg(2, 0, b"OpusHead"), ogg(0, 0, &comments), music].concat()
    }

    #[test]
    fn reads_frames() {
        assert_eq!(frame(&frames(Kind::Mp3, 1)), Some((Kind::Mp3, 384, 0.024)));
        assert_eq!(frame(&frames(Kind::Aac, 1)), Some((Kind::Aac, 100, 1024.0 / 44100.0)));
        assert_eq!(frame(&[0xff, 0xfb, 0x92, 0x64, 0, 0, 0]).map(|(_, length, _)| length), Some(418)); // 44.1 kHz, one byte longer
        assert_eq!(frame(&[0xff, 0xf3, 0x84, 0x64, 0, 0, 0]), Some((Kind::Mp3, 192, 0.024))); // 24 kHz, 64 kbit/s
        for bad in [[0xff, 0xfb, 0xf0, 0, 0, 0, 0], [0xff, 0xfb, 0x0c, 0, 0, 0, 0], [0xff, 0xff, 0x94, 0, 0, 0, 0], [0; 7]] {
            assert_eq!(frame(&bad), None);
        }
        for kind in [Kind::Mp3, Kind::Aac] {
            let sound = frames(kind, 5);
            assert_eq!(sync(&sound[50..]), Some((kind, sound.len() / 5 - 50)));
            assert_eq!(sync(&sound[..sound.len() / 5 * 2]), None); // two could be by chance
        }
    }

    #[test]
    fn joins_a_few_seconds_back_at_the_start_of_a_frame() {
        let sound = frames(Kind::Mp3, 1000); // 24 seconds
        let (at, back) = join(Kind::Mp3, &sound[100..], 1.0);
        assert!((at + 100) % 384 == 0 && (5.97..=6.0).contains(&back), "{at} {back}");
        let (at, back) = join(Kind::Mp3, &sound[100..3000], 1.0);
        assert!(at == 284 && back < 0.2, "{at} {back}"); // all there is
        // Something broken in the middle doesn't matter.
        let broken = [&sound[..384 * 900 + 50], &sound[..384 * 20]].concat();
        let (at, back) = join(Kind::Mp3, &broken, 1.0);
        assert!(frame(&broken[at..]).is_some() && back > 5.9, "{at} {back}");
        let song = song("One", 20);
        let (at, back) = join(Kind::Ogg, &song[10..], 48000.0);
        assert!(song[10 + at..].starts_with(b"OggS\0") && back == 6.0, "{at} {back}");
        assert_eq!(join(Kind::Aac, b"", 1.0), (0, 0.0));
    }

    #[test]
    fn keeps_the_first_pages_of_a_stream() {
        let (first, second) = (song("One", 3), song("Two", 2));
        let all = [&b"junk"[..], &first, &second].concat();
        for step in [1, 7, 100, 5000] {
            let (mut pages, mut out, mut ends) = (Pages::default(), vec![], vec![]);
            for piece in all.chunks(step) {
                if let Some(end) = pages.split(piece, &mut out) {
                    ends.push((end, comments(&pages.head)));
                }
            }
            assert!(out == all[4..], "{step}");
            let head = |song: &[u8]| find(song, &[9; 9]).unwrap() - 30;
            let last = (first.len() + head(&second), Some("Mia - Two".to_string()));
            assert_eq!(ends.last(), Some(&last), "{step}");
            if step < 5000 {
                assert_eq!(ends[0], (head(&first), Some("Mia - One".into())));
            }
        }
        assert_eq!(samples(&ogg(2, 0, b"\x01vorbis\0\0\0\0\x02\x44\xac\0\0")), 44100.0);
        assert_eq!((comments(b""), comments(&ogg(2, 0, b"x")), samples(b"")), (None, None, 48000.0));
        // Never endless, whatever comes.
        let mut pages = Pages::default();
        pages.split(&vec![b'O'; 100_000], &mut vec![]);
        assert!(pages.rest.len() < 10);
    }

    #[test]
    fn takes_the_titles_out_wherever_the_stream_is_cut() {
        let block = |text: &str| {
            let count = text.len().div_ceil(16);
            let mut block = vec![count as u8];
            block.extend(text.as_bytes());
            block.resize(1 + count * 16, 0);
            block
        };
        let sound: Vec<u8> = (0..90).collect();
        let all = [&sound[..30], &block("StreamTitle='One';"), &sound[30..60], &block(""), &sound[60..90], &block("StreamTitle='Two';StreamUrl='';")].concat();
        for first in 0..all.len() {
            for second in first..all.len() {
                let (mut icy, mut out, mut titles) = (Icy::new(30), vec![], vec![]);
                for piece in [&all[..first], &all[first..second], &all[second..]] {
                    titles.extend(icy.split(piece, &mut out));
                }
                assert!(out == sound && titles.last().unwrap() == "Two", "{first} {second}");
            }
        }
        let mut out = vec![];
        assert_eq!((Icy::new(0).split(&all, &mut out), out), (None, all));
    }

    #[test]
    fn reads_titles() {
        let read = |block: &[u8]| title(block);
        assert_eq!(read(b"StreamTitle='Guns N' Roses - Don't Cry';StreamUrl='';\0\0").as_deref(), Some("Guns N' Roses - Don't Cry"));
        assert_eq!(read(b"StreamTitle='It';s';adw_ad='true';").as_deref(), Some("It';s"));
        assert_eq!(read("StreamTitle='Bj\u{f6}rk \u{2013} J\u{f3}ga';".as_bytes()).as_deref(), Some("Bj\u{f6}rk \u{2013} J\u{f3}ga"));
        assert_eq!(read(b"StreamTitle='Bj\xf6rk \x96 It\x92s';").as_deref(), Some("Bj\u{f6}rk \u{2013} It\u{2019}s"));
        assert_eq!(read(b"StreamTitle='no end").as_deref(), Some("no end"));
        assert_eq!(read(b"StreamTitle=' - ';").as_deref(), Some(""));
        assert_eq!(read(b"StreamTitle='';").as_deref(), Some(""));
        assert_eq!(read(b"StreamUrl='x';"), None);
        assert_eq!(read(b"StreamTitle='Mia - text=\"One\" song_spot=\"M\" length=\"00:03:20\"';").as_deref(), Some("Mia - One"));
        assert_eq!(read(b"StreamTitle='title=\"One\",artist=\"Mia / Tom\",url=\"song_spot=\"F\" TAID=\"0\"';").as_deref(), Some("Mia / Tom - One"));
        assert_eq!(read(b"StreamTitle='- text=\"Spot Block End\" length=\"00:00:00\"';").as_deref(), Some(""));
        assert_eq!(read(b"StreamTitle='a\n\x01b\xe2\x80\xaec';").as_deref(), Some("abc"));
        assert_eq!((0x80..=0x9fu8).map(|byte| text(&[byte])).collect::<String>().matches(' ').count(), 5);
        assert_eq!(text(&[0x80, 0x99, 0x9f]), "\u{20ac}\u{2122}\u{178}");
    }

    #[test]
    fn writes_text_for_a_script() {
        assert_eq!(quote("Creep - Radiohead"), r#""Creep - Radiohead""#);
        assert_eq!(quote(r#"a"b\c'd`e"#), r#""a\u0022b\u005cc\u0027d\u0060e""#);
        assert_eq!(quote("</script>"), r#""\u003c/script\u003e""#);
        assert_eq!(quote("\u{2028}\u{2029}\n\0\u{7f}"), r#""\u2028\u2029\u000a\u0000\u007f""#);
        assert_eq!(quote("\u{e9}\u{1f3b5}"), r#""\u00e9\ud83c\udfb5""#);
        let all: String = (0..0x3000).filter_map(char::from_u32).collect();
        assert!(quote(&all).bytes().all(|byte| (b' '..0x7f).contains(&byte)));
    }

    #[test]
    fn reads_answers() {
        let plain = b"HTTP/1.1 200 OK\r\nContent-Type: audio/mpeg\r\nICY-MetaInt:16000\r\nicy-br: 128,128\r\nicy-name: Caf\xe9 \r\n\r\nmusic";
        let expected = Answer { status: 200, every: 16000, bitrate: 128, name: "Caf\u{e9}".into(), moved: None };
        assert_eq!(answer(plain), Some((expected, plain.len() - 5)));
        for length in 0..plain.len() - 5 {
            assert_eq!(answer(&plain[..length]), None, "{length}");
        }
        let moved = b"HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 302 Found\r\nLocation: http://a/\r\n\r\n";
        assert_eq!(answer(moved), Some((Answer { status: 302, moved: Some("http://a/".into()), ..Default::default() }, moved.len())));
        assert_eq!(answer(&moved[..25]), None);
        assert_eq!(answer(b"ICY 200 OK\nicy-metaint:8192\n\nx").map(|(answer, at)| (answer.status, answer.every, at)), Some((200, 8192, 29)));
        assert_eq!(answer(b"HTTP/1.1 304 No\r\n\r\n").map(|(answer, _)| answer.status), Some(304));
        assert_eq!(answer(&frames(Kind::Mp3, 1)).map(|(answer, at)| (answer.status, at)), Some((200, 0)));
        assert_eq!(answer(b"HTTP/1.1 nonsense\r\n\r\n").map(|(answer, _)| answer.status), Some(0));
    }

    #[test]
    fn pages_without_an_end_are_no_time() {
        let all = [15936660618, 15936715338, 15936747018, -1, 15936799818, -1, 15936815178, -1].map(|samples| ogg(0, samples, &[9; 700])).concat();
        let (at, back) = join(Kind::Ogg, &all, 48000.0);
        assert!(at == 0 && (3.0..3.5).contains(&back), "{at} {back}");
    }

    #[test]
    fn stays_out_of_the_home_network() {
        let outside = |ip: &str| is_outside(ip.parse().unwrap());
        for ip in ["8.8.8.8", "172.32.0.1", "100.128.0.1", "192.169.1.1", "2a00:1450:4001::1", "::ffff:8.8.8.8"] {
            assert!(outside(ip), "{ip}");
        }
        for ip in ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.0.1", "169.254.1.1", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fd00::1", "ff02::1", "::ffff:192.168.0.1"] {
            assert!(!outside(ip), "{ip}");
        }
        let place = |url: &str| place(&url.parse().unwrap());
        assert_eq!(place("http://8.8.8.8:8000/x"), Some("8.8.8.8:8000:8.8.8.8".into()));
        assert_eq!(place("https://[2a00:1450:4001::1]/"), Some("[2a00:1450:4001::1]:443:[2a00:1450:4001::1]".into()));
        assert_eq!(place("http://0x0a000001/"), None); // 10.0.0.1 in disguise
        assert_eq!(place("http://-localhost/"), None);
        assert_eq!(place("http://localhost./"), None);
    }

    #[test]
    fn reads_playlists() {
        let read = |list: &str| entry(list.as_bytes()).map(String::from);
        assert_eq!(read("#EXTM3U\r\n#EXTINF:-1,Name\r\nhttp://a.b/c?d=e\r\nhttp://x/"), Some("http://a.b/c?d=e".into()));
        assert_eq!(read("[playlist]\nNumberOfEntries=1\nFile1=https://a.b/c=d\nTitle1=x"), Some("https://a.b/c=d".into()));
        assert_eq!(read("http://a.b/c=d"), Some("http://a.b/c=d".into()));
        assert_eq!(read("#EXTM3U\n#EXT-X-VERSION:3\nhttp://a.b/c.m3u8"), None);
        assert_eq!(read("<html>file:///c:/x</html>"), None);
        assert_eq!(read("file1=file:///c:/x"), None);
    }

    #[test]
    fn makes_file_names() {
        let name = |station: &str| file_name(station, "D");
        assert_eq!(name("102.7 KIIS FM: L/A "), "102.7 KIIS FM L A_D");
        assert_eq!(["", "  ", "..", "???"].map(name), ["Radio_D"; 4]);
        assert_eq!(name("..\\..\\x"), "x_D".replace('x', ".. x").trim_start_matches(['.', ' ']));
        assert_eq!(["con", "Aux.fm", "COM1", "nul .x", "Conny", "COMEDY"].map(name), ["_con_D", "_Aux.fm_D", "_COM1_D", "_nul .x_D", "Conny_D", "COMEDY_D"]);
        assert_eq!(name("a\u{202e}3pm.exe\0"), "a 3pm.exe_D");
        assert_eq!(name(&"\u{1f3b5}".repeat(300)).chars().count(), 82);
        let now = now();
        assert!(now.len() == 16 && now.as_bytes()[10] == b'_', "{now}");
    }

    #[test]
    fn writes_tags() {
        /// Reads it like a player does.
        fn read(tag: &[u8]) -> Vec<(String, Vec<u8>)> {
            assert!(tag.starts_with(b"ID3\x03\0\0"));
            let size = tag[6..10].iter().fold(0, |size, part| { assert!(*part < 128); size << 7 | usize::from(*part) });
            assert_eq!(size + 10, tag.len());
            let (mut at, mut all) = (10, vec![]);
            while tag[at] != 0 {
                let length = u32::from_be_bytes(tag[at + 4..at + 8].try_into().unwrap()) as usize;
                all.push((text(&tag[at..at + 4]), tag[at + 10..at + 10 + length].to_vec()));
                at += 10 + length;
            }
            all
        }
        let wide = |bytes: &[u8]| String::from_utf16(&bytes.chunks(2).map(|two| u16::from_le_bytes([two[0], two[1]])).collect::<Vec<_>>()).unwrap();
        let frames = read(&tag("Caf\u{e9} - Mia - One", "Mia", "0:00:00 Mia - One\n0:03:00 Mia - \u{1f3b5}"));
        assert_eq!(frames.iter().map(|(name, _)| &name[..]).collect::<Vec<_>>(), ["TIT2", "TPE1", "COMM"]);
        assert_eq!(wide(&frames[0].1[1..]), "\u{feff}Caf\u{e9} - Mia - One");
        assert!(frames[2].1.starts_with(b"\x01eng\xff\xfe\0\0"));
        assert_eq!(wide(&frames[2].1[8..]), "\u{feff}0:00:00 Mia - One\n0:03:00 Mia - \u{1f3b5}");
        assert_eq!(tag("", "", &"x".repeat(99_999)).len(), TAG);
        assert_eq!(tag(&"x".repeat(200), "", &"x".repeat(99_999)).len(), TAG);
    }

    /// A station on this PC, with the real curl and the real server.
    #[test]
    fn plays_and_records_a_station() {
        let station = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let port = station.local_addr().unwrap().port();
        thread::spawn(move || {
            for client in station.incoming() {
                thread::spawn(move || {
                    let mut client = client.unwrap();
                    let mut asked = [0; 2000];
                    let count = client.read(&mut asked).unwrap();
                    let asked = text(&asked[..count]);
                    if asked.contains("/list") {
                        return client.write_all(format!("HTTP/1.0 200 OK\r\n\r\n#EXTM3U\nhttp://127.0.0.1:{port}/go").as_bytes());
                    } else if asked.contains("/go") {
                        return client.write_all(b"HTTP/1.1 302 Found\r\nLocation: /music\r\nContent-Length: 0\r\n\r\n");
                    } else if asked.contains("/page") {
                        return client.write_all(b"HTTP/1.1 200 OK\r\n\r\n<html>");
                    } else if asked.contains("/none") {
                        return client.write_all(b"HTTP/1.1 404 No\r\n\r\n");
                    }
                    assert!(asked.contains("Icy-MetaData: 1") && asked.contains("YTM Tray"));
                    client.write_all(b"ICY 200 OK\r\nicy-metaint:384\r\nicy-name:Test's\r\n\r\n")?;
                    client.write_all(&frames(Kind::Mp3, 1)[200..])?; // in the middle of a frame
                    client.write_all(&frames(Kind::Mp3, 1)[..200])?;
                    client.write_all(b"\x02StreamTitle='Mia - One';\0\0\0\0\0\0\0\0")?;
                    loop {
                        client.write_all(&[frames(Kind::Mp3, 1), vec![0]].concat())?;
                        thread::sleep(Duration::from_millis(10));
                    }
                });
            }
        });
        let (sender, heard) = std::sync::mpsc::channel();
        let start = |id, path: &str| {
            let sender = sender.clone();
            tune(id, &format!("http://127.0.0.1:{port}/{path}"), Box::new(move |script| _ = sender.send(script.to_string())));
        };
        let next = || heard.recv_timeout(Duration::from_secs(10)).unwrap();
        start(1, "none");
        assert_eq!(next(), "panel.radio(1, 'failed', { why: 'answer' })");
        start(2, "page");
        assert_eq!(next(), "panel.radio(2, 'failed', { why: 'format' })");
        start(3, "list");
        let (one, two) = (next(), next());
        assert_eq!(one, r#"panel.radio(3, 'title', { title: "Mia - One" })"#);
        let (port, token) = server().unwrap();
        assert_eq!(two, format!(r#"panel.radio(3, 'ready', {{ address: 'http://127.0.0.1:{port}/{token}/3', type: 'audio/mpeg', bitrate: 128, name: "Test\u0027s" }})"#));

        let get = |path: &str, method: &str| {
            let mut client = TcpStream::connect((Ipv4Addr::LOCALHOST, *port)).unwrap();
            client.write_all(format!("{method} {path} HTTP/1.1\r\nHost: x\r\n\r\n").as_bytes()).unwrap();
            let mut bytes = vec![0; 8000];
            let mut count = 0;
            while count < bytes.len() {
                match client.read(&mut bytes[count..]).unwrap() {
                    0 => break,
                    more => count += more,
                }
            }
            bytes.truncate(count);
            bytes
        };
        let all = get(&format!("/{token}/3?again"), "GET");
        let (head, sound) = all.split_at(find(&all, b"\r\n\r\n").unwrap() + 4);
        assert!(text(head).contains(PAGE) && text(head).contains("audio/mpeg"));
        assert!(sound.chunks_exact(384).all(|one| one == frames(Kind::Mp3, 1))); // whole frames, without the titles
        assert!(get(&format!("/{token}/3"), "OPTIONS").starts_with(b"HTTP/1.1 204"));
        for (path, method) in [(format!("/{token}/4"), "GET"), (format!("/{token}/"), "GET"), ("/3".into(), "GET"), ("/".into(), "OPTIONS"), (format!("/{token}/3"), "POST")] {
            assert!(get(&path, method).starts_with(b"HTTP/1.1 404"), "{path}");
        }

        let folder = std::env::temp_dir().join(format!("ytm-tray-test-{}", std::process::id()));
        for number in 1..=2 {
            record(folder.clone(), "Test: 1".into());
            assert_eq!(next(), "panel.radio(3, 'recording', { on: true })");
            thread::sleep(Duration::from_millis(300));
            if number == 1 { finish() } else { untune() }
            assert!(next().starts_with("panel.radio(3, 'saved', { file: \"Test 1_20"));
        }
        let files: Vec<_> = fs::read_dir(&folder).unwrap().map(|file| file.unwrap().path()).collect();
        assert!(files.len() == 2 && files.iter().any(|file| file.to_string_lossy().ends_with(" (2).mp3")), "{files:?}"); // or a minute passed
        for file in files {
            let bytes = fs::read(&file).unwrap();
            assert_eq!(bytes[..TAG], tag("Test: 1 - Mia - One", "Mia", "0:00:00 Mia - One"));
            assert!(bytes[TAG..].chunks_exact(384).all(|one| one == frames(Kind::Mp3, 1)));
            fs::remove_file(file).unwrap();
        }
        fs::remove_dir(folder).unwrap();
        record(std::env::temp_dir(), "x".into()); // nothing to record
        assert!(get(&format!("/{token}/3"), "GET").starts_with(b"HTTP/1.1 404"));
        start(4, "");
        tune(5, "file:///c:/x", Box::new(move |script| _ = sender.send(script.to_string())));
        assert!(heard.iter().take(9).any(|script| script == "panel.radio(5, 'failed', { why: 'address' })"));
        assert!(heard.recv_timeout(Duration::from_millis(500)).is_err());
    }
}

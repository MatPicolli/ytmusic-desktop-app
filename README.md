# YTM Tray

A small, light YouTube Music player that lives in the Windows system tray. Built with Rust and [Tauri](https://tauri.app).

**[Try it in your browser](https://matpicolli.github.io/ytmusic-desktop-app/)**, with made-up songs and nothing to install.

> Unofficial. This project is not made by, connected to or endorsed by Google or YouTube.

![The panel: player with a round cover, dark theme with a square cover, search, and settings](docs/panel.png)

![The compact player in the light and the dark theme, with the cover faint behind the buttons](docs/compact.png)

![The mini-player on the taskbar: the next song above its button, the song scrolling by, and the song always above the buttons](docs/mini-player.png)

The songs and covers in these pictures are made up. They show version 0.5.

## What it does

- Opens as a small panel in a corner of the screen, the bottom right one at first. Drag it by its top: let go early and it springs back, drag it further and it moves to another corner. The pin detaches it, so that it stays wherever you put it.
- Shrinks to a compact player with the cover behind the buttons (the button next to the pin). It sits in the same corner and moves the same way; drag it by any free spot. The button with the square and the circle changes its shape: wide, **Square**, **Circle**, **CD** or **Vinyl**. The CD and the record have the cover on them and turn while the song plays. With an ad it is always wide. A setting turns the played part of the line into a moving wave, and the dot rides on it, but not on the two discs.
- Lets the compact player's text and buttons step back while the mouse is elsewhere, so that you see more of the cover or the visualizer. Settings has how transparent they get, from 0 to 100 %.
- Shows your playlists and your saved songs, albums and artists.
- Opens on the **Hub**, the first tab of your library. **Daily mix** has songs you know with others like them, new each day; **Never heard** has songs you never heard, or only for a few seconds, in the style of the ones you play. The round button plays them at once, and a click on the name shows the songs first. Below them is a line for each kind of music that says what is inside and unfolds with a click. **Recommended songs** are single songs like the ones you play most, and with an account also from YouTube Music's own picks. **Mixes** are playlists in the styles of the artists you listened to lately. **Latest singles** has the newest ones of those artists; a click plays the song, and then songs like it. **Most played** has your songs and how often you heard them. **Genres** starts with the ones of your artists and opens their playlists. **New releases and charts** also has the latest from your artists. The app counts what you hear on your PC only; a song counts from 30 seconds on. Settings can hide each part.
- Shows at the top of the Hub which of your friends are online and what they play, with **Quick join** to ask one of them to listen together.
- Has a **profile** (the button with the person): how long you listened, your genres, the last seven days, your top artists, your top songs with how often and how long you heard them in the last 7 days, the last 30 days or all time, and the friend you listen with most. Only this app counts, from 0.9.0 on day by day and from 0.9.3 on for each song, and the numbers stay on your PC. The genres are an estimate: they come from what YouTube Music writes about your artists and the playlists it has them on.
- Creates, renames and deletes playlists, and adds songs to them or takes them out. New playlists are private.
- Searches as you type, with suggestions, also without signing in: songs and artists (marked with a microphone), videos, albums, and playlists that other people made.
- Opens links from YouTube and YouTube Music: paste one in the search field, and a song plays at once, while a playlist, an album or an artist opens.
- Imports playlists into your account: the **+** in **Playlists** takes the link of a public or unlisted playlist, and a playlist that isn't yours has an **Import** button.
- Shows an artist's songs, albums and videos: click them in the search, or click their name under a song.
- Shows the album of each song in lists. Click it to open the album; the arrow at the top brings you back to the same place.
- Plays a whole playlist or album with **Play all**.
- Adds songs to the queue with **+ Add**. They play right after the current song. The **×** in the queue takes a song out again.
- Shows the time a click on the time bar leads to, when the mouse is on it.
- Shows which song comes next, or came before, when the mouse rests on the arrows.
- Comes in sizes from 75 % to 200 %, with sharp text and covers. Drag an edge or a corner of the compact player for any size from 60 % to 250 %; Settings has that one too.
- Settings has **Reduce motion**, the pictures per second of the visualizer and the background, and a switch that stops everything that moves while you use another window. Nothing moves while the player is closed.
- With more than one monitor, Settings has a choice of monitor for the player and one for the mini-player. You can also just drag the player to another monitor.
- Shows and hides with keys you choose, from any program. It starts switched off: turn it on in Settings.
- Changes the order of the queue, of the songs in your own playlists, and of the playlists in the library: hold one and drag it, or press Alt with an arrow key. The order of the playlists stays on this PC; the **+** there brings back the one of YouTube Music.
- Starts a radio of similar songs from any song (the button with the three dots, or a right click), or from a playlist or album with **Radio**.
- Shows the lyrics, when YouTube Music has them.
- Plays live radio from all over the world (the button with the radio). A globe shows where the stations are: turn it, zoom in, and press a dot, or choose a country, a genre or a theme. While the radio is open, the search field looks only for stations. The heart keeps a station under **Favorites** and gives it another color on the globe; **Recent** has the last ones you heard. Under the name of the station is what it says it plays; a click looks for that song.
- Records the radio with the red button, into the folder `YTM Tray` in your Music folder. The file is called like the station, the date and the time. What you may do with a recording depends on the law where you live.
- Has a visualizer that follows the real sound of the song (the button with the bars), in place of the cover. Click the picture for the next of its fourteen styles: Bars, Round bars, Scope, Ridges, Plasma, Tunnel, Stars, Globe, Rain, Galaxy, Kaleidoscope, Warp, Classic and Ribbons. Settings has its colors (the ones of the song's cover, ready-made ones, or your own four), what those do with the sound and with time, how one style turns into the next, its reaction to the music, to bass and to treble, pixel size and trails. It only works while you can see it.
- Can have something move behind the whole window, in every style: **Fluid**, **Rain on glass** with its own weather and lightning, or **River ripples**. It answers to play, pause and skip, and to moving the window. It starts switched off; see **Background** in Settings.
- Has an equalizer with ten sliders and ready-made settings, in the small window of the volume button. **Volume boost** in Settings adds a button there for up to 300 %, with a limiter against distortion. The next start goes back to 100 % at most.
- Shows lists as rows or as a grid of covers (the button next to the pin).
- Plays a short sound when a question pops up, and when the other person leaves **Listen together**. Settings has its volume; 0 turns it off.
- Runs the name of the current song through its place when it is too long to fit. In lists, a name under the mouse does the same.
- Asks when it opens if there is a new version, and installs it if you say so. The question lists what is new. **Check now** in Settings looks for a new version right away, and **What's new** there shows what changed in each version.
- Lists the last 100 songs you played in the app (the clock button).
- Shows the album cover round or as a full square, and enlarges covers under the mouse.
- Moves smoothly from one view to the next, unless animations are switched off in Windows.
- Has a dark theme, a highlight color you can pick, a see-through background, two more styles besides the standard one, each with the dark theme or the light one (**Crystal** looks like glass; **Chess** is a wooden board, a board in the colors of the cover, where famous matches are played as the song goes on), shuffle, repeat, a queue, volume, like and dislike. Like and dislike change your real account.

### Mini-player

Close the panel and the music goes on, with a mini-player on the taskbar:

- Buttons for previous, play, next and open. Resting on previous or next shows that song. A right click anywhere on it opens the panel too.
- The mouse wheel changes the volume and shows a volume bar.
- A few seconds after the mouse leaves it, the song scrolls across it with its cover, until the mouse is back on it.
- It goes away while the taskbar can't be seen, for example behind a full-screen game.

It has a second style, **Color of the cover** in Settings: a pill in that color, with the song's name on it. The buttons take its place while the mouse is on it.

How soon the song shows, how fast it scrolls and more can be changed in Settings (the button with the sliders). A click on the title of a group folds it, and settings that would do nothing without another one only show with it. Settings is also where you can make the song always show above the buttons, start the app with Windows, and sign out.

### Listen together

Two people can hear the same songs at the same time. Both need the same version of the app; signing in is optional.

1. One opens the profile (the button with the person), then **Friends**, and creates a code.
2. The other types that code in the same place.

Both can play, pause, skip, jump within a song, and add songs. Both also see the queue of the one who made the code, and can reorder it, take songs out and pick one. That person can switch this off with **Share my queue**; the other one then sees only the current song. Shuffle and repeat always belong to the one who made the code. Each sees the name of the other's account, or "Guest". Volume stays separate. Radio works too: each app then gets the station by itself, so the two can be some seconds apart. Songs that someone added to the queue carry their name; Settings can hide it. While you are together, a small tab with two people sticks out of the left side of the mini-player.

#### Friends

1. In the profile, under **Friends**, choose **Add a friend** and make a code.
2. Your friend chooses **Add a friend** too and types it. Both apps must be open. The code works once.

You then see there what your friends are playing. Click a friend to play the same song, or to ask to listen together: they get a question on their screen, and don't need a code. The question doesn't take the keyboard away from what they are doing, and doesn't open over a full-screen app. It goes away after two minutes.

**Your picture** shows a picture of yours in your friends' lists and in your profile. The app makes a small copy of it (128 by 128 pixels) and sends only that, to your friends' PCs.

**Friends see what I listen to** hides your song; your friends then only see that your app is open. Removing a friend also removes you from their list, if their app is open at that moment.

#### Playlists for friends

Choose **Make a playlist for a friend** under **Friends**, or click a friend and choose **Make a playlist**. Search for songs in the field at the top, paste the link of a song or a playlist there, or take some of the ones you played. Give it a name and a few words if you like, hold and drag the songs into the order you want, and press **Send**. **Send** on the page of a playlist or an album starts with its songs, and the menu of each song (the three dots) adds it too. A playlist has room for 100 songs.

It goes straight to your friend's PC, so it arrives once both of you have the app open; until then it waits on yours. Both need version 0.9.1 or newer.

What your friends made for you is under **Friends**, in the tab **Created for you by your friends**, with the name of who made it. A dot on the profile button tells you about a new one. You can play it, take songs from it, and with an account **Save** it as a playlist of your own. The app keeps the last 30 from each friend.

#### How it connects

The two apps talk through public [Nostr](https://github.com/nostr-protocol/nips) relays: nos.lol, relay.primal.net and relay.nostr.net. Songs, playlists, names and pictures are encrypted with a key made from the code or, for friends, with a random key that only your two PCs have. The relays can see both IP addresses and when messages are sent. With friends that is once a minute for as long as the app is open, and when your song changes or pauses, if friends can see it.

## Memory use

Measured on one Windows 11 PC, playing with the window hidden:

| | Full YouTube Music site | YTM Tray |
|---|---|---|
| In RAM | 299 MB | 183 MB |
| Reserved | 554 MB | 185 MB |

Both ran in the same WebView2 shell. The YTM Tray figures are for version 0.2, about 45 seconds after closing the panel. They grow with long use.

## Signing in

You sign in on Google's own page. The app never sees your password, and the login stays in the app's WebView2 profile on your PC.

## Limits

- Each time it starts, the app asks GitHub for the newest version, and **What's new** gets its list there. GitHub can see your IP address.
- Your library, search, the radio of similar songs, and lyrics come from YouTube Music's private, undocumented API. A change on YouTube's side can break them.
- That API, and playing music with the player hidden, may not fit YouTube's Terms of Service. Use it at your own risk.
- Ads are not blocked. YouTube alone decides whether a song gets one. When it does, YouTube's player comes to the front, so you can see the ad, click it, and skip it if YouTube allows that. The app never cuts an ad short: a song you choose meanwhile starts after it.
- The live stations come from [Radio Browser](https://www.radio-browser.info), a directory that anyone can add to. The app asks it only when you open the radio or play a friend's station; it and the stations you play can see your IP address. Some stations are offline or don't say where they are, and the app can't play the ones that only offer HLS.
- Listening together depends on free public servers that promise nothing. While an ad plays for the person who made the code, the music waits for the other one. An ad on the other side puts the two out of step until it ends.
- Of a long shared queue, the other person sees the last 20 songs and about the next 80. If they press **Play all**, up to 100 songs are sent.
- With an account that has more than one channel, the app always uses the main one.

## Building

You need Windows, [Rust](https://rustup.rs), the Visual Studio C++ Build Tools, and WebView2, which Windows 11 already has.

```powershell
cargo install tauri-cli --version "^2" --locked
cargo test
cargo tauri build
```

The app ends up in `target\release\ytm-tray.exe` and the installer in `target\release\bundle\nsis`.

The app offers a new version when it opens (since 0.4.5). You can also run the installer of the newer version yourself. It asks nothing: it closes the running app, replaces it in the same folder and opens the new version. You stay signed in.

To offer a version to everyone, make a GitHub release with its installer attached, and leave the installer's name as it is: the app reads the version from it. Name the tag like the version, as in `v0.8.6`. What the app says about each version comes from `CHANGELOG.md`, so add the new version there first.

A second build of the same version can be called `0.8.6-2`, in `Cargo.toml` and in all of these names. The app takes it as newer than 0.8.6 and older than 0.8.7. Versions before 0.8.6 don't know such names and would offer nothing, so attach the plain installer to that release as well: they update to that one first, and then to the second build. Leave **Set as the latest release** ticked on GitHub, because versions before 0.8.7 only look at that one. Newer ones look at the last ten releases, without drafts and pre-releases, and take the newest installer.

## Code

- `src/main.rs`: the window, the tray icon, and which pages may load.
- `src/panel.js`: the whole interface, the library requests and playback.
- `src/visual.js`: the visualizer.
- `src/scene.js`: what moves behind the window.
- `src/sound.js`: the boost, the equalizer, and what the visualizer hears.
- `src/radio.js`: the directory of radio stations. `src/earth.js`: the globe they are on. `src/tuner.rs`: gets the stations past the browser's rules and records them.
- The coastlines and lakes on the globe are made from [Natural Earth](https://www.naturalearthdata.com), which is in the public domain.
- `src/chess.js`: the Chess style's pieces and the matches on its board.
- `src/room.js`: the encrypted connection for listening together.
- `src/strip.rs`: the mini-player on the taskbar.
- `src/startup.rs`: starting with Windows.
- `index.html`: the project's [web page](https://matpicolli.github.io/ytmusic-desktop-app/). The app on it is `docs/demo.html`: the real `src/panel.js`, with made-up music in place of YouTube Music. When a change to `panel.js` keeps it from starting there, the page shows itself without it.
- `installer-hooks.nsh`: makes the installer replace an older version without asking.

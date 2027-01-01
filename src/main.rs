#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod memory;
mod place;
mod startup;
mod strip;
mod tuner;

use std::{
    cell::{Cell, OnceCell, RefCell},
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::Command,
    sync::atomic::{AtomicBool, AtomicU32, Ordering::Relaxed},
    time::{Duration, Instant},
};
use place::{Corner, Grip, LEFT, Screen, TOP};
use strip::Action;
use tauri::{
    AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::{DownloadEvent, NewWindowFeatures, NewWindowResponse, PageLoadEvent, PermissionKind, PermissionResponse},
    window::{Effect, EffectsBuilder},
};
use windows::Win32::{
    Foundation::{COLORREF, HWND, LPARAM, LRESULT, RECT, WPARAM},
    Graphics::Gdi::{CombineRgn, CreateEllipticRgn, CreateRoundRectRgn, DeleteObject, HRGN, RGN_OR, SetWindowRgn},
    UI::{
        Input::KeyboardAndMouse::{HOT_KEY_MODIFIERS, MOD_NOREPEAT, RegisterHotKey, UnregisterHotKey},
        Shell::{DefSubclassProc, SetWindowSubclass},
        WindowsAndMessaging::{
            DefWindowProcW, GWL_STYLE, GetCursorPos, GetWindowLongW, IsWindowVisible, KillTimer, SC_KEYMENU, STYLESTRUCT, SWP_ASYNCWINDOWPOS,
            SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER, SetForegroundWindow, SetTimer, SetWindowLongW, SetWindowPos, USER_TIMER_MINIMUM,
            WM_DISPLAYCHANGE, WM_DPICHANGED, WM_EXITSIZEMOVE, WM_HOTKEY, WM_NCACTIVATE, WM_NCPAINT, WM_STYLECHANGING, WM_SYSCOMMAND, WM_TIMER, WS_CAPTION,
        },
    },
};

// An almost empty page on YouTube Music's own address. panel.js draws the interface on it.
const HOME: &str = "https://music.youtube.com/robots.txt";
// The braces keep the scripts' names off the page. Around them come other ones with KEY in them, see `new_key`.
const PANEL: &str = concat!(
    "{ const VERSION = '",
    env!("CARGO_PKG_VERSION"),
    "';\n",
    include_str!("kit.js"),
    include_str!("room.js"),
    include_str!("sound.js"),
    include_str!("visual3d.js"),
    include_str!("visual.js"),
    include_str!("sky.js"),
    include_str!("scene.js"),
    include_str!("radio.js"),
    include_str!("earth.js"),
    include_str!("chess.js"),
    include_str!("bubbles.js"),
    include_str!("colors.js"),
    include_str!("keys.js"),
    include_str!("hud.js"),
    include_str!("layouts.js"),
    include_str!("listen.js"),
    include_str!("ambient.js"),
    include_str!("files.js"),
    include_str!("books.js"),
    include_str!("social.js"),
    include_str!("badges.js"),
    include_str!("games.js"),
    include_str!("gamechess.js"),
    include_str!("gamecards.js"),
    include_str!("gamepool.js"),
    include_str!("gamemines.js"),
    include_str!("gamedice.js"),
    include_str!("panel.js"),
    "}"
);
#[allow(long_running_const_eval)] // that takes the compiler a moment by now
const _: () = assert!(PANEL.is_ascii(), "one other letter makes the browser keep the script in twice the memory: write it as \\u2026");
const NAME: &str = "YouTube Music";
const TRAY: &str = "tray";

// Setting any argument drops wry's own, so the first two repeat them. Without the GPU the app reserves
// about 160 MB less, and a panel this simple doesn't need it. If Google ever refuses sign-in, try removing it.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
    --autoplay-policy=no-user-gesture-required --disable-gpu";

// Size of the panel and of the compact player, in logical pixels.
const SIZE: (f64, f64) = (364.0, 740.0);
const COMPACT_SIZE: (f64, f64) = (364.0, 180.0);
const AD_SIZE: (f64, f64) = (364.0, 380.0); // the compact player with room for YouTube's ad
const EVEN_SIZE: (f64, f64) = (320.0, 320.0); // the compact player as a square or a circle
const FULL_SIZE: (f64, f64) = (0.0, 0.0); // the whole monitor, whatever that measures
// The bar, and its window: that has room around it for the menus and for an ad, and is cut to what can be seen, see `set_cuts`.
// Changing its size instead would show for a moment.
const BAR: (f64, f64) = (420.0, 56.0);
const BAR_SIZE: (f64, f64) = (452.0, 696.0);
const STANDING_BAR: (f64, f64) = (56.0, 420.0);
const STANDING_SIZE: (f64, f64) = (696.0, 452.0);

// Google's own list, from https://www.google.com/supported_domains. Sign-in passes through country domains.
const GOOGLE_DOMAINS: &str = include_str!("google_domains.txt");

fn is_google(host: &str) -> bool {
    GOOGLE_DOMAINS
        .lines()
        .any(|domain| host == &domain[1..] || host.ends_with(domain))
}

/// The window has no address bar, so only YouTube and Google may load in it.
// shortcut: company single sign-on pages are not allowed, add their host here if someone needs one.
fn stays_in_app(url: &Url) -> bool {
    let host = url.host_str().unwrap_or_default();
    url.scheme() == "https"
        && (host == "youtube.com" || host.ends_with(".youtube.com") || is_google(host))
}

fn open_in_browser(url: &Url) {
    if matches!(url.scheme(), "http" | "https") {
        let _ = open::that_detached(url.as_str());
    }
}

/// The path, with a number in the name if there is such a file already. WebView2 would replace that one.
fn unused(path: &Path, is_taken: impl Fn(&Path) -> bool) -> PathBuf {
    let (name, kind) = (path.file_stem().unwrap_or_default().to_string_lossy(), path.extension().unwrap_or_default().to_string_lossy());
    let numbered = (1..1000).map(|number| path.with_file_name(format!("{name} ({number}).{kind}")));
    std::iter::once(path.to_path_buf()).chain(numbered).find(|path| !is_taken(path)).unwrap_or_else(|| path.to_path_buf())
}

/// What the page has to add to its requests, another one each time. YouTube's frame, and the ads in it, can open addresses like
/// "ytmtray:quit," as well, but don't know this.
fn new_key() -> String {
    use std::hash::{BuildHasher, RandomState};
    format!("{:016x}{:016x}", RandomState::new().hash_one(1), RandomState::new().hash_one(2)) // the standard library's own source of chance
}

/// Keeps WebView2 from its browser's keys, to load the page again, to go back or to print: the music would stop. The page does that
/// too, but it doesn't hear of a key while the focus is in YouTube's frame, where a click on an ad puts it. The page still gets the keys.
fn hold_browser_keys(window: &WebviewWindow) {
    use webview2_com::{AcceleratorKeyPressedEventHandler, Microsoft::Web::WebView2::Win32::ICoreWebView2AcceleratorKeyPressedEventArgs2};
    use windows::{Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_SHIFT}, core::Interface};
    let _ = window.with_webview(|webview| unsafe {
        let handler = AcceleratorKeyPressedEventHandler::create(Box::new(|_, pressed| {
            let Some(pressed) = pressed else { return Ok(()) };
            let mut key = 0;
            pressed.VirtualKey(&mut key)?;
            let with_both = GetKeyState(VK_CONTROL.0.into()) < 0 && GetKeyState(VK_SHIFT.0.into()) < 0;
            if !is_for_developers(key, with_both) && let Ok(pressed) = pressed.cast::<ICoreWebView2AcceleratorKeyPressedEventArgs2>() {
                pressed.SetIsBrowserAcceleratorKeyEnabled(false)?;
            }
            Ok(())
        }));
        let _ = webview.controller().add_AcceleratorKeyPressed(&handler, &mut 0);
    });
}

/// F12, and I, J and C together with Ctrl and Shift.
fn is_for_developers(key: u32, with_both: bool) -> bool {
    key == 0x7B || with_both && [b'I', b'J', b'C'].iter().any(|letter| u32::from(*letter) == key)
}

/// Hiding the window alone leaves WebView2 drawing the page, so tell it to stop and to use less memory.
fn set_background(window: &WebviewWindow, background: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
        ICoreWebView2_19,
    };
    use windows::core::Interface;
    let _ = window.with_webview(move |webview| unsafe {
        let controller = webview.controller();
        let _ = controller.SetIsVisible(!background);
        let _ = controller
            .CoreWebView2()
            .and_then(|core| core.cast::<ICoreWebView2_19>())
            .and_then(|core| {
                core.SetMemoryUsageTargetLevel(if background {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                })
            });
    });
}

fn hide(window: &WebviewWindow) {
    let _ = window.hide();
    for side in sides(window.app_handle()) {
        let _ = side.hide();
        set_background(&side, true);
    }
    set_background(window, true);
    strip::show();
}

/// Forgets every login on this PC and starts the page again. The settings stay.
fn sign_out(window: &WebviewWindow) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_2;
    use windows::core::Interface;
    let _ = window.with_webview(|webview| unsafe {
        let Ok(core) = webview.controller().CoreWebView2() else { return };
        let cookies = core.cast::<ICoreWebView2_2>().and_then(|core| core.CookieManager());
        if cookies.and_then(|cookies| cookies.DeleteAllCookies()).is_ok() {
            let _ = core.Reload();
        }
    });
}

/// Blurs what is behind the window. Windows then cuts the corners, and has only one small size for them: clipping
/// the window to a rounder shape doesn't clip the blur, and brings out an old title bar.
fn set_glass(window: &WebviewWindow, on: bool, dark: bool) {
    use windows::Win32::Graphics::Dwm::{
        DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DWMWCP_ROUND, DwmSetWindowAttribute,
    };
    let corners = if on { DWMWCP_ROUND } else { DWMWCP_DONOTROUND };
    let size = size_of_val(&corners) as u32;
    let Ok(handle) = window.hwnd() else { return };
    let _ = unsafe { DwmSetWindowAttribute(handle, DWMWA_WINDOW_CORNER_PREFERENCE, (&raw const corners).cast(), size) };
    let _ = window.set_theme(Some(if dark { Theme::Dark } else { Theme::Light })); // the blur is tinted to match
    let _ = window.set_effects(on.then(|| EffectsBuilder::new().effect(Effect::Acrylic).build()));
    if on {
        clip(window, Look { round: false, size: SIZE, ..LOOK.get() }, (0, 0)); // there is no blur for a circle
    }
    // The blur starts when the frame becomes active, which it may be already.
    for active in [0, 1] {
        unsafe { DefWindowProcW(handle, WM_NCACTIVATE, WPARAM(active), frame_paint(handle)) };
    }
}

/// Whether Windows would paint an old title bar, which it does while the window is a circle, and after that until it is shown again.
fn has_old_frame(window: HWND) -> bool {
    use windows::Win32::Graphics::Dwm::{DWMWA_NCRENDERING_ENABLED, DwmGetWindowAttribute};
    use windows::core::BOOL;
    let mut modern = BOOL(1);
    let _ = unsafe { DwmGetWindowAttribute(window, DWMWA_NCRENDERING_ENABLED, (&raw mut modern).cast(), size_of::<BOOL>() as u32) };
    !modern.as_bool()
}

/// What goes with WM_NCACTIVATE: -1 stands for no painting. Only when needed, because otherwise the blur may not start.
fn frame_paint(window: HWND) -> LPARAM {
    LPARAM(if has_old_frame(window) { -1 } else { 0 })
}

const SCREENS_CHANGED: usize = 0x59_54_4D; // a timer, with a number that nobody else uses
const RESIZING: usize = 0x59_54_4E;
const DRAGGING: usize = 0x59_54_4F;
const ZOOMING: usize = 0x59_54_50;

/// Sees the window's messages first.
unsafe extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM, _: usize, _: usize) -> LRESULT {
    let l = if message == WM_NCACTIVATE { frame_paint(window) } else { l };
    let w = match message {
        // Windows stops the blur when the window loses the focus, unless its frame is drawn as active.
        WM_NCACTIVATE => WPARAM(1),
        WM_NCPAINT if has_old_frame(window) => return LRESULT(0),
        // Tauri gives the window its hidden title bar again whenever it shows it.
        WM_STYLECHANGING if ROUND.get() && w.0 as i32 == GWL_STYLE.0 => {
            unsafe { (*(l.0 as *mut STYLESTRUCT)).styleNew &= !WS_CAPTION.0 };
            w
        }
        // The Alt key opens the window's menu. There is none to see, but the page freezes until another key is pressed.
        WM_SYSCOMMAND if w.0 as u32 & 0xFFF0 == SC_KEYMENU => return LRESULT(0),
        WM_HOTKEY => {
            // First of all: Windows only allows it until the next key or mouse move goes to another program.
            if !unsafe { IsWindowVisible(window) }.as_bool() {
                let _ = unsafe { SetForegroundWindow(window) };
            }
            APP.with(|app| if let Some(app) = app.get() { with_main(app, toggle) });
            return LRESULT(0);
        }
        // Windows needs a moment to put the taskbars in place.
        WM_DISPLAYCHANGE => {
            unsafe { SetTimer(Some(window), SCREENS_CHANGED, 1500, None) };
            w
        }
        WM_TIMER if w.0 == SCREENS_CHANGED => {
            let _ = unsafe { KillTimer(Some(window), SCREENS_CHANGED) };
            APP.with(|app| if let Some(app) = app.get() { with_main(app, |window| {
                if !window.is_visible().unwrap_or(true) {
                    strip::show();
                } else if !LOOK.get().detached || !is_on_screen(window) {
                    anchor(window);
                }
            }) });
            return LRESULT(0);
        }
        WM_TIMER if w.0 == RESIZING => {
            APP.with(|app| if let Some(app) = app.get() { with_main(app, pull) });
            return LRESULT(0);
        }
        WM_TIMER if w.0 == DRAGGING => {
            APP.with(|app| if let Some(app) = app.get() { with_main(app, follow) });
            return LRESULT(0);
        }
        WM_TIMER if w.0 == ZOOMING => {
            APP.with(|app| if let Some(app) = app.get() { with_main(app, zoom_again) });
            return LRESULT(0);
        }
        _ => w,
    };
    let result = unsafe { DefSubclassProc(window, message, w, l) };
    // The window has its new size by now, and a circle has to be cut again.
    if message == WM_DPICHANGED && ROUND.get() {
        APP.with(|app| if let Some(app) = app.get() { with_main(app, |window| if let Ok(size) = window.outer_size() {
            clip(window, LOOK.get(), (size.width as i32, size.height as i32));
        }) });
    }
    if message == WM_EXITSIZEMOVE {
        APP.with(|app| if let Some(app) = app.get() { with_main(app, settle) });
    }
    result
}

/// Reads "modifiers,key": the sum of 1 for Alt, 2 for Ctrl and 4 for Shift, and Windows' number of the key.
fn read_hotkey(keys: &str) -> Option<(HOT_KEY_MODIFIERS, u32)> {
    let (modifiers, key) = keys.split_once(',')?;
    let (modifiers, key) = (modifiers.parse().ok()?, key.parse().ok()?);
    (modifiers < 8 && (1..255).contains(&key)).then_some((HOT_KEY_MODIFIERS(modifiers), key))
}

/// The keys that show and hide the panel from anywhere, or empty for none.
fn set_hotkey(window: &WebviewWindow, keys: &str) {
    let Ok(handle) = window.hwnd() else { return };
    let _ = unsafe { UnregisterHotKey(Some(handle), 1) };
    let Some((modifiers, key)) = read_hotkey(keys) else { return };
    if unsafe { RegisterHotKey(Some(handle), 1, modifiers | MOD_NOREPEAT, key) }.is_err() {
        let _ = window.eval("panel.hotkeyTaken()");
    }
}

/// `wanted` is "1" or "0" to change it, or empty to only tell the page how it is now.
fn set_startup(app: &AppHandle, wanted: &str) {
    let name = app.config().product_name.as_deref().unwrap_or(NAME);
    if !wanted.is_empty() {
        startup::set(name, wanted == "1");
    }
    run(app, &format!("panel.startup({})", startup::is_on(name)));
}

// Where GitHub has the installers, below the tag of each release.
const RELEASES: &str = "https://github.com/MatPicolli/ytmusic-desktop-app/releases/download";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Digits, dots and dashes only, as in 0.8.6-2, because it becomes part of an address and of a file name.
fn installer_name(version: &str) -> Option<String> {
    let is_version = !version.is_empty() && version.bytes().all(|byte| byte.is_ascii_digit() || matches!(byte, b'.' | b'-'));
    is_version.then(|| format!("YTM.Tray_{version}_x64-setup.exe"))
}

/// The address of an installer and its file name, from "version,tag". The tag is the one of the release that it is attached to.
fn read_update(wanted: &str) -> Option<(String, String)> {
    let (version, tag) = wanted.split_once(',')?;
    let is_tag = tag.bytes().any(|byte| byte.is_ascii_digit()) && tag.bytes().all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-' | b'_'));
    let name = installer_name(version).filter(|_| is_tag)?;
    Some((format!("{RELEASES}/{tag}/{name}"), name))
}

/// Windows' own curl, so the app needs no network code. It checks the certificates.
fn curl() -> Command {
    let mut curl = Command::new(format!("{}\\System32\\curl.exe", std::env::var("SystemRoot").unwrap_or("C:\\Windows".into())));
    curl.args(["--disable", "--silent"]).creation_flags(CREATE_NO_WINDOW); // without the user's own settings for it
    curl
}

/// Downloads the installer of a newer version and runs it. It closes this app, replaces it and opens the new one.
fn update(app: &AppHandle, wanted: &str) {
    let Some((address, name)) = read_update(wanted) else { return run(app, "panel.updateFailed()") };
    let app = app.clone();
    std::thread::spawn(move || {
        let file = std::env::temp_dir().join(&name);
        let loaded = curl()
            .args(["--fail", "--location", "--proto", "=https", "--max-time", "300", "--output"])
            .arg(&file)
            .arg(address)
            .status()
            .is_ok_and(|status| status.success());
        // Tauri's update mode: only a progress bar, and it opens the app at the end.
        if !loaded || Command::new(&file).args(["/P", "/UPDATE", "/R"]).spawn().is_err() {
            run(&app, "panel.updateFailed()");
        }
    });
}

/// The value with this name in "ytmtray:what,?name=value".
fn value(url: &Url, name: &str) -> String {
    url.query_pairs().find(|(key, _)| key == name).map(|(_, value)| value.into_owned()).unwrap_or_default()
}

/// Tunes in to a radio station, from the values "id" and "url".
fn tune(app: &AppHandle, url: &Url) {
    let Ok(id) = value(url, "id").parse() else { return };
    let app = app.clone();
    tuner::tune(id, &value(url, "url"), Box::new(move |script| run(&app, script)));
}

/// Starts with "on" as 1 to record the station, which has the value "name", or stops.
fn record(app: &AppHandle, url: &Url) {
    if value(url, "on") != "1" {
        tuner::finish();
    } else if let Some(folder) = recordings(app) {
        tuner::record(folder, value(url, "name"));
    }
}

/// Where recordings go.
fn recordings(app: &AppHandle) -> Option<std::path::PathBuf> {
    Some(app.path().audio_dir().ok()?.join("YTM Tray"))
}

/// How the page wants the window.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Look {
    size: (f64, f64),
    /// Whether the window is a circle.
    round: bool,
    /// Whether it stays where the user puts it, instead of in a corner.
    detached: bool,
    corner: Corner,
    /// The number of the monitor, or 0 for the main one.
    screen: u32,
    zoom: f64,
}

/// The shape is 1 for the compact player, 2 for the one with an ad, 3 for a square one, 4 for a circle, 5 for the bar, 6 for
/// the one that stands and 7 for the whole screen.
fn size_of_shape(shape: i32) -> (f64, f64) {
    match shape {
        1 => COMPACT_SIZE,
        2 => AD_SIZE,
        3 | 4 => EVEN_SIZE,
        5 => BAR_SIZE,
        6 => STANDING_SIZE,
        7 => FULL_SIZE,
        _ => SIZE,
    }
}

impl Look {
    /// The size of the bar, if the window is one.
    fn bar(&self) -> Option<(f64, f64)> {
        match self.size {
            BAR_SIZE => Some(BAR),
            STANDING_SIZE => Some(STANDING_BAR),
            _ => None,
        }
    }

    /// Which of the places that the page keeps is the one of this window: 0 for the full player, 1 for the compact one, 2 for the bar.
    fn kind(&self) -> u8 {
        if self.bar().is_some() { 2 } else { u8::from(self.size != SIZE) }
    }

    /// How much the page is enlarged on this screen. Of a bar, only what can be seen of it needs room there.
    fn zoom_on(&self, screen: &Screen) -> f64 {
        const LEAST: (f64, f64) = (900.0, 560.0); // that the page needs on the whole screen
        if self.size == FULL_SIZE {
            return screen.zoom(self.zoom * screen.whole(), LEAST);
        }
        screen.zoom(self.zoom, self.bar().unwrap_or(self.size))
    }

    /// Width and height of the window on this screen.
    fn fit_on(&self, screen: &Screen) -> (i32, i32) {
        if self.bar().is_none() {
            return screen.fit(self.size, self.zoom);
        }
        let scale = screen.scale * self.zoom_on(screen);
        ((self.size.0 * scale).round() as i32, (self.size.1 * scale).round() as i32)
    }

    /// Where in its window the bar is, and its size, when the window measures this much.
    fn bar_in(&self, (width, height): (i32, i32)) -> Option<((i32, i32), (i32, i32))> {
        let bar = self.bar()?;
        let size = ((f64::from(width) * bar.0 / self.size.0).round() as i32, (f64::from(height) * bar.1 / self.size.1).round() as i32);
        Some((((width - size.0) / 2, (height - size.1) / 2), size))
    }
}

/// Where a detached window was, and the shape and zoom it had there.
type Place = ((i32, i32), (i32, i32));

/// Reads "shape,detached,corner,screen,zoom" and maybe ",x,y,shape,zoom", the `Place`. The zoom is in percent.
fn read_look(numbers: &str) -> Option<(Look, Option<Place>)> {
    let numbers: Vec<i32> = numbers.split(',').map_while(|number| number.parse().ok()).collect();
    let [shape, detached, corner, screen, zoom, ref place @ ..] = numbers[..] else { return None };
    let look = Look {
        size: size_of_shape(shape),
        round: shape == 4,
        detached: detached == 1,
        corner: corner as Corner & (LEFT | TOP),
        screen: screen.try_into().unwrap_or(0),
        zoom: f64::from(zoom.clamp(50, 300)) / 100.0,
    };
    Some((look, if let [x, y, shape, zoom] = *place { Some(((x, y), (shape, zoom))) } else { None }))
}

fn screen_of(monitor: &Monitor) -> Screen {
    let area = monitor.work_area();
    Screen {
        number: place::number(monitor.name().map_or("", |name| name)),
        x: area.position.x,
        y: area.position.y,
        width: area.size.width as i32,
        height: area.size.height as i32,
        scale: monitor.scale_factor(),
    }
}

fn main_screen(window: &WebviewWindow) -> Option<Screen> {
    window.primary_monitor().ok().flatten().as_ref().map(screen_of)
}

/// The monitor that the user chose, or the main one while that isn't connected.
fn home(window: &WebviewWindow) -> Option<Screen> {
    let chosen = LOOK.get().screen;
    let all = window.available_monitors().unwrap_or_default();
    all.iter().map(screen_of).find(|screen| screen.number == chosen).or_else(|| main_screen(window))
}

/// Puts the window at a place, in the size for that monitor.
fn put(window: &WebviewWindow, screen: Screen, (x, y): (i32, i32)) {
    GLIDE.fetch_add(1, Relaxed); // or it would go on from where it was
    let look = LOOK.get();
    let (width, height) = look.fit_on(&screen);
    // Move first, and all of it twice: when another monitor has another scale, Windows resizes the window and may shift it.
    for _ in 0..2 {
        let _ = window.set_position(PhysicalPosition::new(x, y));
        let _ = window.set_size(PhysicalSize::new(width, height));
    }
    let _ = window.set_position(PhysicalPosition::new(x, y));
    zoom_to(window, look.zoom_on(&screen));
    clip(window, look, (width, height));
}

/// WebView2 may lose the zoom, and not notice, when the window changes while the page asks for the next thing: each question is the
/// start of a navigation for it. So it is set again a few times, also if it is the same as before. That changes nothing if it is there.
fn zoom_to(window: &WebviewWindow, zoom: f64) {
    if ZOOM.replace(zoom) != zoom {
        let _ = window.set_zoom(zoom);
    }
    ZOOM_AGAIN.set(5);
    let _ = window.hwnd().map(|handle| unsafe { SetTimer(Some(handle), ZOOMING, 60, None) });
}

fn zoom_again(window: &WebviewWindow) {
    let left = ZOOM_AGAIN.get().saturating_sub(1);
    ZOOM_AGAIN.set(left);
    let _ = window.set_zoom(ZOOM.get());
    if left == 0 {
        let _ = window.hwnd().map(|handle| unsafe { KillTimer(Some(handle), ZOOMING) });
    }
}

/// Lets the window fill the monitor that most of it is on, also where the taskbar is.
fn fill(window: &WebviewWindow) {
    GLIDE.fetch_add(1, Relaxed);
    let middle = |window: &WebviewWindow| Some(middle_of(window.outer_position().ok()?, window.outer_size().ok()?));
    let monitor = middle(window).and_then(|(x, y)| window.monitor_from_point(x.into(), y.into()).ok()?);
    let Some(monitor) = monitor.or_else(|| window.primary_monitor().ok()?) else { return };
    for _ in 0..2 {
        let _ = window.set_position(*monitor.position());
        let _ = window.set_size(*monitor.size());
    }
    let _ = window.set_position(*monitor.position());
    let look = LOOK.get();
    zoom_to(window, look.zoom_on(&screen_of(&monitor)));
    clip(window, look, (0, 0));
}

fn middle_of(at: PhysicalPosition<i32>, size: PhysicalSize<u32>) -> (i32, i32) {
    (at.x + size.width as i32 / 2, at.y + size.height as i32 / 2)
}

/// Reads "x,y,width,height,corner;...": the parts of the bar's window that can be seen now, in the page's pixels.
fn read_cuts(numbers: &str) -> Vec<[f64; 5]> {
    numbers.split(';').take(12).filter_map(|part| {
        let part: Vec<f64> = part.split(',').map_while(|number| number.parse().ok().filter(|number: &f64| number.abs() < 1e4)).collect();
        part.try_into().ok()
    }).collect()
}

/// Shows only these parts of the bar's window. Clicks anywhere else go to what is behind it.
fn set_cuts(window: &WebviewWindow, cuts: &str) {
    CUTS.replace(read_cuts(cuts));
    let look = LOOK.get();
    if let Ok(size) = window.outer_size() && look.bar().is_some() {
        clip(window, look, (size.width as i32, size.height as i32));
    }
}

/// The parts of the bar's window as one region, each a pixel larger than what the page draws.
fn bar_region(look: Look, size: (i32, i32)) -> HRGN {
    let scale = f64::from(size.0) / look.size.0;
    let ((x, y), (width, height)) = look.bar_in(size).unwrap_or_default();
    let corner = width.min(height);
    unsafe {
        let all = CreateRoundRectRgn(x - 1, y - 1, x + width + 2, y + height + 2, corner, corner);
        CUTS.with_borrow(|cuts| for cut in cuts {
            let [x, y, width, height, corner] = cut.map(|length| (length * scale).round() as i32);
            let part = CreateRoundRectRgn(x - 1, y - 1, x + width + 2, y + height + 2, corner * 2, corner * 2);
            CombineRgn(Some(all), Some(all), Some(part), RGN_OR);
            let _ = DeleteObject(part.into());
        });
        all
    }
}

/// Cuts the window to a circle or to the bar, so that clicks beside it go to what is there. The page draws the smooth edge itself, a pixel further in.
fn clip(window: &WebviewWindow, look: Look, (width, height): (i32, i32)) {
    let round = look.round || look.bar().is_some();
    if !ROUND.replace(round) && !round {
        return;
    }
    let Ok(handle) = window.hwnd() else { return };
    unsafe {
        if round {
            // Takes the hidden title bar away, see WM_STYLECHANGING. With it, Windows would paint an old one, and undo the circle when the
            // window is shown again.
            SetWindowLongW(handle, GWL_STYLE, GetWindowLongW(handle, GWL_STYLE));
        }
        // Windows owns the region afterwards.
        let region = || if look.round { CreateEllipticRgn(-1, -1, width + 2, height + 2) } else { bar_region(look, (width, height)) };
        SetWindowRgn(handle, round.then(region), true);
    }
}

/// Puts the window into its corner. Done on every show, unless detached, because the screen may have changed.
fn anchor(window: &WebviewWindow) {
    let (Some(screen), look) = (home(window), LOOK.get()) else { return };
    if look.size == FULL_SIZE {
        return fill(window);
    }
    let size = look.fit_on(&screen);
    let Some((within, bar)) = look.bar_in(size) else { return put(window, screen, screen.spot(look.corner, size)) };
    // A bar is in the middle of the edge that it is on.
    let (mut x, mut y) = screen.spot(look.corner, bar);
    if bar.0 > bar.1 { x = screen.x + (screen.width - bar.0) / 2 } else { y = screen.y + (screen.height - bar.1) / 2 }
    let ((x, y), _) = screen.dock((x, y), bar);
    put(window, screen, (x - within.0, y - within.1));
}

/// Lets the window swing into its corner from where it is.
fn glide(window: &WebviewWindow) {
    let (Some(screen), look) = (home(window), LOOK.get()) else { return };
    if look.size == FULL_SIZE || look.bar().is_some() {
        return anchor(window);
    }
    swing(window, screen, screen.spot(look.corner, look.fit_on(&screen)), anchor);
}

/// Lets the window swing to a place from where it is, like on a rubber band, and calls `arrived` there.
fn swing(window: &WebviewWindow, screen: Screen, to: (i32, i32), arrived: impl FnOnce(&WebviewWindow) + Send + 'static) {
    use windows::Win32::Graphics::Dwm::DwmFlush;
    let (Ok(from), Ok(handle)) = (window.outer_position(), window.hwnd()) else { return };
    if !window.is_visible().unwrap_or(false) || !strip::animated() {
        return arrived(window);
    }
    let turn = GLIDE.fetch_add(1, Relaxed) + 1;
    let (app, handle) = (window.app_handle().clone(), handle.0 as isize);
    let away = (f64::from(from.x - to.0), f64::from(from.y - to.1));
    std::thread::spawn(move || {
        let start = Instant::now();
        while let Some(left) = place::swing(away.0.hypot(away.1), 10.0 * screen.scale, start.elapsed().as_secs_f64()) {
            if GLIDE.load(Relaxed) != turn {
                return; // the user took it again, or it goes somewhere else
            }
            let left = left / away.0.hypot(away.1);
            let (x, y) = (to.0 + (away.0 * left).round() as i32, to.1 + (away.1 * left).round() as i32);
            let how = SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS;
            let _ = unsafe { SetWindowPos(HWND(handle as _), None, x, y, 0, 0, how) };
            // Waits for the next picture of the screen.
            if unsafe { DwmFlush() }.is_err() {
                std::thread::sleep(Duration::from_millis(15));
            }
        }
        let main = app.clone();
        let _ = app.run_on_main_thread(move || {
            if GLIDE.load(Relaxed) == turn {
                with_main(&main, arrived);
            }
        });
    });
}

/// The window follows the mouse while the user holds the bar. Windows' own way, `start_dragging`, would push the window down at the
/// top of the screen, because of the part that can't be seen.
fn follow(window: &WebviewWindow) {
    let held = HELD.get();
    let down = is_button_down();
    if held.is_none() || !down {
        HELD.set(None);
        let _ = window.hwnd().map(|handle| unsafe { KillTimer(Some(handle), DRAGGING) });
    }
    let (Some((from, place, calm)), Ok(handle)) = (held, window.hwnd()) else { return };
    if let Some(mouse) = mouse() {
        let (x, y) = (place.0 + mouse.0 - from.0, place.1 + mouse.1 - from.1);
        let _ = unsafe { SetWindowPos(handle, None, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE) };
    }
    if !down {
        rest(window, calm);
    }
}

/// The user let go of the bar. Near the top or the bottom of the screen it sticks to that, and it never stays outside.
fn rest(window: &WebviewWindow, calm: bool) {
    let (Ok(at), Ok(size), look) = (window.outer_position(), window.outer_size(), LOOK.get()) else { return };
    let (x, y) = middle_of(at, size);
    let nearest = || window.current_monitor().ok().flatten().as_ref().map(screen_of);
    let Some(screen) = on_screen(window, x, y).or_else(nearest).or_else(|| main_screen(window)) else { return };
    let size = look.fit_on(&screen); // another monitor may have another scale
    let Some((within, bar)) = look.bar_in(size) else { return };
    let (to, edges) = screen.dock((x - bar.0 / 2, y - bar.1 / 2), bar);
    let _ = window.eval(format!("panel.landed({edges})"));
    let to = (to.0 - within.0, to.1 - within.1);
    if calm {
        return put(window, screen, to);
    }
    swing(window, screen, to, move |window| put(window, screen, to));
}

/// Whether enough of the window to take hold of it is on a screen.
fn is_on_screen(window: &WebviewWindow) -> bool {
    let (Ok(at), Ok(size)) = (window.outer_position(), window.outer_size()) else { return false };
    if LOOK.get().bar().is_some() {
        let (x, y) = middle_of(at, size);
        return on_screen(window, x, y).is_some();
    }
    screen_at(window, (at.x, at.y)).is_some()
}

/// The user let go of the window. Far enough from its corner it gets another one, also on another monitor.
fn settle(window: &WebviewWindow) {
    let mut look = LOOK.get();
    let (Some(home), Ok(at), Ok(size)) = (home(window), window.outer_position(), window.outer_size()) else { return };
    let at = (at.x, at.y);
    if look.size == FULL_SIZE || look.bar().is_some() {
        return;
    }
    if look.detached {
        // Another monitor may have room for less or for more of it.
        if let Some(screen) = screen_at(window, at) && (screen.fit(look.size, look.zoom) != (size.width as i32, size.height as i32) || screen.zoom(look.zoom, look.size) != ZOOM.get()) {
            put(window, screen, screen.keep(at, screen.fit(look.size, look.zoom)));
        }
        return;
    }
    let (x, y) = (at.0 + size.width as i32 / 2, at.1 + size.height as i32 / 2);
    match on_screen(window, x, y).filter(|screen| screen.number != home.number) {
        Some(other) => {
            look.corner = other.closest(x, y);
            look.screen = if main_screen(window).is_some_and(|main| main.number == other.number) { 0 } else { other.number };
        }
        None => look.corner = home.dropped(look.corner, home.fit(look.size, look.zoom), at),
    }
    if LOOK.replace(look) != look {
        let _ = window.eval(format!("panel.anchored({}, {})", look.corner, look.screen));
    }
    glide(window);
}

/// The monitor with this point, also where its taskbar is.
fn on_screen(window: &WebviewWindow, x: i32, y: i32) -> Option<Screen> {
    window.monitor_from_point(x.into(), y.into()).ok().flatten().as_ref().map(screen_of)
}

/// The monitor that has the bar which the window is dragged by, with the window at this place.
fn screen_at(window: &WebviewWindow, place: (i32, i32)) -> Option<Screen> {
    let width = window.outer_size().map_or(0, |size| size.width as i32);
    screen_under(window, place, width)
}

fn screen_under(window: &WebviewWindow, (x, y): (i32, i32), width: i32) -> Option<Screen> {
    on_screen(window, x + width / 2, y + 20)
}

/// Whether the window needs more room than it had with this shape and zoom, in either direction.
fn outgrew((shape, zoom): (i32, i32), look: Look) -> bool {
    let (width, height) = size_of_shape(shape);
    let zoom = f64::from(zoom) / 100.0;
    width * zoom < look.size.0 * look.zoom || height * zoom < look.size.1 * look.zoom
}

/// See `read_look`.
fn arrange(window: &WebviewWindow, look: &str) {
    let Some((look, place)) = read_look(look) else { return };
    GRIP.set(None); // it has other plans
    let old = LOOK.replace(look);
    let released = !look.detached && Look { detached: true, ..look } == old;
    if released {
        return glide(window); // from the pin
    }
    if look.size == FULL_SIZE {
        return fill(window);
    }
    if look.bar().is_some() {
        return arrange_bar(window, place, old);
    }
    // With the width it is about to have, not the one it still has.
    if look.detached && let Some((place, last)) = place && let Some(screen) = screen_under(window, place, (look.size.0 * look.zoom) as i32) {
        // Bigger than when it was put there, so all of it has to stay on the screen.
        return put(window, screen, if outgrew(last, look) { screen.keep(place, screen.fit(look.size, look.zoom)) } else { place });
    }
    if (Look { detached: false, ..look }) != old {
        anchor(window);
    }
    if look.detached && let Ok(place) = window.outer_position() {
        let _ = window.eval(format!("panel.moved({}, {}, {})", place.x, place.y, look.kind())); // it was pinned where it is
    }
}

/// Puts the bar where it was, or around its old middle if it was only turned, or else in the middle of an edge.
fn arrange_bar(window: &WebviewWindow, place: Option<Place>, old: Look) {
    let look = LOOK.get();
    let (Some(home), Ok(at), Ok(size)) = (home(window), window.outer_position(), window.outer_size()) else { return };
    let middle = match place {
        // It may have got another shape or zoom since it was there.
        Some((place, (shape, zoom))) => {
            let size = Look { size: size_of_shape(shape), zoom: f64::from(zoom.clamp(50, 300)) / 100.0, ..look }.fit_on(&home);
            Some((place.0 + size.0 / 2, place.1 + size.1 / 2))
        }
        None => old.bar().map(|_| middle_of(at, size)),
    };
    let found = middle.and_then(|(x, y)| Some((on_screen(window, x, y)?, x, y)));
    let Some((screen, x, y)) = found else { return anchor(window) };
    let size = look.fit_on(&screen);
    let Some((within, bar)) = look.bar_in(size) else { return };
    let (x, y) = screen.keep((x - bar.0 / 2, y - bar.1 / 2), bar);
    put(window, screen, (x - within.0, y - within.1));
}

/// Tells the page which monitors there are: the number, the size, and whether it is the main one.
fn tell_screens(window: &WebviewWindow) {
    let main = main_screen(window).map(|screen| screen.number);
    let all = window.available_monitors().unwrap_or_default();
    let all: Vec<_> = all.iter().map(|monitor| {
        let (number, size) = (screen_of(monitor).number, monitor.size());
        format!("[{number}, {}, {}, {}]", size.width, size.height, main == Some(number))
    }).collect();
    let _ = window.eval(format!("panel.screens([{}])", all.join(", ")));
}

/// The right one too: some people swap them.
fn is_button_down() -> bool {
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON};
    [VK_LBUTTON, VK_RBUTTON].iter().any(|key| unsafe { GetAsyncKeyState(key.0.into()) } < 0)
}

/// `calm` is "1" if the bar shouldn't swing when it is let go.
fn drag(window: &WebviewWindow, calm: &str) {
    // Only while a button is still down, or the window would stick to the mouse.
    if is_button_down() {
        GLIDE.fetch_add(1, Relaxed); // it may still be on its way
        if LOOK.get().bar().is_some() {
            if let (Some(mouse), Ok(at), Ok(handle)) = (mouse(), window.outer_position(), window.hwnd()) {
                HELD.set(Some((mouse, (at.x, at.y), calm == "1")));
                unsafe { SetTimer(Some(handle), DRAGGING, USER_TIMER_MINIMUM, None) };
            }
            return;
        }
        let _ = window.start_dragging();
    }
}

fn mouse() -> Option<(i32, i32)> {
    let mut point = Default::default();
    unsafe { GetCursorPos(&mut point) }.ok()?;
    Some((point.x, point.y))
}

/// The user took the window by an edge or a corner. `edges` is the sum of 1 for the left one, 2 right, 4 top and 8 bottom.
fn resize(window: &WebviewWindow, edges: &str) {
    let (Ok(edges), Some(mouse), Ok(at), Ok(size), Ok(handle)) = (edges.parse(), mouse(), window.outer_position(), window.outer_size(), window.hwnd()) else { return };
    let (look, at) = (LOOK.get(), (at.x, at.y));
    let (screen, corner) = if look.detached {
        // Most of it may be off the screen, where no monitor is.
        let nearest = || window.current_monitor().ok().flatten().as_ref().map(screen_of);
        (screen_at(window, at).or_else(nearest), LEFT | TOP)
    } else {
        (home(window), look.corner)
    };
    let grip = Grip::new(edges, mouse, at, (size.width as i32, size.height as i32), ZOOM.get(), corner);
    if let (Some(grip), Some(screen)) = (grip, screen) {
        GLIDE.fetch_add(1, Relaxed);
        GRIP.set(Some((grip, screen)));
        unsafe { SetTimer(Some(handle), RESIZING, USER_TIMER_MINIMUM, None) };
    }
}

/// Follows the mouse with the size of the window, until the button is let go.
fn pull(window: &WebviewWindow) {
    let (held, mut look) = (GRIP.get(), LOOK.get());
    let down = is_button_down();
    if held.is_none() || !down {
        GRIP.set(None);
        let _ = window.hwnd().map(|handle| unsafe { KillTimer(Some(handle), RESIZING) });
    }
    let Some((grip, screen)) = held else { return };
    let mut zoom = mouse().map_or(ZOOM.get(), |mouse| grip.zoom(mouse, &screen, look.size)); // none while Windows is locked
    // The page keeps it in percent. It is another one than in LOOK while the screen has no room for that, and then a click changes nothing.
    if !down && look.zoom == ZOOM.get() {
        zoom = (zoom * 100.0).round() / 100.0;
    }
    if zoom != ZOOM.get() {
        look.zoom = zoom;
        LOOK.set(look);
        stretch(window, screen.resized(grip, look.size, zoom), zoom);
    }
    if !down {
        let _ = window.eval(format!("panel.resized({})", (look.zoom * 100.0).round()));
        if !look.detached {
            glide(window);
        }
    }
}

/// Changes place, size and zoom in one step, so that nothing flickers.
fn stretch(window: &WebviewWindow, ((x, y), (width, height)): ((i32, i32), (i32, i32)), zoom: f64) {
    let Ok(handle) = window.hwnd() else { return };
    let bounds = RECT { right: width, bottom: height, ..Default::default() };
    let _ = window.with_webview(move |webview| _ = unsafe { webview.controller().SetBoundsAndZoomFactor(bounds, zoom) });
    ZOOM.set(zoom);
    let _ = unsafe { SetWindowPos(handle, None, x, y, width, height, SWP_NOZORDER | SWP_NOACTIVATE) };
    clip(window, LOOK.get(), (width, height));
}

/// Opens the panel for something the user didn't do, without taking the focus from what they are working on.
fn peek(window: &WebviewWindow) {
    use windows::Win32::UI::Shell::{QUNS_ACCEPTS_NOTIFICATIONS, SHQueryUserNotificationState};
    // Not over a full-screen app. The strip isn't there then either, but some taskbars never have one, so ask Windows too.
    let free = || unsafe { SHQueryUserNotificationState() }.is_ok_and(|state| state == QUNS_ACCEPTS_NOTIFICATIONS);
    if !window.is_visible().unwrap_or(true) && (strip::is_visible() || free()) {
        let _ = window.set_focusable(false);
        reveal(window);
        let _ = window.set_focusable(true);
        let _ = window.eval("panel.peeked()");
    }
}

fn show(window: &WebviewWindow) {
    reveal(window);
    let _ = window.set_focus();
    // The page too: it doesn't take the focus if the window already had it while hidden.
    let _ = AsRef::<tauri::Webview>::as_ref(window).set_focus();
}

fn reveal(window: &WebviewWindow) {
    strip::hide();
    if !LOOK.get().detached || !is_on_screen(window) {
        anchor(window);
    }
    set_background(window, false);
    for side in sides(window.app_handle()) {
        set_background(&side, false);
        let _ = side.show();
    }
    let _ = window.show();
    let _ = window.unminimize();
}

fn with_main(app: &AppHandle, action: impl FnOnce(&WebviewWindow)) {
    if let Some(window) = app.get_webview_window("main") {
        action(&window);
    }
}

// ---------- windows beside the player ----------

// The page opens them with window.open("about:blank?name=...&key=...") and moves a part of itself there. They belong to the same page, so
// they need no browser of their own.
const BESIDE: &str = "beside-";

fn sides(app: &AppHandle) -> Vec<WebviewWindow> {
    app.webview_windows().into_iter().filter(|(label, _)| label.starts_with(BESIDE)).map(|(_, window)| window).collect()
}

/// Its label, if the page may have a window with this name.
fn side_label(name: &str) -> Option<String> {
    let fits = (1..=20).contains(&name.len()) && name.bytes().all(|byte| byte.is_ascii_lowercase());
    fits.then(|| format!("{BESIDE}{name}"))
}

fn with_side(app: &AppHandle, name: &str, action: impl FnOnce(&WebviewWindow)) {
    if let Some(window) = side_label(name).and_then(|label| app.get_webview_window(&label)) {
        action(&window);
    }
}

/// Reads "x,y,width,height,is as large as the screen": where such a window was.
fn read_side_place(numbers: &str) -> Option<((i32, i32), (i32, i32), bool)> {
    let numbers: Vec<i32> = numbers.split(',').map_while(|number| number.parse().ok()).collect();
    let [x, y, width, height, maximized] = numbers[..] else { return None };
    ((200..20_000).contains(&width) && (150..20_000).contains(&height)).then_some(((x, y), (width, height), maximized == 1))
}

/// WebView2's own question about files never shows up in these windows, and the page would wait forever. So the page asks, and
/// only from that question until its answer this lets it. Everything else stays as it is.
fn may(kind: PermissionKind) -> PermissionResponse {
    match kind {
        PermissionKind::FileSystemAccess if MAY_READ.load(Relaxed) => PermissionResponse::Allow,
        _ => PermissionResponse::Default,
    }
}

fn open_side(app: &AppHandle, url: &Url, features: NewWindowFeatures) -> Option<WebviewWindow> {
    let label = side_label(&value(url, "name"))?;
    let number = |name, otherwise: f64| value(url, name).parse().ok().filter(|number: &f64| (100.0..4000.0).contains(number)).unwrap_or(otherwise);
    let (width, height) = (number("width", 900.0), number("height", 700.0));
    let mut builder = WebviewWindowBuilder::new(app, label, WebviewUrl::External("about:blank".parse().ok()?))
        .window_features(features)
        .title(value(url, "title"))
        .inner_size(width, height)
        .min_inner_size(width.min(300.0), height.min(240.0))
        .visible(false) // until the page has put something into it
        .disable_drag_drop_handler()
        .on_permission_request(|_, kind| may(kind))
        .on_navigation(|url| url.scheme() == "about")
        .on_new_window(|url, _| {
            open_in_browser(&url);
            NewWindowResponse::Deny
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone()).ok()?;
    }
    let window = builder.build().ok()?;
    hold_browser_keys(&window);
    let place = read_side_place(&value(url, "place")).filter(|((x, y), (width, _), _)| on_screen(&window, x + width / 2, y + 20).is_some());
    if let Some(((x, y), (width, height), maximized)) = place {
        for _ in 0..2 {
            let _ = window.set_position(PhysicalPosition::new(x, y));
            let _ = window.set_size(PhysicalSize::new(width as u32, height as u32));
        }
        if maximized {
            let _ = window.maximize();
        }
    } else {
        put_beside(&window, (width, height));
        // The page leaves the whole screen for it, but that may come after this. So it is done again before the window is shown.
        UNPLACED.set((LOOK.get().size == FULL_SIZE).then_some((width, height)));
    }
    run(app, &format!("panel.sideOpened('{}')", value(url, "name")));
    Some(window)
}

/// Puts a window of this size, in the page's pixels, beside the player, or in the middle of the screen that the player fills.
fn put_beside(window: &WebviewWindow, (width, height): (f64, f64)) {
    with_main(window.app_handle(), |main| {
        let (Ok(at), Ok(size)) = (main.outer_position(), main.outer_size()) else { return };
        let (x, y) = middle_of(at, size);
        let (Some(screen), look) = (on_screen(main, x, y).or_else(|| main_screen(main)), LOOK.get()) else { return };
        let wanted = ((width * screen.scale) as i32, ((height * screen.scale) as i32).min(screen.height - (48.0 * screen.scale) as i32));
        let place = if look.size == FULL_SIZE {
            (screen.x + (screen.width - wanted.0) / 2, screen.y + (screen.height - wanted.1) / 2)
        } else {
            // The room around the bar doesn't count.
            let (within, size) = look.bar_in((size.width as i32, size.height as i32)).unwrap_or(((0, 0), (size.width as i32, size.height as i32)));
            screen.beside((at.x + within.0, at.y + within.1), size, wanted)
        };
        let _ = window.set_position(PhysicalPosition::new(place.0, place.1));
        let _ = window.set_size(PhysicalSize::new(wanted.0 as u32, wanted.1 as u32));
    });
}

/// What the page wants with a window beside the player: "name,what,value".
fn side(app: &AppHandle, wanted: &str) {
    let mut parts = wanted.splitn(3, ',');
    let (name, what, value) = (parts.next().unwrap_or_default(), parts.next().unwrap_or_default(), parts.next().unwrap_or_default());
    with_side(app, name, |window| match what {
        "show" => {
            if let Some(size) = UNPLACED.take() {
                put_beside(window, size);
            }
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
            let _ = AsRef::<tauri::Webview>::as_ref(window).set_focus();
            tell_side(window);
        }
        "close" => {
            UNPLACED.take();
            let _ = window.destroy();
        }
        "zoom" => _ = window.set_zoom(f64::from(value.parse().unwrap_or(100).clamp(50, 300)) / 100.0),
        "colors" => color_title(window, value),
        _ => {}
    });
}

/// "RRGGBB" as Windows wants it.
fn read_color(color: &str) -> Option<COLORREF> {
    let color = u32::from_str_radix(color, 16).ok().filter(|_| color.len() == 6)?;
    Some(COLORREF((color & 0xFF) << 16 | color & 0xFF00 | color >> 16))
}

/// Gives the title bar the colors of the page: "dark,background,text".
fn color_title(window: &WebviewWindow, colors: &str) {
    use windows::Win32::Graphics::Dwm::{DWMWA_BORDER_COLOR, DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR, DwmSetWindowAttribute};
    let Ok(handle) = window.hwnd() else { return };
    let mut colors = colors.split(',');
    let _ = window.set_theme(Some(if colors.next() == Some("1") { Theme::Dark } else { Theme::Light }));
    let [back, text] = [colors.next(), colors.next()].map(|color| color.and_then(read_color));
    for (what, color) in [(DWMWA_CAPTION_COLOR, back), (DWMWA_BORDER_COLOR, back), (DWMWA_TEXT_COLOR, text)] {
        if let Some(color) = color {
            let _ = unsafe { DwmSetWindowAttribute(handle, what, (&raw const color).cast(), size_of::<COLORREF>() as u32) }; // not before Windows 11
        }
    }
}

/// The page remembers the place and the size for the next time.
fn tell_side(window: &WebviewWindow) {
    if window.is_minimized().unwrap_or(true) || !window.is_visible().unwrap_or(false) {
        return;
    }
    if let (Some(name), Ok(at), Ok(size)) = (window.label().strip_prefix(BESIDE), window.outer_position(), window.inner_size()) {
        let maximized = u8::from(window.is_maximized().unwrap_or(false));
        run(window.app_handle(), &format!("panel.sideMoved('{name}', {}, {}, {}, {}, {maximized})", at.x, at.y, size.width, size.height));
    }
}

/// The user closes it. The page takes its part back first, and then asks for the end of the window, see `side`.
fn close_side(window: &WebviewWindow) {
    let name = window.label().strip_prefix(BESIDE).unwrap_or_default();
    run(window.app_handle(), &format!("panel.sideClosed('{name}')"));
    let window = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(2));
        let _ = window.destroy(); // the page didn't answer
    });
}

/// Ends the app. A recording is saved.
fn quit(app: &AppHandle) {
    tuner::untune();
    app.exit(0);
}

fn toggle(window: &WebviewWindow) {
    if window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false) {
        hide(window);
    } else {
        show(window);
    }
}

/// Counts what moves the window, so that a movement can tell when it is over.
static GLIDE: AtomicU32 = AtomicU32::new(0);
/// Whether the page is asking the user now if it may read the chosen files again, see letRead() in files.js.
static MAY_READ: AtomicBool = AtomicBool::new(false);

thread_local! {
    /// Whether a song has been opened. Until then the strip's buttons open the panel instead.
    static HAS_SONG: Cell<bool> = const { Cell::new(false) };
    static LOOK: Cell<Look> = const { Cell::new(Look { size: SIZE, round: false, detached: false, corner: 0, screen: 0, zoom: 1.0 }) };
    /// Whether the window is cut to a circle or to the bar now.
    static ROUND: Cell<bool> = const { Cell::new(false) };
    /// How much the page is enlarged now.
    static ZOOM: Cell<f64> = const { Cell::new(1.0) };
    /// How often that is still to be set again, see `zoom_to`.
    static ZOOM_AGAIN: Cell<u8> = const { Cell::new(0) };
    /// While the user pulls the window by an edge.
    static GRIP: Cell<Option<(Grip, Screen)>> = const { Cell::new(None) };
    /// While the user drags the bar: where the mouse and the window were, and whether it should be let go without a swing.
    static HELD: Cell<Option<((i32, i32), (i32, i32), bool)>> = const { Cell::new(None) };
    /// The size of a new window beside the player, if that filled the screen until now.
    static UNPLACED: Cell<Option<(f64, f64)>> = const { Cell::new(None) };
    /// See `set_cuts`.
    static CUTS: RefCell<Vec<[f64; 5]>> = const { RefCell::new(Vec::new()) };
    /// For the hotkey, which arrives as a message to the window.
    static APP: OnceCell<AppHandle> = const { OnceCell::new() };
}

/// Reads the page title that panel.js sets, "playing 60 Song – Artist": whether it plays, the volume, the song.
fn read_title(title: &str) -> Option<(bool, i32, &str)> {
    let (state, rest) = title.split_once(' ')?;
    let (volume, song) = rest.split_once(' ').unwrap_or((rest, ""));
    let playing = match state {
        "playing" => true,
        "paused" => false,
        _ => return None,
    };
    Some((playing, volume.parse().ok()?, song))
}

fn run(app: &AppHandle, script: &str) {
    with_main(app, |window| _ = window.eval(script));
}

fn main() {
    tauri::Builder::default()
        // Must be the first plugin: a second launch exits here and shows the running window.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if !args.iter().any(|arg| arg == startup::HIDDEN) {
                with_main(app, show)
            }
        }))
        .setup(|app| {
            // The login persists in %LOCALAPPDATA%\<identifier>. Keep the default user agent:
            // Google refuses sign-in from browsers that pretend to be another one.
            let handle = app.handle().clone();
            strip::init(move |action| match action {
                Action::Volume(points) => run(&handle, &format!("panel.louder({points})")),
                Action::Previous if HAS_SONG.get() => run(&handle, "panel.previous()"),
                Action::Toggle if HAS_SONG.get() => run(&handle, "panel.toggle()"),
                Action::Next if HAS_SONG.get() => run(&handle, "panel.next()"),
                _ => with_main(&handle, show),
            });

            let hidden = std::env::args().any(|arg| arg == startup::HIDDEN);
            let key = new_key();
            let (script, key_of_window) = (format!("{{ const KEY = '{key}'\n{PANEL}\n}}"), key.clone());
            let handle = app.handle().clone();
            let opener = app.handle().clone();
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(HOME.parse()?))
                .title(NAME)
                .inner_size(SIZE.0, SIZE.1)
                .decorations(false)
                .transparent(true)
                .shadow(false)
                .resizable(false)
                .maximizable(false)
                .minimizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .visible(false)
                .focused(!hidden)
                .initialization_script(script)
                .additional_browser_args(BROWSER_ARGS)
                .disable_drag_drop_handler() // or the page would not get the files that are dropped on it
                .on_permission_request(|_, kind| may(kind))
                // Only files that the page itself has made, like a saved match, and nothing from an ad. WebView2 puts them into the
                // Downloads folder and would not say so: its own message has no room in this window.
                .on_download(|window, event| match event {
                    DownloadEvent::Requested { url, destination } => {
                        *destination = unused(destination, |path| path.exists());
                        url.as_str().starts_with("blob:https://music.youtube.com/")
                    }
                    DownloadEvent::Finished { success, .. } => {
                        run(window.app_handle(), &format!("panel.saved({success})"));
                        true
                    }
                    _ => true,
                })
                // A new page knows nothing of the last one's station or recording. That one is saved.
                .on_page_load(|window, load| {
                    if load.event() == PageLoadEvent::Started {
                        tuner::untune();
                        for side in sides(window.app_handle()) {
                            let _ = side.destroy(); // what is in it belonged to the last page
                        }
                    }
                })
                .on_navigation(move |url| {
                    // The page has no access to the app, so it asks through addresses like "ytmtray:hide,#key".
                    if url.scheme() == "ytmtray" {
                        if url.fragment() != Some(&key) {
                            return false;
                        }
                        match url.path().split_once(',') {
                            Some(("hide", _)) => with_main(&handle, hide),
                            Some(("peek", _)) => with_main(&handle, peek),
                            Some(("wake", _)) => with_main(&handle, |window| set_background(window, false)),
                            Some(("sleep", _)) => with_main(&handle, |window| {
                                if !window.is_visible().unwrap_or(true) {
                                    set_background(window, true);
                                }
                            }),
                            Some(("window", look)) => with_main(&handle, |window| arrange(window, look)),
                            Some(("screens", _)) => with_main(&handle, tell_screens),
                            Some(("strip", screen)) => strip::set_screen(screen.parse().unwrap_or(0)),
                            Some(("drag", calm)) => with_main(&handle, |window| drag(window, calm)),
                            Some(("cut", cuts)) => with_main(&handle, |window| set_cuts(window, cuts)),
                            Some(("side", wanted)) => side(&handle, wanted),
                            Some(("memory", _)) => run(&handle, &format!("panel.memory({})", memory::of_the_app().unwrap_or(0))),
                            Some(("files", may)) => MAY_READ.store(may == "1", Relaxed),
                            Some(("quit", _)) => quit(&handle),
                            Some(("resize", edges)) => with_main(&handle, |window| resize(window, edges)),
                            Some(("tune", _)) => tune(&handle, url),
                            Some(("untune", _)) => tuner::untune(),
                            Some(("record", _)) => record(&handle, url),
                            Some(("recordings", _)) => if let Some(folder) = recordings(&handle) {
                                let _ = std::fs::create_dir_all(&folder);
                                let _ = open::that_detached(folder);
                            },
                            Some(("glass", look)) => {
                                // Two digits: whether it is on, and whether the theme is dark.
                                with_main(&handle, |window| set_glass(window, look.starts_with('1'), look.ends_with('1')));
                            }
                            Some(("signout", _)) => with_main(&handle, sign_out),
                            Some(("hotkey", keys)) => with_main(&handle, |window| set_hotkey(window, keys)),
                            Some(("update", wanted)) => update(&handle, wanted),
                            Some(("startup", wanted)) => set_startup(&handle, wanted),
                            Some(("together", on)) => strip::set_together(on == "1"),
                            Some(("around", _)) => {
                                let songs: Vec<_> = url.query_pairs().map(|(_, song)| song).collect();
                                if let [previous, next] = &songs[..] {
                                    strip::set_around(previous, next);
                                }
                            }
                            Some(("options", numbers)) => strip::set_options(numbers),
                            Some(("cover", pixels)) => strip::set_cover(pixels),
                            Some(("color", color)) => strip::set_color(color),
                            _ => {}
                        }
                        return false;
                    }
                    let stays = stays_in_app(url);
                    if !stays {
                        open_in_browser(url);
                    }
                    stays
                })
                // The page has no access to the app, so it reports playback through its title.
                .on_document_title_changed(|window, title| {
                    let (playing, volume, song) = read_title(&title).unwrap_or_default();
                    HAS_SONG.set(!song.is_empty());
                    strip::set_song(playing, volume, song);
                    if let Some(tray) = window.app_handle().tray_by_id(TRAY) {
                        // Windows has room for 127 characters.
                        let short: String = song.chars().take(100).collect();
                        let _ = tray.set_tooltip(Some(if short.is_empty() { NAME } else { &short }));
                    }
                })
                .on_new_window(move |url, features| {
                    if url.scheme() == "about" {
                        if value(&url, "key") != key_of_window {
                            return NewWindowResponse::Deny;
                        }
                        return open_side(&opener, &url, features).map_or(NewWindowResponse::Deny, |window| NewWindowResponse::Create { window });
                    }
                    let host = url.host_str().unwrap_or_default();
                    if stays_in_app(&url) && host.starts_with("accounts.") {
                        return NewWindowResponse::Allow;
                    }
                    open_in_browser(&url);
                    NewWindowResponse::Deny
                })
                .build()?;
            APP.with(|cell| _ = cell.set(app.handle().clone()));
            let _ = unsafe { SetWindowSubclass(window.hwnd()?, Some(on_message), 1, 0) };
            hold_browser_keys(&window);
            if hidden {
                // The page itself stays awake until it is loaded: a hidden one doesn't try again while there is no network.
                strip::show();
                // When Windows starts the app, the taskbar may not be there yet.
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    for _ in 0..12 {
                        std::thread::sleep(Duration::from_secs(5));
                        let app = handle.clone();
                        let _ = handle.run_on_main_thread(move || {
                            with_main(&app, |window| {
                                if !window.is_visible().unwrap_or(true) && !strip::is_visible() {
                                    strip::show();
                                }
                            });
                        });
                    }
                });
            } else {
                show(&window);
            }

            let menu = Menu::with_items(
                app,
                &[
                    &MenuItem::with_id(app, "play_pause", "Play / Pause", true, None::<&str>)?,
                    &MenuItem::with_id(app, "next", "Next", true, None::<&str>)?,
                    &MenuItem::with_id(app, "previous", "Previous", true, None::<&str>)?,
                    &PredefinedMenuItem::separator(app)?,
                    &MenuItem::with_id(app, "toggle", "Show / Hide", true, None::<&str>)?,
                    &MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?,
                ],
            )?;

            TrayIconBuilder::with_id(TRAY)
                .icon(app.default_window_icon().ok_or("missing app icon")?.clone())
                .tooltip(NAME)
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "play_pause" => run(app, "panel.toggle()"),
                    "next" => run(app, "panel.next()"),
                    "previous" => run(app, "panel.previous()"),
                    "toggle" => with_main(app, toggle),
                    "quit" => quit(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    // Down, not Up: a double click has two Ups and would undo itself.
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Down,
                        ..
                    } = event
                    {
                        with_main(tray.app_handle(), toggle);
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| match event {
            _ if window.label().starts_with(BESIDE) => {
                let Some(side) = window.app_handle().get_webview_window(window.label()) else { return };
                match event {
                    WindowEvent::CloseRequested { api, .. } => {
                        api.prevent_close();
                        close_side(&side);
                    }
                    WindowEvent::Moved(_) | WindowEvent::Resized(_) => tell_side(&side),
                    _ => {}
                }
            }
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                with_main(window.app_handle(), hide);
            }
            // The page remembers it for the next start.
            WindowEvent::Moved(place) if LOOK.get().detached => {
                run(window.app_handle(), &format!("panel.moved({}, {}, {})", place.x, place.y, LOOK.get().kind()));
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running YTM Tray");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_page_title() {
        assert_eq!(read_title("playing 60 Creep – Radiohead"), Some((true, 60, "Creep – Radiohead")));
        assert_eq!(read_title("paused 0 7 rings – Ariana Grande"), Some((false, 0, "7 rings – Ariana Grande")));
        assert_eq!(read_title("paused 60"), Some((false, 60, ""))); // no song yet
        for other in ["", "YouTube Music", "playing", "playing Creep – Radiohead"] {
            assert_eq!(read_title(other), None, "{other}");
        }
    }

    #[test]
    fn a_file_replaces_no_other_one() {
        let chess = Path::new("C:\\x\\Chess 1.2.txt");
        assert_eq!(unused(chess, |_| false), chess);
        assert_eq!(unused(chess, |path| path == chess), Path::new("C:\\x\\Chess 1.2 (1).txt"));
        assert_eq!(unused(chess, |path| !path.ends_with("Chess 1.2 (3).txt")), Path::new("C:\\x\\Chess 1.2 (3).txt"));
        assert_eq!(unused(chess, |_| true), chess);
    }

    #[test]
    fn the_key_is_new_each_time() {
        let key = new_key();
        assert!(key.len() == 32 && key.bytes().all(|letter| letter.is_ascii_hexdigit()) && key != new_key());
        assert_eq!("ytmtray:tune,?id=1&url=a%23b#abc".parse::<Url>().unwrap().fragment(), Some("abc"));
    }

    #[test]
    fn leaves_the_keys_of_developers() {
        assert!(is_for_developers(0x7B, false) && is_for_developers(0x49, true));
        assert!(!is_for_developers(0x74, true) && !is_for_developers(0x52, true) && !is_for_developers(0x49, false)); // F5, R, I
    }

    #[test]
    fn reads_the_hotkey() {
        assert_eq!(read_hotkey("3,77"), Some((HOT_KEY_MODIFIERS(3), 77))); // Ctrl + Alt + M
        for bad in ["", ",", "3", "8,77", "3,0", "3,255", "-1,77", "a,b"] {
            assert_eq!(read_hotkey(bad), None, "{bad}");
        }
    }

    #[test]
    fn reads_how_the_window_is_to_look() {
        let look = Look { size: SIZE, round: false, detached: false, corner: 0, screen: 0, zoom: 1.0 };
        assert_eq!(read_look("0,0,0,0,100,"), Some((look, None)));
        let compact = Look { size: COMPACT_SIZE, round: false, detached: true, corner: LEFT | TOP, screen: 2, zoom: 1.25 };
        assert_eq!(read_look("1,1,3,2,125,-300,40,3,100"), Some((compact, Some(((-300, 40), (3, 100))))));
        assert_eq!(read_look("2,0,1,-1,9999,5").map(|(look, place)| (look.size, look.screen, look.zoom, place)), Some((AD_SIZE, 0, 3.0, None)));
        assert_eq!(["3,0,0,0,100", "4,0,0,0,100"].map(|look| read_look(look).map(|(look, _)| (look.size, look.round))), [Some((EVEN_SIZE, false)), Some((EVEN_SIZE, true))]);
        for bad in ["", "0,0,0,0", "a,0,0,0,100"] {
            assert_eq!(read_look(bad), None, "{bad}");
        }
    }

    #[test]
    fn a_bar_is_in_the_middle_of_its_window() {
        let screen = Screen { number: 1, x: 0, y: 0, width: 1920, height: 1032, scale: 1.5 };
        let look = |shape: &str| read_look(&format!("{shape},1,0,0,100")).unwrap().0;
        let bar = look("5");
        let size = bar.fit_on(&screen);
        assert_eq!(size, (678, 1044)); // higher than the screen, but not what can be seen of it
        assert_eq!(bar.bar_in(size), Some(((24, 480), (630, 84))));
        assert_eq!(look("6").bar_in(look("6").fit_on(&screen)), Some(((480, 24), (84, 630))));
        assert_eq!(look("1").bar_in((546, 270)), None);
        let small = Screen { width: 500, ..screen };
        assert!(bar.bar_in(bar.fit_on(&small)).unwrap().1.0 <= 500 - 36);
        assert_eq!(look("7").size, FULL_SIZE);
        assert_eq!(["0", "1", "2", "4", "5", "6"].map(|shape| look(shape).kind()), [0, 1, 1, 1, 2, 2]);
        assert!(!look("7").round && look("7").bar().is_none());
    }

    #[test]
    fn reads_what_can_be_seen_of_the_bar() {
        assert_eq!(read_cuts(""), Vec::<[f64; 5]>::new());
        assert_eq!(read_cuts("1,2.5,3,4,5;6,7,8,9,10"), [[1.0, 2.5, 3.0, 4.0, 5.0], [6.0, 7.0, 8.0, 9.0, 10.0]]);
        assert_eq!(read_cuts("1,2,3;a,b,c,d,e;NaN,1,1,1,1;99999,1,1,1,1;0,0,1,1,0"), [[0.0, 0.0, 1.0, 1.0, 0.0]]);
        assert_eq!(read_cuts(&"1,1,1,1,1;".repeat(50)).len(), 12);
    }

    #[test]
    fn reads_the_windows_beside_the_player() {
        assert_eq!(side_label("library").as_deref(), Some("beside-library"));
        for bad in ["", "Main", "a b", "x'", "../x", "aaaaaaaaaaaaaaaaaaaaa"] {
            assert_eq!(side_label(bad), None, "{bad}");
        }
        assert_eq!(read_side_place("-900,20,800,600,1"), Some(((-900, 20), (800, 600), true)));
        for bad in ["", "1,2,3", "0,0,0,0,0", "0,0,90000,600,0", "a,0,800,600,0"] {
            assert_eq!(read_side_place(bad), None, "{bad}");
        }
        assert_eq!(read_color("ff8001"), Some(COLORREF(0x0001_80FF)));
        for bad in ["", "fff", "gggggg", "ff80011"] {
            assert_eq!(read_color(bad), None, "{bad}");
        }
    }

    #[test]
    fn notices_a_window_that_needs_more_room() {
        let grown = |last, now: &str| outgrew(last, read_look(now).unwrap().0);
        assert!(grown((1, 100), "3,1,0,0,100")); // higher
        assert!(grown((4, 100), "1,1,0,0,100")); // wider
        assert!(grown((1, 100), "2,1,0,0,100"));
        assert!(grown((0, 100), "0,1,0,0,125"));
        assert!(!grown((3, 100), "4,1,0,0,100"));
        assert!(!grown((0, 125), "0,1,0,0,100"));
    }

    #[test]
    fn reads_which_update_to_load() {
        let address = "https://github.com/MatPicolli/ytmusic-desktop-app/releases/download/v0.8.6-2/YTM.Tray_0.8.6-2_x64-setup.exe";
        assert_eq!(read_update("0.8.6-2,v0.8.6-2"), Some((address.into(), "YTM.Tray_0.8.6-2_x64-setup.exe".into())));
        for bad in ["", "0.8.7", "0.8.7,", ",v0.8.7", "0.8.7,..", "0.8.7,../v1", "0.8.7,v1/x", "0.8.7,v1%2f", "a,v1"] {
            assert_eq!(read_update(bad), None, "{bad}");
        }
    }

    #[test]
    fn only_versions_become_file_names() {
        assert_eq!(installer_name("0.4.5").as_deref(), Some("YTM.Tray_0.4.5_x64-setup.exe"));
        assert_eq!(installer_name("0.8.6-2").as_deref(), Some("YTM.Tray_0.8.6-2_x64-setup.exe"));
        for bad in ["", "0.4.5/x", "..\\0.4.5", "0.4.5 -o", "0.4.5%2f"] {
            assert_eq!(installer_name(bad), None, "{bad}");
        }
    }

    #[test]
    fn only_youtube_and_google_stay_in_the_app() {
        for url in [
            "https://music.youtube.com/playlist?list=x",
            "https://accounts.youtube.com/accounts/SetSID",
            "https://accounts.google.com/v3/signin",
            "https://accounts.google.com.br/accounts/SetSID",
            "https://accounts.google.co.uk/",
            "https://accounts.google.de/",
        ] {
            assert!(stays_in_app(&url.parse().unwrap()), "{url}");
        }
        for url in [
            "https://example.com/",
            "http://music.youtube.com/",
            "https://notyoutube.com/",
            "https://youtube.com.evil.com/",
            "https://notgoogle.com/",
            "https://google.evil.com/",
            "https://accounts.google.com.ro/",
            "https://accounts.google.co.pl/",
            "https://accounts.google.com.evil.com/",
            "https://evil.com/accounts.google.com",
            "https://accounts.google.com@evil.com/",
            "file:///C:/Windows/win.ini",
        ] {
            assert!(!stays_in_app(&url.parse().unwrap()), "{url}");
        }
    }
}

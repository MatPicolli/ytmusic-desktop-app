#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod place;
mod startup;
mod strip;
mod tuner;

use std::{
    cell::{Cell, OnceCell},
    os::windows::process::CommandExt,
    process::Command,
    sync::atomic::{AtomicU32, Ordering::Relaxed},
    time::{Duration, Instant},
};
use place::{Corner, Grip, LEFT, Screen, TOP};
use strip::Action;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::{NewWindowResponse, PageLoadEvent},
    window::{Effect, EffectsBuilder},
};
use windows::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM},
    Graphics::Gdi::{CreateEllipticRgn, SetWindowRgn},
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
// The braces keep the scripts' names off the page.
const PANEL: &str = concat!("{ const VERSION = '", env!("CARGO_PKG_VERSION"), "';\n", include_str!("room.js"), include_str!("sound.js"), include_str!("visual.js"), include_str!("scene.js"), include_str!("radio.js"), include_str!("earth.js"), include_str!("chess.js"), include_str!("panel.js"), "}");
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
        clip(window, false, (0, 0)); // there is no blur for a circle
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
                } else if !LOOK.get().detached {
                    anchor(window);
                }
            }) });
            return LRESULT(0);
        }
        WM_TIMER if w.0 == RESIZING => {
            APP.with(|app| if let Some(app) = app.get() { with_main(app, pull) });
            return LRESULT(0);
        }
        _ => w,
    };
    let result = unsafe { DefSubclassProc(window, message, w, l) };
    // The window has its new size by now, and a circle has to be cut again.
    if message == WM_DPICHANGED && ROUND.get() {
        APP.with(|app| if let Some(app) = app.get() { with_main(app, |window| if let Ok(size) = window.outer_size() {
            clip(window, true, (size.width as i32, size.height as i32));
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

/// The shape is 1 for the compact player, 2 for the one with an ad, 3 for a square one and 4 for a circle.
fn size_of_shape(shape: i32) -> (f64, f64) {
    match shape {
        1 => COMPACT_SIZE,
        2 => AD_SIZE,
        3 | 4 => EVEN_SIZE,
        _ => SIZE,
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

fn screen_of(monitor: &tauri::Monitor) -> Screen {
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
    let (width, height) = screen.fit(look.size, look.zoom);
    // Move first, and all of it twice: when another monitor has another scale, Windows resizes the window and may shift it.
    for _ in 0..2 {
        let _ = window.set_position(PhysicalPosition::new(x, y));
        let _ = window.set_size(PhysicalSize::new(width, height));
    }
    let _ = window.set_position(PhysicalPosition::new(x, y));
    let zoom = screen.zoom(look.zoom, look.size);
    if ZOOM.replace(zoom) != zoom {
        let _ = window.set_zoom(zoom);
    }
    clip(window, look.round, (width, height));
}

/// Cuts the window to a circle, so that clicks beside it go to what is there. The page draws the smooth edge itself, a pixel further in.
fn clip(window: &WebviewWindow, round: bool, (width, height): (i32, i32)) {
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
        SetWindowRgn(handle, round.then(|| CreateEllipticRgn(-1, -1, width + 2, height + 2)), true);
    }
}

/// Puts the window into its corner. Done on every show, unless detached, because the screen may have changed.
fn anchor(window: &WebviewWindow) {
    if let (Some(screen), look) = (home(window), LOOK.get()) {
        put(window, screen, screen.spot(look.corner, screen.fit(look.size, look.zoom)));
    }
}

/// Lets the window swing into its corner from where it is, like on a rubber band.
fn glide(window: &WebviewWindow) {
    use windows::Win32::Graphics::Dwm::DwmFlush;
    let (Some(screen), Ok(from), Ok(handle), look) = (home(window), window.outer_position(), window.hwnd(), LOOK.get()) else { return };
    let to = screen.spot(look.corner, screen.fit(look.size, look.zoom));
    if !window.is_visible().unwrap_or(false) || !strip::animated() {
        return anchor(window);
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
                with_main(&main, anchor);
            }
        });
    });
}

/// The user let go of the window. Far enough from its corner it gets another one, also on another monitor.
fn settle(window: &WebviewWindow) {
    let mut look = LOOK.get();
    let (Some(home), Ok(at), Ok(size)) = (home(window), window.outer_position(), window.outer_size()) else { return };
    let at = (at.x, at.y);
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
    // With the width it is about to have, not the one it still has.
    if look.detached && let Some((place, last)) = place && let Some(screen) = screen_under(window, place, (look.size.0 * look.zoom) as i32) {
        // Bigger than when it was put there, so all of it has to stay on the screen.
        return put(window, screen, if outgrew(last, look) { screen.keep(place, screen.fit(look.size, look.zoom)) } else { place });
    }
    if (Look { detached: false, ..look }) != old {
        anchor(window);
    }
    if look.detached && let Ok(place) = window.outer_position() {
        let _ = window.eval(format!("panel.moved({}, {})", place.x, place.y)); // it was pinned where it is
    }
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

fn drag(window: &WebviewWindow) {
    // Only while a button is still down, or the window would stick to the mouse.
    if is_button_down() {
        GLIDE.fetch_add(1, Relaxed); // it may still be on its way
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
    clip(window, ROUND.get(), (width, height));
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
    if !LOOK.get().detached || !window.outer_position().is_ok_and(|place| screen_at(window, (place.x, place.y)).is_some()) {
        anchor(window);
    }
    set_background(window, false);
    let _ = window.show();
    let _ = window.unminimize();
}

fn with_main(app: &AppHandle, action: impl FnOnce(&WebviewWindow)) {
    if let Some(window) = app.get_webview_window("main") {
        action(&window);
    }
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

thread_local! {
    /// Whether a song has been opened. Until then the strip's buttons open the panel instead.
    static HAS_SONG: Cell<bool> = const { Cell::new(false) };
    static LOOK: Cell<Look> = const { Cell::new(Look { size: SIZE, round: false, detached: false, corner: 0, screen: 0, zoom: 1.0 }) };
    /// Whether the window is cut to a circle now.
    static ROUND: Cell<bool> = const { Cell::new(false) };
    /// How much the page is enlarged now.
    static ZOOM: Cell<f64> = const { Cell::new(1.0) };
    /// While the user pulls the window by an edge.
    static GRIP: Cell<Option<(Grip, Screen)>> = const { Cell::new(None) };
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
            let handle = app.handle().clone();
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
                .initialization_script(PANEL)
                .additional_browser_args(BROWSER_ARGS)
                // A new page knows nothing of the last one's station or recording. That one is saved.
                .on_page_load(|_, load| {
                    if load.event() == PageLoadEvent::Started {
                        tuner::untune();
                    }
                })
                .on_navigation(move |url| {
                    // The page has no access to the app, so it asks through addresses like "ytmtray:hide,".
                    if url.scheme() == "ytmtray" {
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
                            Some(("drag", _)) => with_main(&handle, drag),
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
                .on_new_window(|url, _features| {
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
                    "quit" => {
                        tuner::untune(); // ends a recording
                        app.exit(0);
                    }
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
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                with_main(window.app_handle(), hide);
            }
            // The page remembers it for the next start.
            WindowEvent::Moved(place) if LOOK.get().detached => {
                run(window.app_handle(), &format!("panel.moved({}, {})", place.x, place.y));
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

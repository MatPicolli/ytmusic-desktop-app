#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod startup;
mod strip;

use std::{
    cell::{Cell, OnceCell},
    os::windows::process::CommandExt,
    process::Command,
    time::Duration,
};
use strip::Action;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::NewWindowResponse,
    window::{Effect, EffectsBuilder},
};
use windows::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::{
        Input::KeyboardAndMouse::{HOT_KEY_MODIFIERS, MOD_NOREPEAT, RegisterHotKey, UnregisterHotKey},
        Shell::{DefSubclassProc, SetWindowSubclass},
        WindowsAndMessaging::{DefWindowProcW, IsWindowVisible, SC_KEYMENU, SetForegroundWindow, WM_HOTKEY, WM_NCACTIVATE, WM_SYSCOMMAND},
    },
};

// An almost empty page on YouTube Music's own address. panel.js draws the interface on it.
const HOME: &str = "https://music.youtube.com/robots.txt";
// The braces keep the scripts' names off the page.
const PANEL: &str = concat!("{ const VERSION = '", env!("CARGO_PKG_VERSION"), "';\n", include_str!("room.js"), include_str!("visual.js"), include_str!("panel.js"), "}");
const NAME: &str = "YouTube Music";
const TRAY: &str = "tray";

// Setting any argument drops wry's own, so the first two repeat them. Without the GPU the app reserves
// about 160 MB less, and a panel this simple doesn't need it. If Google ever refuses sign-in, try removing it.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
    --autoplay-policy=no-user-gesture-required --disable-gpu";

// Size of the panel and of the compact player, and the distance from the screen corner, in logical pixels.
const SIZE: (f64, f64) = (364.0, 740.0);
const COMPACT_SIZE: (f64, f64) = (364.0, 180.0);
const AD_SIZE: (f64, f64) = (364.0, 380.0); // the compact player with room for YouTube's ad
const MARGIN: f64 = 12.0;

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
    // The blur starts when the frame becomes active, which it may be already.
    for active in [0, 1] {
        unsafe { DefWindowProcW(handle, WM_NCACTIVATE, WPARAM(active), LPARAM(0)) };
    }
}

/// Sees the window's messages first.
unsafe extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM, _: usize, _: usize) -> LRESULT {
    let w = match message {
        // Windows stops the blur when the window loses the focus, unless its frame is drawn as active.
        WM_NCACTIVATE => WPARAM(1),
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
        _ => w,
    };
    unsafe { DefSubclassProc(window, message, w, l) }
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

// The installer of each version, attached to the project's latest release on GitHub.
const RELEASE: &str = "https://github.com/MatPicolli/ytmusic-desktop-app/releases/latest/download";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Digits and dots only, because it becomes part of an address and of a file name.
fn installer_name(version: &str) -> Option<String> {
    let is_version = !version.is_empty() && version.bytes().all(|byte| byte.is_ascii_digit() || byte == b'.');
    is_version.then(|| format!("YTM.Tray_{version}_x64-setup.exe"))
}

/// Downloads the installer of a newer version and runs it. It closes this app, replaces it and opens the new one.
fn update(app: &AppHandle, version: &str) {
    let Some(name) = installer_name(version) else { return };
    let app = app.clone();
    std::thread::spawn(move || {
        // Windows' own curl, so the app needs no network code. It checks GitHub's certificate.
        let curl = format!("{}\\System32\\curl.exe", std::env::var("SystemRoot").unwrap_or("C:\\Windows".into()));
        let file = std::env::temp_dir().join(&name);
        let loaded = Command::new(curl)
            .args(["--fail", "--silent", "--location", "--proto", "=https", "--max-time", "300", "--output"])
            .arg(&file)
            .arg(format!("{RELEASE}/{name}"))
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .is_ok_and(|status| status.success());
        // Tauri's update mode: only a progress bar, and it opens the app at the end.
        if !loaded || Command::new(&file).args(["/P", "/UPDATE", "/R"]).spawn().is_err() {
            run(&app, "panel.updateFailed()");
        }
    });
}

/// Bottom right corner, above the taskbar. Done on every show, unless detached, because the screen may have changed.
fn anchor(window: &WebviewWindow) {
    let Ok(Some(monitor)) = window.primary_monitor() else {
        return;
    };
    let (area, scale) = (monitor.work_area(), monitor.scale_factor());
    let margin = (MARGIN * scale) as i32;
    let size = LOOK.get();
    let width = (size.0 * scale) as i32;
    let height = ((size.1 * scale) as i32).min(area.size.height as i32 - 2 * margin);
    let place = PhysicalPosition::new(
        area.position.x + area.size.width as i32 - width - margin,
        area.position.y + area.size.height as i32 - height - margin,
    );
    // Move first: coming from a monitor with another scale, Windows resizes the window and may shift it.
    let _ = window.set_position(place);
    let _ = window.set_size(PhysicalSize::new(width, height));
    let _ = window.set_position(place);
}

/// Whether the bar that the window is dragged by would be on a screen, with the window at this place.
fn reachable(window: &WebviewWindow, place: PhysicalPosition<i32>) -> bool {
    let width = window.outer_size().map_or(0, |size| size.width as i32);
    let (x, y) = (place.x + width / 2, place.y + 20);
    window.available_monitors().unwrap_or_default().iter().any(|monitor| {
        let (at, size) = (monitor.position(), monitor.size());
        (at.x..at.x + size.width as i32).contains(&x) && (at.y..at.y + size.height as i32).contains(&y)
    })
}

/// How far down the window can be with an ad in it, so that all of it is on the screen that has this place.
fn lowest(window: &WebviewWindow, place: PhysicalPosition<i32>) -> i32 {
    let monitors = window.available_monitors().unwrap_or_default();
    let here = |monitor: &&tauri::Monitor| {
        let (at, size) = (monitor.position(), monitor.size());
        let x = place.x + (AD_SIZE.0 * monitor.scale_factor() / 2.0) as i32;
        (at.x..at.x + size.width as i32).contains(&x) && (at.y..at.y + size.height as i32).contains(&(place.y + 20))
    };
    monitors.iter().find(here).map_or(place.y, |monitor| {
        let area = monitor.work_area();
        area.position.y + area.size.height as i32 - (AD_SIZE.1 * monitor.scale_factor()) as i32
    })
}

/// `look` is two digits, whether the window is compact (2: with an ad) and whether it is detached, and then the place for it: "11,x,y".
/// Without a place, a detached window stays where it is, unless its size changes.
fn arrange(window: &WebviewWindow, look: &str) {
    let (look, place) = look.split_once(',').unwrap_or((look, ""));
    let size = match look.as_bytes().first() {
        Some(b'1') => COMPACT_SIZE,
        Some(b'2') => AD_SIZE,
        _ => SIZE,
    };
    let resized = LOOK.replace(size) != size;
    DETACHED.set(look.ends_with('1'));
    if resized || !DETACHED.get() {
        anchor(window);
    }
    let place = place.split_once(',').and_then(|(x, y)| Some(PhysicalPosition::new(x.parse().ok()?, y.parse().ok()?)));
    if let Some(mut place) = place.filter(|place| DETACHED.get() && reachable(window, *place)) {
        if size == AD_SIZE {
            place.y = place.y.min(lowest(window, place));
        }
        let _ = window.set_position(place);
    }
}

fn drag(window: &WebviewWindow) {
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON};
    // Only while a button is still down, or the window would stick to the mouse. The right one: some people swap them.
    if [VK_LBUTTON, VK_RBUTTON].iter().any(|key| unsafe { GetAsyncKeyState(key.0.into()) } < 0) {
        let _ = window.start_dragging();
    }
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
    if !DETACHED.get() || !window.outer_position().is_ok_and(|place| reachable(window, place)) {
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

thread_local! {
    /// Whether a song has been opened. Until then the strip's buttons open the panel instead.
    static HAS_SONG: Cell<bool> = const { Cell::new(false) };
    /// Whether the window stays where the user puts it, instead of in the corner.
    static DETACHED: Cell<bool> = const { Cell::new(false) };
    /// The size of the window, which tells whether it is the compact player.
    static LOOK: Cell<(f64, f64)> = const { Cell::new(SIZE) };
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
                            Some(("drag", _)) => with_main(&handle, drag),
                            Some(("glass", look)) => {
                                // Two digits: whether it is on, and whether the theme is dark.
                                with_main(&handle, |window| set_glass(window, look.starts_with('1'), look.ends_with('1')));
                            }
                            Some(("signout", _)) => with_main(&handle, sign_out),
                            Some(("hotkey", keys)) => with_main(&handle, |window| set_hotkey(window, keys)),
                            Some(("update", version)) => update(&handle, version),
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
                    "quit" => app.exit(0),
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
            WindowEvent::Moved(place) if DETACHED.get() => {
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
    fn only_versions_become_file_names() {
        assert_eq!(installer_name("0.4.5").as_deref(), Some("YTM.Tray_0.4.5_x64-setup.exe"));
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

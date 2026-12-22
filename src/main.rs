#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod strip;

use std::cell::Cell;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::NewWindowResponse,
};

// An almost empty page on YouTube Music's own address. panel.js draws the interface on it.
const HOME: &str = "https://music.youtube.com/robots.txt";
const PANEL: &str = include_str!("panel.js");

// Setting any argument drops wry's own, so the first two repeat them. Without the GPU the app reserves
// about 160 MB less, and a panel this simple doesn't need it. If Google ever refuses sign-in, try removing it.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection \
    --autoplay-policy=no-user-gesture-required --disable-gpu";

// Panel size and its distance from the screen corner, in logical pixels.
const SIZE: (f64, f64) = (364.0, 740.0);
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

/// Bottom right corner, above the taskbar. Done on every show because the screen may have changed.
fn anchor(window: &WebviewWindow) {
    let Ok(Some(monitor)) = window.primary_monitor() else {
        return;
    };
    let (area, scale) = (monitor.work_area(), monitor.scale_factor());
    let margin = (MARGIN * scale) as i32;
    let width = (SIZE.0 * scale) as i32;
    let height = ((SIZE.1 * scale) as i32).min(area.size.height as i32 - 2 * margin);
    let _ = window.set_size(PhysicalSize::new(width, height));
    let _ = window.set_position(PhysicalPosition::new(
        area.position.x + area.size.width as i32 - width - margin,
        area.position.y + area.size.height as i32 - height - margin,
    ));
}

fn show(window: &WebviewWindow) {
    strip::hide();
    anchor(window);
    set_background(window, false);
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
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
}

fn run(app: &AppHandle, script: &str) {
    with_main(app, |window| _ = window.eval(script));
}

fn main() {
    tauri::Builder::default()
        // Must be the first plugin: a second launch exits here and shows the running window.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            with_main(app, show)
        }))
        .setup(|app| {
            // The login persists in %LOCALAPPDATA%\<identifier>. Keep the default user agent:
            // Google refuses sign-in from browsers that pretend to be another one.
            let handle = app.handle().clone();
            strip::init(move |button| {
                if HAS_SONG.get() {
                    let script = ["panel.previous()", "panel.toggle()", "panel.next()"][button];
                    run(&handle, script);
                } else {
                    with_main(&handle, show);
                }
            });

            let handle = app.handle().clone();
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(HOME.parse()?))
                .title("YouTube Music")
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
                .initialization_script(PANEL)
                .additional_browser_args(BROWSER_ARGS)
                .on_navigation(move |url| {
                    // The page has no access to the app, so its close button asks through this address.
                    if url.as_str() == "ytmtray:hide" {
                        with_main(&handle, hide);
                        return false;
                    }
                    let stays = stays_in_app(url);
                    if !stays {
                        open_in_browser(url);
                    }
                    stays
                })
                // The page has no access to the app, so it reports playback through its title.
                .on_document_title_changed(|_, title| {
                    let playing = title == "playing";
                    HAS_SONG.set(playing || title == "paused");
                    strip::set_playing(playing);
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
            show(&window);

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

            TrayIconBuilder::new()
                .icon(app.default_window_icon().ok_or("missing app icon")?.clone())
                .tooltip("YouTube Music")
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
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                with_main(window.app_handle(), hide);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running YTM Tray");
}

#[cfg(test)]
mod tests {
    use super::*;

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

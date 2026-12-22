//! Previous / Play / Next / Open on the taskbar, left of the tray, while the panel is closed.
//! A right click opens the panel too, and the mouse wheel changes the volume and pops up a bar that shows it.
//! Once the mouse has rested, the song scrolls across it with its cover, over and over, until the mouse is on it.
//! A plain Win32 window: a second webview would cost far more memory. Main thread only.
// shortcut: Windows 11 has no official way to add to the taskbar, so this floats over it. It can cover
// app buttons on a very full taskbar.

use std::{
    cell::{Cell, OnceCell, RefCell},
    time::{Duration, Instant},
};
use windows::{
    Win32::{
        Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM},
        Graphics::Gdi::{
            AC_SRC_ALPHA, AC_SRC_OVER, ANTIALIASED_QUALITY, BI_RGB, BITMAPINFO, BITMAPINFOHEADER,
            BLENDFUNCTION, CreateCompatibleDC, CreateDIBSection, CreateFontW, DEFAULT_CHARSET,
            DIB_RGB_COLORS, DT_CALCRECT, DT_CENTER, DT_NOPREFIX, DT_SINGLELINE, DT_VCENTER, DeleteDC, DeleteObject,
            DrawTextW, GdiFlush, GetDC, HALFTONE, ReleaseDC, SRCCOPY, SelectObject, SetBkMode, SetStretchBltMode, SetTextColor, StretchDIBits,
            TRANSPARENT,
        },
        System::{
            LibraryLoader::GetModuleHandleW,
            Registry::{HKEY_CURRENT_USER, RRF_RT_REG_DWORD, RegGetValueW},
        },
        UI::{
            Controls::WM_MOUSELEAVE,
            HiDpi::GetDpiForWindow,
            Input::KeyboardAndMouse::{TME_LEAVE, TRACKMOUSEEVENT, TrackMouseEvent},
            WindowsAndMessaging::{
                CreateWindowExW, DefWindowProcW, DestroyWindow, FindWindowExW, FindWindowW,
                GW_OWNER, GetClientRect, GetCursorPos, GetWindow, GetWindowRect, IDC_HAND, IsWindow, KillTimer, LoadCursorW, MA_NOACTIVATE,
                RegisterClassW, SW_HIDE, SW_SHOWNOACTIVATE, SetTimer, ShowWindow, ULW_ALPHA,
                UpdateLayeredWindow, WM_LBUTTONUP, WM_MOUSEACTIVATE, WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONUP, WM_TIMER,
                WNDCLASSW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
            },
        },
    },
    core::{PCWSTR, Result, w},
};

const CLASS: PCWSTR = w!("ytm-tray-strip");
const BUTTON_WIDTH: f32 = 44.0;
const NONE: usize = usize::MAX;
const EVERY_SECOND: usize = 1;
const EVERY_FRAME: usize = 2;
const HIDE_VOLUME: usize = 3;
/// Height of the volume bar's box, and the gap below it.
const POPUP: (f32, f32) = (24.0, 11.0);
const BUTTONS: [Action; 4] = [Action::Previous, Action::Toggle, Action::Next, Action::Open];
const WHEEL_CLICK: i32 = 120;
/// Width and height of the cover that the page sends.
const COVER: i32 = 64;

/// What the user chose on the Options page. panel.js has the starting values and sends them at once.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
struct Options {
    song: bool,
    cover: bool,
    /// How long the mouse must rest before the song scrolls by.
    rest: Duration,
    /// Logical pixels per second.
    speed: u32,
    volume_step: i32,
}

#[derive(Clone, Copy)]
pub enum Action {
    Previous,
    Toggle,
    Next,
    Open,
    /// Points to add to the volume, which goes from 0 to 100.
    Volume(i32),
}

thread_local! {
    static WINDOW: Cell<HWND> = const { Cell::new(HWND(std::ptr::null_mut())) };
    static PLAYING: Cell<bool> = const { Cell::new(false) };
    static VOLUME: Cell<i32> = const { Cell::new(0) };
    static SHOW_VOLUME: Cell<bool> = const { Cell::new(false) };
    static OPTIONS: Cell<Options> = Cell::default();
    static COVER_PIXELS: RefCell<Vec<u32>> = const { RefCell::new(Vec::new()) };
    static SONG: RefCell<Vec<u16>> = const { RefCell::new(Vec::new()) };
    /// When the song last started to scroll by, or None while the buttons show.
    static SCROLL: Cell<Option<Instant>> = const { Cell::new(None) };
    static NEXT_SCROLL: Cell<Instant> = Cell::new(Instant::now());
    static MOUSE: Cell<POINT> = const { Cell::new(POINT { x: 0, y: 0 }) };
    static HOVER: Cell<usize> = const { Cell::new(NONE) };
    /// Wheel movement too small to count yet: touchpads send it in small pieces.
    static WHEEL: Cell<i32> = const { Cell::new(0) };
    static ON_ACTION: OnceCell<Box<dyn Fn(Action)>> = const { OnceCell::new() };
}

pub fn init(on_action: impl Fn(Action) + 'static) {
    ON_ACTION.with(|cell| _ = cell.set(Box::new(on_action)));
    unsafe {
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(on_message),
            lpszClassName: CLASS,
            hInstance: GetModuleHandleW(None).unwrap_or_default().into(),
            hCursor: LoadCursorW(None, IDC_HAND).unwrap_or_default(),
            ..Default::default()
        });
    }
}

pub fn show() {
    // Without a taskbar to sit on there is no strip; the tray menu has the same buttons.
    let _ = try_show();
}

fn try_show() -> Result<()> {
    unsafe {
        let mut window = WINDOW.get();
        let taskbar = FindWindowW(w!("Shell_TrayWnd"), None)?;
        // shortcut: if Explorer restarts, the strip stays behind the new taskbar until the panel next closes.
        if GetWindow(window, GW_OWNER).ok() != Some(taskbar) {
            let _ = DestroyWindow(window);
            // Owned by the taskbar, so it stays above it and goes behind full-screen apps with it.
            window = CreateWindowExW(
                WS_EX_LAYERED | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW,
                CLASS,
                w!("YouTube Music controls"),
                WS_POPUP,
                0,
                0,
                0,
                0,
                Some(taskbar),
                None,
                None,
                None,
            )?;
            WINDOW.set(window);
        }
        draw(window)?;
        let _ = ShowWindow(window, SW_SHOWNOACTIVATE);
        // Follows the tray as icons come and go.
        SetTimer(Some(window), EVERY_SECOND, 1000, None);
    }
    Ok(())
}

pub fn hide() {
    let window = WINDOW.get();
    unsafe {
        if IsWindow(Some(window)).as_bool() {
            let _ = KillTimer(Some(window), EVERY_SECOND);
            let _ = KillTimer(Some(window), HIDE_VOLUME);
            SHOW_VOLUME.set(false);
            stop_scroll(window);
            let _ = ShowWindow(window, SW_HIDE);
        }
    }
}

pub fn set_song(playing: bool, volume: i32, song: &str) {
    PLAYING.set(playing);
    VOLUME.set(volume);
    let song = song.encode_utf16().collect();
    let changed = SONG.with_borrow(|old| *old != song);
    SONG.set(song);
    if changed && SCROLL.get().is_some() {
        SCROLL.set(Some(Instant::now())); // the new song comes in from the right
    }
    unsafe {
        if IsWindow(Some(WINDOW.get())).as_bool() {
            let _ = draw(WINDOW.get());
        }
    }
}

fn read_options(numbers: &str) -> Option<Options> {
    let numbers: Vec<u32> = numbers.split(',').map(|n| n.parse().ok()).collect::<Option<_>>()?;
    let [song, cover, rest, speed, step] = numbers[..] else {
        return None;
    };
    Some(Options {
        song: song == 1,
        cover: cover == 1,
        rest: Duration::from_secs(rest.into()),
        speed: speed.clamp(20, 300),
        volume_step: step.clamp(1, 50) as i32,
    })
}

pub fn set_options(numbers: &str) {
    if let Some(options) = read_options(numbers) {
        OPTIONS.set(options);
        NEXT_SCROLL.set(Instant::now() + options.rest);
    }
}

/// `pixels` has 6 hex digits for each. Anything else than a whole cover means there is none.
pub fn set_cover(pixels: &str) {
    let pixels = pixels.as_bytes().chunks(6).map(|hex| u32::from_str_radix(str::from_utf8(hex).ok()?, 16).ok());
    let pixels = pixels.collect::<Option<Vec<_>>>().unwrap_or_default();
    COVER_PIXELS.set(if pixels.len() == (COVER * COVER) as usize { pixels } else { Vec::new() });
}

/// Whether the mouse has rested long enough, anywhere but on the strip. Called every second.
fn mouse_rested(window: HWND) -> bool {
    let (mut mouse, mut area) = (POINT::default(), RECT::default());
    unsafe {
        let _ = GetCursorPos(&mut mouse);
        let _ = GetWindowRect(window, &mut area);
    }
    let on_strip = (area.left..area.right).contains(&mouse.x) && (area.top..area.bottom).contains(&mouse.y);
    if MOUSE.replace(mouse) != mouse || on_strip {
        NEXT_SCROLL.set(Instant::now() + OPTIONS.get().rest);
    }
    Instant::now() >= NEXT_SCROLL.get()
}

/// Returns whether the song was scrolling by.
fn stop_scroll(window: HWND) -> bool {
    let was_scrolling = SCROLL.take().is_some();
    if was_scrolling {
        let _ = unsafe { KillTimer(Some(window), EVERY_FRAME) };
        NEXT_SCROLL.set(Instant::now() + OPTIONS.get().rest);
    }
    was_scrolling
}

fn act(action: Action) {
    ON_ACTION.with(|cell| {
        if let Some(on_action) = cell.get() {
            on_action(action);
        }
    });
}

extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        match message {
            WM_MOUSEACTIVATE => return LRESULT(MA_NOACTIVATE as isize),
            WM_MOUSEMOVE => {
                let button = button_at(window, l);
                let stopped = stop_scroll(window);
                if HOVER.replace(button) != button || stopped {
                    let _ = TrackMouseEvent(&mut TRACKMOUSEEVENT {
                        cbSize: size_of::<TRACKMOUSEEVENT>() as u32,
                        dwFlags: TME_LEAVE,
                        hwndTrack: window,
                        dwHoverTime: 0,
                    });
                    let _ = draw(window);
                }
            }
            WM_MOUSELEAVE => {
                HOVER.set(NONE);
                let _ = draw(window);
            }
            // The buttons can't be seen while the song scrolls by, so a click then only brings them back.
            WM_LBUTTONUP if stop_scroll(window) => _ = draw(window),
            WM_LBUTTONUP => {
                if let Some(action) = BUTTONS.get(button_at(window, l)) {
                    act(*action);
                }
            }
            WM_RBUTTONUP => act(Action::Open),
            WM_MOUSEWHEEL => {
                let moved = WHEEL.get() + (w.0 >> 16) as i16 as i32 * OPTIONS.get().volume_step;
                WHEEL.set(moved % WHEEL_CLICK);
                if moved / WHEEL_CLICK != 0 {
                    SHOW_VOLUME.set(true);
                    SetTimer(Some(window), HIDE_VOLUME, 1500, None); // starts over with each turn
                    act(Action::Volume(moved / WHEEL_CLICK));
                    let _ = draw(window);
                }
            }
            WM_TIMER => {
                if w.0 == HIDE_VOLUME {
                    let _ = KillTimer(Some(window), HIDE_VOLUME);
                    SHOW_VOLUME.set(false);
                }
                if w.0 == EVERY_SECOND
                    && mouse_rested(window)
                    && SCROLL.get().is_none()
                    && PLAYING.get()
                    && OPTIONS.get().song
                {
                    SCROLL.set(Some(Instant::now()));
                    SetTimer(Some(window), EVERY_FRAME, 30, None);
                }
                let scrolling = SCROLL.get().is_some();
                let _ = draw(window);
                if scrolling && SCROLL.get().is_none() {
                    let _ = draw(window); // it just stopped: show the buttons
                }
            }
            _ => return DefWindowProcW(window, message, w, l),
        }
    }
    LRESULT(0)
}

/// The button at a mouse position, or NONE on the volume bar above them.
fn button_at(window: HWND, l: LPARAM) -> usize {
    let mut area = RECT::default();
    let _ = unsafe { GetClientRect(window, &mut area) };
    let (x, y) = ((l.0 & 0xFFFF) as i16 as i32, (l.0 >> 16) as i16 as i32);
    if y < popup_height(unsafe { GetDpiForWindow(window) } as f32 / 96.0) {
        return NONE;
    }
    (x.max(0) as usize * BUTTONS.len() / area.right.max(1) as usize).min(BUTTONS.len() - 1)
}

fn light_taskbar() -> bool {
    let (mut value, mut size) = (0u32, 4u32);
    unsafe {
        let _ = RegGetValueW(
            HKEY_CURRENT_USER,
            w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"),
            w!("SystemUsesLightTheme"),
            RRF_RT_REG_DWORD,
            None,
            Some((&raw mut value).cast()),
            Some(&mut size),
        );
    }
    value == 1
}

/// How much taller the window is while the volume bar shows.
// shortcut: the bar is always above the buttons, so it can't be seen with the taskbar at the top of the screen.
fn popup_height(scale: f32) -> i32 {
    if SHOW_VOLUME.get() { ((POPUP.0 + POPUP.1) * scale).round() as i32 } else { 0 }
}

/// Distance from the middle of a pixel to the edge of a rounded box, negative inside.
fn edge(x: i32, y: i32, width: i32, height: i32, radius: f32) -> f32 {
    let (half_w, half_h) = (width as f32 / 2.0, height as f32 / 2.0);
    let dx = (x as f32 + 0.5 - half_w).abs() - (half_w - radius);
    let dy = (y as f32 + 0.5 - half_h).abs() - (half_h - radius);
    dx.max(0.0).hypot(dy.max(0.0)) + dx.max(dy).min(0.0) - radius
}

/// A pixel of the volume bar and its box: opaque, because it floats over whatever is above the taskbar.
fn volume_pixel(x: i32, y: i32, width: i32, scale: f32, light: bool) -> u32 {
    let height = (POPUP.0 * scale).round() as i32;
    let (margin, thick) = ((12.0 * scale) as i32, (4.0 * scale).round() as i32);
    let length = width - 2 * margin;
    let alpha = (0.5 - edge(x, y, width, height, height as f32 / 2.0)).clamp(0.0, 1.0);
    let bar = (0.5 - edge(x - margin, y - (height - thick) / 2, length, thick, thick as f32 / 2.0)).clamp(0.0, 1.0);
    let [back, empty, full] = if light { [243.0, 200.0, 28.0] } else { [44.0, 90.0, 255.0] };
    let ink = if x - margin < length * VOLUME.get() / 100 { full } else { empty };
    let grey = ((back + (ink - back) * bar) * alpha) as u32;
    ((alpha * 255.0) as u32) << 24 | grey * 0x010101
}

/// Opacity (0 to 255) of the rounded box at a pixel, before the icons are added.
fn box_alpha(x: i32, y: i32, width: i32, height: i32, scale: f32, hovered: bool) -> u8 {
    let edge = edge(x, y, width, height, 10.0 * scale);
    let inside = (0.5 - edge).clamp(0.0, 1.0);
    let border = inside * (edge + 0.5 + scale).clamp(0.0, 1.0);
    let fill = if hovered { 46.0 } else { 16.0 };
    // Never 0 inside: Windows sends clicks on fully clear pixels to the window below.
    (inside * fill).max(border * 90.0) as u8
}

unsafe fn draw(window: HWND) -> Result<()> {
    unsafe {
        let taskbar = FindWindowW(w!("Shell_TrayWnd"), None)?;
        let tray = FindWindowExW(Some(taskbar), None, w!("TrayNotifyWnd"), None)?;
        let (mut bar_area, mut tray_area) = (RECT::default(), RECT::default());
        GetWindowRect(taskbar, &mut bar_area)?;
        GetWindowRect(tray, &mut tray_area)?;
        // A vertical taskbar has no room for the strip; the tray menu has the same buttons.
        if bar_area.bottom - bar_area.top > bar_area.right - bar_area.left {
            let _ = ShowWindow(window, SW_HIDE);
            return Err(windows::core::Error::empty());
        }

        let scale = GetDpiForWindow(taskbar) as f32 / 96.0;
        let px = |value: f32| (value * scale).round() as i32;
        let button = px(BUTTON_WIDTH);
        let (width, height) = (button * BUTTONS.len() as i32, bar_area.bottom - bar_area.top - px(10.0));
        if height <= 0 {
            return Ok(());
        }
        let top = popup_height(scale); // the buttons start below the volume bar

        let screen = GetDC(None);
        let dc = CreateCompatibleDC(Some(screen));
        let mut pixels = std::ptr::null_mut();
        let bitmap = CreateDIBSection(
            Some(dc),
            &BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: width,
                    biHeight: -(top + height), // top row first
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                },
                ..Default::default()
            },
            DIB_RGB_COLORS,
            &mut pixels,
            None,
            0,
        );
        let result = bitmap.and_then(|bitmap| {
            let old_bitmap = SelectObject(dc, bitmap.into());
            let scroll = SCROLL.get();
            let cover = COVER_PIXELS.with_borrow(|pixels| pixels.clone());
            let show_cover = scroll.is_some() && OPTIONS.get().cover && !cover.is_empty();
            // The cover's place: `gap` from the left, top and bottom of the box.
            let gap = px(5.0);
            let side = height - 2 * gap;
            let song_left = if show_cover { gap + side } else { 0 };
            let font = CreateFontW(
                -px(if scroll.is_some() { 14.0 } else { 16.0 }),
                0,
                0,
                0,
                400,
                0,
                0,
                0,
                DEFAULT_CHARSET,
                Default::default(),
                Default::default(),
                ANTIALIASED_QUALITY,
                0,
                if scroll.is_some() { w!("Segoe UI") } else { w!("Segoe MDL2 Assets") },
            );
            let old_font = SelectObject(dc, font.into());

            // White on black: each pixel's brightness then becomes its opacity.
            SetBkMode(dc, TRANSPARENT);
            SetTextColor(dc, COLORREF(0xFFFFFF));
            if let Some(start) = scroll {
                let mut song = SONG.with_borrow(|song| song.clone());
                let mut area = RECT::default();
                DrawTextW(dc, &mut song, &mut area, DT_CALCRECT | DT_SINGLELINE | DT_NOPREFIX);
                let length = area.right;
                let left = width - px(start.elapsed().as_secs_f32() * OPTIONS.get().speed as f32);
                area = RECT { left, top, right: left + length, bottom: top + height };
                DrawTextW(dc, &mut song, &mut area, DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                if area.right < song_left {
                    if PLAYING.get() && OPTIONS.get().song {
                        SCROLL.set(Some(Instant::now())); // once more
                    } else {
                        stop_scroll(window);
                    }
                }
                if show_cover {
                    SetStretchBltMode(dc, HALFTONE);
                    let format = BITMAPINFO {
                        bmiHeader: BITMAPINFOHEADER {
                            biSize: size_of::<BITMAPINFOHEADER>() as u32,
                            biWidth: COVER,
                            biHeight: -COVER,
                            biPlanes: 1,
                            biBitCount: 32,
                            ..Default::default()
                        },
                        ..Default::default()
                    };
                    let pixels = Some(cover.as_ptr().cast());
                    StretchDIBits(dc, gap, top + gap, side, side, 0, 0, COVER, COVER, pixels, &format, DIB_RGB_COLORS, SRCCOPY);
                }
            } else {
                let middle = if PLAYING.get() { 0xE769 } else { 0xE768 };
                for (i, icon) in [0xE892u16, middle, 0xE893, 0xE8A7].into_iter().enumerate() {
                    let left = i as i32 * button;
                    let mut area = RECT { left, top, right: left + button, bottom: top + height };
                    DrawTextW(dc, &mut [icon], &mut area, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
                }
            }
            let _ = GdiFlush();

            let light = light_taskbar();
            let ink = if light { 0 } else { 0x010101 };
            let pixels =
                std::slice::from_raw_parts_mut(pixels.cast::<u32>(), (width * (top + height)) as usize);
            for (i, pixel) in pixels.iter_mut().enumerate() {
                let (x, y) = (i as i32 % width, i as i32 / width - top);
                if y < 0 {
                    let y = y + top;
                    let in_box = y < px(POPUP.0);
                    *pixel = if in_box { volume_pixel(x, y, width, scale, light) } else { 0 };
                    continue;
                }
                let hovered = scroll.is_none() && HOVER.get() == (x / button) as usize;
                if show_cover && edge(x - gap, y - gap, side, side, 5.0 * scale) < 0.0 {
                    *pixel |= 0xFF00_0000;
                    continue;
                }
                // The song fades out towards both ends.
                let from_end = (x - song_left).min(width - 1 - x);
                let fade = if scroll.is_some() { (from_end * 255 / px(14.0)).clamp(0, 255) as u32 } else { 255 };
                let icon = ((*pixel & 0xFF) * fade / 255) as u8;
                let alpha = icon.max(box_alpha(x, y, width, height, scale, hovered)) as u32;
                *pixel = alpha << 24 | alpha * ink;
            }

            let result = UpdateLayeredWindow(
                window,
                Some(screen),
                Some(&POINT {
                    x: tray_area.left - width - px(8.0),
                    y: bar_area.top + px(5.0) - top,
                }),
                Some(&SIZE {
                    cx: width,
                    cy: top + height,
                }),
                Some(dc),
                Some(&POINT::default()),
                COLORREF(0),
                Some(&BLENDFUNCTION {
                    BlendOp: AC_SRC_OVER as u8,
                    SourceConstantAlpha: 255,
                    AlphaFormat: AC_SRC_ALPHA as u8,
                    ..Default::default()
                }),
                ULW_ALPHA,
            );
            SelectObject(dc, old_font);
            SelectObject(dc, old_bitmap);
            let _ = DeleteObject(font.into());
            let _ = DeleteObject(bitmap.into());
            result
        });
        let _ = DeleteDC(dc);
        ReleaseDC(None, screen);
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_options() {
        let options = read_options("1,0,5,60,5").unwrap();
        assert!(options.song && !options.cover);
        assert_eq!((options.rest.as_secs(), options.speed, options.volume_step), (5, 60, 5));
        assert_eq!(read_options("1,1,5,0,0").unwrap().speed, 20); // 0 would never finish scrolling
        for bad in ["", "1,1,5", "1,1,-5,60,5", "1,1,5,60,5,9", "a,b,c,d,e"] {
            assert_eq!(read_options(bad), None, "{bad}");
        }
    }

    #[test]
    fn only_takes_whole_covers() {
        let whole = "0a0b0c".repeat((COVER * COVER) as usize);
        set_cover(&whole);
        assert_eq!(COVER_PIXELS.with_borrow(|pixels| pixels[0]), 0x0A0B0C);
        for bad in ["", "0a0b0c", &whole[6..], &"x".repeat(whole.len())] {
            set_cover(bad);
            assert!(COVER_PIXELS.with_borrow(|pixels| pixels.is_empty()));
        }
    }
}

//! Previous / Play / Next / Open on the taskbar, left of the tray, while the panel is closed.
//! A right click opens the panel too, and the mouse wheel changes the volume and pops up a bar that shows it.
//! While the mouse is elsewhere, the song scrolls across it with its cover, over and over. Or, if the user wants, it
//! does so all the time, above smaller buttons.
//! It goes away while the taskbar can't be seen, for example behind a full-screen app.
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
            AC_SRC_ALPHA, AC_SRC_OVER, ANTIALIASED_QUALITY, BI_RGB, BLACKNESS, BITMAPINFO, BITMAPINFOHEADER,
            BLENDFUNCTION, CreateCompatibleDC, CreateDIBSection, CreateFontW, DEFAULT_CHARSET,
            DIB_RGB_COLORS, DT_CALCRECT, DT_CENTER, DT_END_ELLIPSIS, DT_NOPREFIX, DT_SINGLELINE, DT_VCENTER, DeleteDC, DeleteObject,
            DrawTextW, GdiFlush, GetDC, GetMonitorInfoW, HALFTONE, MONITOR_DEFAULTTONEAREST, MONITORINFOEXW, MonitorFromWindow, PatBlt, ReleaseDC, SRCCOPY, SelectObject, SetBkMode, SetStretchBltMode, SetTextColor, SetViewportOrgEx, StretchDIBits,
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
                GA_ROOT, GetAncestor, GetClientRect, GetCursorPos, GetWindowRect, HWND_TOPMOST, IDC_HAND, IsWindow, IsWindowVisible, KillTimer, LoadCursorW, MA_NOACTIVATE,
                RegisterClassW, SW_HIDE, SW_SHOWNOACTIVATE, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOOWNERZORDER, SWP_NOSIZE, SPI_GETCLIENTAREAANIMATION, SetTimer, SetWindowPos, ShowWindow, SystemParametersInfoW, ULW_ALPHA,
                UpdateLayeredWindow, WM_LBUTTONUP, WM_MOUSEACTIVATE, WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONUP, WM_TIMER,
                WNDCLASSW, WS_EX_LAYERED, WindowFromPoint, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
            },
        },
    },
    core::{BOOL, PCWSTR, Result, w},
};

const CLASS: PCWSTR = w!("ytm-tray-strip");
const BUTTON_WIDTH: f32 = 44.0;
const NONE: usize = usize::MAX;
const EVERY_SECOND: usize = 1;
const EVERY_FRAME: usize = 2;
const HIDE_VOLUME: usize = 3;
const SHOW_TIP: usize = 4;
const FOLLOW_TASKBAR: usize = 5;
const APPEAR: usize = 6;
/// How long the strip takes to fade in.
const FADE: Duration = Duration::from_millis(180);
/// The box that pops up above the buttons: its height with the volume bar, with a song, and the gap below it.
const VOLUME_BOX: f32 = 24.0;
const TIP_BOX: f32 = 42.0;
const GAP: f32 = 11.0;
const BUTTONS: [Action; 4] = [Action::Previous, Action::Toggle, Action::Next, Action::Open];
const WHEEL_CLICK: i32 = 120;
/// Width and height of the cover that the page sends.
const COVER: i32 = 64;
/// For the pill while there is no cover.
const NO_COLOR: u32 = 0x606060;
/// Between the end of a song that scrolls through the pill and its beginning.
const PILL_GAP: f32 = 40.0;

/// What the user chose on the Settings page. panel.js has the starting values and sends them at once.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
struct Options {
    song: bool,
    cover: bool,
    /// How long after the mouse left the song starts to scroll by.
    delay: Duration,
    /// Logical pixels per second.
    speed: u32,
    volume_step: i32,
    /// The song above the buttons, instead of taking turns with them.
    stacked: bool,
    /// Whether resting the mouse on an arrow shows the song it leads to, and for how many milliseconds.
    tips: bool,
    tip_delay: u32,
    /// The song in a pill with the color of its cover, and the buttons only under the mouse.
    pill: bool,
}

#[derive(Clone, Copy)]
pub enum Action {
    Previous,
    Toggle,
    Next,
    Open,
    /// Points to add to the volume, which goes from 0 to 100, or to 300 with a boost.
    Volume(i32),
}

thread_local! {
    static WINDOW: Cell<HWND> = const { Cell::new(HWND(std::ptr::null_mut())) };
    /// The taskbar that it was made for. Not asked from Windows, which sometimes makes it without an owner.
    static TASKBAR: Cell<HWND> = const { Cell::new(HWND(std::ptr::null_mut())) };
    static PLAYING: Cell<bool> = const { Cell::new(false) };
    static VOLUME: Cell<i32> = const { Cell::new(0) };
    /// Whether someone is listening together with the user.
    static TOGETHER: Cell<bool> = const { Cell::new(false) };
    static SHOW_VOLUME: Cell<bool> = const { Cell::new(false) };
    /// Whether the mouse has been on an arrow for long enough.
    static TIP: Cell<bool> = const { Cell::new(false) };
    /// Title and artist of the previous and of the next song. Empty if there is none.
    static AROUND: RefCell<[[Vec<u16>; 2]; 2]> = RefCell::default();
    static OPTIONS: Cell<Options> = Cell::default();
    static COVER_PIXELS: RefCell<Vec<u32>> = const { RefCell::new(Vec::new()) };
    /// The strongest color of the cover, as 0xRRGGBB.
    static COLOR: Cell<u32> = const { Cell::new(NO_COLOR) };
    /// Whether the song is too long for the pill, so that it has to scroll.
    static LONG: Cell<bool> = const { Cell::new(false) };
    static SONG: RefCell<Vec<u16>> = const { RefCell::new(Vec::new()) };
    /// When the song last started to scroll by, or None while the buttons show.
    static SCROLL: Cell<Option<Instant>> = const { Cell::new(None) };
    /// When the strip came up, while it fades in.
    static APPEARED: Cell<Option<Instant>> = const { Cell::new(None) };
    static NEXT_SCROLL: Cell<Instant> = Cell::new(Instant::now());
    /// The number of the monitor whose taskbar it is on, or 0 for the main one.
    static SCREEN: Cell<u32> = const { Cell::new(0) };
    static TASKBAR_AREA: Cell<RECT> = Cell::default();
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

/// The strip isn't there while the user changes this. It goes to the other taskbar when it comes up again.
pub fn set_screen(number: u32) {
    SCREEN.set(number);
}

/// The taskbar on the monitor that the user chose, or the main one if there is none: Windows may be set to have only that.
fn find_taskbar() -> Result<HWND> {
    let main = unsafe { FindWindowW(w!("Shell_TrayWnd"), None) }?;
    let wanted = SCREEN.get();
    let (mut bar, mut before) = (main, None);
    while wanted > 0 && screen_of(bar) != wanted {
        let Ok(next) = (unsafe { FindWindowExW(None, before, w!("Shell_SecondaryTrayWnd"), None) }) else { return Ok(main) };
        (bar, before) = (next, Some(next));
    }
    Ok(bar)
}

fn screen_of(window: HWND) -> u32 {
    let mut info = MONITORINFOEXW::default();
    info.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
    let _ = unsafe { GetMonitorInfoW(MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST), (&raw mut info).cast()) };
    let name = String::from_utf16_lossy(&info.szDevice);
    crate::place::number(name.trim_end_matches('\0'))
}

pub fn show() {
    // Without a taskbar to sit on there is no strip; the tray menu has the same buttons.
    let _ = try_show();
}

pub fn is_visible() -> bool {
    unsafe { IsWindowVisible(WINDOW.get()).as_bool() }
}

fn try_show() -> Result<()> {
    unsafe {
        let mut window = WINDOW.get();
        let taskbar = find_taskbar()?;
        // shortcut: if Explorer restarts, the strip stays behind the new taskbar until the panel next closes.
        if TASKBAR.replace(taskbar) != taskbar || !IsWindow(Some(window)).as_bool() {
            conceal(window); // its timers go with it, so nothing may count on them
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
        follow_taskbar(window);
        SetTimer(Some(window), FOLLOW_TASKBAR, 250, None);
        // Also moves along as tray icons come and go.
        SetTimer(Some(window), EVERY_SECOND, 1000, None);
    }
    Ok(())
}

/// Windows leaves the strip on top when something covers the taskbar, and may put it behind when the taskbar comes
/// back, so it has to come and go by itself.
fn follow_taskbar(window: HWND) {
    let shown = is_visible();
    let taskbar = find_taskbar().unwrap_or_default();
    if !taskbar.is_invalid() && TASKBAR.get() != taskbar {
        return show(); // the monitor was connected again
    }
    let (mut bar, mut strip) = (RECT::default(), RECT::default());
    let taskbar_at = |x, y| unsafe { GetAncestor(WindowFromPoint(POINT { x, y }), GA_ROOT) } == taskbar;
    let _ = unsafe { GetWindowRect(taskbar, &mut bar) };
    // Full-screen apps cover the taskbar, and it slides off the screen if Windows is set to hide it.
    // In several places, because a menu or the strip itself can be over one of them.
    if !(1..8).any(|i| taskbar_at(bar.left + (bar.right - bar.left) * i / 8, (bar.top + bar.bottom) / 2)) {
        if shown {
            conceal(window);
        }
        return;
    }
    let moved = TASKBAR_AREA.replace(bar) != bar;
    if !shown {
        APPEARED.set(animated().then(Instant::now));
    }
    if (moved || !shown) && unsafe { draw(window) }.is_err() {
        return;
    }
    unsafe {
        if !shown {
            let _ = ShowWindow(window, SW_SHOWNOACTIVATE);
            SetTimer(Some(window), APPEAR, 15, None);
            NEXT_SCROLL.set(Instant::now() + OPTIONS.get().delay); // the buttons first
        }
        let _ = GetWindowRect(window, &mut strip);
        if taskbar_at((strip.left + strip.right) / 2, strip.bottom - 5) {
            let only_order = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER;
            let _ = SetWindowPos(window, Some(HWND_TOPMOST), 0, 0, 0, 0, only_order);
        }
    }
}

/// Whether Windows is set to show animations.
pub fn animated() -> bool {
    let mut on = BOOL(1);
    let _ = unsafe { SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, Some((&raw mut on).cast()), Default::default()) };
    on.as_bool()
}

fn conceal(window: HWND) {
    unsafe {
        let _ = KillTimer(Some(window), HIDE_VOLUME);
        let _ = KillTimer(Some(window), APPEAR);
        SHOW_VOLUME.set(false);
        HOVER.set(NONE);
        wait_for_tip(window);
        stop_scroll(window);
        let _ = ShowWindow(window, SW_HIDE);
    }
}

pub fn hide() {
    let window = WINDOW.get();
    unsafe {
        if IsWindow(Some(window)).as_bool() {
            let _ = KillTimer(Some(window), EVERY_SECOND);
            let _ = KillTimer(Some(window), FOLLOW_TASKBAR);
            conceal(window);
        }
    }
}

pub fn set_song(playing: bool, volume: i32, song: &str) {
    PLAYING.set(playing);
    VOLUME.set(volume);
    let song = song.encode_utf16().collect();
    let changed = SONG.with_borrow(|old| *old != song);
    SONG.set(song);
    if !has_song() {
        COLOR.set(NO_COLOR);
        AROUND.take(); // the page started again, for example after signing out
        stop_scroll(WINDOW.get()); // DrawTextW crashes on an empty text
    } else if changed && OPTIONS.get().pill {
        stop_scroll(WINDOW.get());
        NEXT_SCROLL.set(Instant::now() + OPTIONS.get().delay); // its beginning first
    } else if changed && SCROLL.get().is_some() {
        SCROLL.set(Some(Instant::now())); // the new song comes in from the right
    }
    redraw();
}

pub fn set_together(on: bool) {
    if TOGETHER.replace(on) != on {
        redraw();
    }
}

/// Each song is its title and its artist in two lines, or empty.
pub fn set_around(previous: &str, next: &str) {
    AROUND.set([previous, next].map(|song| {
        let (title, artist) = song.split_once('\n').unwrap_or((song, ""));
        [title, artist].map(|words| words.encode_utf16().collect())
    }));
    redraw();
}

fn redraw() {
    unsafe {
        if IsWindow(Some(WINDOW.get())).as_bool() {
            let _ = draw(WINDOW.get());
        }
    }
}

fn read_options(numbers: &str) -> Option<Options> {
    let numbers: Vec<u32> = numbers.split(',').map(|n| n.parse().ok()).collect::<Option<_>>()?;
    let [song, cover, delay, speed, step, stacked, tips, tip_delay, style] = numbers[..] else {
        return None;
    };
    Some(Options {
        song: song == 1,
        cover: cover == 1,
        delay: Duration::from_secs(delay.into()),
        speed: speed.clamp(20, 300),
        volume_step: step.clamp(1, 50) as i32,
        stacked: stacked == 1,
        tips: tips == 1,
        tip_delay,
        pill: style == 1,
    })
}

pub fn set_options(numbers: &str) {
    if let Some(options) = read_options(numbers) {
        OPTIONS.set(options);
        stop_scroll(WINDOW.get()); // the styles don't scroll the same way
        NEXT_SCROLL.set(Instant::now() + options.delay);
        redraw();
    }
}

/// `pixels` has 6 hex digits for each. Anything else than a whole cover means there is none.
pub fn set_cover(pixels: &str) {
    let pixels = pixels.as_bytes().chunks(6).map(|hex| u32::from_str_radix(str::from_utf8(hex).ok()?, 16).ok());
    let pixels = pixels.collect::<Option<Vec<_>>>().unwrap_or_default();
    COVER_PIXELS.set(if pixels.len() == (COVER * COVER) as usize { pixels } else { Vec::new() });
}

/// `color` has 6 hex digits, or none without a cover.
pub fn set_color(color: &str) {
    COLOR.set(u32::from_str_radix(color, 16).ok().filter(|_| color.len() == 6).unwrap_or(NO_COLOR));
    redraw();
}

/// The colors of the pill and of what is written on it, for this color of a cover. They are always easy to read.
fn pill_colors(color: u32) -> (u32, u32) {
    let [_, parts @ ..] = color.to_be_bytes();
    let scaled = |by: f32| parts.iter().fold(0, |all, part| all << 8 | (f32::from(*part) * by).round().min(255.0) as u32);
    // How bright it looks, from 0 to 1.
    let [red, green, blue] = parts.map(|part| (f32::from(part) / 255.0).powf(2.2));
    let light = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    let strongest = parts.into_iter().max().unwrap_or(0);
    let weakest = parts.into_iter().min().unwrap_or(0);
    if weakest > 215 {
        (scaled(215.0 / f32::from(weakest)), 0x000000) // or it can't be told from a light taskbar
    } else if light > 0.4 {
        (color, 0x000000)
    } else if light > 0.17 {
        (scaled((0.17 / light).powf(1.0 / 2.2)), 0xFFFFFF) // a little darker, for white letters
    } else if strongest < 96 {
        (if strongest == 0 { NO_COLOR } else { scaled(96.0 / f32::from(strongest)) }, 0xFFFFFF) // or it can't be told from the taskbar
    } else {
        (color, 0xFFFFFF)
    }
}

/// A round sign with a play symbol, like the one of YouTube Music: how much of a pixel it covers, from 0 to 1.
fn sign(x: i32, y: i32, size: i32) -> f32 {
    let half = size as f32 / 2.0;
    let (x, y) = ((x as f32 + 0.5) / half - 1.0, (y as f32 + 0.5) / half - 1.0); // -1 to 1
    let covers = |inside: f32| (inside * half + 0.5).clamp(0.0, 1.0);
    let away = x.hypot(y);
    let ring = covers(0.07 - (away - 0.68).abs());
    let play = covers((x + 0.22).min(0.511 * (0.42 - x) - 0.86 * y.abs()));
    covers(1.0 - away) * (1.0 - ring.max(play))
}

/// A pixel with `ink` on `color`, where `covered` is how much of it the ink takes, and `inside` how much of it there is.
fn pill_pixel((color, ink): (u32, u32), covered: f32, inside: f32) -> u32 {
    let part = |shift: u32| {
        let [back, front] = [color, ink].map(|color| (color >> shift & 0xFF) as f32);
        (((back + (front - back) * covered) * inside).round() as u32) << shift
    };
    ((inside * 255.0).round() as u32) << 24 | part(16) | part(8) | part(0)
}

fn has_song() -> bool {
    SONG.with_borrow(|song| !song.is_empty())
}

/// Whether the song shows above the buttons now.
fn stacked() -> bool {
    OPTIONS.get().stacked && !OPTIONS.get().pill && has_song()
}

/// Height of the song's row while it is above the buttons.
fn song_row(height: i32, scale: f32) -> i32 {
    height / 2 + scale.round() as i32
}

/// Whether the mouse has been off the strip for long enough. Called every second.
fn mouse_away(window: HWND) -> bool {
    let (mut mouse, mut area) = (POINT::default(), RECT::default());
    unsafe {
        let _ = GetCursorPos(&mut mouse);
        let _ = GetWindowRect(window, &mut area);
    }
    let on_strip = (area.left..area.right).contains(&mouse.x) && (area.top..area.bottom).contains(&mouse.y);
    if on_strip {
        NEXT_SCROLL.set(Instant::now() + OPTIONS.get().delay);
    }
    Instant::now() >= NEXT_SCROLL.get()
}

/// Returns whether the song was scrolling by.
fn stop_scroll(window: HWND) -> bool {
    let was_scrolling = SCROLL.take().is_some();
    if was_scrolling {
        let _ = unsafe { KillTimer(Some(window), EVERY_FRAME) };
        NEXT_SCROLL.set(Instant::now() + OPTIONS.get().delay);
    }
    was_scrolling
}

/// Starts over when the mouse comes to another button.
fn wait_for_tip(window: HWND) {
    TIP.set(false);
    unsafe {
        let _ = KillTimer(Some(window), SHOW_TIP);
        if OPTIONS.get().tips && matches!(BUTTONS.get(HOVER.get()), Some(Action::Previous | Action::Next)) {
            SetTimer(Some(window), SHOW_TIP, OPTIONS.get().tip_delay, None);
        }
    }
}

/// Title and artist of the song that the arrow under the mouse leads to, once it is time to show them.
fn tip() -> Option<[Vec<u16>; 2]> {
    let song = match BUTTONS.get(HOVER.get()) {
        Some(Action::Previous) if TIP.get() => 0,
        Some(Action::Next) if TIP.get() => 1,
        _ => return None,
    };
    AROUND.with_borrow(|around| around[song].clone()).into()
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
                let stopped = !stacked() && stop_scroll(window);
                let moved = HOVER.replace(button) != button;
                if moved {
                    wait_for_tip(window);
                }
                if moved || stopped {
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
                wait_for_tip(window);
                let _ = draw(window);
            }
            // The buttons can't be seen while the song scrolls by, so a click then only brings them back.
            WM_LBUTTONUP if !stacked() && stop_scroll(window) => _ = draw(window),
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
            WM_TIMER if w.0 == FOLLOW_TASKBAR => follow_taskbar(window),
            WM_TIMER if !is_visible() => {}
            WM_TIMER => {
                if w.0 == APPEAR && APPEARED.get().is_none_or(|since| since.elapsed() >= FADE) {
                    let _ = KillTimer(Some(window), APPEAR);
                    APPEARED.set(None);
                }
                if w.0 == SHOW_TIP {
                    let _ = KillTimer(Some(window), SHOW_TIP);
                    TIP.set(true);
                }
                if w.0 == HIDE_VOLUME {
                    let _ = KillTimer(Some(window), HIDE_VOLUME);
                    SHOW_VOLUME.set(false);
                }
                if w.0 == EVERY_SECOND
                    && (mouse_away(window) && if OPTIONS.get().pill { LONG.get() } else { OPTIONS.get().song } || stacked())
                    && SCROLL.get().is_none()
                    && PLAYING.get()
                    && has_song()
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

/// The button at a mouse position, or NONE on what popped up above them. The tab and a song above them open the panel.
fn button_at(window: HWND, l: LPARAM) -> usize {
    let mut area = RECT::default();
    let _ = unsafe { GetClientRect(window, &mut area) };
    let (x, y) = ((l.0 & 0xFFFF) as i16 as i32, (l.0 >> 16) as i16 as i32);
    let scale = unsafe { GetDpiForWindow(window) } as f32 / 96.0;
    let top = popup_height(scale);
    if y < top {
        return NONE;
    }
    let tab = tab_width(scale);
    if x < tab || stacked() && y - top < song_row(area.bottom - top, scale) {
        return BUTTONS.len() - 1;
    }
    ((x - tab) as usize * BUTTONS.len() / (area.right - tab).max(1) as usize).min(BUTTONS.len() - 1)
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

/// Height of the box above the buttons in logical pixels, or 0 while there is none.
fn popup_box() -> f32 {
    if SHOW_VOLUME.get() {
        VOLUME_BOX
    } else if tip().is_some_and(|[title, _]| !title.is_empty()) {
        TIP_BOX
    } else {
        0.0
    }
}

/// How much taller the window is while something pops up above the buttons.
// shortcut: it is always above them, so it can't be seen with the taskbar at the top of the screen.
fn popup_height(scale: f32) -> i32 {
    let height = popup_box();
    if height > 0.0 { ((height + GAP) * scale).round() as i32 } else { 0 }
}

/// Width of the tab at the left end, which shows two people while the user listens together with someone.
fn tab_width(scale: f32) -> i32 {
    if TOGETHER.get() { (17.0 * scale).round() as i32 } else { 0 }
}

/// Distance from the middle of a pixel to the edge of a rounded box, negative inside.
fn edge(x: i32, y: i32, width: i32, height: i32, radius: f32) -> f32 {
    let (half_w, half_h) = (width as f32 / 2.0, height as f32 / 2.0);
    let dx = (x as f32 + 0.5 - half_w).abs() - (half_w - radius);
    let dy = (y as f32 + 0.5 - half_h).abs() - (half_h - radius);
    // The square root only where it is round: this runs for every pixel, 32 times a second while a song scrolls by.
    (if dx > 0.0 && dy > 0.0 { dx.hypot(dy) } else { dx.max(dy) }) - radius
}

/// A pixel of the box above the buttons: opaque, because it floats over whatever is above the taskbar.
/// `text` is how much of the pixel letters cover, up to 255. The volume bar has none and is drawn here.
fn popup_pixel(x: i32, y: i32, width: i32, height: i32, scale: f32, light: bool, text: u32) -> u32 {
    let alpha = (0.5 - edge(x, y, width, height, VOLUME_BOX * scale / 2.0)).clamp(0.0, 1.0);
    let [back, empty, full] = if light { [243.0, 200.0, 28.0] } else { [44.0, 90.0, 255.0] };
    let (mut ink, mut covered) = ([full; 3], text as f32 / 255.0);
    if SHOW_VOLUME.get() {
        let (margin, thick) = ((12.0 * scale) as i32, (4.0 * scale).round() as i32);
        let length = width - 2 * margin;
        covered = (0.5 - edge(x - margin, y - (height - thick) / 2, length, thick, thick as f32 / 2.0)).clamp(0.0, 1.0);
        let reaches = |percent| x - margin < length * percent / 100;
        // What is above 100 starts again from the left, in the color of the panel's own bar.
        if reaches((VOLUME.get() - 100) / 2) {
            ink = if light { [184.0, 106.0, 0.0] } else { [255.0, 176.0, 46.0] };
        } else if !reaches(VOLUME.get()) {
            ink = [empty; 3];
        }
    }
    ink.iter().fold((alpha * 255.0) as u32, |pixel, ink| pixel << 8 | ((back + (ink - back) * covered) * alpha) as u32)
}

/// Like `edge`, for the box together with its tab, which is left of 0.
fn box_edge(x: i32, y: i32, width: i32, height: i32, radius: f32, scale: f32) -> f32 {
    let edge = edge(x, y, width, height, radius);
    let tab = tab_width(scale);
    if tab > 0 {
        // It reaches into the box, so that there is no line between them.
        let (tab_height, inside) = ((26.0 * scale).round() as i32, (10.0 * scale) as i32);
        return edge.min(self::edge(x + tab, y - (height - tab_height) / 2, tab + inside, tab_height, 4.0 * scale));
    }
    edge
}

/// Opacity (0 to 255) of the rounded box at a pixel, before the icons are added. The tab is left of 0.
fn box_alpha(x: i32, y: i32, width: i32, height: i32, scale: f32, hovered: bool) -> u8 {
    let edge = box_edge(x, y, width, height, 10.0 * scale, scale);
    let inside = (0.5 - edge).clamp(0.0, 1.0);
    let border = inside * (edge + 0.5 + scale).clamp(0.0, 1.0);
    let fill = if hovered { 46.0 } else { 16.0 };
    // Never 0 inside: Windows sends clicks on fully clear pixels to the window below.
    (inside * fill).max(border * 90.0) as u8
}

unsafe fn draw(window: HWND) -> Result<()> {
    unsafe {
        let taskbar = find_taskbar()?;
        let (mut bar_area, mut tray_area) = (RECT::default(), RECT::default());
        GetWindowRect(taskbar, &mut bar_area)?;
        match FindWindowExW(Some(taskbar), None, w!("TrayNotifyWnd"), None) {
            Ok(tray) => GetWindowRect(tray, &mut tray_area)?,
            // shortcut: on other monitors there is only a clock, and no window that tells its place. This is wide enough for it.
            Err(_) => tray_area.left = bar_area.right - (130.0 * GetDpiForWindow(taskbar) as f32 / 96.0) as i32,
        }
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
        let top = popup_height(scale); // the buttons start below what popped up
        let popup = px(popup_box());
        let tab = tab_width(scale);
        let full_width = tab + width;

        let screen = GetDC(None);
        let dc = CreateCompatibleDC(Some(screen));
        let mut pixels = std::ptr::null_mut();
        let bitmap = CreateDIBSection(
            Some(dc),
            &BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: full_width,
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
            let stacked = stacked();
            let pill = OPTIONS.get().pill;
            let show_song = if pill { has_song() && HOVER.get() == NONE } else { stacked || scroll.is_some() };
            let show_cover = show_song && !pill && OPTIONS.get().cover && !cover.is_empty();
            let song_height = if stacked { song_row(height, scale) } else { height };
            // The cover's place in the box. Above the buttons it has to stay clear of the round corner.
            let (cover_left, cover_top) = if stacked { (px(8.0), px(3.0)) } else { (px(5.0), px(5.0)) };
            let side = if stacked { song_height - px(4.0) } else { height - 2 * cover_top };
            // In the pill, the round sign is left of the song.
            let (sign_left, sign_size) = (height * 9 / 25, height * 3 / 5);
            let song_left = if pill { height * 6 / 5 } else if show_cover { cover_left + side } else { 0 };
            let song_right = width - height / 3; // of the pill
            let make_font = |size: f32, name: PCWSTR| CreateFontW(
                -px(size),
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
                name,
            );
            let song_font = make_font(if stacked { 12.0 } else { 14.0 }, w!("Segoe UI"));
            let icon_font = make_font(if stacked { 11.0 } else { 16.0 }, w!("Segoe MDL2 Assets"));
            let sign_font = make_font(11.0, w!("Segoe MDL2 Assets"));
            let tip_font = make_font(12.0, w!("Segoe UI"));
            let old_font = SelectObject(dc, song_font.into());

            let _ = SetViewportOrgEx(dc, tab, 0, None); // the tab is left of 0
            // White on black: each pixel's brightness then becomes its opacity.
            SetBkMode(dc, TRANSPARENT);
            SetTextColor(dc, COLORREF(0xFFFFFF));
            if show_song {
                let mut song = SONG.with_borrow(|song| song.clone());
                let mut area = RECT::default();
                DrawTextW(dc, &mut song, &mut area, DT_CALCRECT | DT_SINGLELINE | DT_NOPREFIX);
                let length = area.right;
                let moved = |start: Instant| px(start.elapsed().as_secs_f32() * OPTIONS.get().speed as f32);
                if pill {
                    LONG.set(length > song_right - song_left);
                }
                let left = match scroll {
                    Some(start) if pill => song_left - moved(start),
                    Some(start) => width - moved(start),
                    None if pill => song_left,
                    None => song_left + px(8.0), // paused: it stands still
                };
                area = RECT { left, top, right: left + length, bottom: top + song_height };
                DrawTextW(dc, &mut song, &mut area, DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                if pill && scroll.is_some() {
                    // It leaves at one end and comes back at the other. There it stands still for a while.
                    let round = length + px(PILL_GAP);
                    area = RECT { left: left + round, right: left + round + length, ..area };
                    DrawTextW(dc, &mut song, &mut area, DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                    if area.left <= song_left {
                        stop_scroll(window);
                    }
                } else if scroll.is_some() && area.right < song_left {
                    if PLAYING.get() && (stacked || OPTIONS.get().song) {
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
                    StretchDIBits(dc, cover_left, top + cover_top, side, side, 0, 0, COVER, COVER, pixels, &format, DIB_RGB_COLORS, SRCCOPY);
                }
            }
            if stacked || !show_song {
                SelectObject(dc, icon_font.into());
                let icons_top = if stacked { top + song_height } else { top };
                let middle = if PLAYING.get() { 0xE769 } else { 0xE768 };
                for (i, icon) in [0xE892u16, middle, 0xE893, 0xE8A7].into_iter().enumerate() {
                    let left = i as i32 * button;
                    let mut area = RECT { left, top: icons_top, right: left + button, bottom: top + height };
                    DrawTextW(dc, &mut [icon], &mut area, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
                }
            }
            if tab > 0 {
                let _ = PatBlt(dc, -tab, top, tab, height, BLACKNESS); // the song scrolls on below it
                SelectObject(dc, sign_font.into());
                // Between the end of the tab and the first thing in the box, which is a little further in than the tab itself.
                let mut area = RECT { left: px(4.0) - tab, top, right: px(1.0), bottom: top + height };
                DrawTextW(dc, &mut [0xE716], &mut area, DT_CENTER | DT_VCENTER | DT_SINGLELINE); // two people
            }
            if popup > 0 && !SHOW_VOLUME.get() {
                SelectObject(dc, tip_font.into());
                for (i, mut words) in tip().into_iter().flatten().enumerate().filter(|(_, words)| !words.is_empty()) {
                    let line = |i: usize| px(5.0 + 16.0 * i as f32);
                    let mut area = RECT { left: px(10.0), top: line(i), right: width - px(10.0), bottom: line(i + 1) };
                    SetTextColor(dc, COLORREF(if i == 0 { 0xFFFFFF } else { 0xB0B0B0 })); // the artist is dimmer
                    let format = DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX | DT_END_ELLIPSIS;
                    DrawTextW(dc, &mut words, &mut area, format);
                }
            }
            let _ = SetViewportOrgEx(dc, 0, 0, None);
            let _ = GdiFlush();

            let light = light_taskbar();
            let ink = if light { 0 } else { 0x010101 };
            let colors = pill_colors(COLOR.get());
            let pixels =
                std::slice::from_raw_parts_mut(pixels.cast::<u32>(), (full_width * (top + height)) as usize);
            for (i, pixel) in pixels.iter_mut().enumerate() {
                let (x, y) = (i as i32 % full_width - tab, i as i32 / full_width - top);
                if y < 0 {
                    let y = y + top;
                    *pixel = if y < popup { popup_pixel(x, y, width, popup, scale, light, *pixel & 0xFF) } else { 0 };
                    continue;
                }
                if pill {
                    let mut covered = (*pixel & 0xFF) as f32 / 255.0;
                    if show_song && x >= 0 {
                        // The song fades out before the sign, and at the other end if there is more of it.
                        let left = (x - song_left + px(8.0)) as f32 / px(8.0) as f32;
                        let right = if LONG.get() { (song_right - x) as f32 / px(26.0) as f32 } else { 1.0 };
                        covered *= left.min(right).clamp(0.0, 1.0);
                        if (0..sign_size).contains(&(x - sign_left)) {
                            covered = sign(x - sign_left, y - (height - sign_size) / 2, sign_size);
                        }
                    } else if x >= 0 && HOVER.get() == (x / button) as usize {
                        let (gap, size) = (px(3.0), height - 2 * px(3.0));
                        let round = edge(x % button - gap, y - gap, button - 2 * gap, size, size as f32 / 2.0);
                        covered = covered.max(0.18 * (0.5 - round).clamp(0.0, 1.0));
                    }
                    let inside = (0.5 - box_edge(x, y, width, height, height as f32 / 2.0, scale)).clamp(0.0, 1.0);
                    *pixel = pill_pixel(colors, covered, inside);
                    continue;
                }
                let in_song = show_song && x >= 0 && y < song_height;
                let hovered = !in_song && x >= 0 && HOVER.get() == (x / button) as usize;
                if show_cover && edge(x - cover_left, y - cover_top, side, side, cover_top as f32) < 0.0 {
                    *pixel |= 0xFF00_0000;
                    continue;
                }
                // The song fades out towards both ends.
                let from_left = if scroll.is_some() || x < song_left { x - song_left } else { width };
                let from_end = from_left.min(width - 1 - x);
                let fade = if in_song { (from_end * 255 / px(14.0)).clamp(0, 255) as u32 } else { 255 };
                let icon = ((*pixel & 0xFF) * fade / 255) as u8;
                let alpha = icon.max(box_alpha(x, y, width, height, scale, hovered)) as u32;
                *pixel = alpha << 24 | alpha * ink;
            }

            let result = UpdateLayeredWindow(
                window,
                Some(screen),
                Some(&POINT {
                    x: tray_area.left - full_width - px(8.0),
                    y: bar_area.top + px(5.0) - top,
                }),
                Some(&SIZE {
                    cx: full_width,
                    cy: top + height,
                }),
                Some(dc),
                Some(&POINT::default()),
                COLORREF(0),
                Some(&BLENDFUNCTION {
                    BlendOp: AC_SRC_OVER as u8,
                    SourceConstantAlpha: APPEARED.get().map_or(255, |since| (since.elapsed().as_millis() * 255 / FADE.as_millis()).min(255) as u8),
                    AlphaFormat: AC_SRC_ALPHA as u8,
                    ..Default::default()
                }),
                ULW_ALPHA,
            );
            SelectObject(dc, old_font);
            SelectObject(dc, old_bitmap);
            let _ = DeleteObject(song_font.into());
            let _ = DeleteObject(icon_font.into());
            let _ = DeleteObject(sign_font.into());
            let _ = DeleteObject(tip_font.into());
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
    fn finds_the_edge_of_a_rounded_box() {
        let at = |x, y| edge(x, y, 40, 20, 6.0);
        assert_eq!([at(0, 10), at(39, 10), at(20, 0), at(20, 19)], [-0.5; 4]); // half a pixel inside each side
        assert_eq!(at(20, 10), -9.5); // the middle
        assert!((at(0, 0) - (5.5f32.hypot(5.5) - 6.0)).abs() < 0.001); // round, so the corner is outside
        assert_eq!(at(-2, 10), 1.5);
    }

    #[test]
    fn reads_options() {
        let options = read_options("1,0,5,60,5,1,1,500,0").unwrap();
        assert!(options.song && !options.cover && options.stacked && options.tips && !options.pill);
        assert!(read_options("1,0,5,60,5,1,1,500,1").unwrap().pill);
        assert_eq!((options.delay.as_secs(), options.speed, options.volume_step, options.tip_delay), (5, 60, 5, 500));
        assert_eq!(read_options("1,1,5,0,0,0,0,0,0").unwrap().speed, 20); // 0 would never finish scrolling
        for bad in ["", "1,1,5,60,5,0,1,500", "1,1,-5,60,5,0,1,500,0", "1,1,5,60,5,0,1,500,0,9", "a,b,c,d,e,f,g,h,i"] {
            assert_eq!(read_options(bad), None, "{bad}");
        }
    }

    #[test]
    fn the_pill_can_always_be_read() {
        let light = |color: u32| {
            let [_, red, green, blue] = color.to_be_bytes().map(|part| {
                let part = f32::from(part) / 255.0;
                if part <= 0.04045 { part / 12.92 } else { ((part + 0.055) / 1.055).powf(2.4) }
            });
            0.2126 * red + 0.7152 * green + 0.0722 * blue
        };
        for i in 0..4096u32 {
            let cover = [i >> 8, i >> 4 & 15, i & 15].iter().fold(0, |all, part| all << 8 | part * 17);
            let (color, ink) = pill_colors(cover);
            let (a, b) = (light(color), light(ink));
            assert!((a.max(b) + 0.05) / (a.min(b) + 0.05) >= 4.5, "{cover:06x} {color:06x} {ink:06x}");
        }
        assert_eq!(pill_colors(0xAA0000), (0xAA0000, 0xFFFFFF)); // as it is
        assert_eq!(pill_colors(0xFFE040), (0xFFE040, 0x000000));
        assert_eq!(pill_colors(0xFFFFFF), (0xD7D7D7, 0x000000));
        assert_eq!(pill_colors(0x0A0A26), (0x191960, 0xFFFFFF));
        assert_eq!(pill_colors(0), (NO_COLOR, 0xFFFFFF));
        for bad in ["", "12345", "1234567", "xxxxxx"] {
            set_color("aa0000");
            set_color(bad);
            assert_eq!(COLOR.get(), NO_COLOR, "{bad}");
        }
    }

    #[test]
    fn mixes_the_pixels_of_the_pill() {
        let colors = (0x800000, 0xFFFFFF);
        assert_eq!([0.0, 1.0].map(|covered| pill_pixel(colors, covered, 1.0)), [0xFF80_0000, 0xFFFF_FFFF]);
        assert_eq!(pill_pixel(colors, 0.0, 0.5), 0x8040_0000); // Windows wants the colors already dimmed
        assert_eq!(pill_pixel(colors, 1.0, 0.0), 0);
        assert_eq!([sign(0, 0, 22), sign(11, 11, 22), sign(1, 11, 22)], [0.0, 0.0, 1.0]); // outside, the symbol, the rim
    }

    #[test]
    fn shows_a_boost_in_the_volume_bar() {
        let bar = |volume| {
            VOLUME.set(volume);
            SHOW_VOLUME.set(true);
            [20, 45, 60, 90].map(|x| popup_pixel(x, 15, 112, 30, 1.0, false, 0))
        };
        let (empty, full, over) = (0xFF5A_5A5A, 0xFFFF_FFFF, 0xFFFF_B02E);
        assert_eq!(bar(50), [full, full, empty, empty]);
        assert_eq!(bar(100), [full; 4]);
        assert_eq!(bar(200), [over, over, full, full]);
        assert_eq!(bar(300), [over; 4]);
    }

    #[test]
    fn stops_scrolling_without_a_song() {
        set_song(true, 50, "Song");
        SCROLL.set(Some(Instant::now()));
        set_song(true, 50, "Other");
        assert!(SCROLL.get().is_some());
        COLOR.set(0xAA0000);
        set_song(false, 50, "");
        assert!(SCROLL.get().is_none() && COLOR.get() == NO_COLOR);
    }

    #[test]
    fn shows_the_song_an_arrow_leads_to() {
        set_around("", "Next one\nSomeone");
        TIP.set(true);
        let heights = [0, 1, 2, NONE].map(|button| {
            HOVER.set(button);
            popup_box()
        });
        assert_eq!(heights, [0.0, 0.0, TIP_BOX, 0.0]); // there is no previous song
        HOVER.set(2);
        assert_eq!(tip().unwrap().map(|words| String::from_utf16_lossy(&words)), ["Next one", "Someone"]);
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

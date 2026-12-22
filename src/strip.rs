//! Previous / Play / Next on the taskbar, left of the tray, while the panel is closed.
//! A plain Win32 window: a second webview would cost far more memory. Main thread only.
// shortcut: Windows 11 has no official way to add to the taskbar, so this floats over it. It can cover
// app buttons on a very full taskbar.

use std::cell::{Cell, OnceCell};
use windows::{
    Win32::{
        Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM},
        Graphics::Gdi::{
            AC_SRC_ALPHA, AC_SRC_OVER, ANTIALIASED_QUALITY, BI_RGB, BITMAPINFO, BITMAPINFOHEADER,
            BLENDFUNCTION, CreateCompatibleDC, CreateDIBSection, CreateFontW, DEFAULT_CHARSET,
            DIB_RGB_COLORS, DT_CENTER, DT_SINGLELINE, DT_VCENTER, DeleteDC, DeleteObject,
            DrawTextW, GdiFlush, GetDC, ReleaseDC, SelectObject, SetBkMode, SetTextColor,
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
                GW_OWNER, GetClientRect, GetWindow, GetWindowRect, IDC_HAND, IsWindow, KillTimer, LoadCursorW, MA_NOACTIVATE,
                RegisterClassW, SW_HIDE, SW_SHOWNOACTIVATE, SetTimer, ShowWindow, ULW_ALPHA,
                UpdateLayeredWindow, WM_LBUTTONUP, WM_MOUSEACTIVATE, WM_MOUSEMOVE, WM_TIMER,
                WNDCLASSW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
            },
        },
    },
    core::{PCWSTR, Result, w},
};

const CLASS: PCWSTR = w!("ytm-tray-strip");
const BUTTON_WIDTH: f32 = 44.0;
const NONE: usize = usize::MAX;

thread_local! {
    static WINDOW: Cell<HWND> = const { Cell::new(HWND(std::ptr::null_mut())) };
    static PLAYING: Cell<bool> = const { Cell::new(false) };
    static HOVER: Cell<usize> = const { Cell::new(NONE) };
    static ON_CLICK: OnceCell<Box<dyn Fn(usize)>> = const { OnceCell::new() };
}

/// `on_click` gets 0 for previous, 1 for play or pause, 2 for next.
pub fn init(on_click: impl Fn(usize) + 'static) {
    ON_CLICK.with(|cell| _ = cell.set(Box::new(on_click)));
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
        SetTimer(Some(window), 1, 1000, None);
    }
    Ok(())
}

pub fn hide() {
    let window = WINDOW.get();
    unsafe {
        if IsWindow(Some(window)).as_bool() {
            let _ = KillTimer(Some(window), 1);
            let _ = ShowWindow(window, SW_HIDE);
        }
    }
}

pub fn set_playing(playing: bool) {
    PLAYING.set(playing);
    unsafe {
        if IsWindow(Some(WINDOW.get())).as_bool() {
            let _ = draw(WINDOW.get());
        }
    }
}

extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        match message {
            WM_MOUSEACTIVATE => return LRESULT(MA_NOACTIVATE as isize),
            WM_MOUSEMOVE => {
                let button = button_at(window, l);
                if HOVER.replace(button) != button {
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
            WM_LBUTTONUP => ON_CLICK.with(|cell| {
                if let Some(on_click) = cell.get() {
                    on_click(button_at(window, l));
                }
            }),
            WM_TIMER => _ = draw(window),
            _ => return DefWindowProcW(window, message, w, l),
        }
    }
    LRESULT(0)
}

fn button_at(window: HWND, l: LPARAM) -> usize {
    let mut area = RECT::default();
    let _ = unsafe { GetClientRect(window, &mut area) };
    let x = (l.0 & 0xFFFF) as i16 as i32;
    (x.max(0) * 3 / area.right.max(1)).min(2) as usize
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

/// Opacity (0 to 255) of the rounded box at a pixel, before the icons are added.
fn box_alpha(x: i32, y: i32, width: i32, height: i32, scale: f32, hovered: bool) -> u8 {
    let radius = 10.0 * scale;
    let (half_w, half_h) = (width as f32 / 2.0, height as f32 / 2.0);
    let dx = (x as f32 + 0.5 - half_w).abs() - (half_w - radius);
    let dy = (y as f32 + 0.5 - half_h).abs() - (half_h - radius);
    // Distance to the edge of the box, negative inside.
    let edge = dx.max(0.0).hypot(dy.max(0.0)) + dx.max(dy).min(0.0) - radius;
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
        let (width, height) = (button * 3, bar_area.bottom - bar_area.top - px(10.0));
        if height <= 0 {
            return Ok(());
        }

        let screen = GetDC(None);
        let dc = CreateCompatibleDC(Some(screen));
        let mut pixels = std::ptr::null_mut();
        let bitmap = CreateDIBSection(
            Some(dc),
            &BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: width,
                    biHeight: -height, // top row first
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
            let font = CreateFontW(
                -px(16.0),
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
                w!("Segoe MDL2 Assets"),
            );
            let old_font = SelectObject(dc, font.into());

            // White icons on black: each pixel's brightness then becomes its opacity.
            SetBkMode(dc, TRANSPARENT);
            SetTextColor(dc, COLORREF(0xFFFFFF));
            let middle = if PLAYING.get() { 0xE769 } else { 0xE768 };
            for (i, icon) in [0xE892u16, middle, 0xE893].into_iter().enumerate() {
                let left = i as i32 * button;
                let mut area = RECT {
                    left,
                    top: 0,
                    right: left + button,
                    bottom: height,
                };
                DrawTextW(
                    dc,
                    &mut [icon],
                    &mut area,
                    DT_CENTER | DT_VCENTER | DT_SINGLELINE,
                );
            }
            let _ = GdiFlush();

            let ink = if light_taskbar() { 0 } else { 0x010101 };
            let pixels =
                std::slice::from_raw_parts_mut(pixels.cast::<u32>(), (width * height) as usize);
            for (i, pixel) in pixels.iter_mut().enumerate() {
                let (x, y) = (i as i32 % width, i as i32 / width);
                let hovered = HOVER.get() == (x / button) as usize;
                let icon = (*pixel & 0xFF) as u8;
                let alpha = icon.max(box_alpha(x, y, width, height, scale, hovered)) as u32;
                *pixel = alpha << 24 | alpha * ink;
            }

            let result = UpdateLayeredWindow(
                window,
                Some(screen),
                Some(&POINT {
                    x: tray_area.left - width - px(8.0),
                    y: bar_area.top + px(5.0),
                }),
                Some(&SIZE {
                    cx: width,
                    cy: height,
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

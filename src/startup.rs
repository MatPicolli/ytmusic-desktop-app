//! Whether Windows starts the app when the user signs in, hidden in the tray.

use windows::{
    Win32::System::Registry::{
        HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_BINARY, RRF_RT_REG_SZ, RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW,
    },
    core::{HSTRING, PCWSTR, w},
};

/// The argument Windows starts the app with.
pub const HIDDEN: &str = "--hidden";

const RUN: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
/// Where Task Manager keeps the entries that the user switched off there.
const APPROVED: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run");

fn command(exe: &str) -> String {
    format!("\"{exe}\" {HIDDEN}")
}

/// `name` must be the product name: the uninstaller removes the entry with that name.
pub fn is_on(name: &str) -> bool {
    let name = &HSTRING::from(name);
    let (mut state, mut size) = ([0u8; 12], 12u32);
    unsafe {
        let exists = RegGetValueW(HKEY_CURRENT_USER, RUN, name, RRF_RT_REG_SZ, None, None, None).is_ok();
        let known = RegGetValueW(
            HKEY_CURRENT_USER,
            APPROVED,
            name,
            RRF_RT_REG_BINARY,
            None,
            Some(state.as_mut_ptr().cast()),
            Some(&mut size),
        );
        // An odd first byte means switched off in Task Manager.
        exists && !(known.is_ok() && state[0] % 2 == 1)
    }
}

/// Only for when the user asks: it also undoes a switch-off in Task Manager.
pub fn set(name: &str, on: bool) {
    let name = &HSTRING::from(name);
    unsafe {
        let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, APPROVED, name);
        if !on {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, RUN, name);
        } else if let Ok(exe) = std::env::current_exe() {
            let command: Vec<u16> = command(&exe.to_string_lossy()).encode_utf16().chain([0]).collect();
            let bytes = size_of_val(&command[..]) as u32;
            let _ = RegSetKeyValueW(HKEY_CURRENT_USER, RUN, name, REG_SZ.0, Some(command.as_ptr().cast()), bytes);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn switches_on_and_off() {
        assert_eq!(command(r"C:\a b\x.exe"), r#""C:\a b\x.exe" --hidden"#); // the folder can have spaces
        let name = "YTM Tray unit test";
        set(name, true);
        assert!(is_on(name));
        let off = [3u8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // what Task Manager writes
        unsafe {
            RegSetKeyValueW(HKEY_CURRENT_USER, APPROVED, &HSTRING::from(name), 3, Some(off.as_ptr().cast()), 12).ok().unwrap();
        }
        assert!(!is_on(name));
        set(name, true);
        assert!(is_on(name));
        set(name, false);
        assert!(!is_on(name));
    }
}

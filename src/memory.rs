//! How much memory the app uses: its own process and the ones of WebView2, which Windows starts for it.

use windows::Win32::{
    Foundation::CloseHandle,
    System::{
        Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS},
        ProcessStatus::{K32GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS, PROCESS_MEMORY_COUNTERS_EX2},
        Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION},
    },
};

/// The process `root` and all that it started, and those that they started, from pairs of a process and the one that started it.
fn family(root: u32, all: &[(u32, u32)]) -> Vec<u32> {
    let mut found = vec![root];
    let mut at = 0;
    while let Some(&parent) = found.get(at) {
        for &(process, _) in all.iter().filter(|(_, other)| *other == parent) {
            if process != 0 && !found.contains(&process) {
                found.push(process);
            }
        }
        at += 1;
    }
    found
}

/// Every process with the one that started it.
fn processes() -> Option<Vec<(u32, u32)>> {
    let mut entry = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
    let mut all = Vec::new();
    unsafe {
        let list = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
        let mut more = Process32FirstW(list, &mut entry);
        while more.is_ok() {
            all.push((entry.th32ProcessID, entry.th32ParentProcessID));
            more = Process32NextW(list, &mut entry);
        }
        let _ = CloseHandle(list);
    }
    Some(all)
}

/// The bytes that this process has for itself, as the Task Manager shows them. Older versions of Windows only tell them
/// together with those that it shares with others.
fn used(process: u32) -> Option<u64> {
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process).ok()?;
        let mut all = PROCESS_MEMORY_COUNTERS_EX2::default();
        let ask = |all: &mut PROCESS_MEMORY_COUNTERS_EX2, size: usize| K32GetProcessMemoryInfo(handle, (&raw mut *all).cast::<PROCESS_MEMORY_COUNTERS>(), size as u32).as_bool();
        let own = if ask(&mut all, size_of::<PROCESS_MEMORY_COUNTERS_EX2>()) {
            Some(all.PrivateWorkingSetSize as u64).filter(|own| *own > 0)
        } else if !ask(&mut all, size_of::<PROCESS_MEMORY_COUNTERS>()) {
            let _ = CloseHandle(handle);
            return None;
        } else {
            None
        };
        let _ = CloseHandle(handle);
        Some(own.unwrap_or(all.WorkingSetSize as u64))
    }
}

/// All of the app in bytes, or None if Windows doesn't tell.
pub fn of_the_app() -> Option<u64> {
    let own = std::process::id();
    used(own)?;
    Some(family(own, &processes()?).into_iter().filter_map(used).sum())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_all_that_belongs_to_the_app() {
        let all = [(1, 0), (10, 1), (20, 10), (21, 20), (22, 20), (30, 1), (23, 22), (31, 30)];
        let mut found = family(10, &all);
        found.sort();
        assert_eq!(found, [10, 20, 21, 22, 23]);
        assert_eq!(family(99, &all), [99]);
        assert_eq!(family(5, &[(5, 6), (6, 5), (0, 5)]), [5, 6]); // a number that was used again, and the idle process
    }

    #[test]
    fn counts_its_own_memory() {
        let bytes = of_the_app().unwrap();
        assert!((1 << 19..1 << 34).contains(&bytes), "{bytes}");
    }
}

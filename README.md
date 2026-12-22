# YTM Tray

A small, light YouTube Music player that lives in the Windows system tray. Built with Rust and [Tauri](https://tauri.app).

> Unofficial. This project is not made by, connected to or endorsed by Google or YouTube.

## What it does

- Opens as a small white panel in the bottom right corner of the screen.
- Shows your playlists and your saved songs, albums and artists. No home feed, no suggestions.
- Searches for songs, also without signing in.
- Keeps playing when you close the panel, with previous, play and next buttons on the taskbar.
- Has shuffle, repeat, a queue, volume, like and dislike. Like and dislike change your real account.

## Memory use

Measured on one Windows 11 PC, playing with the window hidden:

| | Full YouTube Music site | YTM Tray |
|---|---|---|
| In RAM | 299 MB | 128 MB |
| Reserved | 554 MB | 194 MB |

Both ran in the same WebView2 shell. The YTM Tray figures are from before the taskbar buttons were added.

## Signing in

You sign in on Google's own page. The app never sees your password, and the login stays in the app's WebView2 profile on your PC.

## Limits

- Your library and search come from YouTube Music's private, undocumented API. A change on YouTube's side can break them.
- That API, and playing music with the player hidden, may not fit YouTube's Terms of Service. Use it at your own risk.
- Ads are not blocked. Without YouTube Premium they may play, and there is no video to skip them from.
- A search shows the first 20 songs.
- There is no radio and no sign-out button yet.

## Building

You need Windows, [Rust](https://rustup.rs), the Visual Studio C++ Build Tools, and WebView2, which Windows 11 already has.

```powershell
cargo install tauri-cli --version "^2" --locked
cargo test
cargo tauri build
```

The app ends up in `target\release\ytm-tray.exe` and the installer in `target\release\bundle\nsis`.

## Code

- `src/main.rs`: the window, the tray icon, and which pages may load.
- `src/panel.js`: the whole interface, the library requests and playback.
- `src/strip.rs`: the buttons on the taskbar.

# YTM Tray

A small, light YouTube Music player that lives in the Windows system tray. Built with Rust and [Tauri](https://tauri.app).

> Unofficial. This project is not made by, connected to or endorsed by Google or YouTube.

![The panel: player with a round cover, dark theme with a square cover, recently played songs, and options](docs/panel.png)

![The mini-player on the taskbar: buttons with the volume bar, then the song scrolling by](docs/mini-player.png)

The songs and covers in these pictures are made up.

## What it does

- Opens as a small panel in the bottom right corner of the screen. The pin at the top detaches it, so you can drag it anywhere.
- Shows your playlists and your saved songs, albums and artists. No home feed, no suggestions.
- Searches for songs as you type, also without signing in.
- Adds songs to the queue with **+ Add**. They play right after the current song.
- Lists the last 100 songs you played in the app (the clock button).
- Shows the album cover round or as a full square, and enlarges covers under the mouse.
- Has a dark theme, shuffle, repeat, a queue, volume, like and dislike. Like and dislike change your real account.

### Mini-player

Close the panel and the music goes on, with a mini-player on the taskbar:

- Buttons for previous, play, next and open. A right click anywhere on it opens the panel too.
- The mouse wheel changes the volume and shows a volume bar.
- When the mouse has rested for a while, the song scrolls across it with its cover, until you move the mouse onto it.

How long the mouse must rest, how fast the song scrolls and more can be changed on the Options page (the button with the sliders).

## Memory use

Measured on one Windows 11 PC, playing with the window hidden:

| | Full YouTube Music site | YTM Tray |
|---|---|---|
| In RAM | 299 MB | 183 MB |
| Reserved | 554 MB | 185 MB |

Both ran in the same WebView2 shell. The YTM Tray figures are for version 0.2, about 45 seconds after closing the panel. They grow with long use.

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

To update, run the installer of the newer version. It asks nothing: it closes the running app, replaces it in the same folder and opens the new version. You stay signed in.

## Code

- `src/main.rs`: the window, the tray icon, and which pages may load.
- `src/panel.js`: the whole interface, the library requests and playback.
- `src/strip.rs`: the mini-player on the taskbar.
- `installer-hooks.nsh`: makes the installer replace an older version without asking.

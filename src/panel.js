// The whole interface. It replaces music.youtube.com/robots.txt, an almost empty page on YouTube Music's own
// address, so library requests carry the user's normal login and no cookie ever leaves the webview.
;(() => { // the file before this one may end without a semicolon
  const HOME = 'https://music.youtube.com/robots.txt'
  if (window !== top) return hear()
  if (location.href !== HOME) {
    // Sign-in ends on the full site: come back to the panel instead of loading it.
    const passing = location.pathname === '/signin'
    if (['music.youtube.com', 'www.youtube.com'].includes(location.hostname) && !passing) location.replace(HOME)
    return
  }

  const SIGN_IN = 'https://accounts.google.com/ServiceLogin?service=youtube&passive=true&continue=' +
    encodeURIComponent('https://www.youtube.com/signin?action_handle_signin=true&app=desktop&next=' + encodeURIComponent(HOME))

  const icon = (path, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}><path d="${path}"/></svg>`
  const LINE = 'class="line"'
  const ICONS = {
    home: icon('M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z', LINE),
    close: icon('M6 6l12 12M18 6L6 18', LINE),
    back: icon('M15 5l-7 7 7 7', LINE),
    ahead: icon('M9 5l7 7-7 7', LINE),
    plus: icon('M12 5v14M5 12h14', LINE),
    guitar: icon('M20 4l-7.500 7.500M18 3l3 3M12.500 9.500c-1.500-1.500-4-1-4.500 1-.3 1.300-1.500 1.500-2.700 2-2.600 1.100-3 4.500-1 6.500s5.400 1.600 6.500-1c.5-1.200.7-2.400 2-2.700 2-.5 2.500-3 1-4.500zM8.500 15.500h.01', LINE),
    radar: icon('M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l6-6M12 12h.01', LINE),
    flame: icon('M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2.500 1.200-4 2.500-5 .2 1.500.8 2.300 1.700 2.500C10 8.500 10.300 5 12 2z'),
    library: icon('M4 5v14M9 5v14M14 5.5l5 13.5', LINE),
    note: icon('M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', LINE),
    dislike: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8', LINE),
    previous: icon('M4 4h3v16H4zM21 4v16L8 12z'),
    next: icon('M17 4h3v16h-3zM3 4v16l13-8z'),
    play: icon('M7 4v16l13-8z'),
    pause: icon('M6 4h4v16H6zM14 4h4v16h-4z'),
    like: icon('M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z'),
    shuffle: icon('M3 7h4l9 10h5M3 17h4l3-3.300M13 10.300L16 7h5M18 4l3 3-3 3M18 14l3 3-3 3', LINE),
    queue: icon('M4 6h1M4 12h1M4 18h1M9 6h11M9 12h11M9 18h11', LINE),
    volume: icon('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', LINE),
    recent: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2', LINE),
    compact: icon('M4 5h16v14H4zM12 12.500h4.500v3H12z', LINE),
    expand: icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7', LINE),
    shape: icon('M4 4h11v11H4zM15 9.200a5.800 5.800 0 1 1-5.800 5.800', LINE),
    wide: icon('M3 7h18v10H3z', LINE),
    tile: icon('M5 5h14v14H5z', LINE),
    circle: icon('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', LINE),
    cd: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6.500 12A5.500 5.500 0 0 1 12 6.500', LINE),
    vinyl: icon('M16.500 4.200a9 9 0 1 0 3.700 4.100M11.500 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM11.500 12h.01M20.500 3v7l-3.500 5', LINE),
    pin: icon('M9 4h6l-1 6 3 3H7l3-3zM12 13v7', LINE),
    options: icon('M4 8h8M17 8h3M4 16h3M12 16h8M14.500 5.500v5M9.500 13.500v5', LINE),
    square: icon('M4 4h16v16H4zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', LINE),
    lyrics: icon('M5 5h14v11H11l-4 4v-4H5zM8.500 9h7M8.500 12h4', LINE),
    together: icon('M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19a6 6 0 0 1 12 0M16 5.200a3 3 0 0 1 0 5.600M18 13.500a6 6 0 0 1 3 5.500', LINE),
    profile: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6.500 19a6 6 0 0 1 11 0', LINE),
    spark: icon('M10.500 4l1.900 5.100 5.100 1.900-5.100 1.900-1.900 5.100-1.900-5.100L3.500 11l5.100-1.900zM18.500 15.500v5M16 18h5', LINE),
    video: icon('M4 5h16v14H4zM10 9l5 3-5 3z', LINE),
    album: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z', LINE),
    playlist: icon('M4 6h11M4 11h11M4 16h5M18 17V8l3 1.500M18 17a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0z', LINE),
    mic: icon('M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4', LINE),
    visualizer: icon('M4 20v-6M8 20V9M12 20V4M16 20v-9M20 20v-4', LINE),
    more: icon('M5 12h.01M12 12h.01M19 12h.01', 'class="line dots"'),
    radio: icon('M4 10h16v10H4zM7 10l11-6M8 15h.01M13 13.500h4M13 16.500h4', LINE),
    record: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'),
    grid: icon('M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM13.500 13.500h6v6h-6z', LINE),
    rows: icon('M4 6h16M4 12h16M4 18h16', LINE),
    repeat: icon('M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5', LINE),
  }
  for (const [name, path] of Object.entries(MORE.icons)) ICONS[name] = Array.isArray(path) ? icon(path[0]) : icon(path, LINE)
  /** A piece of the Chess style, which has them in place of some icons, as a CSS picture. */
  const mask = piece => `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${PIECES[piece]}"/></svg>')`
  const FPS = [15, 30, 60]
  const SCALES = ['75 %', '90 %', '100 %', '110 %', '125 %', '150 %', '175 %', '200 %']
  // Saved under these names. The ones with a range are numbers, those with a list the number of the choice, the others are on or off.
  // Those with only a name have a field of their own, in ownFields.
  const SETTINGS = {
    Appearance: {
      trayLayout: ['Layout'], // its field is in layouts.js
      trayDark: ['Dark theme', 0],
      trayStyle: ['Style', 0, ['Standard', 'Crystal', 'Chess']],
      trayGlass: ['See-through background', 0],
      trayAccent: ['Highlight color'],
      trayScale: ['Size of the window', 2, SCALES],
      trayZoom: ['Enlarge covers under the mouse', 1],
      trayGrid: ['Show lists as a grid of covers', 0],
      trayBadges: ['Mark songs that someone added', 1],
      trayFigurePlace: ['Place of the figure', 0, ['Left of the title', 'Right of the title']],
    },
    Background: {
      trayScene: ['Effect', 0, SCENES], // the others are in scene.js
    },
    Motion: {
      trayCalm: ['Reduce motion', 0],
      trayFps: ['Pictures per second', 1, FPS.map(String)],
      trayUnfocused: ['Pause while I use another window', 0],
    },
    Sound: {
      trayBoost: ['Volume boost up to 300 %', 0],
      traySounds: ['Volume of the alerts', 40, 0, 100],
    },
    Hub: {
      trayLounge: ['Listen together', 1],
      trayStarts: ['Daily mix and Never heard', 1],
      trayPicks: ['Recommended songs', 1],
      traySessions: ['Mixes', 1],
      traySingles: ['Latest singles', 1],
      trayMostPlayed: ['Most played', 1],
      trayGenres: ['Genres', 1],
      traySuggestions: ['New releases and charts', 1],
    },
    'Compact player': {
      trayCompactShape: ['Shape', 0, ['Wide', 'Square', 'Circle', 'CD', 'Vinyl']],
      trayCompactZoom: ['Size (%)', 100, 60, 250],
      trayFade: ['Fade text and buttons (%)', 60, 0, 100],
      trayWave: ['Wavy progress line', 0],
    },
    'Mini-player': {
      trayStripStyle: ['Style', 0, ['Buttons', 'Color of the cover']],
      traySongName: ['Song name', 1, ['Never', 'Mouse away', 'Always']],
      trayCover: ['Cover next to the song name', 1],
      trayRest: ['Wait for the song name (seconds)', 5, 1, 600],
      traySpeed: ['Speed of the song name', 60, 20, 300],
      trayStep: ['Volume step of the mouse wheel', 5, 1, 50],
    },
    Visualizer: {
      trayVisualStyle: ['Style', 0, STYLES],
      ...MORE_OF_STYLE, // in visual.js
      trayVisualColors: ['Which colors', 0, Object.keys(PALETTES)],
      trayVisualOwn: ['My colors'],
      trayVisualChange: ['What the colors do', 0, CHANGES],
      trayVisualSpeed: ['How fast they do it (%)', 100, 10, 1000],
      trayVisualGain: ['Reaction to the music (%)', 100, 20, 300],
      trayVisualBass: ['Reaction to bass (%)', 100, 20, 300],
      trayVisualTreble: ['Reaction to treble (%)', 100, 20, 300],
      trayVisualMorph: ['From one style to the next', 2, MORPHS],
      trayVisualMorphTime: ['Length of the change (milliseconds)', 900, 200, 4000],
      ...CYCLE_SETTINGS,
      trayVisualPixel: ['Pixel size', 3, 1, 12],
      trayVisualGlow: ['Leave trails', 1],
    },
    'Listen together': {
      trayShare: ['Share my queue', 1],
      trayShow: ['Friends see what I listen to', 1],
    },
    Radio: {
      trayRecordings: ['Recordings'],
    },
    Startup: {
      trayStartup: ['Start with Windows'],
    },
    'Keys and mouse': { // the list of all keys is in keys.js
      trayHotkey: ['Open and close the window from any program', 0],
      trayKeys: ['With these keys'],
    },
  }
  // What the names of the groups and settings leave open.
  const HINTS = {
    trayStyle: 'Crystal looks like glass, Chess like a board. Each is light or dark',
    trayGlass: 'Blurs what is behind the window',
    trayScale: 'As far as your screen has room',
    trayBadges: 'In the queue, with a small figure of who added it, in their color',
    Background: 'Moves softly behind everything, in every style.',
    Motion: 'For calmer windows, and to save power. Nothing is drawn while the window is closed.',
    trayCalm: 'Stops the background and most movements. The visualizer stays',
    trayFps: 'For the visualizer and the background. Fewer need less power',
    trayUnfocused: 'Everything that moves waits until the mouse or you come back',
    trayVisualMorphTime: '1000 is one second',
    trayBoost: 'Adds a button to the volume. Starts at 100 % or less each time',
    trayCompactZoom: 'Or drag an edge of it with the mouse',
    trayRecordings: 'The red button below the cover records a station',
    Hub: 'What to show on the first tab of the library.',
    trayLounge: 'Which friends are online, and a button to join them',
    trayStarts: 'Play them at once, or see the songs first',
    trayPicks: 'Single songs in the style of the ones you play',
    traySessions: 'Playlists in the style of your artists',
    traySingles: 'Of your artists. A click plays them',
    trayMostPlayed: 'What you play most in this app',
    trayGenres: 'Playlists for each genre',
    'Compact player': 'The small window with the cover behind the buttons.',
    trayCompactShape: 'Its own button changes it too. With an ad it is always wide',
    trayWave: 'Not on the CD and the vinyl record',
    trayFade: 'While the mouse is away. 0: not at all, 100: only the cover is left',
    'Mini-player': 'The strip on the taskbar while the window is closed.',
    trayStripStyle: 'Color: buttons under the mouse',
    traySongName: 'Always: above smaller buttons',
    trayRest: 'After the mouse leaves, until it comes or moves',
    traySpeed: 'Higher is faster',
    trayStep: 'For turning the wheel over the mini-player',
    Visualizer: 'Moves with the music, in place of the cover. The button with the bars, below the cover, switches it on.',
    trayVisualColors: 'The set of colors to draw with. With Highlight color, the globe, Galaxy 3D, Collision and Timbre space have colors of their own',
    trayVisualOwn: 'From the background to the brightest',
    trayVisualChange: 'Whether the colors above stay as they are, move, or follow the music. The i shows each way',
    trayVisualSpeed: '100: once around all colors in 15 seconds',
    trayVisualGain: 'Higher moves more. The sound stays the same',
    trayVisualPixel: '1 is sharp, 12 is blocky. The globe and the styles after it are finer',
    trayShare: 'If you made the code or said yes to a friend, the other person can see and change it',
    trayShow: 'And your ambient sounds and games. If not, they only see that you are online',
    traySounds: 'For invitations, new versions, and when the other person leaves Listen together. 0 is off',
    trayStartup: 'With the window closed',
    trayHotkey: 'The only keys that also work while you use something else',
    trayKeys: 'Click, then press the new ones',
  }
  // These would do nothing without some other setting, and only show with it.
  const NEEDS = {
    trayGlass: () => !option('trayStyle'), // Crystal has it already, and wood has none
    trayWave: () => option('trayStyle') !== CHESS,
    traySongName: () => !option('trayStripStyle'),
    trayCover: () => !option('trayStripStyle') && option('traySongName'),
    trayRest: () => option('trayStripStyle') || option('traySongName') === 1,
    traySpeed: () => option('trayStripStyle') || option('traySongName'),
    trayTipRest: () => option('trayTips'),
    trayVisualOwn: () => Object.keys(PALETTES)[option('trayVisualColors')] === 'My colors',
    trayVisualSpeed: () => ['Cycle', 'Blend', 'Random'].includes(CHANGES[option('trayVisualChange')]) || STYLES[option('trayVisualStyle')] === 'Globe',
    trayVisualGlow: () => ['Scope', 'Stars', 'Ribbons'].includes(STYLES[option('trayVisualStyle')]),
    trayKeys: () => option('trayHotkey'),
  }
  for (const [title, options] of Object.entries(MORE.settings)) SETTINGS[title] = { ...SETTINGS[title], ...options }
  Object.assign(HINTS, MORE.hints)
  Object.assign(NEEDS, MORE.needs)
  const OPTIONS = Object.assign({}, ...Object.values(SETTINGS))
  const option = name => {
    const value = Number(localStorage[name] ?? OPTIONS[name][1])
    return Number.isNaN(value) ? Number(OPTIONS[name][1]) : value // what was saved may be broken
  }
  const CRYSTAL = 1, CHESS = 2 // of trayStyle
  localStorage.trayStyle ??= localStorage.trayCrystal === '1' ? CRYSTAL : 0 // until 0.8.4 only that one could be chosen
  localStorage.trayCompactZoom ??= parseInt(SCALES[localStorage.trayCompactScale ?? option('trayScale')]) // until 0.9.2 it was one of the list, and until 0.8.1 the same for both
  for (const name of ['trayMostPlayed', 'trayGenres', 'traySuggestions']) localStorage[name] ??= option('traySessions') // until 0.8.2 it was for all of them
  localStorage.traySingles ??= option('traySessions') // in 0.8.6 they were in there
  localStorage.trayFlashBy ??= localStorage.trayBassFlashes === '1' ? SPARKS.itself[1] + SPARKS.bass[1] : SPARKS.itself[1] // until 0.9.3 it was bass or nothing
  localStorage.trayStarts ??= Math.max(option('traySessions'), option('traySuggestions')) // until 0.8.7 each had one of the two
  const isOlder = name => !['trayPicks', 'trayLounge'].includes(name)
  localStorage.trayLounge ??= Number(Object.keys(SETTINGS.Hub).some(name => isOlder(name) && option(name))) // who had all of them off still starts on the playlists
  localStorage.trayPicks ??= Number(Object.keys(SETTINGS.Hub).some(name => name !== 'trayPicks' && option(name))) // the same for those who had them off in 0.8.8

  localStorage.traySongName ??= localStorage.trayStack === '1' ? 2 : localStorage.traySong ?? 1 // until 0.8.3 these were two

  const button = (id, label, cls = '') => `<button type="button" id="${id}" class="${cls}" aria-label="${label}" title="${label}">${ICONS[id] ?? ''}</button>`

  /** How far the wavy line is from its middle at this pixel. It is made of curves that are 10 wide and 3 high, in turns above and below. */
  const rise = x => (x % 20 < 10 ? -12 : 12) * (x % 10 / 10) * (1 - x % 10 / 10)

  const PAGE = `
<head><title>YouTube Music</title><style>
  :root { color-scheme: light; --bg: light-dark(#fff, #1c1c1e); --ink: light-dark(#1c1c1e, #f2f2f7); --accent: light-dark(#b45309, #f59e42);
    --tint: light-dark(#0000000f, #ffffff17); --line: light-dark(#0002, #fff3) }
  :root.dark { color-scheme: dark }
  /* Windows blurs what is behind the window, up to its own, smaller corners. */
  :root.glass { --window: light-dark(#ffffff80, #1c1c1e80); --tint: light-dark(#00000014, #ffffff1f); --round: 8px }
  * { box-sizing: border-box; margin: 0 }
  html, body { height: 100%; overflow: hidden }
  /* Any background here keeps the body's one inside its rounded corners. */
  html { background: linear-gradient(transparent, transparent) }
  body { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: var(--round, 34px); color: var(--ink); user-select: none;
    font: 14px "Segoe UI Variable Text", "Segoe UI", sans-serif; background: var(--window, var(--bg)) }
  /* What moves behind everything, see scene.js. */
  body { position: relative; isolation: isolate } #scene { position: absolute; inset: 0; z-index: -1; width: 100%; height: 100%; border-radius: calc(var(--round, 34px) - 1px); pointer-events: none }
  button { all: unset; box-sizing: border-box; cursor: pointer; display: grid; place-items: center; min-width: 36px; height: 36px; border-radius: 18px }
  button:hover { background: var(--tint) }
  button { transition: background-color .15s, color .15s, opacity .15s } button svg { transition: scale .1s }
  button:active svg { scale: .85 } /* not the button, or a click on its edge would miss it */
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
  svg { width: 22px; height: 22px; fill: currentColor }
  svg.dots { stroke-width: 3.2 !important }
  svg.line { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round }
  header { display: flex; align-items: center; gap: 8px; padding: 22px 22px 8px }
  header { cursor: move }
  header h1 { flex: 1; font-size: 15px; font-weight: 600; text-align: center }
  h1, h2, .artist, .row b, .row small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  main { flex: 1; min-height: 0; display: none; flex-direction: column }
  body.playing #player, body:not(.playing) #browse { display: flex }

  main { animation: appear .2s ease-out } .note { animation: appear .2s .15s ease-out backwards /* not when it is gone at once */ }
  @keyframes appear { from { opacity: 0; translate: 0 8px } }
  #play svg, .on svg { animation: pop .2s ease-out }
  @keyframes pop { from { opacity: .3; scale: .6 } }
  /* What opens and closes on top of the rest. */
  #toast, #tip, #at, #menu, #sound, #ask, #ask::backdrop, #words, #visual { transition: opacity .18s, translate .18s, display .18s allow-discrete, overlay .18s allow-discrete }
  :is(#toast, #tip, #at, #words, #visual)[hidden], :is(#menu, #sound):not(:popover-open), #ask:not([open]), #ask:not([open])::backdrop { opacity: 0; pointer-events: none }
  :is(#toast, #tip)[hidden], :is(#menu, #sound):not(:popover-open), #ask:not([open]) { translate: 0 8px }
  @starting-style {
    #toast, #tip, :is(#menu, #sound):popover-open, #ask[open] { opacity: 0; translate: 0 8px }
    #at, #words, #visual, #ask[open]::backdrop { opacity: 0 }
  }

  #player { align-items: center; justify-content: space-evenly; padding: 0 24px 20px }
  .names { width: 100%; text-align: center }
  h2 { font-size: 21px; font-weight: 600; line-height: 1.4 }
  .artist { font-size: 15px; opacity: .7 }
  #artist { display: inline-block; max-width: 100%; height: auto; min-width: 0; padding: 1px 10px }
  /* A name that is too long: twice in a row, moved by one of them. */
  :has(> .belt) { text-overflow: clip !important }
  .belt { display: inline-block; animation: belt 2s infinite } .belt span { padding-right: 48px }
  @keyframes belt { to { transform: translateX(-50%) } }
  @media (prefers-reduced-motion) { *, ::backdrop { animation: none !important; transition: none !important } } .calm *, .calm ::backdrop { animation: none !important; transition: none !important }
  .away :is(.belt, #wave svg, #ring circle, #record svg) { animation-play-state: paused !important } /* only what never ends */
  #times { font-size: 13px; opacity: .9; font-variant-numeric: tabular-nums }
  #times { display: block; padding: 0 12px; line-height: 36px; white-space: nowrap }
  #times span { color: var(--accent); pointer-events: none /* it is replaced all the time, which would lose clicks */ }
  #disc { position: relative; width: 304px; height: 304px; flex: none }
  #ring { transition: opacity .2s; position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke-width: 4; stroke-linecap: round; touch-action: none; cursor: pointer; outline: none; pointer-events: none }
  #ring * { pointer-events: auto } /* only the ring itself, so the cover below it notices the mouse */
  #ring .track { stroke: var(--line) } #ring .played { stroke: var(--accent) } #ring circle { fill: var(--accent) }
  #ring .hit { stroke: transparent; stroke-width: 26 }
  /* The played part as a moving wave, cut off at the dot. It is flat while the music is paused.
     Not a part of the ring, because sliding a whole picture takes much less work than drawing the ring again. */
  #wave { display: none; position: absolute; margin-left: 8px; height: 20px; overflow: hidden; pointer-events: none }
  #wave svg { display: block; width: 310px; height: 20px; fill: none; stroke: var(--accent); stroke-width: 4; will-change: transform; animation: wave 1.2s steps(20) infinite }
  .compact.wavy .moving #wave { display: block } .compact.wavy .moving .played { display: none }
  @keyframes wave { to { transform: translateX(-20px) } }
  /* The dot goes up and down with the end of it, in the same 20 steps. Where it is in them comes from drawProgress(). */
  .compact #ring { overflow: visible } .compact.wavy .moving #ring circle { translate: 0 var(--rise); animation: bob 1.2s step-end infinite }
  @keyframes bob { ${Array.from({ length: 20 }, (_, i) => `${i * 5}% { translate: 0 ${rise(i)}px }`).join(' ')} }
  #ring:focus-visible circle { stroke: var(--ink) }
  #cover { position: absolute; inset: 24px; overflow: hidden; border-radius: 50%; background: var(--tint); transition: scale .15s, opacity .2s, border-radius .2s }
  #disc.square #cover { border-radius: 14px }
  #disc.square #cover img { object-fit: contain } /* covers of music videos are wide */
  .zoom #cover:hover { scale: 1.12 } /* up to the ring */
  /* YouTube's player makes the sound. It stays behind the cover, at the smallest size YouTube supports. */
  #cover iframe { position: absolute; width: 200px; height: 200px; border: 0; visibility: hidden }
  #cover img { width: 100%; height: 100%; object-fit: cover } #pictures { position: absolute; inset: 0 }
  /* The round edge is half transparent, so the cover would show there as a thin line. It goes when the picture has faded in. */
  #cover:has(#visual:not([hidden])) { background: none } #cover:has(#visual:not([hidden])) img { visibility: hidden; transition: visibility 0s .18s }
  /* Its two colors are the ends of the "Highlight color" ones. */
  #visual { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; cursor: pointer; color: var(--accent); background: var(--bg) }
  /* In place of the cover, which holds the player and has to stay on the page. */
  :root:not(.compact) #disc:has(#words:not([hidden])) :is(#cover, #ring) { opacity: 0 }
  #words { position: absolute; inset: 0; z-index: 1; overflow-y: auto; padding: 8px 4px; font-size: 15px; line-height: 1.7;
    white-space: pre-line; text-align: center; scrollbar-width: thin; scrollbar-color: var(--line) transparent; user-select: text }
  #words small { display: block; margin-top: 16px; opacity: .7 }
  .controls { display: flex; align-items: center; justify-content: space-between; width: 100% }
  #play { width: 68px; height: 68px; border-radius: 50%; background: var(--ink); color: var(--bg) }
  #play:hover { opacity: .85 }
  #play svg { width: 32px; height: 32px }
  #previous svg, #next svg { width: 28px; height: 28px }
  .soft { opacity: .65 } .on { color: var(--accent); opacity: 1 }
  #repeat { position: relative } #repeat.one::after { content: "1"; position: absolute; font-size: 9px; font-weight: 700 }
  input[type=range] { width: 100%; accent-color: var(--accent) }

  #browse { padding: 0 12px }
  #find { display: flex; gap: 0; margin: 4px 4px 6px 8px } #go { flex: none; display: flex; justify-content: space-between; margin: 0 6px 4px } #go button { flex: 1; max-width: 46px; height: 34px; padding: 0 } #go svg { width: 20px; height: 20px } #go [aria-current] { opacity: 1; background: var(--tint); color: var(--accent) }
  #ideas { margin: 0 8px 6px } #ideas div { padding: 0 16px; line-height: 30px; border-radius: 9px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer } #ideas span { font-weight: 400; opacity: .7 } #ideas > :is(:hover, [aria-selected=true]) { background: var(--tint) }
  #query { flex: 1; min-width: 0; height: 38px; margin-right: 4px; padding: 0 14px; border: 0; border-radius: 19px; background: var(--tint); font: inherit; color: inherit }
  nav { display: flex; align-items: center; gap: 6px; padding: 4px 8px 10px }
  nav button { padding: 0 11px; height: 30px; font-size: 13px; background: var(--tint); grid-auto-flow: column; gap: 5px }
  /* The four of the search only just fit. */
  nav:has([aria-pressed] svg) { gap: 4px } nav:has([aria-pressed] svg) button { padding: 0 7px; font-size: 12px; gap: 4px } nav :is([aria-pressed], .plus) svg { width: 14px; height: 14px } .plus svg { stroke-width: 2.4 }
  /* The tabs of the library, with the hub and the +. */
  nav:has([data-name=Hub]) { gap: 5px } nav:has([data-name=Hub]) button { flex: none; min-width: 34px; padding: 0 9px; font-size: 12.500px }
  nav button[aria-pressed=true] { background: var(--ink); color: var(--bg) }
  #list { flex: 1; overflow-y: auto; overflow-anchor: none; padding-bottom: 14px; scrollbar-width: thin; scrollbar-color: var(--line) transparent }
  .row { width: 100%; height: 56px; display: grid; grid-template-columns: 44px 1fr auto; gap: 12px; padding: 0 10px; border-radius: 12px;
    place-items: center start }
  /* Rows out of sight then take a sixth of the memory. It cuts off what sticks out, so the focus ring goes inside. */
  .row, .item { content-visibility: auto; contain-intrinsic-height: 56px } .item :focus-visible { outline-offset: -2px }
  .row img, .row i { width: 44px; height: 44px; border-radius: 8px; object-fit: cover; background: var(--tint) }
  .row img { transform-origin: left; transition: scale .15s; z-index: 1 /* above the names when enlarged */ } .zoom .row img:hover { scale: 2 }
  #list > :first-child img { transform-origin: left top } /* the list cuts off what sticks out above it */
  .row:has(img:hover), .item:has(img:hover) { content-visibility: visible; position: relative; z-index: 1 }
  .item { display: flex; align-items: center } .item .row { flex: 1; min-width: 0 }
  .row[aria-current=true] + .drop { visibility: hidden }
  .drop { font-size: 17px !important }
  .add { flex: none; height: 28px; padding: 0 9px; font-size: 12px; background: var(--tint) }
  .more { flex: none; min-width: 28px; height: 28px }
  .dragged { border-radius: 12px; background: var(--tint); outline: 2px solid var(--accent); outline-offset: -2px }
  .dragging * { cursor: grabbing } .dragging .row img { pointer-events: none /* or it would enlarge on the way */ }
  .row div { min-width: 0; width: 100%; display: grid } .row b { font-weight: 500 } .row small { opacity: .7 }
  .row[aria-current=true] b { color: var(--accent) }
  .link:hover { text-decoration: underline }
  .group { display: flow-root; margin: 0 8px 16px; border-radius: 14px; background: var(--tint) } .group > :is(h3, summary) { padding: 12px 14px 2px; font-size: 13px; font-weight: 600; opacity: .7 }
  summary { display: flex; align-items: center; justify-content: space-between; cursor: pointer; border-radius: 14px; outline-offset: -2px !important } summary:hover { opacity: 1 !important } details:not([open]) > summary { padding-bottom: 12px !important }
  summary svg { flex: none; width: 16px; height: 16px; transition: rotate .15s } [open] > summary svg { rotate: 90deg }
  .group > :not(h3, summary) { padding: 0 14px } .group .option input:is([type=number], [type=text]) { background: var(--bg) }
  .group button, #ask button { height: 32px; padding: 0 14px; background: var(--bg) } .option span { min-width: 0; overflow: hidden; text-overflow: ellipsis }
  .option small { display: block; font-size: 12px; opacity: .7 } .option span:has(small) { padding: 7px 0 } .group summary + p { padding-block: 2px 4px; font-size: 12px; opacity: .7 }
  .group p { padding-block: 6px; line-height: 1.5; user-select: text } .group > button { margin: 6px 14px 14px; padding: 0 16px } .group .field { margin: 6px 14px 4px; width: calc(100% - 28px); background: var(--bg) }
  ::placeholder { color: inherit; opacity: .6 } .foldpart { border-top: 1px solid var(--line) } .foldpart > summary { padding: 12px 0; font-size: 13px; font-weight: 600; opacity: .8 } .group .foldpart > .option { padding: 0 }
  .group > .row { height: 56px; margin: 0; padding: 0 14px; background: none }
  .friend i, .row .face, .face { border-radius: 50% } .fields .face { width: 32px; height: 32px }
  .friend i { display: grid; place-items: center; font-size: 17px; font-weight: 600; font-style: normal; background: var(--bg) } .friend.offline { opacity: .5 }
  .group .code { font-size: 24px; font-weight: 600; letter-spacing: 1.5px; text-align: center }
  .option { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 48px; padding: 0 10px }
  .option > button { flex: none } /* or a long text next to it would squeeze it */
  .option input { flex: none; accent-color: var(--accent) } .option input[type=checkbox] { width: 20px; height: 20px }
  .option select { height: 32px; max-width: 150px; padding: 0 8px; border: 0; border-radius: 10px; background: var(--bg); font: inherit; color: inherit }
  .fields { display: flex; align-items: center; gap: 8px; flex: none } .group .fields button { height: 28px; font-size: 12px; padding: 0 10px }
  .option input[type=color] { width: 28px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer }
  ::-webkit-color-swatch-wrapper { padding: 0 } ::-webkit-color-swatch { border: 1px solid var(--line); border-radius: 50% }
  .option input[type=text] { width: 140px !important; text-align: center; cursor: pointer }
  .option input:is([type=number], [type=text]) { width: 72px; height: 32px; padding: 0 8px; border: 0; border-radius: 10px; background: var(--tint); font: inherit; color: inherit }
  /* The hub: friends to listen with, two buttons that play, and a line for each kind of music that unfolds. */
  .hub { padding: 0 8px } .hub button { outline-offset: -2px } .hub h3 { padding: 2px 2px 8px; font-size: 14px; font-weight: 600 } .hub b { font-weight: 500 } .hub :is(b, small) { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .hub small { font-size: 12px; opacity: .72 }
  .hub button { height: auto; min-width: 0; text-align: left; transition: background-color .15s, opacity .15s } .hub [aria-busy] { opacity: .55 } .hub div { min-width: 0 }
  .starts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 6px } .start { display: flex; align-items: center; gap: 10px; height: 62px !important; padding: 0 10px; border-radius: 14px; background: var(--tint) } .start:has(.look:hover) { background: var(--line) } .look:hover { background: none !important }
  .start { padding: 0 !important; gap: 0 !important } .hub .go { flex: none; width: 48px; height: 62px; border-radius: 14px } .go i { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; color: var(--bg); background: var(--accent); transition: scale .15s } .go:hover { background: none !important } .go:hover i { scale: 1.1 } .hub .look { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) 14px; gap: 2px; align-items: center; height: 62px; padding-right: 4px; border-radius: 14px } .look svg { opacity: .6 } .start svg { width: 18px; height: 18px } .look svg { width: 14px !important; height: 14px !important } .start b { font-size: 13.500px; font-weight: 600 } .start small { font-size: 11.500px }
  .hub details > summary { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto 16px; gap: 11px; height: 52px; padding: 0 8px 0 4px !important; border-radius: 10px } .hub summary:hover { background: var(--tint) } .hub summary svg { width: 22px; height: 22px; rotate: none !important } .hub summary svg:last-child { width: 16px; height: 16px } .hub [open] > summary svg:last-child { rotate: 90deg !important }
  .hub details:not([hidden]) ~ details { border-top: 1px solid var(--line) } .hub details > div { padding: 2px 0 12px } .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 8px }
  .peek { display: flex } .peek :is(img, i) { width: 28px; height: 28px; border: 2px solid var(--bg); border-radius: 7px; object-fit: cover; background: var(--tint) } .peek :not(:first-child) { margin-left: -10px } .peek i { width: 14px; height: 14px; border-radius: 50%; background: var(--genre) } .peek i:not(:first-child) { margin-left: -5px }
  .cell { position: relative; display: flex; align-items: center; gap: 9px; height: 56px !important; padding: 0 6px; border-radius: 11px } .cell > :is(img, i) { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 9px; object-fit: cover; background: var(--tint) }
  .cell b { font-size: 12.500px; line-height: 15px; white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2 } .cell small { font-size: 11.500px } .cell > span { position: absolute; left: 28px; bottom: 9px; display: grid; place-items: center; width: 19px; height: 19px; border-radius: 50%; color: #fff; background: #000b } .cell > span svg { width: 11px; height: 11px } .cell:hover > span { background: var(--accent); color: var(--bg) }
  .place { width: 100%; height: 44px !important; padding: 0 8px; display: grid; grid-template-columns: 16px 34px minmax(0, 1fr) auto; place-items: center stretch; gap: 10px; border-radius: 10px } .place > :is(img, i) { width: 34px; height: 34px; border-radius: 7px; object-fit: cover; background: var(--tint) } .place > span { font-weight: 600; opacity: .6; text-align: center }
  .hub .row { height: 56px; padding: 0 4px } .hub :is(.add, .more) { height: 28px; text-align: center } .hub .add { padding: 0 9px } .hub .more { min-width: 28px }
  .hub .all { height: 36px; padding: 0 8px; font-weight: 600; color: var(--accent) } .two > .all { justify-self: start }
  .kind { display: flex; align-items: center; justify-content: start; gap: 9px; height: 38px !important; padding: 0 9px; border-radius: 10px } .kind i { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--genre) }
  .hint { padding: 12px 4px; line-height: 1.5; text-align: center } .hub .hint button { display: block; margin: 10px auto 4px; padding: 0 16px; line-height: 34px; background: var(--tint) }
  /* The friends to listen with. */
  .lounge { margin-bottom: 14px } .hub > .alone { margin-bottom: 10px } .alone i { display: grid } .alone > div { width: 100% } .alone { position: relative; display: grid; grid-template-columns: 24px minmax(0, 1fr) 16px; gap: 11px; width: 100%; height: 52px !important; padding: 0 10px 0 12px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line) } .alone svg:last-child { width: 16px; height: 16px }
  .live { --card: color-mix(in srgb, #7180f5 9%, var(--bg)); position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px 10px; align-items: center; padding: 11px 12px 11px 14px; border: 1.500px solid transparent; border-radius: 16px; background: linear-gradient(var(--card), var(--card)) padding-box, linear-gradient(110deg, var(--from, #2dd4bf), var(--mid, #60a5fa) 55%, var(--to, #c084fc)) border-box; box-shadow: 0 0 16px -3px color-mix(in srgb, var(--from, #2dd4bf) 45%, transparent) }
  .live > button:first-child { justify-self: start; outline-offset: 2px; max-width: 100%; font-size: 15px; font-weight: 600; border-radius: 6px } .live > button:first-child::after { content: ""; position: absolute; inset: 0; border-radius: 15px } .live > button:first-child:hover { background: none }
  .badge { justify-self: end; display: flex; align-items: center; gap: 5px; height: 19px; padding: 0 7px; border-radius: 6px; font-size: 10.500px; font-weight: 700; letter-spacing: .3px; color: #fff; background: #d92638 } .badge::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: #fff }
  .wave { will-change: transform /* or the whole card is drawn again each time */; width: 78px !important; height: 22px !important; justify-self: end; fill: none !important; stroke: url(#beat); stroke-width: 2.2; stroke-linecap: round } .with { display: flex; align-items: center; gap: 8px; margin-top: 7px } .with b { font-size: 13px }
  .faces { flex: none; display: flex } .faces :is(img, i) { width: 28px; height: 28px; display: grid; place-items: center; border: 2px solid var(--card); border-radius: 50%; object-fit: cover; font-size: 12px; font-weight: 600; font-style: normal; background: color-mix(in srgb, var(--mid, #60a5fa) 32%, var(--bg)) } .faces :not(:first-child) { margin-left: -9px }
  .live .join { position: relative; justify-self: end; margin-top: 7px; padding: 0 13px; line-height: 30px; font-size: 13px; font-weight: 600; border-radius: 9px; color: var(--bg); background: var(--ink) } .live .join:hover { background: color-mix(in srgb, var(--ink) 84%, var(--bg)) }
  /* The profile. */
  .about h3 { padding-top: 14px } .about h4 { font-size: 12px; font-weight: 600; opacity: .72 } .self { display: flex; align-items: center; gap: 14px; padding: 2px 2px 14px } .self b { font-size: 20px; font-weight: 600; line-height: 26px } .self small { font-size: 13px }
  .self .me { flex: none; padding: 2px; border-radius: 50%; background: linear-gradient(130deg, var(--from, #2dd4bf), var(--mid, #60a5fa) 55%, var(--to, #c084fc)) } .me > * { width: 58px; height: 58px; border: 2px solid var(--bg); border-radius: 50%; object-fit: cover; display: grid; place-items: center; font-size: 24px; font-weight: 600; font-style: normal; background: color-mix(in srgb, var(--mid, #60a5fa) 32%, var(--bg)) } .me:hover > * { opacity: .85 }
  .sums { display: grid; grid-template-columns: 1.15fr 1fr 1fr; gap: 8px } .sums > div, .card { padding: 9px 8px; border-radius: 13px; background: var(--tint) } .sums > div { display: flex; align-items: center; gap: 6px } .sums svg { flex: none; width: 19px; height: 19px; color: var(--accent) } .sums b { font-size: 15px; font-weight: 600; line-height: 18px } .sums small { font-size: 11.500px }
  .cards { gap: 8px; margin-top: 8px } .card { display: flex; flex-direction: column; height: 148px; padding: 10px 12px } .card > b { font-size: 17px; font-weight: 600; line-height: 24px } .card > small { white-space: normal }
  .taste { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1px 6px; margin-top: auto } .taste small { font-size: 11.500px } .taste i { grid-column: 1 / -1; height: 4px; border-radius: 2px; background: var(--accent) } .taste:nth-of-type(n+2) i { opacity: .6 }
  .bars { flex: 1; display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; margin: 4px 0 3px } .bars span { display: flex; flex-direction: column; justify-content: end; align-items: center; min-height: 0 } .bars i { flex: none; width: 10px; height: calc((100% - 14px) * var(--part)); border-radius: 4px 4px 0 0; background: var(--accent) } .bars span:not(:last-child) i { opacity: .6 } .bars span:hover i { opacity: 1 } .bars small { flex: none; font-size: 10.500px !important; line-height: 14px; overflow: visible !important } .bars span:has(i) { height: 100% }
  .stars { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px } .star { display: block !important; place-items: normal; width: 100%; padding: 6px 2px; border-radius: 12px; text-align: center !important } .star > :is(img, i) { width: 62px; height: 62px; margin: 0 auto 5px; border-radius: 50%; object-fit: cover; display: grid; place-items: center; font-size: 22px; font-style: normal; background: var(--tint) } .star b { font-size: 12.500px } .star small { font-size: 11.500px }
  .about .place { position: relative; height: 48px !important } .place u { position: absolute; left: 78px; bottom: 2px; height: 3px; width: calc((100% - 86px) * var(--part)); border-radius: 2px; background: var(--accent); opacity: .6 }
  /* Playlists from and for friends. */
  .parts { display: grid; grid-template-columns: auto auto; justify-content: space-between; margin: 0 8px 14px; border-bottom: 1px solid var(--line) } .parts button { grid-auto-flow: column; gap: 6px; padding: 0 6px; border-radius: 8px 8px 0 0; font-size: 13px; opacity: .7 } .parts [aria-pressed=true] { font-weight: 600; opacity: 1; box-shadow: inset 0 -2px var(--accent) }
  .count { min-width: 18px; padding: 0 6px; border-radius: 9px; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; color: var(--bg); background: var(--accent) }
  .news { position: relative } .news::after { content: ""; position: absolute; top: 5px; right: 5px; width: 8px; height: 8px; border-radius: 50%; background: var(--accent) } nav .news::after { top: -1px; right: 0 } #profile.news { opacity: 1 }
  .gift { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; place-items: center stretch; gap: 12px; width: calc(100% - 16px); height: auto; margin: 0 8px 8px; padding: 8px 12px 8px 8px; border-radius: 14px; background: var(--tint) } button.gift:hover { background: var(--line) } .gift > svg { width: 16px; height: 16px; opacity: .6 }
  .gift :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .gift b { font-weight: 600 } .gift small { font-size: 12px; opacity: .75 } .gift .by { display: flex; align-items: center; gap: 6px; margin: 3px 0 } .by span { overflow: hidden; text-overflow: ellipsis }
  .covers { display: grid; grid-template-columns: repeat(auto-fit, minmax(32px, 1fr)); place-items: center; width: 64px; height: 64px; border-radius: 9px; overflow: hidden; background: var(--tint) } .covers img { width: 100%; height: 100%; object-fit: cover } .covers img:only-child { grid-column: 1 / -1 }
  .gift .by > :is(img, i), .from > :is(img, i) { flex: none; width: 18px; height: 18px; border-radius: 50%; object-fit: cover; display: grid; place-items: center; font-size: 10px; font-weight: 600; font-style: normal; background: color-mix(in srgb, var(--mid, #60a5fa) 32%, var(--bg)) }
  .from { grid-template-columns: 40px minmax(0, 1fr); user-select: text } .from > :is(img, i) { width: 40px; height: 40px; font-size: 17px } .from small { white-space: normal; line-height: 1.4 }
  .end { padding: 10px 24px; text-align: center; line-height: 1.5 } .end p { padding: 24px 0 } .end button { margin: 0 auto; padding: 0 16px } .finds > .strong { margin: 2px 8px 10px; padding: 0 16px } .make .field { display: block; width: calc(100% - 16px); margin: 0 8px 8px } .make h3 { padding: 10px 10px 6px; font-size: 14px; font-weight: 600 }
  /* Five of them only just fit. */
  nav:has(.give) { gap: 4px } nav:has(.give) button { flex: none; min-width: 32px; padding: 0 8px; font-size: 12px }
  .about .alone { grid-template-columns: 30px minmax(0, 1fr) 16px; margin: 0 } .about .alone > :is(img, i) { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; display: grid; place-items: center; font-weight: 600; font-style: normal; background: color-mix(in srgb, var(--mid, #60a5fa) 32%, var(--bg)) } .about .hint { font-size: 12px; opacity: .7 }
  /* The Crystal theme: glass with light on its edges. All of it is still, so it costs nothing once it is drawn. */
  :root.crystal { --bg: light-dark(#eef2f9, #2a313c); --tint: light-dark(#ffffff80, #ffffff1a); --line: light-dark(#8fa0bd55, #ffffff40);
    --window: radial-gradient(circle at 62% 3%, light-dark(#f0a8e055, #9b3b8f59), transparent 30%), radial-gradient(circle at 60% 23%, light-dark(#9ab8ff66, #3658c266), transparent 28%),
      radial-gradient(circle at 96% 25%, light-dark(#8fe3e066, #1c8f9459), transparent 26%), radial-gradient(circle at 34% 23%, light-dark(#ffb3a640, #a13f3f40), transparent 20%),
      radial-gradient(circle at 90% 60%, light-dark(#ffb3c84d, #8a2f4a4d), transparent 28%), radial-gradient(circle at 30% 76%, light-dark(#a0e8dc4d, #1f7f7a40), transparent 18%),
      radial-gradient(circle at 52% 83%, light-dark(#c9b0ff59, #5a3fa050), transparent 20%), light-dark(#e6ecf6b8, #222a34c4);
    --edge: inset 0 1px 1px light-dark(#fff, #ffffff8c), inset 0 0 0 1px light-dark(#ffffffb0, #ffffff38), inset 0 -7px 9px -7px light-dark(#fff, #ffffff59), 0 1px 3px light-dark(#5a6b8a40, #0004) }
  /* :where, so that the glows below are stronger. The ids have shadows of their own. */
  .crystal :where(nav button, .add, .field, .group, .group button, .option select, .option input:is([type=number], [type=text]), .note button, .start, .sums > div, .card, .gift) { box-shadow: var(--edge) } .crystal :is(#query, #menu, #sound, #ask, #ask button) { box-shadow: var(--edge) } .crystal #play { box-shadow: var(--edge), 0 0 14px light-dark(#5a6b8a40, #ffffff40) }
  .crystal nav { margin-bottom: 4px; border-bottom: 1px solid var(--line) } .crystal nav button[aria-pressed=true] { box-shadow: var(--edge), 0 0 10px light-dark(#5a6b8a40, #ffffff40) }
  /* Without the color, which the mouse and dragging change. */
  .crystal #list > :is(.row, .item) { background-image: linear-gradient(var(--line), var(--line)); background-position: 66px 100%; background-size: calc(100% - 76px) 1px; background-repeat: no-repeat }
  /* The Chess style: a board of wood. The song is a pawn that jumps from square to square along its edge and becomes a queen on the last one; see standOn(). */
  :root.chess { --round: 10px; --bg: light-dark(#fbf2e0, #2a1a11); --ink: light-dark(#321d10, #f6e8d1); --accent: light-dark(#8a3a06, #f59e42); --tint: light-dark(#7a4a2018, #f6dcb014); --line: light-dark(#7a4a2045, #f6dcb038);
    --light: #e6c594; --dark: #8f5a34; --frame: light-dark(#6b3f22, #180d07); --walked: #f2b13c;
    --window: repeating-linear-gradient(91deg, light-dark(#a8713a0f, #0000001f) 0, transparent 7px 13px, light-dark(#a8713a0a, #ffffff05) 19px, transparent 31px), linear-gradient(170deg, light-dark(#fbf2e0, #38241a), light-dark(#f3e2c4, #21130b)) }
  .chess button, .chess :is(#query, .field, .group, summary, .hub :is(img, i):not(.faces *, .start *, .kind *, .peek i, .star *, .me *, .alone *, .taste i, .bars i), .live, .card, .sums > div, .gift, .covers, .hub .start, .badge, #menu, #sound, #boost, .presets :is(select, button), .sift select, #ask, .option select, .option input:is([type=number], [type=text])), .chess .row > :is(img, i):not(.face, .friend > i) { border-radius: 5px }
  .chess #play { border-radius: 8px } .chess :is(h1, h2) { font-family: "Sitka Heading", Georgia, serif } .chess h2 { font-size: 23px } .chess.compact h2 { font-size: 18px }
  /* A knight carved into the wood. */
  .chess body { position: relative; isolation: isolate; overflow: clip } .chess:not(.compact) body::before { content: ""; position: absolute; z-index: -1; right: -50px; bottom: -96px; width: 330px; height: 330px; pointer-events: none; background: light-dark(#7a4a2012, #0000002e); mask: ${mask('knight')} center / contain no-repeat }
  .chess #ring { overflow: visible; background: conic-gradient(var(--dark) 25%, var(--light) 0 50%, var(--dark) 0 75%, var(--light) 0) 0 0 / 76px 76px; border-radius: 3px; box-shadow: 0 0 0 5px var(--frame), 0 0 0 6px var(--line), 0 10px 26px #0005 }
  .chess #cover { inset: 38px; z-index: 1 } .chess #disc.square #cover { border-radius: 0 } .chess.zoom #cover:hover { scale: 1.04 }
  .chess #ring :is(.track, circle) { display: none } .chess #ring :is(.played, .hit) { stroke-width: 40; stroke-linecap: square } .chess #ring .played { stroke: var(--walked); opacity: .62 }
  #ring .piece { display: none } .chess #ring .piece { display: block; fill: #fff6e4; stroke: #2a1509; stroke-width: 1.1; stroke-linejoin: round; paint-order: stroke } .chess #ring:focus-visible { outline: 2px solid var(--accent); outline-offset: 7px } .chess.compact #ring:focus-visible { outline-offset: 3px }
  /* In place of the cover: a board in its colors that plays matches, see chess.js. The way through the song is then the frame around it. */
  #match { display: none } .chess:not(.ad) #disc.match #cover { inset: 16px; scale: none; box-shadow: 0 0 0 1px #0006 } .chess #disc.match #match { display: block; position: absolute; inset: 0; width: 100%; height: 100%;
    --light: oklch(from var(--high, #e6c594) .84 min(c, .09) h); --dark: oklch(from var(--low, #8f5a34) .53 min(c, .13) h); background: conic-gradient(var(--dark) 25%, var(--light) 0 50%, var(--dark) 0 75%, var(--light) 0) 0 0 / 25% 25% }
  #match path { stroke-width: 1.3; stroke-linejoin: round; paint-order: stroke } #match .white { fill: #fff9ee; stroke: #24140a } #match .black { fill: #24140a; stroke: #fff3dc }
  #match rect { fill: var(--walked); opacity: .55 }
  .chess #disc.match :is(#pictures, #visual:not([hidden]) ~ #match), .ad #match { display: none !important }
  .chess #disc.match #ring { background: var(--frame); box-shadow: 0 0 0 1px var(--line), 0 10px 26px #0005 } .chess #disc.match #ring .piece { display: none }
  .chess #disc.match #ring :is(.track, circle) { display: block } .chess #disc.match #ring .track { stroke: #fff3 } .chess #disc.match #ring circle { fill: var(--walked) }
  .chess #disc.match #ring .played { stroke-width: 5; opacity: 1 } .chess #disc.match #ring .hit { stroke-width: 17 }
  .chess.compact #ring { background: repeating-linear-gradient(90deg, var(--dark) 0 calc(var(--bar, 242) / 8 * 1px), var(--light) 0 calc(var(--bar, 242) / 4 * 1px)); box-shadow: 0 0 0 2px var(--frame) } .chess.compact #ring :is(.played, .hit) { stroke-width: calc(var(--bar, 242) / 8 * 1px); transform: scaleY(calc(160 / var(--bar, 242))); transform-origin: 0 10px } /* as wide as a square, and as high as the row */
  .chess #previous path, .chess #next path { d: path("${PIECES.knight}") } .chess #square path { d: path("${PIECES.pawn}"); fill: currentColor; stroke: none } .chess #next path { transform: matrix(-1, 0, 0, 1, 24, 0) } .chess:not(.compact) :is(#previous, #next) svg { width: 34px; height: 34px }
  .chess .live { --from: var(--walked); --mid: #c9803f; --to: var(--dark); --card: color-mix(in srgb, var(--walked) 12%, var(--bg)) } .chess .live > button:first-child::after { border-radius: 4px }
  ${Object.entries({ Playlists: 'rook', Songs: 'pawn', Albums: 'bishop', Artists: 'king', Hub: 'queen', Mixes: 'knight', 'Latest singles': 'pawn', 'Most played': 'queen', Genres: 'bishop', 'Recommended songs': 'king', You: 'king', Friends: 'pawn', Files: 'knight', 'New releases and charts': 'rook' }).map(([name, piece]) => `[data-name="${name}"] { --piece: ${mask(piece)} }`).join(' ')}
  .chess :is(nav [data-name]:not(:has(svg)), .hub summary, .note)::before { content: ""; flex: none; width: var(--wide, 15px); height: var(--wide, 15px); background: currentColor; mask: var(--piece) center / contain no-repeat }
  .chess .hub summary { --wide: 20px } .chess .hub summary > svg:first-of-type { display: none } .chess .note { --piece: ${mask('king')}; --wide: 48px } .chess .note::before { display: block; margin: 0 auto 14px; opacity: .3 }
  .chess nav:has([data-name]) { gap: 4px } .chess nav [data-name] { padding: 0 7px; font-size: 12px; gap: 4px } .chess nav:has([data-name=Hub]) [aria-pressed=false]::before { display: none }
  /* The edge of the board above the lists, whose rows take turns like its squares. */
  .chess #browse::before { content: ""; flex: none; height: 7px; margin: 0 -12px 8px; background: repeating-linear-gradient(90deg, var(--dark) 0 14px, var(--light) 0 28px) }
  .chess #list > :is(.row, .item) { border-radius: 0 } .chess #list > :is(.row, .item):nth-child(even) { background-image: linear-gradient(var(--tint), var(--tint)) }
  .changes { margin: 0; padding: 2px 14px 12px 30px !important; line-height: 1.5; user-select: text } .changes li { margin-top: 4px }
  .note { padding: 40px 24px; text-align: center; line-height: 1.5 }
  .note button { margin: 18px auto 0; padding: 0 20px; background: var(--ink); color: var(--bg); font-weight: 600 }
  #menu, #ask { border: 1px solid var(--line); border-radius: 14px; background: var(--bg); color: inherit; box-shadow: 0 6px 24px #0004 }
  #menu { inset: auto; margin: 0; padding: 6px; max-width: 280px; max-height: min(320px, 100vh - 24px); overflow-y: auto; scrollbar-width: thin }
  #menu button { width: 100%; padding: 0 12px; display: block; line-height: 36px; border-radius: 9px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  #menu.icons:popover-open { display: flex; gap: 2px } #menu.icons button { width: 38px; padding: 0; display: grid } #menu.icons [aria-pressed=true] { background: var(--tint); color: var(--accent) }
  #ask { margin: auto; width: 290px; padding: 20px } #ask::backdrop { background: #0006; border-radius: var(--round, 34px) }
  #question { outline: none; white-space: pre-line; max-height: 55vh; overflow-y: auto; scrollbar-width: thin } #ask p { line-height: 1.5; overflow-wrap: anywhere } #ask div { display: flex; justify-content: end; gap: 8px; margin-top: 18px }
  #ask button { background: var(--tint) } #ask #yes, .strong { background: var(--ink) !important; color: var(--bg) }
  .field { width: 100%; height: 38px; margin-top: 14px; padding: 0 14px; border: 0; border-radius: 12px; background: var(--tint); font: inherit; color: inherit; user-select: text }
  #toast { position: absolute; z-index: 2; pointer-events: none; left: 20px; right: 20px; bottom: 20px; padding: 12px 16px; border-radius: 12px; background: var(--ink); color: var(--bg); text-align: center; overflow-wrap: anywhere }
  #tip { position: absolute; z-index: 2; pointer-events: none; max-width: 260px; padding: 8px 14px; border-radius: 12px; background: var(--ink); color: var(--bg); text-align: center }
  #at { position: absolute; z-index: 2; pointer-events: none; padding: 3px 8px; border-radius: 8px; background: var(--ink); color: var(--bg); font-size: 12px; font-variant-numeric: tabular-nums }
  /* The popover of the volume button. Louder than usual, it says so with its color. */
  #sound { inset: auto; margin: 0; width: 304px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; scrollbar-width: thin; padding: 10px 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: inherit; box-shadow: 0 6px 24px #0004 } .circle #sound { width: 236px; max-height: 236px }
  .level { display: flex; align-items: center; gap: 10px } .level input { min-width: 0 } #loudness { flex: none; width: 42px; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums } #boost { flex: none; height: 28px; padding: 0 11px; font-size: 12px; font-weight: 600; background: var(--tint) } #boost.on { background: var(--accent); color: var(--bg) }
  :is(#sound, #volume).over { --accent: light-dark(#b86a00, #ffb02e) } :is(#sound, #volume).far { --accent: light-dark(#c62a2f, #ff6b61) } #volume.over { color: var(--accent); opacity: 1 }
  #tones { margin-top: 4px } #tones summary { gap: 8px; height: 30px; padding: 0 !important; border-radius: 9px; font-size: 13px; font-weight: 600 } #tones summary small { flex: 1; text-align: right; font-weight: 400; opacity: .7 }
  .presets { display: flex; align-items: center; gap: 8px; margin: 4px 0 8px; font-size: 13px } .presets select { flex: 1; min-width: 0 } .presets button { height: 32px; padding: 0 12px; border-radius: 10px; background: var(--tint) } .presets label { display: flex; align-items: center; gap: 5px } .presets input { width: 18px; height: 18px; accent-color: var(--accent) }
  #bands { display: flex; justify-content: space-between } #bands label { width: 10%; display: grid; justify-items: center; gap: 4px; font-size: 10.500px; font-variant-numeric: tabular-nums } #bands input { writing-mode: vertical-lr; direction: rtl; width: 18px; height: 92px; margin: 0 } .circle #bands input { height: 76px }
  .compact:not(.tile, .circle) :is(#sound, #bands label) { padding-block: 6px 5px; gap: 2px } .compact:not(.tile, .circle) #bands label { padding: 0 } .compact:not(.tile, .circle) #tones { margin: 0 } .compact:not(.tile, .circle) #tones summary { height: 25px } .compact:not(.tile, .circle) .presets { margin: 2px 0 4px } .compact:not(.tile, .circle) .presets :is(select, button) { height: 28px } .compact:not(.tile, .circle) #bands input { height: 46px }
  :is(.presets, .sift) select { height: 32px; padding: 0 8px; border: 0; border-radius: 10px; background: var(--tint); font: inherit; font-size: 13px; color: inherit } :is(.presets, .sift) option { background: var(--bg); color: var(--ink) }
  #tip * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } #tip b { font-weight: 500 } #tip small { opacity: .7 }
  /* The compact player: the same buttons in three rows, in front of the cover. main.rs has the size of its window. */
  :is(body:not(.playing), :root:not(.compact), .ad) #shape, #above { display: none } body:not(.playing) header { gap: 3px }
  .compact body { position: relative; isolation: isolate } .compact body { cursor: move }
  .compact header { gap: 4px; padding: 8px 14px 0 } .compact h1 { font-size: 12px; opacity: .7 }
  .compact :is(#swap, #words, #lyrics, #more, #square, #visualizer) { display: none }
  .compact #player { flex-flow: row wrap; align-items: center; justify-content: space-between; align-content: space-between; padding: 0 16px 10px }
  .compact .controls { display: contents }
  .compact .names { order: 1; width: calc(100% - 64px); text-align: left } .compact h2 { font-size: 17px } .compact #artist { margin-left: -6px; max-width: calc(100% + 6px); padding: 0 6px; border-radius: 6px; font-size: 13px; opacity: .85 }
  .compact #play { position: relative; z-index: 1 /* the names swipe by behind it */; order: 2; width: 48px; height: 48px } .compact #play svg { width: 26px; height: 26px }
  .compact #record { order: 7 } .compact #previous { order: 3 } .compact #disc { order: 4; position: static; width: calc(var(--bar, 242) * 1px); height: 20px } .compact #ring { position: relative; display: block } .compact #next { order: 5 }
  .compact :is(#shuffle, #dislike, #record, #like, #repeat, #queue, #volume) { height: 32px; opacity: .85 } .compact .on { opacity: 1 !important }
  .compact #shuffle { order: 6 } .compact #dislike { order: 7 } .compact #times { order: 8; width: 96px; padding: 0; line-height: 26px; height: 26px; text-align: center }
  .compact #times span { color: inherit }
  .compact #like { order: 9 } .compact #repeat { order: 10 } .compact #queue { order: 11 } .compact #volume { order: 12 }
  /* Without the mouse, what is in front of the cover steps back. Not opacity, which some of it has already. */
  .compact :is(header, .circle header > *, .names, .controls > *, #times, #ring, #wave, #bent) { transition: filter .15s, background-color .15s, color .15s, opacity .15s }
  .compact:not(.ad) body:not(:hover, :has(:focus-visible)) :is(header, .circle header > *, .names, .controls > *, #times, #ring, #wave, #bent) { filter: opacity(calc(1 - var(--fade))); transition: filter .4s .3s }
  .compact:not(.ad) body:not(:hover, :has(:focus-visible)) #cover { --seen: var(--fade); transition: opacity .4s .3s }
  .compact #words { transition: none } /* it would cover the buttons while it fades */
  .compact #cover:has(#visual:not([hidden])) { opacity: calc(.16 + .84 * var(--seen, 0)) !important } /* it moves behind the words */
  .compact #cover { inset: 0; z-index: -1; border-radius: var(--round, 33px); opacity: calc(var(--dim, .3) + (1 - var(--dim, .3)) * var(--seen, 0)) !important; pointer-events: none }
  /* Its other shapes show more of the cover. --bar is how long the line is, also in BARS. */
  :root.tile { --bar: 290; --dim: .5 } :root.circle { --bar: 144; --dim: .5; --round: 50% } :root.tile:not(.glass) { --round: 14px }
  :is(.tile, .circle) :is(h1, .names, #times) { text-shadow: 0 0 3px var(--bg), 0 0 8px var(--bg), 0 0 14px var(--bg) } :is(.tile, .circle) :is(header, .controls) button:not(#play) svg { filter: drop-shadow(0 0 2px var(--bg)) drop-shadow(0 0 5px var(--bg)) }
  :is(.tile, .circle) :is(h1, .soft, #artist, .controls > *) { opacity: 1 } :is(.tile, .circle) .names { text-align: center } :is(.tile, .circle) #artist { margin: 0; max-width: 100% } :is(.tile, .circle) #times { opacity: 1; font-size: 12px; font-weight: 600 }
  .tile header { padding: 8px 12px 0 }
  .tile body.playing #player { display: grid; grid-template: auto 52px 20px 32px / repeat(2, 34px) 1fr repeat(4, 34px); row-gap: 8px; align-content: end; padding: 0 14px 10px }
  .tile .names { grid-area: 1 / 1 / 2 / -1; width: auto } .tile #disc { grid-area: 3 / 1 / 4 / -1 } .tile #times { width: 100% } .tile .controls > * { min-width: 0 }
  .tile :is(#previous, #play, #next) { grid-area: 2 / 1 / 3 / -1; place-self: center } .tile :is(#previous, #next) { width: 40px; height: 40px } .tile #previous { margin-right: 124px } .tile #next { margin-left: 124px }
  /* The small buttons are along the edge, --at this angle from the top. */
  .circle header { display: contents } .circle body.playing #player { display: block; padding: 0 } .circle :is(header > *, .names, .controls > *, #times) { position: absolute }
  .circle :is(header button, .controls > *) { width: 34px; min-width: 0; height: 34px !important; left: calc(50% - 17px + sin(var(--at)) * var(--far, 141px)); top: calc(50% - 17px - cos(var(--at)) * var(--far, 141px)) }
  .circle #record { --at: 205deg } .circle #close { --at: -57deg } .circle #shape { --at: -36deg } .circle #compact { --at: 36deg } .circle #pin { --at: 57deg } .circle #shuffle { --at: 221.5deg } .circle #dislike { --at: 205deg } .circle #like { --at: 188.3deg } .circle #repeat { --at: 171.7deg } .circle #queue { --at: 155deg } .circle #volume { --at: 138.5deg }
  .circle h1 { left: 95px; right: 95px; top: 20px } .circle .names { left: 82px; right: 82px; top: 62px; width: auto } .circle header > * { z-index: 1 } .circle #disc { margin: 248px auto 0 } .circle #times { width: 82px; left: calc(50% - 41px); top: 269px; height: 14px; line-height: 14px }
  /* The same places on every round one, below the middle, which the hole of the CD and the label of the record need. */
  .circle #play { width: 44px; height: 44px !important; left: calc(50% - 22px); top: 202px; box-shadow: 0 1px 6px #0009 } .circle #play svg { width: 24px; height: 24px }
  .circle :is(#previous, #next) { width: 36px; height: 36px !important; top: 206px; left: calc(50% - 70px) } .circle #next { left: calc(50% + 34px) }
  .circle body { background-color: var(--bg) } /* Windows can only blur behind a rectangle */
  /* A CD and a vinyl record: circles that turn, see turn(). Dark in every theme, like the real ones, and the hole of the CD goes through the window. */
  #arm, #bent { display: none } :root.disc { --bg: #0c0d10; --ink: #fff; --accent: #f59e42; --tint: #ffffff24; --line: #ffffff4d }
  .disc body { background: none; border-color: transparent } .disc #disc { position: absolute; inset: 0; width: auto; height: auto; margin: 0; pointer-events: none } .disc #ring { position: absolute } .disc #ring .hit { stroke-width: 20 }
  .disc #cover { opacity: 1 !important; overflow: visible } .disc #cover::after { content: ""; position: absolute; inset: 0; border-radius: 50% }
  .disc #pictures { border-radius: 50%; will-change: rotate } .disc #pictures img { border-radius: 50% }
  .disc #bent { display: block; position: absolute; inset: 0; width: 100%; height: 100%; fill: var(--ink); font-size: 12px; text-anchor: middle; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: #0009; stroke-width: 2.5px; stroke-linejoin: round } #bent path { fill: none; stroke: none }
  .disc :is(h1, #times) { color: transparent; text-shadow: none } .disc #times span { visibility: hidden } .disc #times { top: 246px; height: 20px }
  .cd #cover { background: radial-gradient(circle, #0000 128px, #0006 130px, #0000 134px 154px, #ffffff59 157px, #0003 159px), conic-gradient(from 20deg, #69727e, #57606b 40deg, #5d7a78 70deg, #565f6a 100deg, #6a6484 150deg, #59616c 190deg, #6f7884 220deg, #56616b 260deg, #6d6480 300deg, #5a7577 330deg, #69727e); mask: radial-gradient(circle, #0000 19.500px, #000 20.500px) }
  :root.cd { --far: 144.500px } .cd #over { translate: 0 -3.500px } .cd #pictures { inset: 30px } /* the buttons go along the middle of the rim */
  /* The light on it stays where it is while the disc turns. */
  .cd #cover::after { background: radial-gradient(circle, #fff9 20px 21.500px, #ffffff2e 22.500px 30px, #fff8 31px, #ffffff26 32px 39px, #0006 40px, #fff9 41px 42px, #0000 43px 126px, #fff6 129px, #0000 131px),
    conic-gradient(from 28deg, #0000, #ff9ad52b 9deg, #fff29a30 16deg, #8dffd62e 23deg, #8cb8ff2b 30deg, #0000 42deg 176deg, #8cb8ff26 187deg, #8dffd629 194deg, #fff29a2b 201deg, #ff9ad526 208deg, #0000 220deg) }
  .cd .names { left: 72px; right: 72px; top: 66px }
  :root.vinyl { --ink: #f7efdc }
  .vinyl #cover { background: conic-gradient(from 22deg, #0000, #ffffff30 14deg, #0000 34deg 172deg, #ffffff26 194deg, #0000 216deg), radial-gradient(circle, #0b0b0c 68px, #1b1b1e 69px 76px, #0000 77px 98px, #060607 99px 100px, #0000 101px 121px, #060607 122px 123px, #0000 124px 154px, #2c2c30 156px, #0a0a0b 159px),
    repeating-radial-gradient(circle, #17171a 0 1.500px, #242428 2.250px, #17171a 3px) }
  .vinyl #cover::after { background: radial-gradient(circle, #e8e8ea 1.500px, #8b8d93 3.500px, #26272a 4.500px, #0000 5.500px 66px, #0008 68px, #0000 69px) }
  .vinyl #pictures { inset: 92px } .vinyl .names { left: 86px; right: 86px; top: 38px }
  .vinyl #arm { display: block; position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke-linecap: round; filter: drop-shadow(-2px 3px 2px #000a) }
  #arm circle { fill: #2b2d31; stroke: #6d7178 } #arm circle:last-child { fill: #b9bec6; stroke: none } #arm path { stroke: #c3c8cf; stroke-width: 4 } #arm path:nth-child(2) { stroke: #34363b; stroke-width: 12; stroke-linecap: butt } #arm path:nth-child(3) { stroke: #3a3c42; stroke-width: 11; stroke-linecap: butt }
  #arm g { transform-origin: 301px 118px; rotate: var(--arm, -9deg); transition: rotate .6s ease-in-out }
  .circle #toast { left: 52px; right: 52px; bottom: 56px } .circle #ask { width: 226px; padding: 14px } .circle #question { max-height: 136px }
  /* While YouTube plays an ad, its player is in front of the cover. The compact window makes room for it. */
  .ad :is(#ring, #wave, #visual, #words) { display: none !important }
  .ad #disc #cover { inset: 38px 0; border-radius: 0; opacity: 1 !important; scale: none; transition: none } .ad #cover iframe { visibility: visible; z-index: 1; width: 100%; height: 100% }
  .compact.ad #player { padding-top: 200px } .compact.ad #disc #cover { opacity: 1 !important; inset: 44px 0 auto; height: 200px; z-index: 0; pointer-events: auto }
  /* Live radio has no end, so its line is empty, and a button to record in place of the one against a song. */
  :root:not(.radio) #record, .radio :is(#dislike, #wave, #ring :is(circle, .piece, .played)) { display: none !important } .radio #ring * { pointer-events: none } #record svg { color: #e5484d } #record.on { opacity: 1 } #record.on svg { animation: on-air 1.4s ease-in-out infinite } @keyframes on-air { 50% { opacity: .35; scale: .8 } }
  .found { padding: 6px 10px; font-size: 13px; font-weight: 600; opacity: .7 } .found:empty { display: none } #list > .hint button { display: block; margin: 10px auto 0; padding: 0 16px; background: var(--tint) } .heart:not(.on) { opacity: .45 } .heart svg, .item .heart { height: 28px } .heart svg { width: 17px }
  .sift { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 0 8px 4px } .sift .chosen { background: var(--ink); color: var(--bg) } #globe { display: block; width: 320px; height: 320px; margin: 0 auto; border-radius: 50%; touch-action: none; outline-offset: -4px; cursor: grab }
  .spans { display: flex; gap: 6px; margin: 0 2px 6px } .hub .spans button { padding: 0 11px; line-height: 28px; font-size: 12px; background: var(--tint) } .hub .spans [aria-pressed=true] { background: var(--ink); color: var(--bg) } nav:has([data-name='All time']) button { padding: 0 9px; font-size: 12px; white-space: nowrap } .chess nav:has([data-name='All time']) button::before { display: none } nav [title='Play all'] svg { width: 14px; height: 14px }
  .row .tally, .hub .tally { text-align: right; white-space: pre-line; font-size: 12px; line-height: 1.4; font-variant-numeric: tabular-nums }
  /* The grid: the same rows, as covers side by side. Headings and notes keep the whole width. */
  #grid { display: none } body:not(.playing):has(#list > :is(.item, .row)) #grid { display: grid }
  .grid:has(> :is(.item, .row)) { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: start } .grid > :not(.item, .row) { grid-column: 1 / -1 }
  .grid > :is(.item, .row) { position: relative; height: 156px; contain-intrinsic-height: 156px; background-image: none !important } .grid > .item > .row, .grid > .row { display: flex; flex-direction: column; gap: 4px; width: 100%; height: 156px; padding: 5px }
  :is(.grid > .item > .row, .grid > .row) > :is(img, i) { flex: none; width: 100%; height: auto; aspect-ratio: 1; scale: none !important } :is(.grid > .item > .row, .grid > .row) > div { padding: 0 2px } :is(.grid > .item > .row, .grid > .row) > small { display: none } .grid b { font-size: 13px } .grid > .item small, .grid > .row small { font-size: 11.500px }
  .grid > .item > :is(.add, .more) { position: absolute; z-index: 2; top: 9px; background: var(--bg); opacity: 0 } .grid > .item:is(:hover, :focus-within) > :is(.add, .more), .grid > .item > .heart.on { opacity: 1 } .grid > .item > .more { right: 9px } .grid > .item > :is(.add, .heart) { left: 9px; right: auto }
  .grid:has(.tally) > .item, .grid:has(.tally) > .item > .row { height: 190px } .grid > .item > .row > .tally { display: block; width: 100%; padding: 0 2px; text-align: left }
  /* On an edge of the compact player, which changes its size. */
  :is([data-edges='1'], [data-edges='2']), :is([data-edges='1'], [data-edges='2']) * { cursor: ew-resize !important } :is([data-edges='4'], [data-edges='8']), :is([data-edges='4'], [data-edges='8']) * { cursor: ns-resize !important } :is([data-edges='5'], [data-edges='10']), :is([data-edges='5'], [data-edges='10']) * { cursor: nwse-resize !important } :is([data-edges='6'], [data-edges='9']), :is([data-edges='6'], [data-edges='9']) * { cursor: nesw-resize !important }
  ${MORE.styles.join('\n')}
  [hidden] { display: none !important }
</style></head>
<body>
  <canvas id="scene" aria-hidden="true" hidden></canvas>
  <header>${button('close', 'Close to tray')}<h1 id="heading">Library</h1>${button('grid', 'Grid view', 'soft')}${button('shape', 'Shape', 'soft')}${button('compact', 'Compact player', 'soft').replace('title="Compact player', '$&. Hold for all layouts')}${button('pin', 'Detach, to move the window freely', 'soft')}${button('swap', 'Library')}</header>
  <main id="player">
    <div class="names"><h2 id="title"></h2><button type="button" class="artist" id="artist" title="Songs and albums by this artist"></button></div>
    <button type="button" id="times" title="Switch between total and remaining time"></button>
    <div id="disc">
      <div id="cover"><div id="pictures"><img id="art" alt=""></div><canvas id="visual" title="Next style" hidden></canvas><svg id="match" viewBox="0 0 192 192" role="img"></svg>
        <svg id="arm" viewBox="0 0 320 320"><circle cx="301" cy="118" r="10"/><g><path d="M302 100v18q2 44-13 78l-17 32"/><path d="M302 97v10"/><path d="M275 222l-8 15"/></g><circle cx="301" cy="118" r="4"/></svg></div>
      <div id="wave"><svg><path d="M-8 10q5 -6 10 0${'t10 0'.repeat(29)}"/></svg></div>
      <svg id="ring" viewBox="0 0 320 320" role="slider" tabindex="0" aria-label="Position in song" aria-valuemin="0">
        <path class="track" pathLength="1" stroke-dasharray="1 2"/><path class="played" pathLength="1" stroke-dasharray="1 2"/><path class="hit"/><circle r="8"/><path class="piece"/></svg>
      <svg id="bent" viewBox="0 0 320 320" aria-hidden="true"><path id="over" d="M89.500 37.900A141 141 0 0 1 230.500 37.900"/><path id="under" d="M102 242.700A101 101 0 0 0 218 242.700"/>
        <text><textPath href="#over" startOffset="50%"/></text><text><textPath href="#under" startOffset="50%"/></text></svg>
      <div id="words" tabindex="0" aria-label="Lyrics" hidden></div>
    </div>
    <div class="controls">${button('dislike', 'Dislike', 'soft')}${button('record', 'Record this station', 'soft')}${button('previous', 'Previous')}${button('play', 'Play')}${button('next', 'Next')}${button('like', 'Like', 'soft')}</div>
    <div class="controls">${button('shuffle', 'Shuffle', 'soft')}${button('queue', 'Queue', 'soft')}${button('lyrics', 'Lyrics', 'soft')}${button('more', 'More', 'soft')}${button('square', 'Square cover', 'soft')}${button('visualizer', 'Visualizer', 'soft')}${button('volume', 'Volume', 'soft')}${button('repeat', 'Repeat', 'soft')}</div>
  </main>
  <main id="browse"><div id="above"><h1 id="place">Library</h1></div><form id="find"><input id="query" type="search" placeholder="Search or paste link" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="ideas" aria-expanded="false"></form><div id="go" role="navigation" aria-label="Pages">${[['home', 'Library', 0], ['radio', 'Live radio', 10], ['profile', 'Social', 30], ['recent', 'Recently played', 80], ['options', 'Settings', 90], ...Object.entries(MORE.pages).map(([name, { label, icon, order }]) => [icon, label, order, name])]
    .sort((a, b) => a[2] - b[2]).map(([id, label, , page]) => page ? `<button type="button" class="soft" data-page="${page}" data-name="${label}" aria-label="${label}" title="${label}">${ICONS[id]}</button>` : button(id, label, 'soft').replace(' ', ` data-name="${label}" `)).join('')}</div><div id="ideas" role="listbox" aria-label="Suggestions" hidden></div><nav id="tabs"></nav><div id="list"></div></main>
  <div id="at" hidden></div>
  <div id="menu" popover></div>
  <div id="sound" popover role="group" aria-label="Sound">
    <div class="level"><input id="level" type="range" min="0" max="100" aria-label="Volume"><output id="loudness" for="level"></output><button type="button" id="boost" title="Up to three times as loud">Boost</button></div>
    <details id="tones"><summary><span>Equalizer</span><small id="toned"></small>${ICONS.ahead}</summary>
      <div class="presets"><select id="preset" aria-label="Preset"></select><button type="button" id="flat">Reset</button><label>On <input type="checkbox" id="toning"></label></div>
      <div id="bands"></div></details>
  </div>
  <dialog id="ask" aria-labelledby="question"><form method="dialog"><p id="question" tabindex="-1"></p><input id="answer" class="field" maxlength="150" pattern="[^<>]*" title="Without < or >" autocomplete="off" aria-labelledby="question">
    <div><button type="button" id="no">Cancel</button><button id="yes" value="yes"></button></div></form></dialog>
  <p id="toast" role="status" hidden></p>
  <div id="tip" role="tooltip" hidden><b></b><small></small></div>
</body>`

  // ---------- YouTube Music's own data requests ----------
  // shortcut: private, undocumented API. If the library stops loading, compare with what the real site sends.

  const cookie = name => document.cookie.split('; ').find(c => c.startsWith(name + '='))?.slice(name.length + 1)
  const loginKey = () => cookie('SAPISID') ?? cookie('__Secure-3PAPISID')

  const SIGNED_OUT = new Error('Google no longer accepts this login. Please sign in again.')

  async function api(path, body, query = '') {
    const headers = { 'content-type': 'application/json', 'x-goog-authuser': '0' }
    const key = loginKey()
    if (key) {
      const now = Math.floor(Date.now() / 1000)
      const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`${now} ${key} ${location.origin}`))
      headers.authorization = `SAPISIDHASH ${now}_${[...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('')}`
    }
    const clientVersion = `1.${new Date().toISOString().slice(0, 10).replaceAll('-', '')}.01.00`
    const context = { client: { clientName: 'WEB_REMIX', clientVersion, hl: 'en' } }
    const response = await fetch(`/youtubei/v1/${path}?prettyPrint=false${query}`, { method: 'POST', headers, body: JSON.stringify({ context, ...body }) }).catch(async () => { throw new TypeError(await network.check() ? "YouTube Music doesn't answer right now." : NO_NET) })
    if (key && response.status === 401) throw SIGNED_OUT
    if (!response.ok) throw new Error(`YouTube Music answered with error ${response.status}`)
    const answer = await response.json()
    // An expired login is not an error there: the library just comes back empty.
    if (key && find(answer.responseContext, 'params').flat().some(p => p.key === 'logged_in' && p.value === '0')) throw SIGNED_OUT
    return answer
  }

  /** Every value stored under `key`, at any depth. */
  function find(node, key, found = []) {
    if (node && typeof node === 'object') {
      if (node[key]) found.push(node[key])
      for (const child of Object.values(node)) find(child, key, found)
    }
    return found
  }
  const text = t => t?.runs?.map(run => run.text).join('') ?? ''
  const thumb = node => find(node, 'thumbnails')[0]?.at(-1)?.url
  const sized = (url, px) => url?.startsWith('file:') ? fileCover(url) : url?.replace(/=w\d+-h\d+/, `=w${px}-h${px}`).replace(/=s\d+/, `=s${px}`)

  // The filters of the site's own search. The playlists are the ones that people made.
  const ONLY_ARTISTS = 'EgWKAQIgAWoKEAkQBRAKEAMQBA=='
  const FILTERS = { Songs: 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', Videos: 'EgWKAQIQAWoKEAkQBRAKEAMQBA==', Albums: 'EgWKAQIYAWoKEAkQBRAKEAMQBA==', Playlists: 'EgeKAQQoAEABagwQDhAKEAMQBBAJEAU=' }

  /** Calls `onPage(items, header, editable)` for each page of a playlist, album, library tab, `{ browseId, params }` or `{ query, params }`, and waits for it. */
  async function browse(source, onPage) {
    let page = source.query ? await api('search', source) : await api('browse', source.browseId ? source : { browseId: source })
    const header = find(page, 'musicResponsiveHeaderRenderer')[0]
    // The user's own playlist. The songs can't be moved while it is sorted by something else.
    const editable = find(page, 'musicEditablePlaylistDetailHeaderRenderer').length > 0 && { sortable: find(page, 'contentsReorderable').length > 0 }
    // Only the list itself: what follows it on the page is YouTube's suggestions.
    let box = ['musicPlaylistShelfRenderer', 'musicShelfRenderer', 'gridRenderer'].map(key => find(page, key)[0]).find(Boolean)
    // A newer form of the search has each result in a section of its own. Some people already get it.
    if (!box && source.query) box = find(page, 'sectionListRenderer')[0]
    if (!box) await onPage([], header, editable)
    while (box) {
      const items = [...find(box, 'musicResponsiveListItemRenderer'), ...find(box, 'musicTwoRowItemRenderer')]
      const token = find(find(box, 'continuationItemRenderer'), 'token')[0]
      const older = encodeURIComponent(find(box, 'nextContinuationData')[0]?.continuation ?? '')
      page = box = undefined // a search waits in onPage until the user scrolls, maybe for hours, and would keep the whole answer
      await onPage(items.splice(0), header, editable)
      if (!token && !older) break
      page = token ? await api(source.query ? 'search' : 'browse', { continuation: token }) : await api(source.query ? 'search' : 'browse', {}, `&ctoken=${older}&continuation=${older}&type=next`)
      box = page.onResponseReceivedActions ?? page.continuationContents
    }
  }

  /** The artists and the album that YouTube's texts lead to: pairs of a name and an id. */
  const linksOf = (...texts) => texts.flatMap(t => t?.runs ?? []).map(run => [run.text, run.navigationEndpoint?.browseEndpoint?.browseId]).filter(([, id]) => /^(UC|MPREb)/.test(id))
  const isAlbum = ([, id]) => id.startsWith('MPREb')

  /** `mixed` is for an unfiltered search, which also says what each result is: "Song - artist". */
  function toTrack(item, header, mixed) {
    // Videos on the page of an artist come as cards.
    const video = item.navigationEndpoint?.watchEndpoint?.videoId
    if (video) return { id: video, title: text(item.title), artist: text(item.subtitle).split(' \u2022 ')[0], length: '', thumb: thumb(item.thumbnailRenderer), like: 'INDIFFERENT', links: linksOf(item.subtitle) }
    const columns = (item.flexColumns ?? []).map(column => column.musicResponsiveListItemFlexColumnRenderer.text), column = n => text(columns[n])
    const details = column(1).split(' \u2022 ') // search results put "artist - album - length" in one column
    const kind = /^(Song|Video)$/.test(details[0]) && details.length > 1 ? details.shift() : mixed && / views$/.test(details[1]) ? 'Video' : undefined // the ones below the largest result only have their views
    const isMusic = !mixed || Boolean(kind)
    const artist = mixed && /^[\d:]+:\d\d$/.test(details[0]) ? '' : details[0] // below the card of an artist only the length follows
    return {
      ...kind === 'Video' && { isVideo: true },
      id: isMusic ? item.playlistItemData?.videoId : undefined,
      setId: item.playlistItemData?.playlistSetVideoId, // its place in a playlist
      title: column(0),
      artist: artist || text(header?.straplineTextOne),
      links: linksOf(...columns.slice(1), ...(artist ? [] : [header?.straplineTextOne])),
      length: text(item.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer.text) || details.find(detail => /^[\d:]+:\d\d$/.test(detail)) || '',
      thumb: thumb(item.thumbnail) ?? thumb(header?.thumbnail),
      like: find(item.menu, 'likeStatus')[0] ?? 'INDIFFERENT',
      plays: people(column(2)) || people(details.slice(1).join(' ')),
    }
  }
  /** How many there are in "2.3B plays", "1.5B views", "508M monthly audience" or "2.83K subscribers". */
  function people(words) {
    const [, number, unit] = words.match(/([\d.]+)([KMB]?) (?:plays|views|monthly|subscribers)/) ?? []
    return number ? number * { '': 1, K: 1e3, M: 1e6, B: 1e9 }[unit] : 0
  }
  const letters = words => words.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()
  /** What is not the name itself: "(feat. Bruno Mars)", "[Live]" or " - Remastered 2009". */
  const NOTES = /[([][^)\]]*[)\]]| - [^-]*(?:remaster|live|ao vivo|version|mix|mono|edit|acoustic)[^-]*$/gi
  const notesOf = title => (title.match(NOTES) ?? []).join(' ')
  /** Whether this is what was typed, with or without its artist. One letter more is no artist, but another word. */
  function isMeant(query, { title, artist }) {
    const typed = letters(query)
    return [[title, artist], [title.replace(`${artist} - `, '').replace(NOTES, ''), artist + notesOf(title)]]
      .map(both => both.map(letters)).some(([name, others]) => name && typed.includes(name) && (typed.length !== name.length + 1 || others.length === 1) && others.includes(typed.replace(name, '')))
  }
  /** The song that was typed. Covers and remixes share its name, but are played far less. */
  function originalOf(query, tracks) {
    return tracks.filter(track => isMeant(query, track)).reduce((best, track) => track.plays > (best?.plays ?? -1) ? track : best, undefined)
  }
  const toCard = item => ({
    id: item.navigationEndpoint?.browseEndpoint?.browseId,
    title: text(item.title) || text(item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer.text),
    sub: text(item.subtitle) || text(item.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer.text),
    thumb: thumb(item.thumbnailRenderer ?? item.thumbnail),
  })

  /** The songs and videos in the answer to a search without a filter, first the one that YouTube Music shows large at the top. */
  function songsOfAll(page, tracks) {
    const card = find(page, 'musicCardShelfRenderer')[0], inside = find(card?.contents, 'musicResponsiveListItemRenderer')
    const theirs = /^UC/.test(find(card?.title, 'browseId')[0]) ? { straplineTextOne: card.title } : undefined // the songs below an artist
    const found = find(page, 'musicResponsiveListItemRenderer').map(item => toTrack(item, inside.includes(item) ? theirs : undefined, true))
    if (card) {
      const [title, details] = [card.title, card.subtitle].map(text => ({ musicResponsiveListItemFlexColumnRenderer: { text } }))
      const top = toTrack({ ...card, playlistItemData: { videoId: find(card.title, 'videoId')[0] }, flexColumns: [title, details] }, undefined, true)
      // Songs come without a number there. If the lists don't have it either, it counts more than a cover, and less than a hit.
      found.unshift({ ...top, isTop: true, plays: top.plays || [...tracks, ...found].find(({ id }) => id === top.id)?.plays || 1e8 })
    }
    return found.filter(track => track.id)
  }
  /** The original of the song that was typed, or nothing if no song has that name. `tracks` and `artists` are what the search found, and `more` what it found without a filter. */
  async function findOriginal(query, tracks, artists, more) {
    const typed = letters(query)
    const isTheirs = track => artists.some(({ title }) => letters(track.artist).includes(letters(title)))
    const isSure = track => track && (track.isTop || isTheirs(track)) && !/mix|live|ao vivo|version|edit|acoustic|slowed|sped|instrumental/i.test(notesOf(track.title))
    // At the top and by an artist who was found: that is it, even if a cover is played more, like the one of "Smooth Criminal".
    const top = more.find(track => track.isTop && !track.isVideo && isMeant(query, track) && isTheirs(track))
    if (isSure(top)) return top
    const songs = originalOf(query, [...tracks, ...more.filter(({ isVideo }) => !isVideo)])
    if (isSure(songs)) return songs
    const best = originalOf(query, [...tracks, ...more])
    if (isSure(best) || !artists.length) return best
    // Only an artist, or a name that isn't typed to its end yet.
    if (!best && [...artists.map(({ title }) => letters(title) === typed), ...tracks.map(({ title }) => letters(title).startsWith(typed))].includes(true)) return
    // For some people both lists have only covers and remixes. The artist may have it.
    const [{ id, title }] = artists, nothing = () => undefined
    const [artist, theirs] = await Promise.all([api('browse', { browseId: id }).catch(nothing), api('search', { query: `${query} ${title}`, params: FILTERS.Songs }).catch(nothing)])
    more.push(...[find(artist, 'musicShelfRenderer')[0], theirs].flatMap(list => find(list, 'musicResponsiveListItemRenderer')).map(item => toTrack(item)).filter(track => track.id))
    return originalOf(query, [...tracks, ...more])
  }
  /** The songs of a search in the order to show them, as `[songs, lead]`: the one that was meant first, if that is clear. `lead` is how many of them come before the artists. `everything` is the answer without a filter, if there is one. */
  async function rankSongs(query, tracks, artists, everything) {
    const more = songsOfAll(everything, tracks)
    if (tracks.length < 5) { // some people hardly get any songs in the list of songs
      const videos = find(await api('search', { query, params: FILTERS.Videos }).catch(() => undefined), 'musicResponsiveListItemRenderer').map(item => toTrack(item))
      tracks = [...tracks, ...more, ...videos].filter(({ id }, i, all) => id && all.findIndex(track => track.id === id) === i)
    }
    const typed = letters(query), names = artists.map(({ title }) => letters(title)), [top] = tracks
    const isTheirs = track => names.some(name => name !== typed && letters(track.artist).includes(name))
    const start = names.reduce((words, name) => name === typed ? words : words.replace(name, ''), typed).slice(0, 4) // of the song's name, if it was typed after the artist's
    const direct = more.filter(({ isVideo }) => !isVideo).slice(0, 2)
    const original = everything ? await findOriginal(query, tracks, artists, more) : originalOf(query, tracks)
    let best = original
    // An artist who is called like a song.
    if (artists.some(({ sub }, i) => names[i] === typed && people(sub) > best?.plays)) best = undefined
    // Only a cover is spelled the way it was typed, like "Staying Alive", or the name isn't typed to its end yet, like "Bohemian".
    // Not when the bigger song at the start of the list has another name, or when an artist who was found made this one.
    else if (top?.plays > best?.plays && !isTheirs(best) && (letters(top.title).includes(start) || isTheirs(top) && typed.includes(letters(top.title).slice(0, 4))) && (!best.isTop || letters(top.title).startsWith(typed))) best = isTheirs(top) ? top : undefined
    // For some people the list of songs lacks the original, while the other searches have it.
    const missing = [...original ? [original] : [], ...direct, ...more.filter(track => !track.isVideo && isMeant(query, track))]
      .filter(({ id }, i, all) => id !== best?.id && !tracks.some(track => track.id === id) && all.findIndex(track => track.id === id) === i).slice(0, 5)
    const first = missing.filter(track => best && (track === original || track.isTop)), others = tracks.filter(({ id }) => id !== best?.id)
    // The name of an artist, unless hardly anyone knows them and the song of that name is far bigger, as with "1999". Or its start, unless a bigger song starts like that too, as with "Bohemian".
    const isArtist = !best && artists.some(({ sub }, i) => names[i] === typed && !(original?.plays > 20 * people(sub)) || names[i].startsWith(typed) && names[i] !== typed && !tracks.some(({ title, plays }) => letters(title).startsWith(typed) && plays > people(sub)))
    return [[...best ? [best] : [], ...first, ...others.slice(0, 3), ...missing.filter(track => !first.includes(track)), ...others.slice(3)], isArtist ? 0 : 3]
  }

  const isLink = typed => /^https?:\/\/\S+$/i.test(typed) || Boolean(readLink(typed))
  /** What a link to YouTube or YouTube Music leads to: `video`, `list` or `page`, by their ids. `handle` is the name of a channel. Nothing for other words. */
  function readLink(typed) {
    if (!/^(https?:\/\/)?([\w-]+\.)*(youtube\.com|youtu\.be)\/\S+$/i.test(typed)) return
    const { hostname, pathname, searchParams } = new URL(/^https?:/i.test(typed) ? typed : `https://${typed}`), [kind, name] = pathname.split('/').filter(Boolean)
    const video = searchParams.get('v') ?? (/youtu\.be$/i.test(hostname) ? kind : ['shorts', 'live', 'embed', 'v'].includes(kind) ? name : undefined)
    const list = searchParams.get('list') ?? (kind === 'browse' && name?.startsWith('VL') ? name.slice(2) : undefined)
    const link = {
      video: /^(?!videoseries$|live_stream$)[\w-]{11}$/.test(video) ? video : undefined,
      list: /^(LM|LL|WL|[\w-]{12,60})$/.test(list) ? list : undefined,
      page: ['browse', 'channel'].includes(kind) && /^(UC|MPREb)[\w-]+$/.test(name) ? name : undefined,
      handle: /^\/(@|(c|user)\/)[^/]+/.exec(pathname)?.[0],
    }
    return Object.values(link).some(Boolean) ? link : undefined
  }
  /** The song or video with this id, or nothing if it can't be played here. */
  async function songAt(id) {
    const { tracks } = await radioPage({ id, radio: '' })
    return tracks.find(track => track.id === id) ?? tracks[0]
  }
  /** The playlist or album of a link: its name, what open() needs for it, the id to copy it by, and up to 100 of its songs. Nothing if the link is of something else. */
  async function listAt({ list, page: album }) {
    if (!list && !album?.startsWith('MPREb')) return
    list ??= find(await api('browse', { browseId: album }), 'playlistId').map(id => id.replace(/^RDAMPL/, '')).find(id => id.startsWith('OLAK')) ?? ''
    if (/^RD(?!CLAK)/.test(list)) throw new Error('This is a mix, which YouTube makes anew for each person. Try the link of a playlist.')
    const page = await api('browse', { browseId: `VL${list}` }), tracks = find(find(page, 'musicPlaylistShelfRenderer')[0], 'musicResponsiveListItemRenderer').map(item => toTrack(item)).filter(track => track.id)
    if (!tracks.length) throw new Error('This playlist is private or empty, or the link is wrong.')
    const [name, id] = list.startsWith('OLAK') && tracks[0].links.find(isAlbum) || [text(find(page, 'musicResponsiveHeaderRenderer')[0]?.title) || 'Playlist', `VL${list}`]
    return { name, id, list, tracks }
  }

  /** Songs like the one with this `id`, or of the radio with this `radio` id. For a `token` from the page before, the ones after them. */
  async function radioPage({ id, radio = `RDAMVM${id}` }, token) {
    const page = await api('next', token ? { continuation: token } : { videoId: id, playlistId: radio || undefined, isAudioOnly: true })
    const panel = find(page, 'playlistPanelRenderer')[0] ?? find(page, 'playlistPanelContinuation')[0]
    // Some entries hold a song and its video: the first is the one to play.
    const songs = (panel?.contents ?? []).map(entry => find(entry, 'playlistPanelVideoRenderer')[0]).filter(song => song?.videoId && !song.unplayableText)
    return {
      token: find(panel?.continuations, 'continuation')[0],
      related: token ? undefined : find(page, 'browseId').find(id => String(id).startsWith('MPTR')), // the page with similar music
      tracks: songs.map(song => ({
        id: song.videoId,
        title: text(song.title),
        artist: text(song.shortBylineText),
        links: linksOf(song.longBylineText),
        length: text(song.lengthText),
        thumb: thumb(song.thumbnail),
        // Here it is what a click on the menu would change it to: "no longer liked" means that it is liked now.
        like: find(song.menu, 'likeEndpoint')[0]?.status === 'INDIFFERENT' ? 'LIKE' : 'INDIFFERENT',
      })),
    }
  }

  /** The words of a song and where they are from, or nothing when there are none. */
  async function lyricsOf(id) {
    const page = find(await api('next', { videoId: id }), 'browseId').find(id => id.startsWith('MPLY'))
    const shelf = page && find(await api('browse', { browseId: page }), 'musicDescriptionShelfRenderer')[0]
    return shelf && [text(shelf.description), text(shelf.footer)]
  }

  let lastEdit = Promise.resolve()
  /** Changes one of the user's playlists. One at a time, because a move depends on the ones before it. */
  function editPlaylist(id, ...actions) {
    lastEdit = lastEdit.catch(() => {}).then(async () => {
      const answer = await api('browse/edit_playlist', { playlistId: id.replace(/^VL/, ''), actions })
      if (answer.status === 'STATUS_SUCCEEDED') return
      // It offers to add a song a second time when it is already there.
      const twice = find(answer, 'dedupeOption').length > 0
      throw new Error(twice ? 'The song is already in this playlist.' : text(find(answer, 'responseText')[0]) || "YouTube Music didn't accept the change.")
    })
    return lastEdit
  }

  function shuffled(items) {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  const clock = s => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  // They run clockwise, from right of the top to left of it.
  const ROUND = 'M241.7 34.200A150 150 0 1 1 78.300 34.200'
  const SQUARE = 'M220 10H290A20 20 0 0 1 310 30V290A20 20 0 0 1 290 310H30A20 20 0 0 1 10 290V30A20 20 0 0 1 30 10H100'
  const FRAME = 'M220 8.400H311.600V311.600H8.400V8.400H100' // around the board that plays matches
  const BARS = [242, 290, 144, 342, 300] // how long the line of the compact player is, in each of its shapes, and that of the bar
  // Through the middle of the squares: along the edge of the board, clockwise from right of the top's middle.
  const EDGE = 'M180 20H300V300H20V20H140'
  const BOW = 'M82.200 243.400A114 114 0 0 0 237.800 243.400' // the line on a disc, along its edge
  const TURNS = { cd: 4800, vinyl: 1800 } // milliseconds for one turn: 33 1/3 a minute for the record, and a CD much slower than a real one, to see its cover
  const STEPS = 756 // about one per pixel, and 28 for each move on EDGE, 108 on the line of the compact player

  function start() {
    document.documentElement.innerHTML = PAGE
    document.documentElement.lang = 'en'
    const $ = id => document.getElementById(id)

    // ---------- playback ----------

    let list = [], queue = [], at = -1, from = ''
    let handMade // the list, when "+ Add" started it instead of a playlist or a search
    let last // the last song of the list that played, which is not always the current one
    let more // loads songs to go on with, while a radio plays
    let ranOut = false // the queue ended, or gave up after too many songs that can't be played
    let removed = new Set() // what was taken out of the queue, so that switching shuffle doesn't bring it back
    const likes = {} // what was pressed here, by song: the same song can be in several lists
    let shuffle = false, repeat = 'off', failures = 0
    let compact = false // not kept for the next start, because that one begins without a song
    let form = 'window' // what the window is now: that, 'compact', 'bar' (which counts as compact too) or 'full'
    let ad = false // whether YouTube plays an advertisement in place of the song
    let afterAd // the song that was chosen meanwhile: the id and where to start
    let adEnded = false // until the player has told where the song goes on
    let adDragged = false // the window, during the ad
    let frame, ready = false, state = -1, time = 0, duration = 0
    let holdUntil = 0 // the player's own position is ignored until then, so it can't move the dot being dragged
    let timeAt = 0 // when `time` was right
    let isElsewhere = false // YouTube's player still has another song than the queue: toggle() loads the right one
    let isHung = false // the song waits for the internet, see hang()
    let volume = Math.min(100, localStorage.trayVolume ?? 60)
    const current = () => queue[at]
    // What happens, for the other files: 'song' when another one plays, 'state' when it starts or stops, 'options' after
    // a change in the settings, 'page' when one of their pages opens, 'room' when someone comes or goes, 'layout', and
    // 'count' with a name and a number for the achievements.
    const listeners = {}
    const on = (event, action) => { (listeners[event] ??= new Set()).add(action) }
    const off = (event, action) => listeners[event]?.delete(action)
    const emit = (event, ...what) => {
      for (const action of listeners[event] ?? []) {
        try { action(...what) } catch (error) { console.error(error) } // one that fails must not stop the music
      }
    }

    const post = (message, text = JSON.stringify({ id: 1, channel: 'widget', ...message })) => frame?.contentWindow?.postMessage(text, 'https://www.youtube.com')
    const youtube = (func, ...args) => post({ event: 'command', func, args })
    let files // plays what is on this PC, from files.js. It takes the same commands while it has the song
    const player = (func, ...args) => {
      if (func === 'setVolume') files?.setVolume(...args)
      else if (isFile(current()) && !ad) return files?.command(func, ...args)
      if (!ad || func !== 'seekTo') youtube(func, ...args) // no jumping over an ad
    }

    let pace = 1 // how fast the player plays. Only audiobooks change it, see books.js
    function setSpeed(to) {
      pace = to
      files?.command('setPlaybackRate', to)
      youtube('setPlaybackRate', to)
    }
    function load(id, start = 0) {
      if (ad) return void (afterAd = [id, start]) // an ad plays to its end
      isElsewhere = isHung = false
      if (isFile(current())) {
        untune()
        youtube('stopVideo')
        return files?.load(current(), start)
      }
      files?.stop()
      if (isStation(current())) {
        player('stopVideo')
        return tune(current())
      }
      untune()
      if (document.hidden && !frame?.played) tellApp('wake') // a new player doesn't start on a page that is hidden
      if (ready) return player('loadVideoById', id, start)
      // A new frame each time until one answers: a reused one can answer for the page it is leaving.
      frame?.remove()
      const mine = frame = document.createElement('iframe')
      frame.allow = 'autoplay; encrypted-media'
      frame.title = 'YouTube player'
      const greet = setInterval(() => ready || frame !== mine ? clearInterval(greet) : post({ event: 'listening' }), 250)
      $('cover').prepend(frame)
      frame.src = `https://www.youtube.com/embed/${id}?enablejsapi=1&autoplay=1&controls=0&playsinline=1&rel=0&start=${Math.round(start)}&origin=${location.origin}`
    }

    /** Brings YouTube's player to the front while it plays an ad, so that it can be seen, clicked and, if YouTube allows it, skipped. */
    function showAd(on) {
      if (on) $('ring').onpointercancel?.() // the dot can't be held any more
      ad = on
      listen()
      adEnded = !on
      adDragged = false
      document.documentElement.classList.toggle('ad', on)
      if (compact) {
        applyShape()
        applyPin(localStorage[placeName()])
      }
      hideAt()
      if (on && !document.body.classList.contains('playing')) toast('YouTube is playing an ad. You can see it in the player.')
      if (!on) {
        if (document.activeElement === frame) { // after a click on the ad: the keys would go on to YouTube. blur() alone leaves them there
          document.body.tabIndex = -1
          document.body.focus()
          document.body.removeAttribute('tabindex')
        }
        holdUntil = 0
        if (isGuest()) room.settled = 0
        if (afterAd) load(...afterAd)
        else post({ event: 'listening' }) // YouTube then tells everything again, also what was left out during the ad
        afterAd = undefined
      } else share()
      drawProgress()
      redrawVisual()
    }

    addEventListener('message', event => {
      if (!frame || event.source !== frame.contentWindow || event.origin !== 'https://www.youtube.com') return
      if (event.data?.bands) return void (heard = { ...event.data, at: performance.now() }) // from hear() in sound.js
      if (typeof event.data?.ad === 'boolean') return showAd(event.data.ad) // from tellAds() in sound.js
      let data
      try { data = JSON.parse(event.data) } catch { return }
      if (!ready) {
        ready = true
        youtube('addEventListener', 'onError')
        player('setVolume', loudness())
        tuneSound()
        if (!isOnYouTube(current())) youtube('stopVideo') // it was chosen before this frame could hear about it
      }
      if ((!isOnYouTube(current()) || isElsewhere) && !ad) return // it only says that it stopped
      if (data.event === 'onError') {
        if (ad) showAd(false)
        return void failed()
      }
      const info = data.info
      if (!info || typeof info !== 'object') return
      if (ad) { // the time and the end of the ad are not those of the song
        delete info.currentTime
        delete info.duration
        if (info.playerState === 0) return
      }
      if (Date.now() > holdUntil && info.currentTime !== undefined) {
        time = info.currentTime
        timeAt = info.currentTimeLastUpdated_ * 1000 || Date.now()
        if (adEnded) {
          adEnded = false
          share()
        }
      }
      duration = info.duration ?? duration
      if (info.playerState !== undefined) changed(info.playerState)
      keepUp()
      drawProgress()
    })
    /** The player does something else now. The numbers are YouTube's: -1 not started, 0 ended, 1 playing, 2 paused, 3 loading, 5 ready. */
    function changed(now) {
      if (now === state) return
      pressedElsewhere(now)
      state = now
      if (now === 1) timeAt = Date.now() // the time stood still until here
      emit('state', isPlaying())
      if (state === 1) {
        isHung = false
        failures = 0
        ranOut = false
        remember(current())
        if (isOnYouTube(current())) frame.played = true
        tellApp('sleep')
      }
      listen()
      if (state === 0 && holdUntil !== Infinity) ended() // not while the dot is held: letting go seeks back
      if (state >= 0) report(isPlaying() ? 'playing' : 'paused') // -1 is the short gap between songs
      share()
    }

    /** The app reads the page title, for the taskbar strip and the tray icon. */
    let status = 'paused'
    /** The page has no access to the app. The app reads this address and stays on the page. */
    const tellApp = (what, value = '') => { location.href = `ytmtray:${what},${value}#${KEY}` } // KEY comes from main.rs, so that only this page can
    /** The cover for the taskbar strip: 64 by 64 pixels, 6 hex digits each. Empty when it can't be loaded. */
    let coverColors // of the current song, for the visualizer
    async function sendCover(track) {
      let pixels = '', colors, color = ''
      try {
        const image = new Image(), pen = new OffscreenCanvas(64, 64).getContext('2d')
        image.crossOrigin = 'anonymous'
        // Not decode(): that can wait for as long as the panel is closed.
        await new Promise((loaded, failed) => {
          Object.assign(image, { onload: loaded, onerror: failed, src: isStation(track) ? stationCover(track) : sized(track.thumb, 120) })
        })
        const side = Math.min(image.naturalWidth, image.naturalHeight)
        pen.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 64, 64)
        const data = pen.getImageData(0, 0, 64, 64).data
        colors = colorsOf(data)
        color = strongColors(data, -1)[0].map(value => Math.round(value).toString(16).padStart(2, '0')).join('')
        for (let i = 0; i < data.length; i += 4) pixels += (data[i] << 16 | data[i + 1] << 8 | data[i + 2]).toString(16).padStart(6, '0')
      } catch {}
      if (track !== current()) return
      tellApp('cover', pixels)
      tellApp('color', color)
      coverColors = colors
      ;['--low', '--high'].forEach((name, i) => {
        if (colors) $('match').style.setProperty(name, `rgb(${colors[1 + i * 2].map(Math.round)})`)
        else $('match').style.removeProperty(name)
      })
      redrawVisual()
    }
    function report(now = status) {
      status = now
      document.title = `${status} ${volume} ${[current()?.title, under(current())].filter(Boolean).join(' \u2013 ')}`
      tellWindows()
    }
    const under = track => track?.now || track?.artist // below the title: of a station, what it plays now
    let shownBy = '' // what Windows was told last
    /** For the media keys and for what Windows shows of files and stations: without this it is the title of the page. YouTube's player tells it about its songs. */
    function tellWindows() {
      const track = current(), session = navigator.mediaSession, isOurs = track && !isOnYouTube(track), words = isOurs ? [track.id, track.title, under(track)].join('\n') : ''
      if (!session || words === shownBy) return
      shownBy = words
      const cover = isOurs && (isStation(track) ? track.thumb : sized(track.thumb, 480))
      session.metadata = isOurs ? new MediaMetadata({ title: track.title, artist: under(track) ?? '', album: track.album ?? '', artwork: URL.canParse(cover) ? [{ src: cover }] : [] }) : null
      for (const [key, action] of [['nexttrack', 'next'], ['previoustrack', 'previous']]) session.setActionHandler(key, isOurs ? () => pressed[action]() : null)
    }
    let back = false // whether the current song came before the last one, for swipe()
    function play(index, start = 0, isBack = index < at) {
      emit('leave')
      listen(false)
      heardNow = 0
      back = isBack
      at = index
      current().added = ranOut = rests = false
      if (list.includes(current())) last = current()
      if (goesOn?.track === current()) start ||= goesOn.time
      goesOn = undefined
      start ||= app.books.startOf(current()) // an audiobook goes on where it stopped
      time = start
      timeAt = Date.now()
      duration = 0
      hideAt() // that was a time of the last song
      state = -1
      load(current().id, start)
      scene.kick()
      report()
      share()
      sendCover(current())
      drawTrack()
      refill()
      queueChanged()
    }
    let goesOn // { track, time }: a song of the queue that doesn't begin at its start, see giveBack()
    const refill = () => { if (at > queue.length - 4) more?.() }
    let started = 0 // counts what the user started, so a slow radio doesn't replace something newer
    /** `keep`: the song is already playing and goes on. */
    function playFrom(tracks, index, name, keep) {
      started++ // also as a guest, or something slower that was asked for before would still come
      if (tellHost('play', tracks[index])) return
      const waiting = addedSongs()
      cleared = undefined
      list = tracks
      from = name
      queue = shuffle ? [tracks[index], ...shuffled(tracks.filter((_, i) => i !== index))] : [...tracks]
      at = shuffle ? 0 : index
      queue.splice(at + 1, 0, ...waiting)
      removed = new Set()
      failures = 0
      more = undefined
      if (keep) {
        last = current()
        share() // it is another entry of the queue now
      } else play(at)
      drawTrack()
      queueChanged()
    }
    /** Plays this song at once. After it, the queue goes on. */
    function playNow(track) {
      if (!current()) return playFrom([track], 0, 'Queue') // as after the queue was cleared, from a button that was still there
      started++
      failures = 0
      if (track.id === current().id) return play(at)
      const copy = { ...track, added: false }, isNext = !(isStation(track) && isStation(current())) // of several stations only the last one stays
      queue.splice(at + Number(isNext), Number(!isNext), copy)
      play(at + Number(isNext), 0, false)
    }
    /** For a click on one song of a list: plays the list from there or, if the user wants to keep the queue, only the song. */
    function playSong(tracks, index, name) {
      if (option('trayKeepQueue') && current() && !isGuest()) playNow(tracks[index])
      else playFrom(tracks, index, name)
    }
    function playAll(tracks, name) {
      const some = forRoom(tracks)
      started++
      if (tellHost('all', some)) return toast(`Sent ${some.length} ${some.length === 1 ? 'song' : 'songs'} to ${room.partner.name}`)
      playFrom(tracks, shuffle ? Math.floor(Math.random() * tracks.length) : 0, name)
    }
    /** `start` is a song, or the `{ radio, title }` of a playlist. `quiet` leaves the view as it is, because the other person asked for it. `anyway` plays the song also without songs like it. */
    async function startRadio(start, quiet, anyway) {
      const mine = ++started
      if (start.id && tellHost('radio', anyway ? { ...start, anyway } : start)) return
      try {
        const known = new Set([start.id])
        const unknown = (all, songs = fresher(all)) => (songs.length ? songs : all).filter(song => !known.has(song.id) && known.add(song.id))
        let { tracks, token } = await radioPage(start).catch(error => { if (anyway) return { tracks: [] }; throw error })
        if (mine !== started) return
        tracks = [...(start.id ? [{ ...start, added: false }] : []), ...unknown(tracks)]
        if (tracks.length < 2 && !anyway) return toast(`There is no radio for "${start.title}"`)
        if (isGuest()) return playAll(tracks) // only for a playlist, which the host may not be able to open
        playFrom(tracks, 0, `Radio: ${start.title}`, start.id && current()?.id === start.id && isPlaying())
        if (!quiet) show('player')
        let loading = false
        more = async () => {
          if (loading) return
          loading = true
          try {
            let page = await radioPage(tracks.at(-1), token), fresh = unknown(page.tracks)
            // Radios repeat themselves more and more: go on with one that starts at the last song.
            if (!fresh.length) {
              page = await radioPage(tracks.at(-1))
              fresh = unknown(page.tracks)
            }
            token = page.token
            tracks.push(...fresh)
            if (list === tracks) queue.push(...(shuffle ? shuffled(fresh) : fresh))
            queueChanged()
          } catch {} // the next song tries again
          loading = false
        }
        if (tracks.length < 2) more() // a single alone has no next song
      } catch (error) {
        toast(`Couldn't start the radio. ${error.message}`)
      }
    }
    /** Songs from "+ Add" that have not played yet. */
    const addedSongs = () => queue.slice(at + 1).filter(track => track.added)
    /** Puts a song at the end of the queue or, with `isNext`, right after the one that plays. `by` is the id of who did it. */
    function add(track, by = me, isNext = false) {
      const done = isNext ? `"${track.title}" plays next` : `Added "${track.title}" to the queue`
      if (tellHost(isNext ? 'soon' : 'add', track)) return toast(done)
      const copy = { ...track, added: true, by } // the same song can be in the queue twice
      if (!current() || ranOut) started++ // it plays at once
      if (!current()) {
        list = handMade = [copy]
        queue = [copy]
        more = undefined
        from = 'Queue'
        play(0)
        return show('browse') // brings out the button that leads to the player
      }
      if (list === handMade) list.push(copy)
      queue.splice(isNext || ranOut ? at + 1 : queue.length, 0, copy)
      if (ranOut) return next()
      toast(by !== me && by === room?.partner?.id ? isNext ? `${done}, from ${room.partner.name}` : `${room.partner.name} added "${track.title}" to the queue` : done)
      queueChanged()
    }
    const addNext = (track, by) => add(track, by, true)
    /** Several songs at the end of the queue, without a word. */
    function addAll(tracks, by = me) {
      if (isGuest()) return tellHost('more', forRoom(tracks))
      if (!current() || ranOut) return playFrom(tracks.map(track => ({ ...track, by })), 0, 'Queue')
      queue.push(...tracks.map(track => ({ ...track, added: true, by })))
      queueChanged()
    }
    /** More songs for a list, which also come into the queue if that plays. */
    function lengthen(tracks, fresh) {
      tracks.push(...fresh)
      if (list !== tracks) return
      queue.push(...shuffle ? shuffled(fresh) : fresh)
      queueChanged()
    }
    /** Not the song that plays: skipping does that. */
    function drop(track) {
      const place = queue.indexOf(track)
      if (place < 0 || place === at) return
      queue.splice(place, 1)
      if (place < at) at--
      removed.add(track)
      if (last === track) last = list.slice(0, list.indexOf(track)).findLast(other => !removed.has(other)) // the list goes on from there
      refill()
      queueChanged()
    }
    /** Puts a song of the queue after another one, or first. */
    function moveSong(track, before) {
      const now = current()
      moveAfter(queue, track, before)
      at = queue.indexOf(now)
      refill()
      queueChanged()
    }
    function setShuffle(on) {
      shuffle = on
      if (!current()) return queueChanged() // no song yet: the next ones are shuffled when they come
      const track = current(), songs = list.filter(other => !removed.has(other)), others = queue.slice(at + 1).filter(other => !list.includes(other)) // added, or played once without the list
      const waiting = others.filter(other => !other.mixed), mixed = others.filter(other => other.mixed) // those from remix() come last
      if (on) {
        queue = [track, ...waiting, ...shuffled([...songs.filter(other => other !== track), ...mixed])]
        at = 0
      } else {
        // An added song is not in the list: go on after the last song that was.
        const place = songs.indexOf(last), extra = list.includes(track) ? [] : [track]
        queue = [...songs.slice(0, place + 1), ...extra, ...waiting, ...songs.slice(place + 1), ...mixed]
        at = place + extra.length
      }
      refill()
      queueChanged()
    }
    let cleared // the queue before it was cleared, to bring it back
    /** Takes out everything but the song that plays. Returns whether there was something. */
    function clearQueue() {
      if (queue.length < 2) return false
      const now = current()
      cleared = { queue, list, last, more, from, handMade, removed }
      queue = [now]
      list = handMade = [now]
      last = now
      at = 0
      more = undefined
      removed = new Set()
      from = 'Queue'
      drawTrack()
      queueChanged()
      return true
    }
    /** Brings back what was cleared, with what was added since then at its end. */
    function restoreQueue() {
      if (!cleared) return
      const now = current(), { queue: old, ...others } = cleared, isFresh = track => !old.includes(track), played = queue.slice(0, at + 1)
      const place = old.indexOf(played.findLast(track => !isFresh(track))) + 1
      queue = [...old.slice(0, place), ...played.filter(isFresh), ...old.slice(place), ...queue.slice(at + 1).filter(isFresh)]
      ;({ list, last, more, from, handMade, removed } = others)
      cleared = undefined
      at = queue.indexOf(now)
      drawTrack()
      refill()
      queueChanged()
    }
    /** Puts the songs after the current one in another order or, when none are left, all of them. */
    function reorder(change) {
      const now = current(), rest = queue.slice(at + 1)
      if (rest.length > 1) queue = [...queue.slice(0, at + 1), ...change(rest)]
      else {
        queue = [now, ...change(queue.filter(track => track !== now))]
        at = 0
      }
      refill()
      queueChanged()
    }
    const mixUp = () => reorder(shuffled), reverse = () => reorder(songs => songs.toReversed())
    let isMixing = false
    /** Adds up to 25 songs like the ones in the whole queue at its end. */
    async function remix() {
      const songs = queue.filter(track => !isStation(track) && !/:/.test(track.id)), before = list
      if (!songs.length) return toast('Add a few songs first')
      if (isMixing) return
      isMixing = true
      toast('Finding songs\u2026', 30000)
      await attempt(async () => {
        listen()
        const some = oneEach(shuffled(songs), 6), starts = some.length < 3 ? [...new Set([...some, ...shuffled(songs)])].slice(0, 3) : some
        const names = new Set([...songs.map(nameOf), ...dislikedNames()])
        const found = fresher(await mixOf(starts)).filter(track => !names.has(nameOf(track)) && names.add(nameOf(track))).slice(0, 25)
        if (list !== before) return toast('Another list plays by now, so nothing was added')
        if (!found.length) throw new Error('Nothing new was found this time.')
        queue.push(...found.map(track => ({ ...track, mixed: true })))
        queueChanged()
        emit('count', 'queue.remix', 1)
        toast(`Added ${found.length} ${found.length === 1 ? 'song' : 'songs'} like the ones in the queue`)
      })
      isMixing = false
    }
    /** The songs that the two arrows lead to. */
    const around = () => ({ previous: queue[at - 1], next: queue[at + 1] ?? (repeat === 'off' || isGuest() ? undefined : queue[0]) })
    let sentAround
    /** Call this after every change of the queue, or of the place in it. */
    function queueChanged() {
      const lines = track => track ? `${track.title}\n${track.artist ?? ''}`.slice(0, 300) : ''
      const { previous, next } = around(), songs = `?${new URLSearchParams({ previous: lines(previous), next: lines(next) })}`
      if (songs !== sentAround) tellApp('around', sentAround = songs) // for the mini-player
      drawTip()
      drawQueue()
      shareQueue()
    }
    const isPlaying = () => state === 1 || state === 3
    let rests = false // after a song at whose end the sleep timer stopped the music
    function toggle() {
      if (!current()) return
      if (rests && !ad && !isPlaying()) {
        rests = false
        if (next()) return
      }
      if (isStation(current()) && !ad) return isPlaying() ? pauseLive() : resumeLive()
      if (isHung && !ad) {
        isHung = false
        isElsewhere = true
        return changed(2)
      }
      if ((!duration || isElsewhere) && !isPlaying() && !ad) load(current().id, time) // it never loaded, for example because the network was down
      else player(isPlaying() ? 'pauseVideo' : 'playVideo')
    }
    /** The internet is gone. The song stays where it is, and goes on when that is back. */
    function hang() {
      if (!current() || ad) return
      isHung = true
      changed(3)
      drawProgress()
    }
    on('net', isBack => {
      if (!isBack) return
      room?.renew?.()
      friendLine?.renew()
      // YouTube's player may find its way back alone, and the app does for a station.
      setTimeout(() => {
        if (current() && !isFile(current()) && !ad && (isHung || !duration && !isElsewhere && state !== 2 && state !== 1) && !(isStation(current()) && liveAt)) isStation(current()) ? tune(current()) : load(current().id, time)
      }, isHung ? 1500 : 0)
      // It asks for the rest of a song less and less often: without this, the silence could go on for half a minute.
      const waiting = current(), stuckAt = time
      setTimeout(() => {
        if (state === 3 && !ad && isOnYouTube(waiting) && waiting === current() && time === stuckAt && Date.now() > holdUntil) load(waiting.id, time)
      }, 3000)
    })
    /** Returns whether there was a next song. */
    function next() {
      if (at + 1 < queue.length) play(at + 1)
      else if (repeat !== 'off' && queue.length) play(0, 0, false)
      else return false
      return true
    }
    function previous() {
      if (isStation(current())) return at > 0 ? play(at - 1) : undefined // there is no way back in live radio
      if (time > 4 || at < 1) {
        startOver()
        time = 0
        seek()
      } else play(at - 1)
    }
    function ended() {
      const track = current()
      if (app.timer?.ended()) {
        rests = ranOut = track === current() // a guest has left the room by now, and is back at a song of their own
        tellApp('sleep')
        report('paused')
        return share()
      }
      if (isGuest()) return // the host goes on, and this side follows
      if (repeat === 'one') play(at)
      else ranOut = !next()
    }
    async function failed(why, button) {
      const track = current()
      if (!isFile(track) && !await network.check()) return track === current() && hang() // the song isn't the problem, and the ones after it would fail too
      if (track !== current()) return
      toast(why ?? `"${track.title}" can't be played outside YouTube Music`, button ? 15000 : 5000, button)
      if (isGuest()) return
      // Stop after a few in a row, so a lost connection doesn't run through the whole playlist.
      if (++failures >= 5 || !next()) {
        ranOut = true
        tellApp('sleep')
        report('paused')
        share()
      }
    }
    const likeOf = track => isStation(track) ? isKept(track) ? 'LIKE' : 'INDIFFERENT' : likes[track.id] ?? track.like
    /** A second click takes it back. `stays`: not that. Returns whether it worked. */
    async function rate(wanted, track = current(), stays = false) {
      if (isStation(track)) return keepStation(track)
      if (isFile(track)) return toast("Files on this PC can't be liked: your likes are kept by YouTube Music")
      const before = likeOf(track)
      let isDone = true
      likes[track.id] = before === wanted && !stays ? 'INDIFFERENT' : wanted
      drawTrack()
      const path = { LIKE: 'like/like', DISLIKE: 'like/dislike', INDIFFERENT: 'like/removelike' }[likeOf(track)]
      try {
        await api(path, { target: { videoId: track.id } })
      } catch (error) {
        isDone = false
        likes[track.id] = before
        drawTrack()
        toast(error.message)
      }
      for (const [name, songs] of [['trayRecent', recentSongs()], ['trayPlays', plays()]]) localStorage[name] = JSON.stringify(songs.map(song => ({ ...song, like: likeOf(song) })))
      return isDone
    }

    const recentSongs = () => JSON.parse(localStorage.trayRecent ?? '[]')
    /** Keeps the last 100 songs played in this app, newest first and each one once, with how many seconds of it were heard. */
    function remember(track) {
      if (isStation(track)) return rememberStation(track)
      if (!isHere(track)) return // a file of the other person
      const { id, title, artist, length, thumb, links } = track
      const songs = recentSongs(), before = songs.find(other => other.id === id), seconds = before ? secondsOf(before) : 0
      const all = links?.length ? links : before?.links // songs from the other person of a room come without
      localStorage.trayRecent = JSON.stringify([{ id, title, artist, length, thumb, links: all, seconds, like: likeOf(track) }, ...songs.filter(other => other !== before)].slice(0, 100))
    }
    const HEARD = 30 // seconds, from which on a song counts as heard
    const dayName = date => date.toLocaleDateString('sv') // like 2026-12-29, by the clock of this PC
    const secondsOf = song => song.seconds ?? HEARD // older versions didn't count them
    /** The same for a song, its video and its remaster. */
    const nameOf = ({ title, artist }) => `${letters(title.replace(NOTES, ''))} ${letters(artist ?? '')}`
    const known = () => JSON.parse(localStorage.trayKnown ?? '[]')
    localStorage.trayKnown ??= JSON.stringify(recentSongs().filter(song => secondsOf(song) >= HEARD).map(nameOf)) // those from older versions
    /** The songs heard in this app and how often, the last one first. It goes back further than the list above. */
    const plays = () => JSON.parse(localStorage.trayPlays ?? '[]')
    const secondsIn = length => (length || '0').split(':').reduce((sum, part) => sum * 60 + Number(part), 0)
    // Older versions only counted the seconds.
    localStorage.trayPlays ??= JSON.stringify(recentSongs().filter(song => secondsOf(song) >= HEARD).map(({ seconds, ...song }) => ({ ...song, plays: Math.max(1, Math.round((seconds ?? 0) / (secondsIn(song.length) || Infinity))) })))
    // Until 0.9.2 there was no time for each song. For those that the list above still has, it is known, and for the others it goes by their length.
    if (plays().some(song => song.seconds === undefined)) localStorage.trayPlays = JSON.stringify(plays().map(song => {
      const known = recentSongs().find(({ id }) => id === song.id)?.seconds, length = song.plays * (secondsIn(song.length) || 200), rough = !(known >= song.plays * HEARD)
      return song.seconds === undefined ? { ...song, seconds: rough ? length : known, rough } : song
    }))
    localStorage.trayCounted ??= dayName(new Date()) // since when it is known on which day a song was played
    // The artists have a list of their own, by their name in plain letters, because the one of the songs forgets some: name, id, plays, seconds, and one of the songs.
    const MOST_ARTISTS = 500
    const artistsPlayed = () => Object.fromEntries(Object.entries(Object(readSaved('trayArtistPlays', {}))).filter(([, artist]) => artist?.name && artist.song && artist.plays >= 0))
    function countArtist({ id, title, artist, links, thumb }, seconds, times, all = artistsPlayed(), isSaved = true) {
      const [name, page] = links?.find(link => !isAlbum(link)) ?? [artist], key = letters(name ?? '')
      if (!key) return
      const before = Object.hasOwn(all, key) ? all[key] : undefined
      all[key] = { name, id: before?.id ?? page, plays: (before?.plays ?? 0) + times, seconds: (before?.seconds ?? 0) + seconds, song: before?.song ?? { id, title, artist, thumb } }
      if (!isSaved) return
      const names = Object.keys(all)
      if (names.length > MOST_ARTISTS) delete all[names.filter(name => name !== key).reduce((least, name) => all[name].plays < all[least].plays ? name : least)]
      save('trayArtistPlays', all)
    }
    if (!Object.keys(artistsPlayed()).length) { // the first time
      const all = {}
      for (const song of plays()) countArtist(song, song.seconds ?? 0, song.plays, all, false)
      save('trayArtistPlays', all)
    }
    /** Adds the seconds that were just heard of a song, and with `isPlay` another play. A song comes into the list with its first play. */
    function countSong({ seconds, ...song }, more, isPlay) {
      const all = plays(), before = all.find(({ id }) => id === song.id), day = dayName(new Date())
      if (!before && !isPlay) return
      const others = all.filter(other => other !== before), fresh = before ? more : heardNow
      const [times, heard] = before?.days?.[day] ?? [0, 0]
      const days = Object.fromEntries(Object.entries({ ...before?.days, [day]: [times + Number(isPlay), heard + fresh] }).sort().slice(-30))
      const now = { ...song, plays: (before?.plays ?? 0) + Number(isPlay), seconds: (before?.seconds ?? 0) + fresh, rough: before?.rough, days }
      countArtist(song, fresh, Number(isPlay))
      if (!isPlay) return void (localStorage.trayPlays = JSON.stringify(all.map(other => other === before ? now : other)))
      // When it is full, the least played goes, of those the one played the longest ago.
      if (others.length >= 300) others.splice(others.findLastIndex(({ plays }) => plays === Math.min(...others.map(({ plays }) => plays))), 1)
      localStorage.trayPlays = JSON.stringify([now, ...others])
    }
    /** The same song from its start: that is another play. */
    function startOver() {
      listen()
      heardNow = 0
    }
    /** For the profile, from 0.9.0 on: the seconds heard in all, on each of the last days, and with each friend. For the time before, it goes by the lists above. */
    const stats = () => JSON.parse(localStorage.trayStats ?? '{"seconds":0,"days":{},"together":{}}')
    if (!localStorage.trayStats) {
      const recent = recentSongs(), older = plays().filter(({ id }) => !recent.some(song => song.id === id))
      const seconds = recent.reduce((sum, song) => sum + secondsOf(song), 0) + older.reduce((sum, { plays, length }) => sum + plays * secondsIn(length), 0)
      localStorage.trayStats = JSON.stringify({ seconds, days: {}, together: {} })
    }
    /** Adds what was just heard, alone or with `partner`. `isSong`: it now counts as another song. */
    function countTime(seconds, partner, isSong) {
      const all = stats(), day = dayName(new Date())
      all.seconds += seconds
      all.days = Object.fromEntries(Object.entries({ ...all.days, [day]: (all.days[day] ?? 0) + seconds }).sort().slice(-14))
      if (partner) {
        const { seconds: before = 0, songs = 0 } = all.together[partner.id] ?? {}
        all.together[partner.id] = { name: friends.find(({ id }) => id === partner.id)?.name ?? partner.name, seconds: before + seconds, songs: songs + Number(isSong) }
      }
      localStorage.trayStats = JSON.stringify(all)
    }
    /** The first of the last `days` days, by its name. */
    function firstDay(days) {
      const first = new Date()
      first.setDate(first.getDate() - days + 1)
      return dayName(first)
    }
    /** The names of the songs that were played in the time of trayFreshDays. */
    function lately() {
      const first = firstDay(FRESH_DAYS[option('trayFreshDays')] ?? 7)
      return new Set(plays().filter(({ days }) => Object.entries(days ?? {}).some(([day, [times, seconds]]) => day >= first && (times || seconds >= HEARD))).map(nameOf))
    }
    /** These songs without the ones played lately, if the user doesn't want them in mixes. */
    function fresher(songs) {
      if (!option('trayFresh')) return songs
      const names = lately()
      return songs.filter(song => !names.has(nameOf(song)))
    }
    /** The songs played most, of all time or in the last `days`. */
    const mostPlayed = days => allPlayed(days).slice(0, 100)
    function allPlayed(days) {
      const first = days && firstDay(days)
      const songs = !days ? plays() : plays().map(song => {
        const own = Object.entries(song.days ?? {}).filter(([day]) => day >= first).map(([, counts]) => counts)
        return { ...song, rough: false, plays: own.reduce((sum, [times]) => sum + times, 0), seconds: own.reduce((sum, [, heard]) => sum + heard, 0) }
      })
      return songs.filter(song => song.plays && isHere(song)).sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    }
    let hearing // the song that sounds now, and since when
    let heardNow = 0 // how many seconds of it, since it was started
    /** Counts how long songs are heard, and radio only for the sum. Call it whenever the sound starts or stops, before another song, when someone starts or stops listening along, and before using the numbers. */
    function listen(on = state === 1 && !ad) {
      const songs = recentSongs(), song = hearing && songs.find(({ id }) => id === hearing.id)
      if (song) {
        const more = Math.round(Math.max(0, Math.min((Date.now() - hearing.since) / 1000, duration || Infinity))) // the PC may have slept meanwhile
        song.seconds = secondsOf(song) + more
        localStorage.trayRecent = JSON.stringify(songs)
        heardNow += more
        const isSong = heardNow >= HEARD && heardNow - more < HEARD
        if (more) countSong(song, more, isSong)
        if (more) countTime(more, hearing.partner, isSong)
        const name = nameOf(song)
        // The last 3000, because the list of songs above forgets them much sooner.
        if (song.seconds >= HEARD && !known().includes(name)) localStorage.trayKnown = JSON.stringify([name, ...known()].slice(0, 3000))
      }
      else if (hearing?.station || hearing?.isFar) {
        const more = Math.round(Math.min((Date.now() - hearing.since) / 1000, hearing.isFar ? duration : Math.max(0, live.currentTime - hearing.from)))
        if (more > 0) countTime(more, hearing.partner, false)
      }
      hearing = on && current() ? { id: current().id, since: Date.now(), partner: isTogether() ? room.partner : undefined, station: isStation(current()), isFar: files?.isFar, from: live.currentTime } : undefined
    }

    // ---------- volume and sound ----------

    let fading = 1 // how much of the volume is left while the sleep timer fades out
    let musicPart = 1 // how much of it is left while the ambient sounds have the focus
    const loudness = () => Math.ceil(Math.min(100, volume) * fading * musicPart)
    /** Makes only the music quieter, from 0 to 1, without changing the user's volume. */
    function setMusicPart(part) {
      musicPart = part
      player('setVolume', loudness())
      live.volume = loudness() / 100
    }
    /** Makes it quieter for a moment, from 0 to 1, without changing the user's volume. */
    function setFade(part) {
      if (part === fading) return
      fading = part
      player('setVolume', loudness())
      live.volume = loudness() / 100
      emit('fade', part)
    }
    let unmuted
    function mute() {
      if (volume) unmuted = volume
      setVolume(volume ? 0 : unmuted || 60)
    }
    let boosting = false // neither this nor a volume above 100 is kept for the next start
    function setVolume(level) {
      volume = Math.min(boosting ? 300 : 100, Math.max(0, Math.round(level)))
      localStorage.trayVolume = Math.min(100, volume)
      player('setVolume', loudness())
      live.volume = loudness() / 100
      tuneSound()
      drawVolume()
      report()
    }
    /** How much louder or quieter each of EQ_TONES is, in decibels. */
    const tones = () => {
      const saved = (localStorage.trayTones ?? '').split(',').map(Number)
      return saved.length === EQ_TONES.length && saved.every(Number.isFinite) ? saved : EQ_TONES.map(() => 0)
    }
    /** Tells the two players how to sound. They leave it as it is for as long as nothing was changed here. */
    function tuneSound() {
      const wanted = { boost: Math.max(1, volume / 100), tones: localStorage.trayTonesOff === '1' || tones().every(tone => !tone) ? null : tones() }
      liveSound?.tune(wanted)
      files?.tune(wanted)
      post(undefined, JSON.stringify({ tune: wanted }))
    }
    function drawVolume() {
      const isOver = volume > 100
      Object.assign($('level'), { max: boosting ? 300 : 100, value: volume })
      $('loudness').textContent = `${volume} %`
      $('boost').hidden = !option('trayBoost')
      press('boost', boosting)
      for (const id of ['sound', 'volume']) {
        $(id).classList.toggle('over', isOver)
        $(id).classList.toggle('far', volume > 200)
      }
      $('volume').title = isOver ? `Volume: ${volume} %` : 'Volume'
    }
    function setBoost(on) {
      boosting = on
      setVolume(volume)
    }
    const MY_TONES = 'My own'
    function drawTones() {
      const now = tones(), name = Object.keys(EQ_PRESETS).find(name => EQ_PRESETS[name].every((tone, i) => tone === now[i])) ?? MY_TONES, isOn = localStorage.trayTonesOff !== '1'
      $('preset').replaceChildren(...[...Object.keys(EQ_PRESETS), ...name === MY_TONES ? [MY_TONES] : []].map(name => new Option(name)))
      $('preset').value = name
      $('toning').checked = isOn
      $('toned').textContent = isOn ? name : 'Off'
      ;[...$('bands').children].forEach((band, i) => {
        band.firstChild.value = now[i]
        band.title = `${now[i] > 0 ? '+' : ''}${now[i]} dB at ${EQ_TONES[i]} Hz`
      })
    }
    function setTones(all) {
      localStorage.trayTones = all
      delete localStorage.trayTonesOff // whoever moves them wants to hear it
      tuneSound()
      drawTones()
    }

    // ---------- live radio ----------
    // The app gets the sound of a station and hands it on from this PC, because most stations can't be played or measured from a page like this one.

    const live = Object.assign(new Audio(), { crossOrigin: 'anonymous', volume: volume / 100 })
    let liveSound // what makes it louder and measures it, from the first station on
    let tunes = 0 // counts the stations that were started, so that an answer for an older one is left out
    let isTuned = false // whether the last thing chosen was a station
    let liveAt, liveType // where the app has the sound of this one, and what it is
    let recording // since when it is being recorded
    let drops = 0 // how often the sound broke off, until it plays again
    const AGAIN = [5, 10, 15, 30, 30, 60, 60, 60, 60, 60] // the seconds until a station that broke off is tried again
    let returns = 0 // how many of them have passed
    const KEPT = ['id', 'title', 'artist', 'url', 'thumb', 'tags', 'lat', 'lng'] // of a station, when it is saved
    const savedStations = name => JSON.parse(localStorage[name] ?? '[]')
    const plainStation = station => Object.fromEntries(KEPT.map(key => [key, station[key]]))
    let kept = savedStations('trayStations') // the favorites
    const isKept = ({ id }) => kept.some(station => station.id === id)
    function keepStation(station) {
      const was = isKept(station)
      kept = was ? kept.filter(({ id }) => id !== station.id) : [plainStation(station), ...kept]
      localStorage.trayStations = JSON.stringify(kept)
      emit('count', 'station.kept', kept.length)
      toast(was ? `"${station.title}" is no longer a favorite` : `"${station.title}" is now one of your favorite stations`)
      drawTrack()
      stationsChanged()
      return true
    }
    const rememberStation = station => { localStorage.trayTuned = JSON.stringify([plainStation(station), ...savedStations('trayTuned').filter(({ id }) => id !== station.id)].slice(0, 50)) }

    /** What came from a friend only has the id. The address comes from the directory, so nobody can send this PC to one. */
    async function findStation(station) {
      const [found] = await askRadio(`stations/byuuid/${station.id.slice(6)}`), { like, ...known } = found && toStation(found) || {}
      if (!known.url) return false
      const isNew = known.url !== station.url
      Object.assign(station, known)
      return isNew
    }
    async function tune(station) {
      const mine = ++tunes
      isHung = false
      isTuned = true
      hush()
      liveAt = undefined
      if (!liveSound) {
        liveSound = newSound()
        liveSound.attach(live)
        tuneSound()
      }
      changed(3)
      try {
        if (!station.url && !await findStation(station)) throw new Error()
      } catch { return void (mine === tunes && offAir('address')) }
      if (mine !== tunes) return
      drawTrack()
      tellApp('tune', `?${new URLSearchParams({ id: mine, url: station.url })}`)
    }
    /** Ends the sound here. The app still goes on for a moment, or for as long as it records. */
    function hush() {
      if (hearing?.station) listen(false) // before its time is gone
      live.removeAttribute('src')
      live.load()
    }
    function pauseLive() {
      isHung = false
      if (!liveAt) tunes++ // it isn't there yet
      hush()
      changed(2)
      drawProgress()
    }
    function resumeLive() {
      if (!recording || !liveAt) return tune(current()) // it goes on with what is on air now
      changed(3)
      playLive()
    }
    function playLive() {
      playStream(live, liveAt, liveType)
      live.play().catch(() => {}) // onerror tells it too
    }
    /** Another song plays now instead of the radio. */
    function untune() {
      if (!isTuned) return
      isTuned = false
      tunes++ // whatever still comes from the station is late
      liveAt = undefined
      hush()
      tellApp('untune')
    }
    const OFF_AIR = { address: "can't be reached right now", answer: "can't be reached right now", format: "sends in a format that can't be played here", lost: 'went off the air' }
    let broughtSound // the last station that could be heard
    async function offAir(why) {
      const station = current(), mine = ++tunes
      // A favorite from long ago may have another address by now.
      if (why !== 'format' && !station.isFresh) {
        station.isFresh = true
        if (await findStation(station).catch(() => false) && mine === tunes) return tune(station)
        if (mine !== tunes) return
      }
      hush()
      liveAt = undefined
      const isOff = !await network.check()
      if (mine !== tunes) return
      if (isOff || why !== 'format' && station === broughtSound && returns < AGAIN.length) { // it was fine a moment ago
        isHung = isOff
        changed(3)
        drawProgress()
        if (isOff) return
        app.social.stalls()
        return void setTimeout(() => { if (mine === tunes) tune(station) }, AGAIN[returns++] * 1000)
      }
      ranOut = true
      changed(2)
      tellApp('sleep')
      drawProgress()
      toast(`"${station.title}" ${OFF_AIR[why] ?? OFF_AIR.lost}`)
    }
    live.onplaying = () => {
      drops = returns = 0
      broughtSound = current()
      changed(1)
      keepUp() // the host may have paused meanwhile
      drawProgress()
    }
    live.onwaiting = () => { if (liveAt) { changed(3); drawProgress() } }
    live.ontimeupdate = () => {
      if (!liveAt || !live.hasAttribute('src') || ad) return
      time = live.currentTime
      timeAt = Date.now()
      drawProgress()
    }
    live.onpause = () => { if (live.hasAttribute('src') && liveAt && !live.ended) pauseLive() } // by something else, like the keyboard
    live.onerror = live.onended = () => {
      if (!live.hasAttribute('src') || !liveAt) return
      const mine = tunes
      if (live.error?.code === 4 && !drops && state !== 1 || ++drops > 3) return void offAir(live.error?.code === 4 ? 'format' : 'lost')
      changed(3)
      setTimeout(() => { if (mine === tunes && liveAt) playLive() }, 1000)
    }
    /** What the app tells about the station with this number, and about the recording. */
    function heardFromApp(id, what, data) {
      if (what === 'recording' || what === 'saved') {
        const was = recording
        recording = what === 'recording' && data.on ? Date.now() : undefined
        if (recording) toast('Recording. Press the button again to save it.')
        else if (what === 'saved') {
          emit('count', 'record.saved', 1)
          toast(`Saved as "${data.file}" in ${data.folder}`, 8000)
        }
        else if (data.why) toast(data.why === 'format' ? "This station can't be recorded: its format doesn't allow to start in the middle." : was ? "The recording had to stop. Is the disk full?" : "Couldn't start the recording.")
        press('record', Boolean(recording))
        $('record').title = $('record').ariaLabel = recording ? 'Stop and save the recording' : 'Record this station'
        return drawProgress()
      }
      if (id !== tunes || !isStation(current())) return
      if (what === 'ready') {
        liveAt = data.address
        liveType = data.type
        playLive()
      } else if (what === 'title') {
        const title = String(data.title ?? '').trim().slice(0, 200)
        current().now = /^(unknown( artist| title)?|[\s-])*$/i.test(title) ? undefined : title
        drawTrack()
        report()
        songChanged()
      } else if (what === 'failed') offAir(data.why)
    }

    // The tray menu and the taskbar strip call these.
    const pressed = {
      toggle: () => {
        if (!ad && ranOut && isStation(current()) && isGuest() && room.last?.playing) return resumeLive() // only this side lost the station
        if (!ad && ranOut && isFile(current()) && isGuest() && room.last?.playing) return player('playVideo') // or the sound of the other PC
        return ad ? toggle() : tellHost('toggle', !isPlaying()) || toggle()
      },
      next: () => tellHost('next', current()?.key) || next(),
      previous: () => tellHost('previous', current()?.key) || previous(),
    }
    window.panel = {
      ...pressed,
      louder: points => setVolume(volume + points),
      radio: heardFromApp,
      resized: zoom => {
        localStorage.trayCompactZoom = zoom
        localStorage.trayCompactLast = [[1, 3, 4][shape()], zoom]
      },
      /** `kind` is the one that the window had then, because the page may be at another one already. */
      moved: (x, y, kind) => { if (kind !== 1 || !ad || adDragged) localStorage[['trayPlace', 'trayCompactPlace', 'trayBarPlace'][kind]] = `${x},${y}` },
      /** The window was dragged to another corner, or to another monitor. */
      anchored: (corner, screen) => {
        Object.assign(localStorage, { trayCorner: corner, trayScreen: screen })
        const field = screensGroup.querySelector('[name=trayScreen]')
        if (field) field.value = screen
      },
      screens: drawScreens,
      landed: edges => landBar(edges),
      memory: bytes => showMemory(bytes),
      sideMoved: (...place) => movedBeside(...place),
      sideOpened: name => besideOpened(name),
      sideClosed: name => closeBeside(name),
      startup: on => { startup.checked = on },
      peeked: () => { peeked = true },
      updateFailed: () => {
        isUpdating = false
        toast("Couldn't download the update. It asks again the next time you open the app.")
      },
      saved: isDone => toast(isDone ? 'Saved in your Downloads folder' : "The file couldn't be saved. Is there room for it on this PC?"),
      hotkeyTaken: () => toast(`Another program already uses ${hotkeyName()}. Choose other keys in Settings.`),
    }

    // ---------- movement and sounds ----------

    const windowsCalm = matchMedia('(prefers-reduced-motion)')
    const calm = { get matches() { return windowsCalm.matches || option('trayCalm') === 1 } }
    const appear = (element, from = '0 8px', delay = 0) => {
      if (!calm.matches && !document.hidden) element.animate([{ opacity: 0, translate: from }, {}], { duration: 200, delay, easing: 'ease-out', fill: 'backwards' })
    }
    // The rows of a new list come in one after the other.
    let turning = true // until the list that was just opened has something in it
    new MutationObserver(changes => {
      const rows = changes.flatMap(change => [...change.addedNodes]).filter(row => row.parentNode === $('list') && row.className !== 'note')
      if (!turning || !rows.length || $('list').classList.contains('dragging')) return
      turning = false
      rows.slice(0, 12).forEach((row, i) => appear(row, '0 10px', i * 20))
    }).observe($('list'), { childList: true })

    const POPUP = [660, 880], LEFT = [587, 392]
    function chime(tones) {
      const loudness = option('traySounds') / 100 * .3
      if (!loudness) return
      const context = new AudioContext()
      tones.forEach((frequency, i) => {
        const tone = new OscillatorNode(context, { type: 'triangle', frequency }), fade = new GainNode(context, { gain: 0 }), start = context.currentTime + .05 + i * .13
        fade.gain.setValueAtTime(0, start)
        fade.gain.linearRampToValueAtTime(loudness, start + .015)
        fade.gain.exponentialRampToValueAtTime(.0001, start + .5)
        tone.connect(fade).connect(context.destination)
        tone.start(start)
        tone.stop(start + .5)
        if (i === tones.length - 1) tone.onended = () => context.close()
      })
    }

    // ---------- visualizer ----------

    const drawSound = newVisual($('visual')), scene = newScene($('scene'))
    let heard // the last answer of hear() in sound.js
    /** What is heard now: of the radio, or of YouTube's player, which answers a moment later. */
    function soundNow() {
      if (isFile(current())) return isPlaying() ? files?.hear() : undefined
      if (isStation(current())) return isPlaying() ? liveSound?.hear() : undefined
      post(undefined, ASK_SOUND)
      return performance.now() - heard?.at < 300 ? heard : undefined
    }
    const ownColors = () => localStorage.trayVisualOwn?.split(',') ?? PALETTES.Sunset
    let nextPicture, resting = 0 // seconds since the music stopped: a few more, until everything has come down
    let pictured = 0, sceneRests = false, theme = [] // when the last picture was drawn, and the colors of the window
    let windowAt, isMoving // where the window was then, and whether it is being dragged
    let look = {} // the settings of the background, see sceneLook()
    const isAway = () => option('trayUnfocused') === 1 && !document.hasFocus() && !document.body.matches(':hover') && !isUsedBeside()
    let wasAway = false
    /** Stops what moves, or lets it go on, after the user went to another window or came back. */
    function drawAway() {
      if (wasAway === isAway()) return
      wasAway = !wasAway
      document.documentElement.classList.toggle('away', wasAway)
      if (earth) {
        earth.calm = calm.matches || wasAway
        earth.draw()
      }
      if (!gaining) gain()
      if (wasAway) return
      visualize()
      beat()
    }
    /** Draws the visualizer and the background, together and only while someone can see them. */
    function visualize() {
      if (nextPicture || document.hidden) return
      if (isAway()) return void setTimeout(drawAway)
      const isSeen = resting < 3 && $('visual').checkVisibility() && (compact || form === 'full' || $('words').hidden) // not off, or behind the lyrics
      const hasScene = !$('scene').hidden && !sceneRests && !(isSeen && form === 'full') // it would be behind the visualizer
      if (!isSeen && !hasScene) return
      const now = performance.now(), seconds = Math.min(.1, (now - pictured) / 1000), fps = isSeen || resting < 3 || isMoving || hasScene && look.keeps ? FPS[option('trayFps')] : 10 // it only drifts while nothing plays
      const again = () => {
        nextPicture = fps > 30 && performance.now() - now < 1000 / fps - 4 ? requestAnimationFrame(again) : 0 // a faster screen skips some
        if (!nextPicture) visualize()
      }
      pictured = now
      resting = isPlaying() ? 0 : resting + seconds
      const sound = isSeen || hasScene && look.hears ? soundNow() : undefined
      if (isSeen) {
        drawVisual(sound, seconds)
        drawn.visual++
      }
      if (hasScene) {
        sceneRests = !drawScene(sound, seconds)
        drawn.scene++
      }
      nextPicture = fps > 30 ? requestAnimationFrame(again) : setTimeout(again, 1000 / fps - 1)
    }
    function drawScene(sound, seconds) {
      const before = windowAt, part = look.follows && duration > 0 && !isStation(current()) ? Math.min(1, (time + (isPlaying() ? (Date.now() - timeAt) / 1000 : 0)) / duration) : undefined // radio has no end
      windowAt = [screenX, screenY]
      const moved = before && option('traySceneMove') ? { x: windowAt[0] - before[0], y: windowAt[1] - before[1] } : { x: 0, y: 0 }
      isMoving = Boolean(moved.x || moved.y)
      return scene.draw(Object.assign(look, { playing: isPlaying() || look.keeps, force: part === undefined ? 1 : songTide(part), sound, moved, seconds, calm: calm.matches, tell: emit }))
    }
    let behind // the color that is behind the player on the whole screen, if it isn't the one of the theme
    function standOut(color) {
      if (color === behind) return
      behind = color
      const [red, green, blue] = color ? readColor(color) : [], light = red * .3 + green * .6 + blue * .1
      document.documentElement.classList.toggle('overdark', light < 110)
      document.documentElement.classList.toggle('overlight', light >= 110)
    }
    function drawVisual(sound, seconds) {
      if (visualApp) styleCycle.tick(performance.now()) // may change the style
      const style = STYLES[option('trayVisualStyle')] ?? STYLES[0], palette = visualApp ? visualPalette(style, theme, coverColors) : OWN_COLORS[style] ?? theme
      standOut(palette === theme ? undefined : palette[0][0].length > 1 ? palette[0][0] : palette[0]) // some have a list for each tone
      drawSound(sound, {
        style,
        palette,
        looks: visualApp && visualLooks(),
        change: CHANGES[option('trayVisualChange')],
        speed: option('trayVisualSpeed') / 100,
        size: option('trayVisualPixel'),
        gain: option('trayVisualGain') / 100,
        bass: option('trayVisualBass') / 100,
        treble: option('trayVisualTreble') / 100,
        morph: calm.matches ? 'Crossfade' : MORPHS[option('trayVisualMorph')],
        morphTime: option('trayVisualMorphTime') / 1000,
        glow: option('trayVisualGlow') === 1,
        round: !compact && !isSquare() && form !== 'full',
        seconds,
      })
    }
    for (const event of ['focus', 'pointermove']) addEventListener(event, drawAway, { passive: true })
    for (const [target, event] of [[window, 'blur'], [document.documentElement, 'pointerleave']]) target.addEventListener(event, () => setTimeout(drawAway, 100))
    addEventListener('resize', () => {
      if (!sceneRests) return
      sceneRests = false // a picture that stands still has to fit too
      visualize()
    })
    /** Also when paused: draws again after something about it changed. */
    function redrawVisual() {
      const on = localStorage.trayVisual === '1' && !disc(), colors = getComputedStyle($('visual')) // a disc shows its cover
      $('visual').hidden = !on
      press('visualizer', on)
      theme = [colors.backgroundColor, colors.color, getComputedStyle(document.body).color]
      look = sceneLook(theme, coverColors, option('trayDark') === 1 || Boolean(disc()), calm.matches)
      if ($('scene').hidden !== (!option('trayScene') || Boolean(disc()))) scene.clear()
      $('scene').hidden = !option('trayScene') || Boolean(disc()) // around a disc is nothing
      sceneRests = false
      resting = 0
      setTimeout(drawAway) // the setting may have changed
      visualize()
    }
    $('visualizer').onclick = () => {
      localStorage.trayVisual = localStorage.trayVisual === '1' ? 0 : 1
      redrawVisual()
    }
    $('visual').onclick = () => {
      styleCycle.due = undefined // the next one of the cycle comes a whole while later
      setStyle((option('trayVisualStyle') + 1) % STYLES.length || 0)
      toast(STYLES[option('trayVisualStyle')], 500)
      redrawVisual()
    }

    // ---------- player view ----------

    const isChess = () => option('trayStyle') === CHESS && !disc() // a disc looks the same in every style
    const isMatch = () => isChess() && !compact && localStorage.trayMatch !== '0' && !isStation(current())
    const isSquare = () => isChess() || localStorage.traySquare === '1'
    /** Which shape the compact player has now: 0 wide, 1 square, 2 circle, 3 bar, 4 bar that stands. */
    let toldGlass = ''
    const isBar = () => compact && form === 'bar'
    /** The player and the lists are side by side: on the whole screen, or each in a window. */
    const isApart = () => form === 'full' || isBeside('library')
    const isAtPlayer = () => document.body.classList.contains('playing') && !isApart()
    /** What the line of the song looks like a chess board in. The bar is too small for that. */
    const isBoard = () => isChess() && !isBar()
    const shape = () => isBar() ? option('trayBarStands') ? 4 : 3 : compact && !ad ? Math.min(2, option('trayCompactShape')) : 0
    /** And which disc that circle is, if it is one. */
    const disc = () => compact && !ad && !isBar() && ['cd', 'vinyl'][option('trayCompactShape') - 3] || ''
    let ringPoints
    function drawShape() {
      const square = isSquare(), bar = BARS[shape()], track = $('ring').querySelector('.track')
      press('square', isChess() ? isMatch() : square)
      $('square').title = $('square').ariaLabel = isChess() ? 'Chess match in place of the cover' : 'Square cover'
      if (!$('disc').classList.toggle('match', isMatch())) $('cover').title = ''
      $('disc').classList.toggle('square', square && !compact)
      $('ring').setAttribute('viewBox', shape() === 4 ? `0 0 20 ${bar}` : compact && !disc() ? `0 0 ${bar} 20` : '0 0 320 320')
      const inset = isBoard() ? bar / 16 : 10 // to the middle of the first of its eight squares
      const line = disc() ? BOW : shape() === 4 ? `M10 ${inset}V${bar - inset}` : compact ? `M${inset} 10H${bar - inset}` : isMatch() ? FRAME : isChess() ? EDGE : square ? SQUARE : ROUND
      for (const path of $('ring').querySelectorAll('path:not(.piece)')) path.setAttribute('d', line)
      const length = track.getTotalLength()
      ringPoints = Array.from({ length: STEPS + 1 }, (_, i) => track.getPointAtLength(length * i / STEPS))
      drawProgress()
      redrawVisual()
    }
    let held // where the mouse holds the ring
    /** How far into the song the point of the ring nearest to the mouse is, from 0 to 1. */
    function ringFraction(event) {
      const box = $('ring').getBoundingClientRect(), { width, height } = $('ring').viewBox.baseVal
      const x = (event.clientX - box.x) / box.width * width, y = (event.clientY - box.y) / box.height * height
      const distances = ringPoints.map(point => Math.hypot(point.x - x, point.y - y))
      const f = distances.indexOf(Math.min(...distances)) / STEPS
      if (compact || held === undefined) return f
      return held = held > .85 && f < .15 ? 1 : held < .15 && f > .85 ? 0 : f // around the cover the end is beside the start: not from one to the other
    }

    let standing // where the piece of the Chess style is
    /** Puts it on a square: it jumps to the next one, and is set down on any other. */
    function standOn({ x, y }, isLast) {
      if (standing?.x === x && standing.y === y && standing.compact === compact) return
      const piece = $('ring').querySelector('.piece'), size = compact ? .95 : 1.75
      const at = (x, y, scale = size) => `translate(${x - 12 * scale}px, ${y - 12 * scale}px) scale(${scale})`
      const lift = !compact && y > 280 ? 0 : 9 * size // not under the cover, which is above the last row
      piece.setAttribute('d', isLast ? PIECES.queen : PIECES.pawn)
      piece.style.transform = at(x, y)
      if (standing?.compact === compact && !calm.matches) {
        const isNext = Math.hypot(x - standing.x, y - standing.y) < 41
        piece.animate(isNext
          ? [{ transform: at(standing.x, standing.y) }, { transform: at((standing.x + x) / 2, (standing.y + y) / 2 - lift, size * 1.15) }, { transform: at(x, y) }]
          : [{ opacity: 0, transform: at(x, y - lift, size * 1.15) }, { transform: at(x, y) }], { duration: 260, easing: 'ease-in-out' })
      }
      standing = { x, y, compact }
    }

    const showMatch = newBoard($('match'))
    const drawMatch = f => {
      const name = showMatch(current()?.id ?? '', duration, f, calm.matches)
      if ($('cover').title !== name) $('match').ariaLabel = $('cover').title = name
    }

    let spin, spun = '', speed = 0, gaining // the turning of the disc, for which of them, how fast it is now, and what changes that
    /** Turns the CD or the record while the song plays. Like real ones, they take a moment to start and to stop, and the arm of the record moves inwards with the song. */
    function turn(f) {
      const kind = disc()
      if (spun !== kind) {
        spun = kind
        speed = 0
        spin?.cancel()
        spin = kind ? $('pictures').animate({ rotate: ['0deg', '360deg'] }, { duration: TURNS[kind], iterations: Infinity, easing: `steps(${Math.round(TURNS[kind] / 40)})` }) : undefined
        spin?.pause()
      }
      if (kind) $('arm').style.setProperty('--arm', isPlaying() ? `${(f * 14).toFixed(1)}deg` : '-9deg')
      if (kind && !gaining) gain()
    }
    function gain() {
      const to = Number(spin !== undefined && isPlaying() && !calm.matches && !wasAway && !option('trayStill'))
      gaining = undefined
      if (!spin || speed === to) return
      speed = Math.min(1, Math.max(0, speed + (to ? .1 : -.1)))
      if (speed < .05) { speed = 0; spin.pause() }
      else {
        if (speed > .95) speed = 1
        spin.playbackRate = speed
        spin.play()
      }
      gaining = setTimeout(gain, 70)
    }
    /** What the disc has written along its edge and above its line: those two can't be bent themselves. */
    function bend() {
      if (!disc()) return
      const [over, under] = $('bent').querySelectorAll('textPath')
      under.textContent = $('times').textContent
      if (over.dataset.words === $('heading').textContent) return
      let words = over.dataset.words = over.textContent = $('heading').textContent
      while (words && over.getComputedTextLength() > 132) over.textContent = `${words = words.slice(0, -1).trimEnd()}\u2026`
    }
    function drawProgress() {
      if (document.hidden) return
      if (isPlaying()) resting = 0
      visualize()
      const moves = compact ? 7 : 27, exact = duration ? Math.min(1, time / duration) : 0
      const f = isBoard() && !isMatch() ? Math.round(exact * moves) / moves : exact
      const { x, y } = ringPoints[Math.round(f * STEPS)]
      $('ring').querySelector('.played').setAttribute('stroke-dashoffset', isBoard() ? Math.min(.9999, 1 - f) : 1 - f) // with the first square
      $('ring').querySelector('.track').setAttribute('stroke-dashoffset', -f) // only the rest, or it would show behind the wave
      $('wave').style.width = `${x - 8}px`
      $('disc').classList.toggle('moving', isPlaying())
      const dot = $('ring').querySelector('circle'), step = Math.round(x) % 20
      dot.setAttribute('cx', x)
      dot.setAttribute('cy', y)
      dot.style.setProperty('--rise', `${rise(step)}px`)
      dot.style.animationDelay = `${step * -60}ms`
      turn(exact)
      if (isMatch()) drawMatch(f)
      else if (isBoard()) standOn({ x, y }, f === 1)
      $('ring').setAttribute('aria-valuemax', Math.round(duration))
      $('ring').setAttribute('aria-valuenow', Math.round(time))
      $('ring').setAttribute('aria-valuetext', `${clock(time)} of ${clock(duration)}`)
      const countdown = localStorage.trayCountdown === '1', other = document.createElement('span')
      other.textContent = clock(countdown ? Math.max(0, duration - time) : duration)
      if (ad) $('times').textContent = 'Ad'
      else if (isStation(current())) $('times').textContent = recording ? `Recording  ${clock((Date.now() - recording) / 1000)}` : state === 3 ? 'Connecting\u2026' : isPlaying() ? `Live  ${clock(time)}` : 'Live'
      else $('times').replaceChildren(clock(time), countdown ? '  |  ' : '  /  ', other)
      bend()
      const label = isPlaying() ? 'Pause' : 'Play'
      if ($('play').title !== label || !$('play').dataset.drawn) {
        $('play').dataset.drawn = true
        $('play').innerHTML = isPlaying() ? ICONS.pause : ICONS.play
        $('play').title = label
        $('play').setAttribute('aria-label', label)
      }
    }

    let wasRadio = false
    function drawTrack() {
      const track = current()
      if (!track) return
      $('swap').style.visibility = ''
      const isNew = $('art').dataset.id !== track.id, swipes = isNew && $('art').dataset.id && $('title').checkVisibility() && !document.hidden && !calm.matches && !wasAway && !ad
      if (isNew) coverChange ??= newCoverChange(app)
      if (swipes) coverChange.before(back, !isMatch())
      loop($('title'), track.title)
      $('artist').textContent = under(track)
      $('artist').title = isFile(track) ? 'Your files by this artist' : !isStation(track) ? 'Songs and albums by this artist' : track.now ? 'Look for this song' : ''
      document.documentElement.classList.toggle('file', isFile(track))
      if (document.documentElement.classList.toggle('radio', isStation(track)) !== wasRadio) {
        wasRadio = !wasRadio
        $('like').title = $('like').ariaLabel = wasRadio ? 'Favorite station' : 'Like'
        drawShape()
      }
      if (isNew) {
        $('art').dataset.id = track.id
        $('art').src = isStation(track) ? stationCover(track) : sized(track.thumb, 544) ?? ''
        if (isStation(track)) {
          if (track.thumb) Object.assign(new Image(), { onload() { if (track === current() && this.naturalWidth > 179) $('art').src = track.thumb }, src: track.thumb }) // most of their pictures are tiny
          stationsChanged()
        }
        if (!swipes && coverWay(app) !== 'None') appear($('title').parentElement)
        emit('song', track)
      }
      for (const [id, status] of [['like', 'LIKE'], ['dislike', 'DISLIKE']]) press(id, likeOf(track) === status)
      if (document.body.classList.contains('playing')) $('heading').textContent = from
      $('list').querySelectorAll('[data-id]').forEach(markCurrent)
      drawProgress()
      drawLyrics()
    }
    let coverChange // from listen.js
    $('art').onload = $('art').onerror = () => {
      if (coverChange?.isWaiting) coverChange.loaded()
      else if (coverWay(app) !== 'None') appear($('art'), '0 0')
    }
    /** In the Queue view the entry counts, because the same song can be there twice. */
    function markCurrent(row) {
      const now = row.entry ? row.entry === current() : row.dataset.id === current()?.id, name = row.querySelector('b')
      if (row.getAttribute('aria-current') === String(now)) return
      row.setAttribute('aria-current', now)
      if (now) {
        name.words ??= name.textContent
        sizes.observe(name)
      } else if (name.words) {
        sizes.unobserve(name)
        if (name !== hovered) stopLoop(name)
      }
    }
    function stopLoop(name) {
      name.textContent = name.words
      name.fits = undefined
    }
    /** Shows `words`, running through the element again and again if they are too long for it, after `delay` seconds. */
    function loop(element, words = element.words, delay = 2) {
      const fits = `${element.clientWidth} ${calm.matches} ${words}`
      if (element.fits === fits) return // or it would start over all the time
      if (element.title === element.words) element.title = ''
      Object.assign(element, { words, fits, textContent: words })
      if (element.scrollWidth <= element.clientWidth) return
      if (calm.matches) return void (element.title = words)
      const belt = document.createElement('span'), first = document.createElement('span'), second = document.createElement('span')
      first.textContent = second.textContent = words
      second.ariaHidden = true
      belt.className = 'belt'
      belt.append(first, second)
      element.replaceChildren(belt)
      const width = Math.round(first.getBoundingClientRect().width)
      // One pixel at a time, 40 per second: less work than a smooth movement.
      Object.assign(belt.style, { animationDuration: `${width / 40}s`, animationTimingFunction: `steps(${width})`, animationDelay: `${delay}s` })
    }
    let hovered // the name in the list that the mouse is on, which runs too
    function hover(name) {
      if (name === hovered) return
      if (hovered?.words && hovered.closest('.row').ariaCurrent !== 'true') stopLoop(hovered)
      hovered = name
      if (name) loop(name, name.words ?? name.textContent, .4)
    }
    $('list').onpointerover = event => hover(event.target.closest('.item, .row')?.querySelector('b'))
    $('list').onpointerleave = () => hover()
    // Also tells when something comes on screen, which is when it can be measured.
    const sizes = new ResizeObserver(changes => changes.forEach(change => loop(change.target)))
    sizes.observe($('title'))
    async function drawLyrics() {
      const box = $('words'), id = current()?.id
      if (box.hidden || document.hidden || !id || box.dataset.id === id) return
      box.dataset.id = id
      box.textContent = 'Loading\u2026'
      box.scrollTop = 0
      let words, failed, source = document.createElement('small')
      try {
        [words = isStation(current()) ? 'Live radio has no lyrics.' : isFile(current()) ? 'There are no lyrics for files from this PC.' : 'There are no lyrics for this song.', source.textContent = ''] = isOnYouTube(current()) && await lyricsOf(id) || []
      } catch (error) {
        words = `Couldn't load the lyrics. ${error.message}`
        failed = true
      }
      if (box.dataset.id !== id) return
      box.replaceChildren(words, source)
      if (failed) delete box.dataset.id // tries again next time
    }
    const press = (id, on) => {
      $(id).classList.toggle('on', on)
      $(id).setAttribute('aria-pressed', on)
    }

    const moveDot = f => { time = f * duration; timeAt = Date.now(); drawProgress() }
    const seek = () => {
      if (!isElsewhere) player('seekTo', time, true)
      timeAt = Date.now()
      holdUntil = Date.now() + 700 // it still reports the old position for a moment
      if (tellHost('seek', time)) room.settled = Date.now() + 3000 // until the host's answer
      else share()
    }
    $('ring').onpointerdown = event => {
      if (!duration) return
      const move = e => moveDot(ringFraction(e))
      held = undefined
      held = ringFraction(event)
      $('ring').setPointerCapture(event.pointerId)
      holdUntil = Infinity
      $('ring').onpointermove = move
      $('ring').onpointerup = $('ring').onpointercancel = () => {
        $('ring').onpointermove = $('ring').onpointerup = $('ring').onpointercancel = null
        held = undefined
        seek()
        if (state === 0 && time > duration - 1) ended() // it ran out while held, and was let go at the end
      }
      move(event)
    }
    let keySeek
    /** Shows the time that a click here leads to. */
    $('ring').addEventListener('pointermove', event => {
      const f = ringFraction(event), { x, y } = ringPoints[Math.round(f * STEPS)], box = $('ring').getBoundingClientRect(), scale = box.width / $('ring').viewBox.baseVal.width
      $('at').hidden = !duration
      $('at').textContent = clock(f * duration)
      if (isBar()) return placeIn($('at'), new DOMRect(box.x + x * scale, box.y + y * scale))
      $('at').style.left = `${Math.max(8, Math.min(innerWidth - 8 - $('at').offsetWidth, box.x + x * scale - $('at').offsetWidth / 2))}px`
      $('at').style.top = `${box.y + y * scale - $('at').offsetHeight - 14}px`
    })
    const hideAt = () => { $('at').hidden = true }
    $('ring').addEventListener('pointerleave', hideAt)
    $('ring').onkeydown = event => {
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[event.key]
      if (!step || !duration) return
      event.preventDefault()
      moveDot(Math.min(1, Math.max(0, (time + step) / duration)))
      // Once, after the last of the repeats while the key is held.
      holdUntil = Date.now() + 700
      clearTimeout(keySeek)
      keySeek = setTimeout(seek, 200)
    }

    /** Jumps this many seconds ahead, or back. Several in a row go there at once. */
    function skip(seconds) {
      if (!duration || ad || isStation(current()) || holdUntil === Infinity) return
      moveDot(Math.min(1, Math.max(0, (time + (state === 1 ? (Date.now() - timeAt) / 1000 * pace : 0) + seconds) / duration)))
      holdUntil = Date.now() + 700
      clearTimeout(keySeek)
      if (document.hidden) seek()
      else keySeek = setTimeout(seek, 180)
    }
    $('times').onclick = () => {
      localStorage.trayCountdown = localStorage.trayCountdown === '1' ? 0 : 1
      drawProgress()
    }
    $('play').onclick = pressed.toggle
    $('next').onclick = pressed.next
    $('previous').onclick = pressed.previous
    let tipFor, tipSoon
    const ARROWS = { previous: 'Previous', next: 'Next' }
    const hideTip = () => {
      clearTimeout(tipSoon)
      tipFor = undefined
      drawTip()
    }
    for (const id in ARROWS) {
      $(id).onpointerenter = () => {
        if (option('trayTips')) tipSoon = setTimeout(() => { tipFor = id; drawTip() }, option('trayTipRest'))
      }
      $(id).onpointerleave = hideTip
    }
    function drawTip() {
      const songs = around(), track = songs[tipFor], tip = $('tip')
      for (const id in ARROWS) $(id).title = option('trayTips') && songs[id] ? '' : ARROWS[id] // not two tips at once
      tip.hidden = !track
      if (!track) return
      tip.firstChild.textContent = track.title
      tip.lastChild.textContent = track.artist
      const arrow = $(tipFor).getBoundingClientRect()
      if (isBar()) return placeIn(tip, arrow)
      tip.style.left = `${Math.max(12, Math.min(innerWidth - 12 - tip.offsetWidth, arrow.x + arrow.width / 2 - tip.offsetWidth / 2))}px`
      tip.style.top = `${arrow.y - tip.offsetHeight - 8}px`
    }
    $('like').onclick = () => rate('LIKE')
    $('dislike').onclick = () => rate('DISLIKE')
    $('lyrics').onclick = () => {
      $('words').hidden = !$('words').hidden
      press('lyrics', !$('words').hidden)
      drawLyrics()
      redrawVisual()
    }
    $('artist').onclick = () => isStation(current()) ? findSong(current().now) : goTo(current(), false, $('artist'))
    $('record').onclick = () => tellApp('record', recording ? '?on=0' : `?${new URLSearchParams({ on: 1, name: current().title })}`)
    $('more').onclick = () => { if (current()) songMenu($('more'), current(), undefined, true) }
    // The same with a right click, which also is the way to it in the compact player.
    $('player').oncontextmenu = event => {
      if (!current() || event.defaultPrevented || event.target.closest('button, #words')) return
      songMenu({ getBoundingClientRect: () => new DOMRect(event.clientX, event.clientY), checkVisibility: () => true }, current(), undefined, true)
    }
    $('volume').popoverTargetElement = $('sound')
    const placeSound = () => {
      const box = $('volume').getBoundingClientRect(), { offsetWidth, offsetHeight } = $('sound')
      if (isBar()) return placeIn($('sound'), box)
      $('sound').style.left = `${shape() === 2 ? (innerWidth - offsetWidth) / 2 : Math.max(8, Math.min(innerWidth - 8 - offsetWidth, box.right - offsetWidth))}px`
      $('sound').style.top = `${shape() === 2 && $('tones').open ? (innerHeight - offsetHeight) / 2 : Math.max(8, box.top - offsetHeight - 8)}px` // in the middle of a circle its corners have room
    }
    $('sound').ontoggle = ({ newState, target }) => {
      if (target !== $('sound')) return // its equalizer
      press('volume', newState === 'open')
      placeSound()
    }
    $('tones').ontoggle = placeSound
    $('level').oninput = () => setVolume(Number($('level').value))
    $('boost').onclick = () => setBoost(!boosting)
    $('bands').append(...EQ_TONES.map((tone, i) => {
      const band = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'range', min: -12, max: 12, step: 1, ariaLabel: `${tone} Hz` })
      input.oninput = () => setTones(tones().with(i, Number(input.value)))
      band.append(input, tone < 1000 ? tone : `${tone / 1000}k`)
      return band
    }))
    $('preset').onchange = () => { if (EQ_PRESETS[$('preset').value]) setTones(EQ_PRESETS[$('preset').value]) }
    $('flat').onclick = () => setTones(EQ_PRESETS.Flat)
    $('toning').onchange = () => {
      localStorage.trayTonesOff = Number(!$('toning').checked)
      tuneSound()
      drawTones()
    }
    drawVolume()
    drawTones()
    const hostOnly = () => toast(`${room.partner.name} has the queue, so only they can change this`)
    $('shuffle').onclick = () => {
      if (isGuest()) return hostOnly()
      setShuffle(!shuffle)
      press('shuffle', shuffle)
    }
    $('square').onclick = () => {
      if (isChess()) localStorage.trayMatch = isMatch() ? 0 : 1
      else localStorage.traySquare = localStorage.traySquare === '1' ? 0 : 1
      drawShape()
    }
    // As the app wants them, and how they read. The first number is the sum of 1 for Alt, 2 for Ctrl and 4 for Shift.
    const hotkey = () => (localStorage.trayKeys ?? '3,77,Ctrl + Alt + M').split(',')
    const hotkeyName = () => hotkey().slice(2).join(',')
    function colorField(label, picked) {
      const field = Object.assign(document.createElement('input'), { type: 'color', ariaLabel: label, title: label })
      field.oninput = () => {
        picked(field.value)
        redrawVisual()
      }
      return field
    }
    const accentField = colorField('Highlight color', color => {
      localStorage.trayAccent = color
      drawAccent()
    })
    const accentReset = textButton('Reset', () => {
      delete localStorage.trayAccent
      drawAccent()
      redrawVisual()
    })
    accentField.beforePicking = () => localStorage.trayAccent ? undefined : () => accentReset.click()
    function drawAccent() {
      const own = localStorage.trayAccent, { style } = document.documentElement
      for (const name of ['--accent', '--walked']) {
        if (own) style.setProperty(name, own)
        else style.removeProperty(name)
      }
      accentField.value = own ?? (option('trayDark') ? '#f59e42' : isChess() ? '#8a3a06' : '#b45309') // the same as in the styles
      accentReset.hidden = !own
    }
    /** Fields side by side, for the end of a line. */
    function fields(...all) {
      const element = document.createElement('div')
      element.className = 'fields'
      element.append(...all)
      return element
    }
    function ownColorFields() {
      const all = ['Background', 'Low', 'Middle', 'High'].map((label, i) => {
        const field = colorField(label, () => {
          localStorage.trayVisualOwn = all.map(field => field.value)
        })
        field.value = ownColors()[i]
        return field
      })
      return fields(...all)
    }
    function applyOptions() {
      document.documentElement.classList.toggle('dark', option('trayDark') === 1)
      document.documentElement.classList.toggle('zoom', option('trayZoom') === 1)
      document.documentElement.classList.toggle('calm', option('trayCalm') === 1)
      if (boosting && !option('trayBoost')) setBoost(false)
      drawVolume()
      const style = option('trayStyle'), songName = option('traySongName')
      document.documentElement.classList.toggle('crystal', style === CRYSTAL)
      document.documentElement.style.setProperty('--fade', option('trayFade') / 100)
      drawAccent()
      applyShape()
      tellApp('options', [Number(songName === 1), ...['trayCover', 'trayRest', 'traySpeed', 'trayStep'].map(option), Number(songName === 2), ...['trayTips', 'trayTipRest', 'trayStripStyle'].map(option)])
      tellApp('strip', localStorage.trayStripScreen ?? 0)
      tellApp('hotkey', option('trayHotkey') ? hotkey().slice(0, 2) : '')
      showNeeded()
      emit('options')
    }
    /** The shape of the compact player, and the blur behind the window: Windows can't cut that round. */
    function applyShape() {
      const looks = document.documentElement.classList, style = option('trayStyle'), glass = form !== 'bar' && form !== 'full' && shape() !== 2 && (style ? style === CRYSTAL : option('trayGlass') === 1)
      looks.toggle('tile', shape() === 1)
      looks.toggle('circle', shape() === 2)
      looks.toggle('disc', disc() !== '')
      looks.toggle('cd', disc() === 'cd')
      looks.toggle('vinyl', disc() === 'vinyl')
      looks.toggle('chess', isChess())
      looks.toggle('isbar', isBar())
      looks.toggle('stands', shape() === 4)
      looks.toggle('wavy', option('trayWave') === 1 && !isChess() && !disc() && !isBar())
      looks.toggle('glass', glass)
      const look = `${Number(glass)}${option('trayDark')}`
      if (look !== toldGlass) tellApp('glass', toldGlass = look) // only then: starting the blur again while the window changes its size can stop it
      if (ringPoints) drawShape()
    }
    function showNeeded() {
      for (const row of $('list').querySelectorAll('[data-needs]')) row.hidden = !NEEDS[row.dataset.needs]()
    }
    const ownFields = { ...MORE.fields, trayRecordings: () => textButton('Open the folder', () => tellApp('recordings')), trayAccent: () => fields(accentReset, accentField), trayVisualOwn: ownColorFields, trayStartup: () => startup, trayKeys: () => keyField }
    function optionRow(name) {
      const [label] = OPTIONS[name], hint = HINTS[name], field = ownFields[name]?.(app) ?? optionField(name), element = line(label, field, hint)
      if (MORE.info[name]) element.firstChild.firstChild.after(' ', MORE.info[name](app))
      Object.assign(field, { ariaLabel: label, ariaDescription: hint ?? null })
      if (NEEDS[name]) element.dataset.needs = name
      return element
    }
    function optionField(name) {
      const [, , min, max] = OPTIONS[name], input = document.createElement(min?.map ? 'select' : 'input')
      if (min?.map) {
        input.append(...min.map((choice, i) => new Option(choice, i)))
        input.value = option(name)
        input.name = name
      } else if (max) Object.assign(input, { type: 'number', min, max, value: option(name) })
      else Object.assign(input, { type: 'checkbox', checked: option(name) === 1 })
      input.onchange = () => {
        if (max) input.value = Math.min(max, Math.max(min, Math.round(input.value)))
        localStorage[name] = input.type === 'checkbox' ? Number(input.checked) : input.value
        applyOptions()
        if (name === 'trayScale') applyPin(localStorage[placeName()])
        redrawVisual()
        queueChanged()
        songChanged()
      }
      return input
    }
    /** A line of a group: a text with something at its right end, and maybe a hint below the text. */
    function line(label, end, hint) {
      const element = document.createElement(end instanceof HTMLInputElement ? 'label' : 'div'), name = document.createElement('span')
      element.className = 'option'
      name.textContent = label
      if (hint) name.append(Object.assign(document.createElement('small'), { textContent: hint }))
      element.append(name, end ?? '')
      return element
    }
    function group(title, ...lines) {
      const element = document.createElement('section'), heading = document.createElement('h3')
      element.className = 'group'
      heading.textContent = title
      element.append(heading, ...lines)
      return element
    }
    /** The titles of the folded groups. At first all but the two that everyone needs. An empty list is from a version that saved it without being asked; this one always has something in it. */
    function folded() {
      const saved = readSaved('trayFolded')
      return Array.isArray(saved) && saved.length ? saved : [...Object.keys(SETTINGS), 'Monitors', 'About'].filter(title => title !== 'Appearance')
    }
    /** A group of the settings. A click on its title folds it, also for the next time. */
    function foldable(title, ...lines) {
      const element = document.createElement('details'), heading = document.createElement('summary')
      element.className = 'group'
      element.dataset.title = title
      element.open = !folded().includes(title)
      element.ontoggle = () => {
        const all = folded()
        if (element.open === all.includes(title)) save('trayFolded', [...all.filter(other => other && other !== title), element.open ? '' : title])
      }
      heading.textContent = title
      heading.insertAdjacentHTML('beforeend', ICONS.ahead)
      if (HINTS[title]) lines.unshift(Object.assign(document.createElement('p'), { textContent: HINTS[title] }))
      element.append(heading, ...lines)
      return element
    }
    /** A part of a long group, folded until it is opened. `name` is what that is saved under. `rest()` is for after something else has opened it. */
    function foldAway(name, title, ...lines) {
      const element = document.createElement('details'), heading = document.createElement('summary'), opened = () => [].concat(readSaved('trayOpenParts', []))
      element.className = 'foldpart'
      element.rest = () => { element.open = opened().includes(name) }
      element.rest()
      heading.textContent = title
      heading.insertAdjacentHTML('beforeend', ICONS.ahead)
      heading.onclick = () => save('trayOpenParts', [...opened().filter(other => other !== name), ...element.open ? [] : [name]])
      element.append(heading, ...lines)
      return element
    }
    /** The lines for a group of settings. After a name that only is a heading, like the one of a game, they fold away below it. */
    function rowsOf(options) {
      const rows = []
      let part
      for (const name of Object.keys(options)) {
        if (name.startsWith('trayGamePart-')) rows.push(part = foldAway(name, OPTIONS[name][0]))
        else if (part) part.append(optionRow(name))
        else rows.push(optionRow(name))
      }
      return rows
    }
    function textButton(label, action, cls = '') {
      const element = document.createElement('button')
      Object.assign(element, { type: 'button', textContent: label, onclick: action, className: cls })
      return element
    }
    async function signOut() {
      if (!await ask('Sign out on this PC? The music stops, and the lists of songs and stations you played, the numbers on your Social page, your audiobooks and the order of your playlists are cleared. Your settings and your medals stay.', 'Sign out')) return
      const waits = [leaveRoom()] // 'signout': the other files forget too, and may add what has to be done before the page loads again
      emit('signout', waits)
      await Promise.race([Promise.allSettled(waits), new Promise(done => setTimeout(done, 1500))])
      listen(false)
      for (const name of ['trayRecent', 'trayKnown', 'trayPlays', 'trayCounted', 'trayTuned', 'trayStats', 'trayArtists', 'trayArtistPlays', 'traySessionCards', 'trayOrder', 'trayRoom']) delete localStorage[name]
      tellApp('signout')
    }
    let accountName, accountHandle, accountPhoto
    async function myName() {
      if (!loginKey()) return 'Guest'
      if (accountName === undefined) try {
        const menu = await api('account/account_menu', {})
        accountName = text(find(menu, 'accountName')[0])
        accountHandle = text(find(menu, 'channelHandle')[0])
        accountPhoto = thumb(find(menu, 'accountPhoto')[0])
      } catch {}
      return accountName || 'Guest'
    }
    const keyField = Object.assign(document.createElement('input'), { type: 'text', readOnly: true, value: hotkeyName() })
    keyField.onfocus = () => {
      keyField.value = 'Press the keys'
      tellApp('hotkey') // off for now, or the old keys would hide the panel
    }
    keyField.onblur = () => {
      keyField.value = hotkeyName()
      applyOptions()
    }
    keyField.onkeydown = async event => {
      if (event.key === 'Tab') return
      event.preventDefault()
      event.stopPropagation() // Escape would close the panel
      if (event.key === 'Escape') return keyField.blur()
      const { key, code, keyCode } = event // keyCode is Windows' own number of the key
      if (['Control', 'Shift', 'Alt', 'AltGraph', 'Meta'].includes(key) || !keyCode || keyCode === 229) return
      const both = event.getModifierState('AltGraph') // Windows takes Ctrl + Alt for this key
      const ctrl = event.ctrlKey || both, alt = event.altKey || both, shift = event.shiftKey
      if (!ctrl && !alt && !/^F\d/.test(code)) return toast('Hold Ctrl or Alt as well, or use a key from F1 on.')
      const holder = app.keys?.holder(event)
      if (holder) return toast(`These keys are for "${holder}" in the app. Choose others, or change that one below first.`)
      const letter = /[0-9A-Z]/.test(String.fromCharCode(keyCode)) && /^(Key|Digit)/.test(code) ? String.fromCharCode(keyCode) : ''
      // What is printed on the other keys depends on the keyboard. Those of the number pad are not the same keys.
      const printed = letter || code.startsWith('Numpad') ? '' : (await navigator.keyboard.getLayoutMap()).get(code)
      const name = [ctrl && 'Ctrl', alt && 'Alt', shift && 'Shift', letter || printed?.toUpperCase() || code]
      localStorage.trayKeys = `${alt * 1 + ctrl * 2 + shift * 4},${keyCode},${name.filter(Boolean).join(' + ')}`
      keyField.blur()
    }
    const startup = document.createElement('input')
    startup.type = 'checkbox'
    startup.onchange = () => tellApp('startup', Number(startup.checked))
    let groupBar // from listen.js
    /** `name` is the group to go to, or else it is the one where the user was the last time. */
    function settings(name) {
      viewing = {}
      show('browse', 'Settings')
      backTo(() => library())
      const account = loginKey() ? line('Signed in', textButton('Sign out', signOut))
        : line('Not signed in', textButton('Sign in', () => { location.href = SIGN_IN }))
      if (loginKey()) myName().then(name => { if (accountName) account.firstChild.textContent = `Signed in as ${name}` })
      const groups = orderGroups([
        foldable('Account', account),
        ...Object.entries(SETTINGS).map(([title, options]) => foldable(title, ...rowsOf(options))),
        screensGroup,
        foldable('About', line('YTM Tray', VERSION), line('Changes in each version', textButton("What's new", showNews)), line('Updates', textButton('Check now', async ({ target }) => {
          target.disabled = true
          await checkUpdate(true)
          target.disabled = false
        }))),
      ])
      $('list').replaceChildren(...groups)
      showNeeded()
      groupBar ??= newGroupBar(app)
      groupBar.show(groups, name)
      tellApp('startup') // the app answers how it is now
      tellApp('screens') // and this too
    }
    $('options').onclick = () => settings()
    applyOptions()

    // Both players sit in the same corner of the screen. Dragged far enough, they go to another one, and the pin detaches them from it.
    const pinName = () => compact ? 'trayCompactPin' : 'trayPin'
    const placeName = () => isBar() ? 'trayBarPlace' : compact ? 'trayCompactPlace' : 'trayPlace' // where it was last, while detached
    const isPinned = () => isBar() || form !== 'full' && localStorage[pinName()] === '1'
    /** `place` is where the window was, or empty to leave it where it is. */
    function applyPin(place = '') {
      press('pin', isPinned())
      const shown = form === 'full' ? 7 : isBar() ? shape() + 2 : compact ? ad ? 2 : [1, 3, 4][shape()] : 0, zoom = isBar() ? option('trayBarZoom') : compact ? option('trayCompactZoom') : parseInt(SCALES[option('trayScale')])
      const last = isBar() ? 'trayBarLast' : compact ? 'trayCompactLast' : 'trayLast' // the shape and zoom that the window had at this place, to see if it needs more room now
      if (place) place += `,${localStorage[last] ?? [Number(compact), zoom]}`
      tellApp('window', [shown, Number(isPinned()), localStorage.trayCorner ?? 0, localStorage.trayScreen ?? 0, zoom, place])
      if (form !== 'full' && (!ad || !compact || isBar())) localStorage[last] = [shown, zoom]
      if (isBar()) setTimeout(drawCuts)
    }
    $('pin').onclick = () => {
      localStorage[pinName()] = Number(!isPinned())
      delete localStorage[placeName()] // from the last time it was detached
      applyPin()
    }
    const setCompact = on => { if (compact !== on) setForm(on ? 'compact' : 'window') }
    let formBefore = 'window', wasPlaying = true // where the whole screen leads back to
    /** What the window is from now on, see `form`. */
    function setForm(next) {
      if (form === next) return
      const wasFull = form === 'full'
      if (next === 'full') {
        formBefore = form
        wasPlaying = document.body.classList.contains('playing')
      }
      form = next
      compact = next === 'compact' || next === 'bar'
      adDragged = false
      document.documentElement.classList.toggle('compact', compact)
      document.documentElement.classList.toggle('isfull', next === 'full')
      $('compact').innerHTML = next === 'full' ? ICONS.smaller : compact ? ICONS.expand : ICONS.compact
      $('compact').ariaLabel = next === 'full' ? 'Leave full screen' : compact ? 'Back to the window' : 'Compact player'
      $('compact').title = `${$('compact').ariaLabel}. Hold for all layouts`
      if (wasFull) drawApart(compact || wasPlaying)
      if (next === 'full') drawApart()
      hideTip()
      appear(document.body, '0 0')
      applyShape()
      applyPin(localStorage[placeName()])
      emit('layout')
    }
    /** After the lists left the window of the player, or came back to it. `toPlayer` is which of the two that window then shows. */
    function drawApart(toPlayer) {
      const apart = isApart()
      document.documentElement.classList.toggle('apart', apart)
      ;(apart ? $('place') : $('heading')).after($('grid'))
      $('place').textContent = heading
      if (apart) document.body.classList.add('playing')
      if (apart || !current() && !compact) toPlayer = Boolean(apart)
      show(toPlayer ? 'player' : 'browse')
    }
    /** See `layout` in `app`. */
    function setLayout(name) {
      if (name === 'side') return isBeside('library') ? raiseBeside('library') : openBrowse()
      if (!['window', 'compact', 'bar', 'full'].includes(name) || name === form) return
      if (['compact', 'bar'].includes(name)) {
        if (!current()) return toast('Choose a song first. These layouts only show the player.')
        if (!isApart()) show('player')
      }
      if (name === 'full') closeBeside('library')
      setForm(name)
    }
    /** Settings for which monitor to use. Only there with more than one. */
    const screensGroup = foldable('Monitors')
    screensGroup.hidden = true
    /** `all` has the number, width and height of each monitor, and whether it is the main one. */
    function drawScreens(all) {
      const note = Object.assign(document.createElement('p'), { textContent: 'For the mini-player, Windows has to show the taskbar on that monitor too.' })
      const rows = Object.entries({ trayScreen: 'Window and compact player', trayStripScreen: 'Mini-player' }).map(([name, label]) => {
        const input = document.createElement('select'), main = all.find(([, , , isMain]) => isMain)?.[0]
        const saved = localStorage[name] === String(main) ? '0' : localStorage[name] ?? '0'
        input.append(new Option('Main monitor', 0), ...all.filter(([, , , isMain]) => !isMain).map(([number, width, height]) => new Option(`Monitor ${number}, ${width} \u00d7 ${height}`, number)))
        if (![...input.options].some(({ value }) => value === saved)) input.append(new Option(`Monitor ${saved}, not connected`, saved))
        Object.assign(input, { name, value: saved, ariaLabel: `Monitor for: ${label}` })
        input.onchange = () => {
          localStorage[name] = input.value
          applyOptions()
          if (name !== 'trayScreen') return
          delete localStorage.trayPlace // a detached one goes there as well
          delete localStorage.trayCompactPlace
          applyPin()
        }
        return line(label, input)
      })
      screensGroup.replaceChildren(screensGroup.firstChild, ...rows, note)
      screensGroup.hidden = all.length < 2
      groupBar?.refresh()
    }
    $('compact').onclick = () => {
      if (form === 'full') return setForm(formBefore)
      if (compact) return setCompact(false)
      if (current()) setLayout('compact')
      else openLayouts($('compact'))
    }
    $('shape').onclick = () => {
      const names = OPTIONS.trayCompactShape[2]
      openMenu($('shape'), names.map((name, i) => [name, () => setShape(i)]), ['wide', 'tile', 'circle', 'cd', 'vinyl'].map(name => ICONS[name]), option('trayCompactShape'))
    }
    function setShape(i) {
      if (i === option('trayCompactShape')) return
      localStorage.trayCompactShape = i
      hideTip()
      hideAt()
      appear(document.body, '0 0')
      applyShape()
      applyPin(localStorage[placeName()])
    }
    /** The edges of the compact player that the mouse is on, to change its size there: the sum of 1 left, 2 right, 4 top and 8 bottom. */
    function edgesAt({ clientX: x, clientY: y, target, pointerType }) {
      const width = innerWidth, height = innerHeight
      if (!compact || isBar() || ad || pointerType !== 'mouse' || target.ownerDocument !== document || target.closest?.('button, input, #ring, #ask, #sound, #menu')) return 0
      if (shape() === 2) {
        const right = (x - width / 2) / (width / 2), down = (y - height / 2) / (height / 2), far = Math.hypot(right, down)
        return far < .95 || far > 1.02 ? 0 : (right < -.4 && 1) + (right > .4 && 2) + (down < -.4 && 4) + (down > .4 && 8)
      }
      const sides = reach => [(x < reach && 1) + (width - x < reach && 2), (y < reach && 4) + (height - y < reach && 8)], [across, down] = sides(22)
      if (across && down) return across + down // a corner, which is further inside because it is round
      const [beside, above] = sides(6)
      return beside + above
    }
    addEventListener('pointermove', event => {
      const edges = event.buttons ? 0 : edgesAt(event), { dataset } = document.documentElement
      if (edges) dataset.edges = edges
      else delete dataset.edges
    }, { passive: true })
    document.documentElement.onpointerdown = event => { // not the body, which ends at its round corners
      if (form === 'full') return
      const edges = event.button === 0 && !document.querySelector(':popover-open') && edgesAt(event)
      if (edges) return tellApp('resize', edges)
      const handle = event.target.closest(compact ? 'body' : 'header')
      if (event.button === 0 && handle && !event.target.closest('button, input, #ring, #ask, #sound') &&
        !document.querySelector(':popover-open')) {
        adDragged = ad && compact
        if (isBar()) stretchBar(event)
        if (compact && !isBar() && !$('visual').hidden) dragSoon(event)
        else tellApp('drag', Number(calm.matches))
      } // a click outside a menu only closes it
    }
    /** Moves the window as soon as the mouse moves. Until then it may be held, which shows the styles of the visualizer. */
    function dragSoon({ clientX, clientY }) {
      const done = new AbortController(), { signal } = done
      addEventListener('pointermove', event => {
        if (event.buttons && Math.hypot(event.clientX - clientX, event.clientY - clientY) < 7) return // further than onHold() allows
        done.abort()
        if (event.buttons && !document.querySelector(':popover-open')) tellApp('drag', Number(calm.matches))
      }, { signal })
      for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, () => done.abort(), { signal })
    }
    applyPin(localStorage.trayPlace)
    drawShape()
    report()
    $('repeat').onclick = () => {
      if (isGuest()) return hostOnly()
      repeat = { off: 'all', all: 'one', one: 'off' }[repeat]
      press('repeat', repeat !== 'off')
      $('repeat').classList.toggle('one', repeat === 'one')
      $('repeat').title = { off: 'Repeat', all: 'Repeating all', one: 'Repeating this song' }[repeat]
      $('repeat').setAttribute('aria-label', $('repeat').title)
      queueChanged()
    }
    $('queue').onclick = () => {
      viewing = queueView = {}
      show('browse', 'Queue')
      backTo(() => show('player'))
      const change = Object.assign(textButton('Queue options', () => queueMenu(change)), { title: 'Clear, remix, shuffle or reverse the queue' })
      change.insertAdjacentHTML('beforeend', ICONS.ahead)
      change.className = 'unfold'
      $('tabs').append(change)
      $('list').replaceChildren()
      drawQueue()
      sorting = (track, before) => {
        if (!queue.includes(track) || before && !queue.includes(before)) return drawQueue() // it changed in the meantime
        tellHost('move', { key: track.key, after: before?.key })
        moveSong(track, before)
      }
    }
    /** What can be done with the whole queue. A guest asks the host for it. */
    function queueMenu(anchor) {
      if (!current()) return toast('The queue is empty')
      const ask = (what, action, done) => () => {
        if (isGuest() && !room.songs?.length) return toast(`${room.partner.name} doesn't share the queue`)
        started++
        if (!tellHost(what)) action()
        if (done) toast(...done)
      }
      const songs = queue.length > 1
      openMenu(anchor, [
        ['Remix: add songs like these', ask('remix', remix, isGuest() ? ['Finding songs\u2026'] : undefined), freshButton(app)],
        ...songs ? [['Shuffle the songs', ask('mixup', mixUp, ['The songs are in another order now'])], ['Reverse the order', ask('reverse', reverse, ['The songs go from the last to the first now'])],
          ['Clear the queue', ask('clear', clearQueue, ['The queue is empty but for this song', 9000, ['Undo', () => { if (!tellHost('restore')) restoreQueue() }]])]] : [],
      ])
    }
    let queueView = null // what `viewing` is while the queue is on screen
    function drawQueue() {
      const box = $('list')
      if (viewing !== queueView || box.classList.contains('dragging')) return
      // Rows that stay are left alone, or they would lose the focus, a click or their menu.
      const rows = new Map([...box.children].map(item => [item.track, item])), left = new Set(queue)
      for (const [track, item] of rows) if (!left.has(track)) item.remove()
      let here = box.firstElementChild
      for (const track of queue) {
        if (here?.track === track) here = here.nextElementSibling
        else box.insertBefore(rows.get(track) ?? queueRow(track), here)
      }
    }
    function queueRow(track) {
      const cross = textButton('\u00d7', () => {
        const beside = item.nextElementSibling ?? item.previousElementSibling
        item.remove()
        beside?.querySelector('.row[aria-current=true], .drop').focus() // the current song has no cross
        if (track !== current()) tellHost('drop', track.key)
        drop(track)
        drawQueue()
      }, 'add drop')
      cross.title = 'Remove from the queue'
      cross.setAttribute('aria-label', `Remove ${track.title} from the queue`)
      const item = songItem(track, () => {
        started++
        if (queue.includes(track) && !(room?.songs?.length ? tellHost('jump', track.key) : tellHost('play', track))) play(queue.indexOf(track))
        show('player')
      }, cross)
      item.firstChild.entry = track
      markCurrent(item.firstChild)
      return item
    }

    // ---------- menus and questions ----------

    /** `entries` are pairs of a label and what it does, and maybe a small button beside it. */
    /** With `icons`, one for each entry, they are side by side in the middle, and `now` is the pressed one. */
    function openMenu(anchor, entries, icons, now) {
      const menu = $('menu'), box = anchor.getBoundingClientRect()
      if (!entries.length) return
      menu.replaceChildren(...entries.map(([label, action, side], i) => {
        const entry = textButton(label, () => { menu.hidePopover(); action() })
        if (icons) Object.assign(entry, { innerHTML: icons[i], title: label, ariaLabel: label, ariaPressed: i === now })
        if (!side) return entry
        const both = make('div', '', 'both')
        both.append(entry, side)
        return both
      }))
      menu.classList.toggle('icons', Boolean(icons))
      menu.showPopover()
      menu.scrollTop = 0
      if (isBar()) placeIn(menu, box)
      else menu.style.left = `${icons ? (innerWidth - menu.offsetWidth) / 2 : Math.max(12, Math.min(box.right, innerWidth - 12) - menu.offsetWidth)}px`
      if (!isBar()) menu.style.top = `${Math.max(12, Math.min(box.bottom + 4, innerHeight - 12 - menu.offsetHeight))}px`
      menu.querySelectorAll('button')[now ?? 0].focus()
    }
    /** `remove` is the entry that takes the song out of the list it is in, if it can. `isPlayer`: it is the menu of the song that plays. */
    function songMenu(anchor, track, remove, isPlayer) {
      if (isStation(track)) return stationMenu(anchor, track, remove, isPlayer)
      const entries = [], isKnown = !/:/.test(track.id), isQueued = !isPlayer && viewing === queueView && queue.includes(track) // YouTube Music knows nothing about other files
      isPlayer ||= isQueued && track === current()
      if (isPlayer && compact && !shape() && duration && option('traySkips')) entries.push(['10 seconds back', () => skip(-10)], ['10 seconds ahead', () => skip(10)])
      if (!isPlayer) entries.push(['Play next', () => isQueued ? moveNext(track) : add(track, me, true)])
      if (!isPlayer && !isQueued) entries.push(['Add to queue', () => add(track)])
      if (isKnown) entries.push(['Start radio', () => startRadio(track), freshButton(app)], ['Related music', () => openRelated(track)])
      if (isKnown && loginKey()) entries.push(['Add to playlist\u2026', () => choosePlaylist(anchor, track)])
      if (isKnown && friends.length) entries.push([friends.length === 1 ? `Add to a playlist for ${friends[0].name}` : 'Add to a playlist for a friend\u2026', () => pickFriend(anchor, friend => addForFriend(friend, track))])
      for (const extra of MORE.song) entries.push(...extra(app, track, isPlayer))
      if (remove) entries.push(remove)
      if (isKnown) entries.push(['Go to artist', () => goTo(track, false, anchor)])
      if (isKnown && (!track.links?.length || track.links.some(isAlbum))) entries.push(['Go to album', () => goTo(track, true, anchor)])
      if (isPlayer && room?.partner) entries.push(['Send a reaction\u2026', () => app.social.react(anchor)])
      if (isPlayer) entries.push(timerEntry(anchor))
      openMenu(anchor, entries)
    }
    const timerEntry = anchor => ['Sleep timer\u2026', () => app.openTimer(anchor)]
    function addForFriend(friend, track) {
      const isNew = addFor(friend, [track]), { songs } = draftFor(friend)
      if (isNew || songs.length < MOST_SONGS) toast(isNew ? `Added for ${friend.name}. Send it from Social, Friends` : `"${track.title}" is already in the playlist for ${friend.name}`)
    }
    /** Lets the user choose a playlist for a song, with whatever there is without an account. */
    function addSomewhere(anchor, track) {
      if (loginKey()) choosePlaylist(anchor, track)
      else if (friends.length) pickFriend(anchor, friend => addForFriend(friend, track))
      else toast('Sign in to add songs to your playlists')
    }
    /** Puts a song of the queue right after the one that plays. */
    function moveNext(track) {
      if (!queue.includes(track)) return
      tellHost('move', { key: track.key, after: current().key })
      moveSong(track, current())
      toast(`"${track.title}" plays next`)
    }
    /** Returns whether the user agreed or, when it asks for a text that starts as `value`, that text. */
    function ask(question, yes, value, no = 'Cancel') {
      const asksText = value !== undefined
      $('question').textContent = question
      $('yes').textContent = yes
      $('no').textContent = no
      Object.assign($('answer'), { hidden: !asksText, required: asksText, value: value ?? '' })
      $('ask').returnValue = ''
      $('ask').showModal()
      $('answer').select()
      return new Promise(answered => {
        $('ask').onclose = () => {
          if ($('ask').open) return // for an earlier question: while the panel is closed, this event waits until it opens
          answered($('ask').returnValue === 'yes' && (!asksText || $('answer').value.trim()))
        }
      })
    }
    $('no').onclick = () => $('ask').close()
    /** Runs `work` and returns whether it went well. Says so if not. */
    async function attempt(work) {
      try {
        await work()
        return true
      } catch (error) {
        toast(error.message)
        return false
      }
    }

    // ---------- listening together ----------
    // Whoever made the code is the host: the queue is theirs, and the guest's player follows. What the guest presses
    // is sent to the host, who does it for both.

    let room // the connection, with: host (this side made the code), code, partner, and for a guest the last state and the host's songs
    const me = localStorage.trayMe ??= hex(random(8)) // the same after a restart, so the place in the room is kept
    /** Whether both hear the same music now: each side decides for itself whether it joins. While the other side can't be reached, each goes on alone. */
    const isTogether = () => Boolean(room?.partner && room.music && room.partner.music && !room.lostAt)
    const isGuest = () => isTogether() && !room.host
    /** Returns whether this side is a guest, and the host does it. */
    function tellHost(what, value) {
      if (!isGuest()) return false
      const mine = room, asked = steady()
      mine.send({ from: me, type: 'do', what, value })
      // This always gets an answer, so silence means that the host is gone. A short break in the network may cost one or two.
      const check = tries => {
        if (room !== mine || !mine.partner || mine.lostAt || mine.seen >= asked) return
        if (!tries) return lose()
        askTime()
        setTimeout(check, 5000, tries - 1)
      }
      setTimeout(check, 3000, 2) // the answer to the command itself is usually enough
      return true
    }
    /** A clock that doesn't jump when the time of the PC is corrected, for the times that both sides compare. */
    const steady = () => performance.timeOrigin + performance.now()
    function askTime() {
      room.askedAt ??= steady() // until anything comes from the other side
      room.send({ from: me, type: 'ping', sent: steady() })
    }
    /** A guest's player was paused or started by something else than this panel, like the keyboard's media keys. */
    function pressedElsewhere(now) {
      const last = isGuest() && room.last
      if (!last?.track || ad || Date.now() < holdUntil || Date.now() - room.ordered < 1000) return
      const paused = now === 2 && state === 1 && last.playing && !ranOut && (isStation(current()) || time < duration - 2)
      const resumed = (now === 1 || now === 3) && state === 2 && !last.playing
      if (!paused && !resumed) return
      Object.assign(last, { playing: !paused, running: false, at: time })
      room.settled = Date.now() + 3000 // until the host's answer
      tellHost('toggle', !paused)
    }

    const keys = new WeakMap()
    let lastKey = 0
    /** A number for this entry of the queue, because the same song can be in it twice. */
    function keyOf(track) {
      if (!keys.has(track)) keys.set(track, ++lastKey)
      return keys.get(track)
    }
    /** What the other PC needs of these songs. */
    // shortcut: only as many as fit in one message of a relay, so of a long queue the other side sees the next 80 or so.
    function forRoom(tracks) {
      let bytes = 40000
      const songs = tracks.slice(0, 100).map(track => {
        const { id, title, artist, length, thumb, by } = track
        return { id, title, artist, length, thumb: isStation(track) ? undefined : thumb, by, key: keyOf(track) }
      })
      return songs.filter(song => (bytes -= utf8(JSON.stringify(song)).length) > 0)
    }
    let queueSoon
    /** Sends the host's queue if it changed. */
    function shareQueue() {
      clearTimeout(queueSoon)
      const send = () => {
        if (!room?.host || !isTogether()) return
        const start = Math.max(0, at - 20), songs = option('trayShare') ? forRoom(queue.slice(start)) : null, text = JSON.stringify(songs)
        if (text === room.sentQueue) return
        room.sentQueue = text
        room.send({ from: me, type: 'queue', number: ++room.number, songs })
      }
      // Once for several changes in a row. Timers are slow while the panel is closed.
      if (document.hidden) send()
      else queueSoon = setTimeout(send, 300)
    }
    /** A guest gets the host's queue, or nothing if the host doesn't share it. */
    function takeQueue({ number, songs }) {
      if (number <= room.number) return // overtaken on the way
      room.number = number
      // The same objects for the songs that were there, so that the list on screen isn't drawn again for nothing.
      room.songs = songs?.map(roomTrack).filter(Boolean).map(song => queue.find(old => old.key === song.key && old.id === song.id) ?? song)
      if (room.last?.track && room.last.track.id === current()?.id) followQueue(room.last.track)
      drawRoom()
    }
    /** Gives a guest the queue that the host's song is in. */
    function followQueue(track, isBack) {
      const place = room.songs?.findIndex(song => song.key === track.key && song.id === track.id) ?? -1
      back = isBack
      queue = place < 0 ? [track] : [...room.songs]
      list = [...queue]
      at = Math.max(0, place)
      last = current()
      more = undefined
      from = `With ${room.partner.name}`
      drawTrack()
      queueChanged()
    }

    let stateSoon
    /** Tells a guest where the music is. */
    function share() {
      songChanged()
      clearTimeout(stateSoon)
      // Once for the many short steps into a new song. Timers are slow while the panel is closed.
      if (document.hidden) shareState()
      else stateSoon = setTimeout(shareState, 80)
    }
    function shareState() {
      if (!room?.host || !isTogether()) return
      const { id, title, artist, length, thumb, by } = current() ?? {}
      const running = state === 1 && !ad
      const now = Date.now(), at = time + (running ? (now - timeAt) / 1000 : 0)
      keepRoom()
      room.send({ from: me, type: 'state', track: id && { id, title, artist, length, thumb: isStation(current()) ? undefined : thumb, by, key: keyOf(current()) }, back, number: room.number, playing: !ranOut && !ad && state !== 2 && state !== 0, running, at, now: steady() })
    }

    /** Brings a guest's player to where the host's is. */
    function keepUp() {
      const last = isGuest() && room.last
      if (!last || ad || !current() || last.track?.id !== current().id || state === -1 || state === 3 || state === 5) return
      const wanted = last.at + (last.running ? (steady() + room.clock.ahead - last.now) / 1000 : 0)
      if (state === 0 && wanted > duration - 2) return // the next song is about to come
      if (last.playing !== isPlaying()) {
        room.ordered = Date.now()
        if (isStation(current())) last.playing ? ranOut || resumeLive() : pauseLive() // not again and again if it can't be heard here
        else if (!ranOut || !isFile(current())) player(last.playing ? 'playVideo' : 'pauseVideo')
      }
      if (isStation(current())) return // both hear what is on air now
      if (Date.now() < room.settled || Date.now() < holdUntil || room.clock.took === Infinity) return
      const mine = time + (state === 1 ? (Date.now() - timeAt) / 1000 : 0)
      if (Math.abs(wanted - mine) < 0.5) return
      time = wanted
      timeAt = Date.now()
      player('seekTo', time, true)
      holdUntil = Date.now() + 700
      // Each jump can be heard: a slow connection must not cause one after the other.
      room.settled = Date.now() + room.patience
      room.patience *= 2
    }
    function follow(message) {
      if (message.now <= room.last?.now) return // overtaken on the way
      const old = room.last, { track } = message
      room.last = message
      if (!track) {
        if (isPlaying()) isStation(current()) ? pauseLive() : player('pauseVideo')
        return
      }
      const expected = old && old.at + (old.running ? (message.now - old.now) / 1000 : 0)
      if (message.at < 5 && expected > HEARD) startOver()
      // The host jumped within the song: go there at once.
      if (old && Math.abs(message.at - expected) > 1) {
        room.patience = 4000
        room.settled = 0
        room.isStarting = true
      }
      if (!message.playing || old?.track?.id !== track.id) room.isStarting = true
      if (message.running && room.isStarting) { // it had to load there first, and the sound starts only now. Later stops are from a slow connection
        room.settled = 0
        room.isStarting = false
      }
      if (track.id !== current()?.id) {
        room.patience = 4000
        room.settled = 0
        followQueue(track, message.back === true)
        play(at, message.at)
      } else if (!old?.track || track.key !== current().key) followQueue(track)
      if (message.number > room.number) askQueue()
      if (message.playing && !old?.playing) ranOut = false // the host started it again, or this side came back, so try again too
      keepUp()
    }

    /** The queue usually comes right after the song. If it doesn't, it got lost. */
    function askQueue() {
      const mine = room
      mine.asking ??= setTimeout(() => {
        mine.asking = undefined
        if (room === mine && mine.last?.number > mine.number) tellHost('queue')
      }, 1500)
    }

    const isPerson = id => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id)
    /** Only what a song or a station needs, because it comes from someone else's PC. Nothing if it is neither. */
    function safeTrack(track) {
      if (typeof track?.id !== 'string' || !/^([\w-]{11}|radio:[0-9a-f-]{36})$/.test(track.id)) return // a list would pass the second test
      const short = value => String(value ?? '').slice(0, 300)
      // Where covers and pictures of artists are. Anyone can rent other names below googleusercontent.com, and would see the IP address of who loads a picture there.
      const thumb = typeof track.thumb === 'string' && /^https:\/\/((lh|yt)\d+\.(googleusercontent|ggpht)|i\d*\.ytimg)\.com\//.test(track.thumb) ? short(track.thumb) : undefined
      return { id: track.id, title: short(track.title), artist: short(track.artist), length: short(track.length), thumb, like: 'INDIFFERENT', key: Number(track.key), by: isPerson(track.by) ? track.by : undefined }
    }
    /** In a room there can also be files of the other person. */
    const roomTrack = track => typeof track?.id === 'string' && FILE_ID.test(track.id) ? { ...safeTrack({ ...track, id: '0'.repeat(11) }), id: track.id, thumb: track.id } : safeTrack(track)
    /** The guest skips the song with this key. Not if another one plays by now, because both pressed at the same moment or it ended, unless the guest's own clicks led there. */
    function skipFor(key, action) {
      const now = keyOf(current()), led = room.skipped?.at(-1) === now ? room.skipped : [now]
      if (Number.isFinite(key) && !led.includes(key)) return
      action()
      room.skipped = [...led, keyOf(current())].slice(-50)
    }
    const COMMANDS = {
      next: key => { if (current()) skipFor(key, next) },
      previous: key => { if (current()) skipFor(key, previous) },
      toggle: wanted => { if (wanted !== isPlaying()) toggle() },
      seek: value => {
        if (!duration) return
        time = Math.min(duration, Math.max(0, Number(value) || 0))
        seek()
      },
      play: value => {
        const track = roomTrack(value)
        if (!track) return
        track.by = room.partner?.id
        if (!current()) return playFrom([track], 0, 'Queue')
        queue.splice(at + 1, 0, track)
        play(at + 1)
      },
      add: value => { if (roomTrack(value)) add(roomTrack(value), room.partner?.id) },
      more: value => {
        const tracks = Array.isArray(value) ? value.slice(0, 100).map(roomTrack).filter(Boolean) : []
        if (!tracks.length) return
        addAll(tracks, room.partner?.id)
        toast(`${room.partner.name} added ${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'} to the queue`)
      },
      soon: value => { if (roomTrack(value)) add(roomTrack(value), room.partner?.id, true) },
      // Only for a queue that the other person sees.
      clear: () => { if (option('trayShare') && clearQueue()) toast(`${room.partner.name} cleared the queue`, 9000, ['Undo', restoreQueue]) },
      restore: () => { if (option('trayShare')) restoreQueue() },
      mixup: () => { if (option('trayShare') && current()) mixUp() },
      reverse: () => { if (option('trayShare') && current()) reverse() },
      remix: () => { if (option('trayShare') && current()) remix() },
      radio: async value => {
        const track = safeTrack(value), before = list
        if (!track) return
        await startRadio(track, true, value.anyway === true)
        if (list !== before && room?.partner) toast(`${room.partner.name} started a radio with "${track.title}"`)
      },
      all: value => {
        const tracks = Array.isArray(value) ? value.slice(0, 100).map(roomTrack).filter(Boolean) : []
        if (!tracks.length) return
        playAll(tracks.map(track => ({ ...track, by: room.partner?.id })), 'Queue')
        toast(`${room.partner.name} started a new queue with ${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}`)
      },
      // These name entries of the shared queue by their keys.
      jump: key => { if (entry(key)) play(queue.indexOf(entry(key))) },
      drop: key => drop(entry(key)),
      move: value => {
        const track = entry(value?.key), before = entry(value?.after)
        if (track && track !== before && (before || value.after === undefined)) moveSong(track, before)
      },
      queue: () => {
        if (steady() - room.resentAt < 1000) return // the guest asks again if it got lost
        room.resentAt = steady()
        resendQueue()
      },
    }
    function resendQueue() {
      room.sentQueue = undefined
      shareQueue()
    }
    const entry = key => queue.find(track => keyOf(track) === key)

    function onRoomMessage(message) {
      const { from: sender, type } = message ?? {}
      if (!room || !isPerson(sender) || sender === me || (message.to && message.to !== me)) return
      const isPartner = room.partner?.id === sender
      if (isPartner) {
        room.seen = steady()
        room.askedAt = undefined
        if (room.lostAt && type !== 'bye') meetAgain()
      }
      const name = app.nameOfPerson({ id: sender, name: String(message.name ?? '').slice(0, 60) || 'Guest' }), about = { id: sender, name, music: message.music !== false, color: safeColor(message.color) }
      if (room.host && type === 'hello') {
        const answer = { from: me, to: sender }
        if (message.version !== VERSION) return room.send({ ...answer, type: 'refused', why: `The other person has version ${VERSION} of the app. Both need the same one.` })
        if (room.partner && !isPartner) return room.send({ ...answer, type: 'refused', why: 'Two people are already listening with this code.' })
        if (!isPartner) toast(room.music && about.music ? `${name} is listening with you` : `${name} is in the room with you. Each hears their own music.`)
        if (isPartner && about.music === room.partner.music && steady() - room.welcomedAt < 2000) return // whoever got no answer asks again
        room.welcomedAt = steady()
        room.invited = undefined
        const was = isTogether()
        room.partner = about
        listen()
        room.seen = steady()
        room.send({ ...answer, type: 'welcome', name: room.name, music: room.music, color: app.social.myColor() })
        share()
        resendQueue()
        keepRoom()
        if (!isPartner) app.count('room.joined', 1)
        else if (was !== isTogether()) musicSwitched(was)
      } else if (!room.host && type === 'welcome' && (!room.partner || isPartner)) {
        const was = isTogether()
        room.partner = about
        // The host may have started again, and then counts from the start.
        Object.assign(room, { seen: steady(), number: 0, last: undefined, clock: { took: Infinity, ahead: 0 }, answers: 0, patience: 4000 })
        if (isPartner && was !== isTogether()) musicSwitched(was)
        else if (isTogether()) keepOwn()
        listen()
        askTime()
        keepRoom()
        if (!isPartner) {
          app.count('room.joined', 1)
          toast(isTogether() ? `You are listening with ${name}.${own ? ' Your own queue waits until you leave.' : ''}` : `You are in a room with ${name}. Each hears their own music.`)
        }
      } else if (!room.host && !room.partner && type === 'refused') {
        leaveRoom()
        toast(String(message.why).slice(0, 200))
      } else if (room.host && type === 'befriend') {
        room.send({ from: me, to: sender, type: 'refused', why: 'This code is for listening together. Type it under "Join with a code".' })
      } else if (room.host && !room.partner && type === 'ping') {
        return room.send({ from: me, to: sender, type: 'who' }) // this app was started again, and the other side hasn't noticed
      } else if (!isPartner) return
      else if (type === 'bye') return partnerLeft()
      else if (type === 'who') return room.hello(true)
      else if (type === 'ping') return room.send({ from: me, type: 'pong', sent: message.sent, now: steady() })
      else if (type === 'pong') {
        // How far the host's clock is ahead. The quickest answer tells it best.
        const took = steady() - message.sent
        room.answers++
        room.clock.took++ // an old answer counts for less, because the clocks of two PCs drift apart
        if (took >= 0 && took <= room.clock.took) room.clock = { took, ahead: message.now + took / 2 - steady() }
        return keepUp()
      } else if (room.host && type === 'do' && Object.hasOwn(COMMANDS, message.what)) return void (isTogether() && COMMANDS[message.what](message.value))
      else if (isGuest() && type === 'state' && [message.at, message.now].every(Number.isFinite)) {
        return follow({ ...message, track: roomTrack(message.track) })
      } else if (type === 'part') return void (Object.hasOwn(roomParts, message.part) && roomParts[message.part](message.data, room.partner))
      else if (isGuest() && type === 'queue' && Number.isInteger(message.number) && (message.songs === null || Array.isArray(message.songs))) return takeQueue(message)
      else return
      drawRoom()
    }
    /** Messages of the other files: `hear` gets what the other person's copy sent, which can be anything and has to be checked. */
    const roomParts = {}
    const onRoom = (part, hear) => { roomParts[part] = hear }
    /** Returns whether there is someone to get it. */
    function toRoom(part, data) {
      if (!room?.partner) return false
      room.send({ from: me, type: 'part', part, data })
      return true
    }
    const friendParted = {}
    const onFriend = (part, hear) => { friendParted[part] = hear }
    const toFriend = (friend, part, data) => tell(friend, { type: 'part', part, data })
    function partnerLeft(why = `${room.partner.name} left`, quiet) {
      const more = room.host ? '' : ownWords()
      toast(why + more)
      if (!quiet) chime(LEFT)
      if (room.host) {
        room.partner = room.lostAt = room.askedAt = undefined
        listen()
      } else leaveRoom()
      drawRoom()
    }

    // Each side switches the music of the room on and off for itself. A guest's own queue waits while both hear the same.
    let own // the guest's queue from before, or null if there was none
    let visitor // the host's song that giveBack() put into it, to play to its end
    function keepOwn() {
      if (own !== undefined || room.host) return
      const songs = queue.filter(track => track !== visitor), isVisitor = current() && current() === visitor
      const track = isVisitor ? goesOn?.track ?? queue[at + 1] ?? queue[at - 1] : current()
      own = track ? { queue: songs, list, last, more, from, handMade, removed, at: songs.indexOf(track), track, time: isVisitor ? goesOn?.time ?? 0 : app.time } : null
      visitor = goesOn = undefined
    }
    /** Whether what plays goes on without the other person. A file on their PC doesn't. */
    const playsAlone = () => isPlaying() && !files?.isFar
    const ownWords = () => !own ? '' : !playsAlone() || own.track.id === current()?.id ? '. Your own queue is back' : isStation(current()) ? '. Your own queue waits behind this station' : '. Your own queue goes on after this song'
    /** A guest gets their own queue back. A song that plays goes on to its end. Without an own one, the songs that both heard stay. */
    function giveBack() {
      const before = own, now = current()
      own = undefined
      if (!before) return
      const plays = now && playsAlone(), isSame = now?.id === before.track.id
      ;({ queue, list, last, more, from, handMade, removed, at } = before)
      cleared = undefined
      if (isSame) queue = queue.with(at, Object.assign(now, { key: undefined, by: before.track.by, added: before.track.added }))
      else if (plays) {
        queue = queue.toSpliced(at, 0, visitor = now)
        goesOn = { track: before.track, time: before.time }
      } else {
        untune()
        files?.stop()
        player('stopVideo')
        before.track.added = false
        standBy(before.time)
      }
      if (isSame) list = list.map(track => track === before.track ? now : track)
      drawTrack()
      drawProgress()
      queueChanged()
    }
    /** The current song waits at this place, paused. toggle() loads it. */
    function standBy(seconds) {
      isElsewhere = true
      time = seconds
      duration = secondsIn(current().length) || 0
      state = 2
      ranOut = false
      sendCover(current())
    }
    /** What to do after either side switched the music on or off. `was`: whether both heard the same before. */
    function musicSwitched(was, isMine) {
      const { name } = room.partner, isNow = isTogether()
      if (room.lostAt) { // the other side hears about it once it is there again
        const more = room.music || room.host ? '' : ownWords()
        if (more) giveBack()
        toast(room.music ? `You hear the same again as soon as you are connected with ${name}` : `You hear your own music${more}`, 7000)
        keepRoom()
        return drawRoom()
      }
      if (was && !isNow) {
        const more = room.host ? '' : ownWords()
        if (!room.host) {
          room.last = room.songs = undefined
          if (more) giveBack()
          else own = undefined
        }
        toast(isMine ? `Each of you hears their own music now${more}` : `${name} listens to their own music now${more}`, 7000, more && goesOn ? ['Now', () => next()] : undefined)
      } else if (!was && isNow) {
        if (room.host) {
          share()
          resendQueue()
        } else {
          keepOwn()
          room.hello(true) // for the song and the queue
        }
        toast(room.host ? `${name} hears your music now` : `You hear the same music as ${name} now${own ? '. Your own queue waits' : ''}`, 7000, isMine ? undefined : [room.host ? 'Not now' : 'My own', () => setMusic(false)])
      } else if (isMine) toast(room.music ? `${name} listens to their own music for now. You hear the same when they switch it on.` : 'Each of you hears their own music')
      listen()
      keepRoom()
      drawRoom()
    }
    function setMusic(on) {
      if (!room?.partner || room.music === on) return
      const was = isTogether()
      room.music = on
      toRoom('music', on)
      musicSwitched(was, true)
    }

    // A break in the network, a PC that slept or an app that starts again doesn't end a room.
    const GRACE = 180000, BACK_WITHIN = 900000 // how long it waits for a silent partner, and how long one can go back after a restart
    /** Nothing comes from the other person any more. */
    function lose() {
      if (!room?.partner || room.lostAt) return
      listen(false)
      room.lostAt = steady()
      listen()
      room.hello()
      drawRoom()
    }
    /** They are there again. */
    function meetAgain() {
      room.lostAt = undefined
      listen()
      if (room.host) {
        share()
        resendQueue()
      } else {
        if (isTogether()) keepOwn()
        room.settled = 0
        askTime()
      }
      drawRoom()
    }
    function giveUp() {
      const { name } = room.partner
      if (room.host) return partnerLeft(`No answer from ${name}. The room stays open, so they can come back`)
      const before = own
      leaveRoom({ isAlone: true, isKept: true })
      own = before
      toast(`No answer from ${name}. You listen alone now`, 12000, before ? ['My own queue', () => { if (!room) giveBack() }] : undefined)
      chime(LEFT)
    }
    /** What is needed to go back to this room after a restart. */
    function keepRoom() {
      if (!room?.partner) return
      const start = Math.max(0, at - 20), { id, name } = room.partner
      const songs = room.host ? { songs: forRoom(queue.slice(start)), place: at - start, time: Math.round(app.time), playing: isPlaying() } : {}
      try { save('trayRoom', { code: room.code, host: room.host, music: room.music, partner: { id, name }, at: Date.now(), ...songs }) } catch {} // no room left
    }
    function savedRoom() {
      const saved = readSaved('trayRoom'), { partner } = saved ?? {}
      return !room && typeof saved?.code === 'string' && readCode(saved.code) && isPerson(partner?.id) && typeof partner.name === 'string' && Math.abs(Date.now() - saved.at) < BACK_WITHIN ? saved : undefined
    }
    function forgetRoom() {
      delete localStorage.trayRoom
      drawRoom()
    }
    /** Back to the room from before the restart, with the same host and queue. */
    function goBack() {
      const saved = savedRoom(), before = own
      if (!saved) return toast('That room is no longer there')
      enterRoom(saved.host, saved.code)
      own = before
      Object.assign(room, { music: saved.music !== false, expected: saved.partner })
      if (saved.host && !current()) {
        const songs = (Array.isArray(saved.songs) ? saved.songs : []).map(roomTrack), track = songs[saved.place], found = songs.filter(Boolean)
        if (track) {
          queue = found
          list = handMade = [...found]
          from = 'Queue'
          const seconds = Math.max(0, Number(saved.time) || 0)
          if (saved.playing) play(found.indexOf(track), seconds)
          else { // a new player always starts, and can't be told anything before YouTube has answered
            at = found.indexOf(track)
            last = track
            standBy(seconds)
            drawTrack()
            report()
            queueChanged()
          }
        }
      }
      save('trayRoom', { ...saved, at: Date.now() }) // for another restart
      drawRoom()
    }
    addEventListener('pagehide', keepRoom)

    async function enterRoom(host, code) {
      leaveRoom()
      own = undefined
      delete localStorage.trayRoom
      const mine = room = { host, code, music: option('trayMusicTogether') === 1, hello() {}, clock: { took: Infinity, ahead: 0 }, answers: 0, number: 0, patience: 4000, settled: 0, told: 0, send() {}, close() {}, isOnline: () => false }
      drawRoom()
      mine.name = await myName()
      const hello = isSure => {
        // After a restart the guest may not have noticed yet: this asks for a greeting.
        if (room === mine && host && mine.expected && !mine.seen) mine.send({ from: me, type: 'who' })
        if (room === mine && !host && (isSure === true || !mine.partner || mine.lostAt)) mine.send({ from: me, type: 'hello', name: mine.name, version: VERSION, music: mine.music, color: app.social.myColor() })
      }
      const connection = await joinRoom(code, message => { if (room === mine) onRoomMessage(message) }, ready => {
        mine.wasOnline ||= ready
        hello()
        if (room === mine) drawRoom()
      })
      if (room !== mine) return connection.close() // left while it was connecting
      Object.assign(mine, connection, { hello })
      let ticks = 0, tickedAt = steady(), met = 0
      const tick = () => {
        const now = steady(), passed = now - tickedAt
        tickedAt = now
        ticks++
        if (passed > 150000) { // the PC was asleep
          mine.renew()
          lose()
          if (mine.lostAt) mine.lostAt = now
        }
        if (mine.partner && !mine.lostAt) {
          met += Math.min(60000, passed) / 1000
          if (met >= 60) app.count('room.seconds', Math.floor(met))
          met %= met >= 60 ? 1 : Infinity
        }
        const seldom = steady() - mine.told > 25000 // by the clock: this runs once a minute while the panel is closed and silent
        if (seldom) mine.told = steady()
        if (mine.lostAt) {
          if (!mine.isOnline()) mine.lostAt += passed // it is this side that has no way there
          if (now - mine.lostAt > GRACE || now - mine.seen > BACK_WITHIN * 4) return giveUp()
          hello()
          askTime()
        } else if (mine.partner && mine.askedAt && now - mine.askedAt > 14000) lose()
        // Asks for the time a few times at the start, to get a quick answer.
        else if (mine.partner && (!host && (seldom || mine.answers < 5) || now - mine.seen > 28000)) askTime()
        else if (!mine.partner && (seldom || ticks < 60)) hello()
        else if (seldom) share()
        if (seldom) keepRoom()
      }
      mine.timer = setInterval(tick, 5000)
      drawRoom()
    }
    /** `isAlone`: the queue stays as it is now, also for a guest. `isKept`: one can still go back to this room. Returns a promise for when the other side was told. */
    function leaveRoom({ isAlone, isKept } = {}) {
      if (!room) return
      const left = room
      if (!isKept) delete localStorage.trayRoom
      if (isAlone || left.host) own = undefined
      room = undefined
      giveBack()
      listen()
      clearInterval(left.timer)
      const told = left.send({ from: me, type: 'bye' })
      setTimeout(() => left.close(), 2000) // a relay may drop what was sent right before closing
      drawRoom()
      return told
    }

    onRoom('music', on => {
      if (typeof on !== 'boolean' || room.partner.music === on) return
      const was = isTogether()
      room.partner.music = on
      musicSwitched(was)
    })

    const inGroups = code => `${code.slice(0, 5)}-${code.slice(5)}`
    const copyCode = code => navigator.clipboard.writeText(inGroups(code)).then(() => toast('Copied'), () => toast("Couldn't copy the code"))
    let drawnPartner
    function drawRoom() {
      drawLounge()
      press('profile', Boolean(room?.partner))
      if (drawnPartner !== room?.partner?.id) emit('room', drawnPartner = room?.partner?.id)
      emit('together')
      tellApp('together', Number(Boolean(room?.partner))) // for a sign on the mini-player
      drawMe()
      if (!isAtFriends()) return
      if (friendsPart === FOR_YOU) return
      const words = (value, cls = '') => Object.assign(document.createElement('p'), { textContent: value, className: cls })
      const leave = label => textButton(label, () => {
        const more = room?.host ? '' : ownWords()
        leaveRoom()
        if (more) toast(`You left the room${more}`, 7000, goesOn ? ['Now', () => next()] : undefined)
      })
      if (!room) {
        const field = Object.assign(document.createElement('input'), { className: 'field', placeholder: 'XXXXX-XXXXX', maxLength: 20, autocomplete: 'off' })
        field.setAttribute('aria-label', 'Code from the other person')
        const join = () => {
          const code = readCode(field.value)
          if (code) enterRoom(false, code)
          else toast("That doesn't look like a code. It has 10 letters and digits.")
        }
        field.onkeydown = event => { if (event.key === 'Enter') join() }
        const about = words('')
        myName().then(name => { about.textContent = `The other person sees you as "${name}". Songs, playlists, names, titles and pictures are sent encrypted, through public relay servers that can see your IP address, and for friends also when your app is open.` })
        $('list').replaceChildren(
          friendParts(),
          ...[app.social.offer()].filter(Boolean),
          friendsGroup,
          sentGroup,
          group('Listen together with a code', words(`Make a code and send it to the other person. In a room you can hear the same music or radio and the same ambient sounds, each only if you want to, and play games. Both need version ${VERSION} of the app.`), textButton('Create a code', () => enterRoom(true, newCode()), 'strong'), optionRow('trayShare')),
          group('Join with a code', words('Type the code you got.'), field, textButton('Join', join, 'strong')),
          group('Privacy', about),
        )
      } else if (room.partner) {
        const how = !isTogether() ? 'You each have your own queue now.' : room.host ? 'The queue is yours. They can play, pause, skip and add songs too.'
          : room.songs ? 'You share one queue: both of you can change it.' : 'The queue is theirs. You can play, pause, skip and add songs too.'
        $('list').replaceChildren(friendParts(), ...[app.social.offer()].filter(Boolean), group(`In a room with ${partnerName()}`, app.social.ties('page'), words(how), leave('Leave'), room.host ? optionRow('trayShare') : ''), friendsGroup, sentGroup)
      } else {
        const status = !room.isOnline() ? 'Connecting\u2026' : room.host ? `Waiting for ${room.expected?.name ?? 'the other person'}\u2026` : `Looking for ${room.expected?.name ?? 'the other person'}\u2026 If this takes long, check the code, and that the clock is right on both PCs.`
        const copy = textButton('Copy', () => copyCode(room.code))
        $('list').replaceChildren(friendParts(), group('Your code', words(inGroups(room.code), 'code'), ...(room.host ? [copy] : []), words(status), leave('Cancel')), friendsGroup, sentGroup)
      }
      drawFriends()
    }
    let profileTab, friendsPart
    const isAtFriends = () => heading === 'Social' && profileTab === 'Friends'
    /** The page about the user, with a tab for the friends. That one has two parts, and shows new playlists first. */
    function profile(tab = room || news ? 'Friends' : 'You', part = news && !room ? FOR_YOU : 'My friends') {
      viewing = {}
      profileTab = tab
      friendsPart = part
      show('browse', 'Social')
      backTo(() => library())
      $('tabs').append(...chips(['You', 'Friends'], tab, tab => profile(tab)))
      $('tabs').lastChild.classList.toggle('news', news > 0)
      if (tab !== 'Friends') drawProfile()
      else if (part === FOR_YOU) drawGifts()
      else drawRoom()
    }
    $('profile').onclick = () => profile()
    $('radio').onclick = () => {
      $('query').value = ''
      radioView()
    }

    // ---------- friends ----------
    // Each two friends share a secret that only their PCs know. They tell each other through it what they listen to.

    const isSecret = secret => typeof secret === 'string' && /^[0-9a-f]{96}$/.test(secret)
    /** The picture of a friend, as setFace() makes it: a few letters can also be one that fills the memory. */
    function isFace(face) {
      const { id, picture } = face ?? {}
      if (typeof id !== 'string' || typeof picture !== 'string' || !/^[0-9a-f]{8}$/.test(id) || picture.length > 50000 || !/^data:image\/webp;base64,[\w+/=]+$/.test(picture)) return false
      try {
        const { type, moves, width, height } = pictureOf(Uint8Array.from(atob(picture.split(',')[1]), letter => letter.charCodeAt())) ?? {}
        return type === 'image/webp' && !moves && Math.min(width, height) > 0 && Math.max(width, height) <= 512
      } catch { return false }
    }
    // One that is broken would keep the connection to all the others from starting.
    const friends = [readSaved('trayFriends', [])].flat().filter(friend => isPerson(friend?.id) && isSecret(friend.secret) && typeof friend.name === 'string').map(({ face, ...friend }) => isFace(face) ? { ...friend, face } : friend) // each with id, name and secret, and once connected: channel, seen, sent, version, track, playing
    const friendsGroup = group('Friends')
    let friendLine // the connection to all of them
    let newLine // the one that takes over when it is ready, after a friend came or went
    let pairing // while a friend is being added: code, maker (this side made the code), stop, and the maker's secret for the other side
    let asked // the friend who was asked to listen together and hasn't answered yet
    let askedTimer, songSoon, toldSong
    const isOnline = friend => steady() - friend.seen < 200000
    const saveFriends = () => { localStorage.trayFriends = JSON.stringify(friends.map(({ id, name, secret, face, color }) => ({ id, name, secret, face, color }))) }
    /** The user's own picture, for the friends: its id, which is new for each picture, and the picture. */
    const myFace = () => JSON.parse(localStorage.trayFace ?? '{}')
    function setFace(picture) {
      if (picture) localStorage.trayFace = JSON.stringify({ id: hex(random(4)), picture })
      else delete localStorage.trayFace
      tellNow()
      drawFriends()
      drawMe()
    }
    function chooseFace() {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' })
      input.onchange = async () => {
        try {
          // Small, because it goes through the relays: the middle of it, about 5 kB.
          const image = await createImageBitmap(input.files[0]), side = Math.min(image.width, image.height), canvas = new OffscreenCanvas(128, 128), pen = canvas.getContext('2d')
          pen.imageSmoothingQuality = 'high'
          pen.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 128, 128)
          const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality: .8 })).arrayBuffer())
          setFace(`data:image/webp;base64,${btoa(String.fromCharCode(...bytes))}`)
        } catch {
          toast("This file can't be used as a picture.")
        }
      }
      input.click()
    }
    function faceRow() {
      const { picture } = myFace(), choose = textButton(picture ? 'Change\u2026' : 'Choose\u2026', chooseFace)
      choose.setAttribute('aria-label', `${choose.textContent} Your picture for friends`)
      return line('Your picture', fields(...(picture ? [Object.assign(new Image(), { className: 'face', src: picture, alt: '' }), textButton('Remove', () => setFace())] : []), choose))
    }
    const tell = (friend, message) => friendLine?.send({ from: me, sent: Date.now(), ...message }, friend.channel)

    /** `hello` asks for an answer of the same kind. */
    function tellNow(to = friends, hello = false) {
      const { id, title, length, thumb } = option('trayShow') && !isFile(current()) && current() || {}, artist = under(current())
      const more = { color: app.social.myColor(), ...option('trayShow') && app.social.life() } // the ambient sounds and the game
      for (const friend of to) if (friend.channel) tell(friend, { type: 'now', ...more, hello, version: VERSION, face: myFace().id, medals: app.badges.wears(), track: id && { id, title, artist, length, thumb: isStation(current()) ? undefined : thumb }, playing: Boolean(id) && isPlaying() })
    }
    on('badges', () => {
      drawMe()
      drawFriends()
    })
    /** Tells the friends, once for several changes in a row, like the short gap between two songs. */
    function songChanged() {
      drawLounge()
      clearTimeout(songSoon)
      if (friends.length) songSoon = setTimeout(() => {
        const song = option('trayShow') ? `${current()?.id} ${current()?.now} ${isPlaying()} ${JSON.stringify(app.social.life())}` : ''
        if (song === toldSong) return
        toldSong = song
        tellNow()
      }, 1500)
    }
    let friendCalls = 0
    /** Connects to the friends, again after someone came or went. */
    async function callFriends() {
      const call = ++friendCalls
      if (newLine !== friendLine) newLine?.close()
      newLine = undefined
      if (!friends.length) {
        friendLine?.close()
        friendLine = undefined
        return
      }
      for (const friend of friends) friend.channel ??= await channelOf(unhex(friend.secret))
      let soon
      const connection = await connectTo(friends.map(friend => friend.channel), onFriendMessage, ready => {
        if (!ready || call !== friendCalls) return
        if (friendLine !== connection) friendLine?.close()
        friendLine = connection
        clearTimeout(soon) // all relays become ready at about the same time
        soon = setTimeout(() => { if (call === friendCalls) tellNow(friends, true) }, 1000)
      })
      if (call !== friendCalls) return connection.close()
      newLine = connection
      friendLine ??= connection
    }
    setInterval(() => {
      if (friends.length) tellNow()
      drawFriends() // someone may have gone
    }, 60000)

    function onFriendMessage(message, channel) {
      const words = (value, most) => typeof value === 'string' ? value.slice(0, most) : ''
      const friend = friends.find(friend => friend.channel === channel)
      // Old ones too: a relay could keep a message and send it again later.
      if (!friend || message?.from !== friend.id || !(Math.abs(Date.now() - message.sent) < 600000)) return
      friend.seen = steady()
      if (message.type === 'now' && !(message.sent < friend.sent)) {
        Object.assign(friend, { sent: message.sent, version: String(message.version).slice(0, 20), track: safeTrack(message.track), playing: message.playing === true, ambient: words(message.ambient, 60), game: words(message.game, 30), medals: app.badges.readWears(message.medals) })
        const color = safeColor(message.color)
        if (color && color !== friend.color) {
          friend.color = color
          saveFriends()
          emit('figure')
        }
        if (message.hello === true) tellNow([friend])
        deliver(friend, message.hello === true)
        if (friend.face && !message.face) {
          delete friend.face
          saveFriends()
        } else if (message.face && message.face !== friend.face?.id) tell(friend, { type: 'look' })
      } else if (message.type === 'look') tell(friend, { type: 'face', ...myFace() })
      else if (message.type === 'face') {
        const { id, picture } = message
        if (!isFace({ id, picture })) return
        friend.face = { id, picture }
        saveFriends()
      } else if (message.type === 'list') onList(friend, message)
      else if (message.type === 'part') return void (Object.hasOwn(friendParted, message.part) && friendParted[message.part](friend, message.data))
      else if (message.type === 'got') arrived(friend, message.id)
      else if (message.type === 'ask') askedBy(friend)
      else if (message.type === 'gone') {
        if (friend === asked) stopAsking()
        friends.splice(friends.indexOf(friend), 1)
        saveFriends()
        callFriends()
      } else if (friend === asked && ['yes', 'no'].includes(message.type)) {
        stopAsking()
        const code = message.type === 'yes' && readCode(String(message.code))
        if (!code) toast(message.busy ? `${friend.name} is already listening with someone` : `${friend.name} can't listen together right now`)
        else if (!room?.partner) enterRoom(false, code)
      }
      drawFriends()
    }

    function askFriend(friend) {
      if (friend.version !== VERSION) return toast(`${friend.name} has version ${friend.version} of the app, and you have ${VERSION}. Both need the same one.`)
      stopAsking()
      asked = friend
      tell(friend, { type: 'ask' })
      toast(`Asked ${friend.name}. Waiting for the answer\u2026`)
      drawLounge()
      askedTimer = setTimeout(() => {
        stopAsking()
        toast(`No answer from ${friend.name}`)
      }, 130000)
    }
    function stopAsking() {
      clearTimeout(askedTimer)
      asked = undefined
      drawLounge()
    }
    let peeked = false // the app opened the panel for a question, and not the user
    /** Says yes to a friend, who then comes into this side's room. */
    function accept(friend) {
      stopAsking()
      if (!room?.host) {
        enterRoom(true, newCode())
        room.forFriends = true
      }
      const mine = room
      mine.invited = friend
      clearTimeout(mine.waiting)
      mine.waiting = setTimeout(() => { // they may have asked someone else, or quit
        if (room !== mine || mine.invited !== friend) return
        mine.invited = undefined
        if (mine.forFriends) leaveRoom()
        toast(`${friend.name} didn't join`)
      }, 120000)
      tell(friend, { type: 'yes', code: mine.code })
    }
    /** A friend wants to listen together. */
    async function askedBy(friend) {
      const isBusy = () => Boolean(room?.partner || (room?.invited && room.invited !== friend))
      if (room?.partner?.id === friend.id) partnerLeft(undefined, true) // their app was started again, and the question has its own sound
      if (isBusy()) return tell(friend, { type: 'no', busy: true })
      if (friend === asked) { // both asked at the same time: one of them makes the room
        // The other asks once more, in case its question got lost.
        if (me > friend.id) return void setTimeout(() => { if (asked === friend) tell(friend, { type: 'ask' }) }, 5000)
        return accept(friend)
      }
      if (steady() < friend.quiet) return tell(friend, { type: 'no' })
      const { hidden } = document
      friend.until = Date.now() + 120000 // also when they ask again
      tellApp('peek')
      if (friend.asking) return
      friend.asking = true
      // Another question is open, like the one about an update.
      while ($('ask').open && Date.now() < friend.until) await new Promise(done => setTimeout(done, 1000))
      let yes = false
      if (isBusy()) tell(friend, { type: 'no', busy: true })
      else if (!$('ask').open && Date.now() < friend.until) {
        let timer, late = false
        const drop = () => {
          late = true
          $('ask').close()
          $('ask').onclose()
        }
        const watch = () => {
          const left = friend.until - Date.now()
          if (left > 0) timer = setTimeout(watch, left)
          else drop()
        }
        watch()
        const met = id => { if (id === friend.id) drop() } // they came in another way, like with a code
        on('room', met)
        chime(POPUP)
        const answer = ask(`${friend.name} wants to listen together with you.`, 'Join', undefined, 'Not now')
        // Not on a button, or typing in the panel would answer it. Elsewhere this would take the keyboard from another program.
        if (!hidden && !peeked && document.hasFocus()) $('question').focus()
        yes = await answer
        off('room', met)
        clearTimeout(timer)
        if (yes && !isBusy()) accept(friend)
        else if (!late) tell(friend, { type: 'no', busy: isBusy() })
        if (yes && room.invited !== friend) toast('You are already listening with someone')
        if (!yes && !late) friend.quiet = steady() + 60000 // or they could keep opening the panel
      }
      friend.asking = false
      if (yes) peeked = false
      else if (peeked && !friends.some(other => other.asking)) close()
    }

    /** Adds a friend: one side makes a code, and the other types it. The secret that they keep goes through that. */
    async function pair(code, maker) {
      stopPairing()
      const mine = pairing = { code, maker, stop() {} }
      drawFriends()
      const name = await myName()
      let connection
      const hello = () => { if (!maker) connection?.send({ from: me, type: 'befriend', name }) }
      connection = await joinRoom(code, message => {
        const { from: id, type } = message ?? {}
        if (pairing !== mine || !isPerson(id) || id === me) return
        if (maker && type === 'befriend' && (mine.other ?? id) === id) {
          if (!mine.other) {
            Object.assign(mine, { other: id, secret: hex(random(48)) })
            befriend(id, message.name, mine.secret)
            setTimeout(() => { if (pairing === mine) stopPairing() }, 30000) // the answer may get lost, and then they ask again
          }
          connection.send({ from: me, to: id, type: 'friend', name, secret: mine.secret })
        } else if (maker && type === 'hello') { // from someone who typed it in the wrong place
          connection.send({ from: me, to: id, type: 'refused', why: 'This code is for adding a friend. Type it under "Add a friend". That needs version 0.6.0 or newer.' })
        } else if (!maker && type === 'refused' && message.to === me) {
          stopPairing()
          toast(String(message.why).slice(0, 200))
        } else if (!maker && type === 'friend' && message.to === me && isSecret(message.secret)) {
          stopPairing()
          befriend(id, message.name, message.secret)
        }
      }, hello)
      if (pairing !== mine) return connection.close()
      const timer = maker ? 0 : setInterval(hello, 5000)
      if (!maker) setTimeout(() => {
        if (pairing !== mine) return
        stopPairing()
        toast("Didn't find your friend. Check the code.")
      }, 600000)
      mine.stop = () => {
        clearInterval(timer)
        setTimeout(() => connection.close(), 2000)
      }
      hello()
    }
    function stopPairing() {
      pairing?.stop()
      pairing = undefined
      drawFriends()
    }
    function befriend(id, name, secret) {
      const old = friends.findIndex(friend => friend.id === id)
      if (old >= 0) friends.splice(old, 1)
      const friend = { id, secret, name: String(name ?? '').slice(0, 60) || 'Guest' }
      friends.push(friend)
      saveFriends()
      callFriends()
      toast(`${friend.name} is now your friend`)
      if (old < 0) app.count('friend.added', 1)
      drawFriends()
    }
    async function renameFriend(friend) {
      const name = await ask('Name of this friend, only for you', 'Rename', friend.name)
      if (!name) return
      friend.name = name.slice(0, 60)
      saveFriends()
      drawFriends()
    }
    async function removeFriend(friend) {
      if (!await ask(`Remove ${friend.name} from your friends? You also disappear from their list.`, 'Remove') || !friends.includes(friend)) return
      if (friend === asked) stopAsking()
      await tell(friend, { type: 'gone' })
      friends.splice(friends.indexOf(friend), 1)
      saveFriends()
      delete drafts[friend.id]
      saveDrafts()
      saveSent(listOf('traySent').filter(({ to }) => to !== friend.id))
      setTimeout(callFriends, 1000) // a relay may drop what was sent right before closing
      drawFriends()
    }
    const reactTo = (anchor, friend) => app.knows(friend, '0.9.9') ? app.social.react(anchor, friend) : toast(`${friend.name} can get reactions with version 0.9.9 of the app or newer`)
    function friendMenu(anchor, friend) {
      const entries = [], { track } = friend // the song may change while the menu is open
      if (isOnline(friend) && track) entries.push([isStation(track) ? 'Tune in to this station' : 'Listen to this song', () => {
        playSong([track], 0, friend.name)
        show('player')
      }])
      if (isOnline(friend)) entries.push(['Send a reaction\u2026', () => reactTo(anchor, friend)])
      if (isOnline(friend) && !room?.partner) entries.push(['Ask to listen together', () => askFriend(friend)])
      entries.push([drafts[friend.id]?.songs.length ? 'Go on with the playlist\u2026' : 'Make a playlist\u2026', () => makeFor(friend)])
      openMenu(anchor, [...entries, ['Rename\u2026', () => renameFriend(friend)], ['Remove\u2026', () => removeFriend(friend)]])
    }
    const make = (kind, textContent = '', className = '') => Object.assign(document.createElement(kind), { textContent, className })
    const faceOf = ({ name, picture }) => picture ? Object.assign(new Image(), { src: picture, alt: '' }) : make('i', [...name][0].toUpperCase())
    // The same friends in the hub. It is one element that stays, so it is right also when the user comes back to an older view.
    const lounge = document.createElement('section')
    let drawnLounge, beatSoon
    function drawLounge() {
      const partner = room?.partner, online = friends.filter(isOnline).sort((a, b) => Boolean(b.playing && b.track) - Boolean(a.playing && a.track)), [first] = online
      const people = partner ? [{ name: 'You', face: myFace() }, friends.find(({ id }) => id === partner.id) ?? partner] : online
      const song = partner ? current() : first?.track, isLive = Boolean(song && (partner ? isPlaying() && isTogether() : first.playing))
      const state = JSON.stringify([Boolean(room), Boolean(partner), isTogether(), Boolean(room?.lostAt), savedRoom()?.code, room?.expected?.name, people.map(({ name, face }) => [name, face?.id]), song?.id, song?.title, under(song), isLive, asked?.id, friends.length])
      if (state === drawnLounge) return
      drawnLounge = state
      const list = $('list'), height = lounge.offsetHeight, focused = lounge.contains(document.activeElement) && document.activeElement.className
      const put = (...parts) => {
        lounge.replaceChildren(...parts)
        if (focused !== false) (lounge.querySelector('.join') && focused === 'join' ? lounge.querySelector('.join') : lounge.querySelector('button')).focus({ preventScroll: true })
        if (list.scrollTop) list.scrollTop += lounge.offsetHeight - height // what is below stays under the mouse
        beat()
      }
      const visit = () => profile('Friends', 'My friends')
      lounge.className = 'lounge'
      const offer = app.social?.offer()
      if (room && !partner || !people.length) {
        const row = textButton('', visit, 'alone'), names = make('div')
        names.append(make('b', 'Listen together'), make('small', room ? `Waiting for ${room.expected?.name ?? 'the other person'}\u2026` : friends.length ? 'None of your friends are online' : 'Music, sounds and games with a friend'))
        row.append(drawing('together'), names, drawing('ahead'))
        return put(...offer ? [offer] : [], row)
      }
      const card = make('div', '', 'live'), faces = make('span', '', 'faces'), who = make('div', '', 'with'), waves = make('span')
      faces.append(...people.slice(0, 3).map(({ name, face }) => faceOf({ name, picture: face?.picture })))
      who.append(faces, make('b', partner ? `You and ${people[1].name}` : `${people.slice(0, 2).map(({ name }) => name).join(', ')}${people.length > 2 ? ` +${people.length - 2}` : ''}`))
      if (isLive) waves.innerHTML = '<svg class="wave" viewBox="0 0 78 22" aria-hidden="true"><linearGradient id="beat" gradientUnits="userSpaceOnUse" x2="78"><stop stop-color="var(--from, #2dd4bf)"/><stop offset=".55" stop-color="var(--mid, #60a5fa)"/><stop offset="1" stop-color="var(--to, #c084fc)"/></linearGradient><path/></svg>'
      const join = textButton(partner ? 'Open' : asked ? 'Asking\u2026' : 'Quick join', () => {
        if (partner || asked) visit()
        else if (online.length === 1) askFriend(first)
        else openMenu(join, online.map(friend => [friend.playing && friend.track ? `${friend.name}: ${friend.track.title}` : friend.name, () => askFriend(friend)]))
      }, 'join')
      card.append(textButton('Listen together lounge', visit), isLive ? make('span', 'LIVE', 'badge') : make('span'),
        make('small', partner ? !isTogether() ? 'Each of you hears their own music' : song ? [song.title, under(song)].filter(Boolean).join(' \u2013 ') : 'Pick a song for both of you' : isLive ? isStation(song) ? `${first.name} listens to ${song.title}` : `${first.name} plays ${song.title}` : 'Hear the same songs at the same time'), waves, who, join)
      put(...offer ? [offer] : [], make('h3', partner ? isTogether() ? 'Live together now' : 'In a room together' : isLive ? 'Live together now' : 'Friends online'), card, ...partner ? [app.social.ties('hub')] : [])
    }
    const lines = new Float32Array(19) // how high each line of the wave is now
    /** Moves the wave of the lounge while it is on screen. It follows what is heard here: the bass is in the middle and the treble at the ends.
     *  What a friend hears alone only sounds on their PC, and then it just swings softly. */
    function beat() {
      clearTimeout(beatSoon)
      const path = lounge.querySelector('.wave path'), isOurs = isPlaying() && (room?.partner || friends.some(friend => isOnline(friend) && friend.playing && friend.track?.id === current()?.id))
      if (!path) return
      const bands = isOurs ? soundNow()?.bands : undefined
      path.setAttribute('d', Array.from(lines, (old, i) => {
        const place = Math.abs(i - 9) * 3, wanted = bands ? Math.max(bands[place], bands[place + 1]) / 255 * (.55 + .45 * Math.cos(place / 18)) : isOurs ? 0 : .22 + .12 * Math.sin(performance.now() / 700 + i * .8)
        lines[i] = wanted > old ? wanted : old + (wanted - old) * .35
        const high = 1 + 9 * lines[i]
        return `M${i * 4 + 3} ${(11 - high).toFixed(1)}v${(high * 2).toFixed(1)}`
      }).join(''))
      if (isAway()) return void setTimeout(drawAway)
      if (!calm.matches && !document.hidden && lounge.checkVisibility()) beatSoon = setTimeout(beat, isOurs ? 66 : 200)
    }
    let drawnFriends
    function drawFriends() {
      drawLounge()
      drawSent()
      if (!isAtFriends()) return
      const state = JSON.stringify([friends.map(friend => [friend.id, friend.name, isOnline(friend), friend.track, friend.playing, friend.face?.id, friend.medals, friend.ambient, friend.game, friend.color, app.social.tally(friend.id)]), app.badges.wears(), pairing?.code, pairing?.other, option('trayShow'), myFace().id])
      if (state === drawnFriends) return
      drawnFriends = state
      const words = (value, cls = '') => Object.assign(document.createElement('p'), { textContent: value, className: cls })
      const rows = friends.map(friend => {
        const online = isOnline(friend), song = online && friend.track
        const element = row({ title: friend.name, thumb: friend.face?.picture ?? song?.thumb ?? (isStation(song) ? stationCover(song) : undefined) }, !online ? 'Offline' : !song ? 'Online' : `${friend.playing ? isStation(song) ? 'Radio: ' : '' : 'Paused: '}${song.title} \u2013 ${song.artist}`, '', () => friendMenu(element, friend))
        element.classList.add('friend')
        element.querySelector('b').append(app.badges.mark(friend.medals ?? null))
        element.classList.toggle('offline', !online)
        if (friend.face) element.firstChild.className = 'face'
        else if (!song?.thumb && !isStation(song)) element.firstChild.replaceChildren(app.figureOf(friend.id))
        const life = make('small', '', 'life'), { sent, got } = app.social.tally(friend.id), add = (icon, value, title) => {
          const part = Object.assign(make('span'), { innerHTML: ICONS[icon], title })
          part.append(make('b', value))
          life.append(part)
        }
        if (online && friend.ambient) add('leaf', friend.ambient, `Ambient sounds: ${friend.ambient}`)
        if (online && friend.game) add('games', friend.game, `Plays ${friend.game}`)
        if (sent + got) add('smile', sent + got, `Reactions: you sent ${sent} and got ${got}`)
        if (life.hasChildNodes()) element.querySelector('div').append(life)
        if (!online) return element
        const both = make('div', '', 'friendline'), smile = Object.assign(make('button'), { type: 'button', innerHTML: ICONS.smile, title: `Send ${friend.name} a reaction`, ariaLabel: `Send ${friend.name} a reaction`, onclick: () => reactTo(smile, friend) })
        both.append(element, smile)
        return both
      })
      const waiting = pairing && !pairing.other
      const add = textButton('Add a friend', () => openMenu(add, [
        ['Make a code for a friend', () => pair(newCode(), true)],
        ['Type the code of a friend', async () => {
          const typed = await ask('Type the code your friend made.', 'Add', ''), code = typed && readCode(typed)
          if (code) pair(code, false)
          else if (typed) toast("That doesn't look like a code. It has 10 letters and digits.")
        }],
      ]), 'strong')
      friendsGroup.replaceChildren(friendsGroup.firstChild, ...rows,
        ...(waiting ? [
          words(pairing.maker ? 'Send this code to your friend. It works once.' : 'Looking for your friend\u2026 They must keep the app open.'),
          words(inGroups(pairing.code), 'code'),
          ...(pairing.maker ? [textButton('Copy', () => copyCode(pairing.code))] : []),
          textButton('Cancel', stopPairing),
        ] : [...(friends.length ? [] : [words('See what your friends listen to, and listen together without a code.')]), add]),
        faceRow(), line('Your color', app.social.colors()), app.badges.row(), ...(friends.length ? [optionRow('trayShow')] : []))
    }
    callFriends()

    // ---------- playlists for friends ----------
    // They go to the friend's PC like everything else between friends. The relays keep nothing, so each one waits on this PC until the friend's app says that it has it.

    const FOR_YOU = 'Created for you by your friends', MOST_SONGS = 100, MOST_LISTS = 30 /* from each friend */, SINCE = '0.9.1' // the first version that knows them
    const listOf = name => JSON.parse(localStorage[name] ?? '[]')
    const songCount = ({ length }) => `${length} ${length === 1 ? 'song' : 'songs'}`
    const drafts = JSON.parse(localStorage.trayDrafts ?? '{}') // what the user is making, by the id of the friend: name, words, songs
    const saveDrafts = () => { localStorage.trayDrafts = JSON.stringify(drafts) }
    const draftFor = friend => drafts[friend.id] ??= { name: '', words: '', songs: [] }
    let draftView // the page where one is made: `mine` is what `viewing` is for it
    let news = 0 // how many playlists from friends weren't opened yet

    function pickFriend(anchor, action) {
      if (!friends.length) toast('Add a friend first')
      else if (friends.length === 1) action(friends[0])
      else openMenu(anchor, friends.map(friend => [friend.name, () => action(friend)]))
    }
    /** Adds songs to what the user is making for this friend. Says how many of them were new. */
    function addFor(friend, tracks) {
      const { songs } = draftFor(friend), before = songs.length
      for (const { id, title, artist, length, thumb, links, like } of tracks) {
        if (songs.length < MOST_SONGS && !songs.some(song => song.id === id)) songs.push({ id, title, artist, length, thumb, links, like })
      }
      saveDrafts()
      draftView?.draw()
      if (songs.length === MOST_SONGS && before + tracks.length > MOST_SONGS) toast(`A playlist for a friend has room for ${MOST_SONGS} songs`)
      return songs.length - before
    }
    /** The page where the user makes a playlist for this friend. The field at the top searches for songs to add. */
    function makeFor(friend, back = () => profile('Friends', 'My friends')) {
      const draft = draftFor(friend), { songs } = draft, mine = viewing = {}, typed = $('query').value
      profileTab = undefined
      show('browse', `For ${friend.name}`)
      $('query').value = ''
      $('query').placeholder = 'Songs to add, or a link'
      backTo(() => {
        if (!$('query').value) {
          $('query').value = typed // it may lead back to a search
          return back()
        }
        $('query').value = ''
        lookUp()
      })
      const send = textButton('Send', () => {
        if (!friends.includes(friend)) return toast(`${friend.name} is no longer your friend`)
        if (!songs.length) return toast('Add a song first')
        $('query').value = ''
        sendTo(friend)
      }, 'strong')
      send.title = `Send to ${friend.name}`
      $('tabs').append(send)

      const page = make('section', '', 'make'), count = make('h3'), chosen = make('div'), ideas = make('div', '', 'finds')
      const field = (key, placeholder, maxLength) => {
        const input = Object.assign(make('input', '', 'field'), { placeholder, maxLength, value: draft[key], ariaLabel: placeholder, autocomplete: 'off' })
        input.oninput = () => {
          draft[key] = input.value
          saveDrafts()
        }
        return input
      }
      const hear = track => playSong([track], 0, `For ${friend.name}`)
      const takeOut = track => {
        songs.splice(songs.findIndex(({ id }) => id === track.id), 1)
        saveDrafts()
        draw()
      }
      const plus = track => {
        const has = () => songs.some(({ id }) => id === track.id)
        const button = textButton('', () => {
          if (has()) takeOut(track)
          else addFor(friend, [track])
        }, 'add')
        const name = button.refresh = () => {
          button.textContent = has() ? '\u2713 Added' : '+ Add'
          button.ariaLabel = has() ? `Take ${track.title} out again` : `Add ${track.title} for ${friend.name}`
        }
        name()
        return button
      }
      function draw() {
        const focused = [chosen, ideas].find(box => box.contains(document.activeElement)), at = focused && [...focused.children].findIndex(item => item.contains(document.activeElement))
        count.textContent = songs.length ? songCount(songs) : 'No songs yet'
        chosen.replaceChildren(...songs.map(track => {
          const cross = textButton('\u00d7', () => takeOut(track), 'add')
          cross.title = 'Take out'
          cross.ariaLabel = `Take out ${track.title}`
          return songItem(track, () => hear(track), cross)
        }))
        const seen = new Set(songs.map(({ id }) => id)), own = [...recentSongs().slice(0, 30), ...mostPlayed()].filter(song => isOnYouTube(song) && !seen.has(song.id) && seen.add(song.id)).slice(0, 12)
        ideas.replaceChildren(...own.length ? [make('h3', 'From your songs')] : [], ...own.map(track => songItem(track, () => hear(track), plus(track))))
        $('list').querySelectorAll('.finds .add').forEach(button => button.refresh?.())
        if (focused) (focused.children[Math.min(at, focused.children.length - 1)]?.querySelector('.add') ?? $('query')).focus({ preventScroll: true })
      }
      /** Shows what the field at the top finds, or the playlist when it is empty. */
      async function lookUp() {
        const query = $('query').value.trim()
        if (!query) {
          hideIdeas()
          draw()
          if (!page.isConnected) $('list').replaceChildren(page)
          return
        }
        if (page.isConnected || !$('list').querySelector('.finds')) note('Loading\u2026')
        const isOld = () => viewing !== mine || $('query').value.trim() !== query
        try {
          const link = readLink(query) ?? {}, { video } = link, whole = video ? undefined : await listAt(link)
          if (!video && !whole && isLink(query)) throw new Error('Only links of songs, playlists and albums from YouTube and YouTube Music work here.')
          const found = whole ? whole.tracks : video ? [await songAt(video)].filter(Boolean) : await findSongs(query), box = make('div', '', 'finds')
          if (isOld()) return
          if (!found.length) return note('Nothing found.')
          box.append(...found.map(track => songItem(track, () => hear(track), plus(track))))
          $('list').replaceChildren(box)
          $('list').scrollTop = 0
          if (whole) box.prepend(textButton(found.length === 1 ? 'Add the song' : `Add all ${found.length}`, () => {
            draft.name ||= whole.name
            fields.name.value = draft.name
            addFor(friend, found)
            $('query').value = ''
            lookUp()
          }, 'strong'))
        } catch (error) {
          if (!isOld()) note(error.message, 'Try again', lookUp)
        }
      }
      mine.goOn = () => { // back from the page of an artist, see wayBack()
        draftView = view
        for (const key in fields) fields[key].value = draft[key]
        $('query').placeholder = 'Songs to add, or a link'
        $('query').value = ''
        lookUp()
      }
      mine.sorter = sorting = (track, before) => {
        moveAfter(songs, track, before)
        saveDrafts()
      }
      const fields = { name: field('name', 'Name of the playlist', 100), words: field('words', `A few words for ${friend.name}, if you like`, 300) }
      const view = draftView = { mine, draw, lookUp }
      page.append(fields.name, fields.words, count, chosen, ideas)
      lookUp()
    }
    /** The songs for a word, the one that was meant first. */
    async function findSongs(query) {
      const quietly = body => api('search', { query, ...body }).catch(() => undefined) // the songs are still there
      const [page, artists, everything] = await Promise.all([api('search', { query, params: FILTERS.Songs }), quietly({ params: ONLY_ARTISTS }), quietly()])
      const songs = answer => find(answer, 'musicResponsiveListItemRenderer')
      const known = songs(artists).slice(0, 3).map(toCard).filter(card => card.id)
      return (await rankSongs(query, songs(page).map(item => toTrack(item)).filter(track => track.id), known, everything))[0]
    }

    // On the way to friends, newest first: id, to, name, words, at, count, and the songs until they arrived. Only the last few that arrived are kept.
    function saveSent(lists) {
      let arrived = 0
      localStorage.traySent = JSON.stringify(lists.filter(({ songs }) => songs || ++arrived <= 5))
      drawSent()
    }
    function sendTo(friend) {
      const { name, words, songs } = draftFor(friend)
      const short = value => String(value ?? '').slice(0, 100)
      const list = songs.map(({ id, title, artist, length, thumb }) => ({ id, title: short(title), artist: short(artist), length, thumb }))
      const size = () => utf8(JSON.stringify(list)).length
      // It has to fit in one message of a relay: first without some covers. Without songs only if their names are very long.
      for (let i = list.length; i-- && size() > 40000;) delete list[i].thumb
      while (size() > 40000) list.pop()
      if (list.length < songs.length) toast(`Only the first ${list.length} songs fit`)
      // Not named after the friend: that name may be one that only this user sees.
      saveSent([{ id: hex(random(8)), to: friend.id, name: name.trim() || 'A playlist for you', words: words.trim(), at: Date.now(), count: list.length, thumb: songs[0].thumb, songs: list }, ...listOf('traySent')])
      delete drafts[friend.id]
      saveDrafts()
      profile('Friends', 'My friends')
      if (!deliver(friend) && list.length === songs.length) toast(knowsLists(friend) ? `${friend.name} gets it as soon as you both have the app open` : `${friend.name} gets it with version ${SINCE} of the app or newer`)
    }
    const knowsLists = friend => !friend.version || rank(friend.version) >= rank(SINCE)
    const tries = new Map() // how often each list was sent since the app started, and when it may be sent again
    /** Sends what waits for this friend, if they can get it now. `again`: also what was sent a short time ago, because their app just started. */
    function deliver(friend, again = false) {
      if (!isOnline(friend) || !knowsLists(friend)) return false
      for (const { id, to, name, words, songs } of listOf('traySent').reverse()) { // the oldest first
        const { count = 0, next = 0 } = tries.get(id) ?? {}
        if (to !== friend.id || !songs || steady() < next && !again) continue
        tries.set(id, { count: count + 1, next: steady() + 45000 * 2 ** Math.min(count, 6) })
        tell(friend, { type: 'list', id, name, words, songs })
      }
      return true
    }
    function arrived(friend, id) {
      const lists = listOf('traySent'), list = lists.find(list => list.id === id && list.to === friend.id && list.songs)
      if (!list) return
      delete list.songs
      saveSent(lists)
      toast(`${friend.name} got "${list.name}"`)
    }
    /** A friend made a playlist for this user. */
    function onList(friend, { id, name, words, songs }) {
      if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id) || !Array.isArray(songs)) return
      const known = listOf('trayGot'), all = listOf('trayGifts') // it comes again if the answer got lost, maybe after it was removed here
      if (!known.includes(id) && !all.some(list => list.id === id)) {
        const short = (value, most) => typeof value === 'string' ? value.trim().slice(0, most) : ''
        const tracks = songs.slice(0, MOST_SONGS).map(safeTrack).filter(Boolean).map(({ id, title, artist, length, thumb, like }) => ({ id: String(id), title: short(title, 100), artist: short(artist, 100), length: short(length, 20), thumb, like }))
        if (!tracks.length) return
        // No friend can fill the storage, or push out what others made. What has no place waits on the friend's PC.
        const own = all.filter(({ from }) => from === friend.id), old = own.length >= MOST_LISTS ? own.findLast(({ isNew }) => !isNew) : undefined
        if (own.length >= MOST_LISTS && !old) return
        const list = { id, from: friend.id, by: friend.name, name: short(name, 100) || 'A playlist for you', words: short(words, 300), at: Date.now(), songs: tracks, isNew: true }
        const text = JSON.stringify([list, ...all.filter(other => other !== old)])
        if (text.length > 2.5e6) return // half of what a page may keep
        localStorage.trayGifts = text
        localStorage.trayGot = JSON.stringify([id, ...known].slice(0, 300))
        toast(`${friend.name} made a playlist for you: "${list.name}"`)
        giftsChanged()
      }
      tell(friend, { type: 'got', id })
    }
    function giftsChanged() {
      news = listOf('trayGifts').filter(({ isNew }) => isNew).length
      const button = $('profile')
      button.classList.toggle('news', news > 0)
      button.title = button.ariaLabel = `Social${news ? `, ${news} new ${news === 1 ? 'playlist' : 'playlists'} for you` : ''}`
      document.querySelector('nav [data-name=Friends]')?.classList.toggle('news', news > 0)
      if (!isAtFriends()) return
      if (friendsPart === FOR_YOU) return drawGifts()
      // Only the names of the parts, because the user may be typing a code.
      const parts = $('list').querySelector('.parts'), at = [...parts.children].indexOf(document.activeElement), fresh = friendParts()
      parts.replaceWith(fresh)
      fresh.children[at]?.focus({ preventScroll: true })
    }

    /** The two parts of the Friends tab. */
    function friendParts() {
      const element = make('div', '', 'parts'), parts = chips(['My friends', FOR_YOU], friendsPart, part => profile('Friends', part))
      if (news) parts[1].append(make('span', news, 'count'))
      element.append(...parts)
      return element
    }
    const makerOf = ({ from, by }) => {
      const friend = friends.find(({ id }) => id === from)
      return { name: friend?.name ?? by, picture: friend?.face?.picture }
    }
    function drawGifts() {
      const lists = listOf('trayGifts'), focused = document.activeElement?.dataset.gift
      const cards = lists.map(list => {
        const { name, words, songs, at, isNew } = list, card = textButton('', () => openGift(list), 'gift'), covers = make('span', '', 'covers'), names = make('div'), by = make('small', '', 'by'), maker = makerOf(list)
        const thumbs = [...new Set(songs.map(({ thumb }) => thumb).filter(Boolean))]
        covers.append(...thumbs.slice(0, thumbs.length < 4 ? 1 : 4).map(thumb => Object.assign(new Image(), { loading: 'lazy', alt: '', src: sized(thumb, 120) })))
        if (!thumbs.length) covers.append(drawing('playlist'))
        by.append(faceOf(maker), make('span', `by ${maker.name}`))
        names.append(make('b', name), by, make('small', words || `${songCount(songs)} \u2022 ${new Date(at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`))
        card.dataset.gift = list.id
        card.append(covers, names, isNew ? make('span', 'New', 'count') : drawing('ahead'))
        return card
      })
      const start = textButton('Make one for a friend', () => pickFriend(start, friend => makeFor(friend, () => profile('Friends', FOR_YOU))), 'strong'), end = make('div', '', 'end')
      if (!lists.length) end.append(make('p', 'When a friend makes a playlist for you, it shows up here.'))
      if (friends.length) end.append(start)
      $('list').replaceChildren(friendParts(), ...cards, end)
      cards.find(card => card.dataset.gift === focused)?.focus({ preventScroll: true })
    }
    function openGift(list) {
      const { id, name, words, songs } = list, maker = makerOf(list), head = make('div', '', 'gift from'), names = make('div')
      viewing = {}
      profileTab = undefined
      show('browse', name)
      backTo(() => profile('Friends', FOR_YOU))
      const keep = textButton('Save', async () => {
        keep.disabled = true
        if (await attempt(() => createPlaylist(name, songs.map(({ id }) => id)))) toast(`"${name}" is now one of your playlists`)
        keep.disabled = false
      })
      keep.title = 'Save it as a playlist in your account'
      $('tabs').append(textButton('Play all', () => {
        playAll(songs, name)
        show('player')
      }), ...loginKey() ? [keep] : [], textButton('Remove', async () => {
        const mine = viewing
        if (!await ask(`Remove "${name}" from this list?`, 'Remove')) return
        localStorage.trayGifts = JSON.stringify(listOf('trayGifts').filter(other => other.id !== id))
        redraw(mine, () => profile('Friends', FOR_YOU))
      }))
      names.append(make('b', `${maker.name} made this for you`), make('small', words || songCount(songs)))
      head.append(faceOf(maker), names)
      $('list').replaceChildren(head, ...songRows(songs, 0, name))
      if (!list.isNew) return
      localStorage.trayGifts = JSON.stringify(listOf('trayGifts').map(other => other.id === id ? { ...other, isNew: false } : other))
      giftsChanged()
    }

    const sentGroup = group('Playlists you made for friends') // one element that stays, like the one with the friends
    let drawnSent
    function drawSent() {
      if (!isAtFriends()) return
      const lists = listOf('traySent'), state = JSON.stringify([friends.map(friend => [friend.id, friend.name, isOnline(friend), friend.version]), Object.entries(drafts).map(([id, { name, songs }]) => [id, name, songs.length, songs[0]?.id]), lists.map(({ id, songs }) => [id, Boolean(songs)])])
      if (state === drawnSent) return
      drawnSent = state
      const rows = friends.filter(({ id }) => drafts[id]?.songs.length || drafts[id]?.name).map(friend => {
        const { name, songs } = drafts[friend.id]
        const element = row({ title: name || 'New playlist', thumb: songs[0]?.thumb }, `For ${friend.name} \u2022 ${songCount(songs)} \u2022 not sent yet`, '', () => openMenu(element, [['Go on with it', () => makeFor(friend)], ['Throw it away', () => {
          delete drafts[friend.id]
          saveDrafts()
          drawSent()
        }]]))
        return element
      })
      for (const { id, to, name, count, thumb, songs } of lists) {
        const friend = friends.find(friend => friend.id === to)
        if (!friend) continue
        const how = !songs ? 'arrived' : !knowsLists(friend) ? `needs version ${SINCE} there` : isOnline(friend) ? 'sending\u2026' : 'waits until you are both online'
        const element = row({ title: name, thumb }, `For ${friend.name} \u2022 ${how}`, '', () => openMenu(element, [[songs ? 'Don\'t send it' : 'Remove from this list', () => saveSent(listOf('traySent').filter(other => other.id !== id))]]))
        element.title = songCount({ length: count })
        rows.push(element)
      }
      const start = textButton('Make a playlist for a friend', () => pickFriend(start, friend => makeFor(friend)), 'strong')
      sentGroup.hidden = !friends.length
      sentGroup.replaceChildren(sentGroup.firstChild, ...rows, start)
    }

    // ---------- profile ----------
    // All numbers come from this PC and stay on it.

    // What an artist plays: the names of YouTube's playlists that they are on, and what is written about them, have these words.
    // The first ones count first, and their words only once: "Hard rock" is not also "Rock".
    const TASTES = Object.entries({
      'Synth-pop': 'synth[ -]?(?:pop|wave)', 'New wave': 'new wave', 'Post-punk': 'post[ -]?punk', Punk: 'punk', Grunge: 'grunge', 'Hard rock': 'hard rock', 'Soft rock': 'soft rock', Metal: 'metal',
      Indie: 'indie', Alternative: 'alternative|alt[ -]rock', 'K-pop': 'k[ -]?pop', 'J-pop': 'j[ -]?pop', 'Hip-hop': 'hip[ -]?hop|rap|trap', 'Brazilian funk': 'brazilian funk|baile funk|funk (?:carioca|br|brasil|melody)', Funk: 'funk',
      'R&B': 'r&b|r & b|rhythm and blues', Soul: 'soul', Disco: 'disco', House: 'house', Techno: 'techno', Trance: 'trance', Electronic: 'electronic|electronica|electro|edm|dubstep|drum (?:and|&) bass', Dance: 'dance',
      Reggaeton: 'reggaeton', Reggae: 'reggae|dub', Samba: 'samba|pagode', Sertanejo: 'sertanejo', 'Forr\u00f3': 'forr[o\u00f3]', 'Bossa nova': 'bossa(?: nova)?', MPB: 'mpb', Gospel: 'gospel|worship', Country: '(?<!(?:the|her|his|their|its|a|this|home|native) )country(?![\'\u2019]s| of)|country(?= (?:music|pop|rock|singer|songs?|hits))',
      Folk: 'folk', Blues: 'blues', Jazz: 'jazz', Classical: 'classical|orchestra', Latin: 'latin(?! america| grammy)|salsa|bachata', 'Lo-fi': 'lo[ -]?fi', Soundtracks: 'soundtracks?|film scores?', Pop: 'pop', Rock: 'rock',
    }).map(([name, words]) => [name, new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'giu')])
    /** How often each of them is in these words. */
    function tastesIn(words) {
      const found = {}
      for (const [name, pattern] of TASTES) words = words.replace(pattern, () => { found[name] = (found[name] ?? 0) + 1; return '|' })
      return found
    }
    const artistsKept = () => JSON.parse(localStorage.trayArtists ?? '{}')
    /** Keeps an artist's picture and genres, from the artist's page, or that there is no page. */
    function keepArtist(id, page) {
      const header = find(page, 'musicImmersiveHeaderRenderer')[0] ?? find(page, 'musicVisualHeaderRenderer')[0]
      const about = tastesIn(text(header?.description ?? find(page, 'musicDescriptionShelfRenderer')[0]?.description).slice(0, 300)), tastes = tastesIn(find(featuredOn(page), 'musicTwoRowItemRenderer').map(item => text(item.title)).join(' | '))
      for (const name of Object.keys(about)) tastes[name] = (tastes[name] ?? 0) + 3 // says it better than a playlist
      const best = Object.entries(tastes).sort(([, a], [, b]) => b - a).slice(0, 3), at = Date.now() - (page ? 0 : 59 * 864e5) // without a page, it is asked for again tomorrow
      const others = Object.entries(artistsKept()).filter(([other]) => other !== id).slice(-39)
      localStorage.trayArtists = JSON.stringify(Object.fromEntries([...others, [id, { at, picture: sized(thumb(header?.thumbnail), 160), tastes: Object.fromEntries(best) }]]))
    }
    /** The artists played most: name, id if it is known, plays, seconds, and one of their songs. */
    function topArtists(days) {
      let found = artistsPlayed()
      if (days) {
        found = {}
        for (const song of allPlayed(days)) countArtist(song, song.seconds, song.plays, found, false)
      }
      return Object.values(found).filter(({ plays, id, song }) => plays && (id || isHere(song))).sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    }
    /** Up to 100 of the artists played most, with the buttons for the time. */
    function openTopArtists(back = wayBack()) {
      const isHere = heading === 'Top artists', { scrollTop } = $('list')
      show('browse', 'Top artists')
      backTo(back)
      const mine = viewing = {}
      listen()
      if (isHere) turning = false
      const artists = topArtists(SPANS[spanName()]).slice(0, 100), since = sinceWhen(), page = make('section', '', 'hub about ranks')
      $('tabs').append(...spanChips(() => openTopArtists(back)))
      if (!artists.length) return note(since ? `Nothing was played in this time yet. ${since}.` : 'The artists you play here will show up in this list.')
      const rows = artists.map((artist, i) => {
        const { name, id, song, plays, seconds } = artist, bar = make('u')
        const element = textButton('', () => id ? openArtist(id, name, wayBack()) : goTo(song, false, element), 'place')
        element.title = name
        bar.style.setProperty('--part', plays / artists[0].plays)
        element.append(make('span', i + 1), faceOf({ name, picture: sized(song.thumb, 120) }), make('b', name), tally({ plays, seconds }), bar)
        element.children[1].loading = 'lazy'
        return element
      })
      const drawFaces = () => {
        const kept = artistsKept()
        artists.forEach(({ name, id }, i) => {
          const picture = kept[id]?.picture, old = rows[i].children[1]
          if (picture && old.src !== picture) old.replaceWith(Object.assign(faceOf({ name, picture }), { loading: 'lazy' }))
        })
      }
      drawFaces()
      page.append(...since ? [make('p', `${since}.`, 'hint')] : [], ...rows)
      $('list').replaceChildren(page)
      nameArtists(artists.slice(0, 12), mine, drawFaces)
    }
    /** The genres of these artists with their share of the time, the largest first. */
    function topTastes(artists) {
      const kept = artistsKept(), found = {}
      let sum = 0
      for (const { id, seconds } of artists) {
        const tastes = Object.entries(kept[id]?.tastes ?? {}), all = tastes.reduce((sum, [, count]) => sum + count, 0)
        if (all) sum += seconds
        for (const [name, count] of tastes) found[name] = (found[name] ?? 0) + seconds * count / all
      }
      return Object.entries(found).map(([name, seconds]) => [name, seconds / sum]).sort(([, a], [, b]) => b - a)
    }
    /** "35 min", "4 h 5 min" or "412 h". */
    function span(seconds) {
      const minutes = Math.round(seconds / 60), hours = Math.floor(minutes / 60)
      return hours >= 10 ? `${Math.round(minutes / 60).toLocaleString('en')} h` : [hours && `${hours} h`, (minutes % 60 || !hours) && `${minutes % 60} min`].filter(Boolean).join(' ')
    }
    const partnerName = () => room?.partner && (friends.find(({ id }) => id === room.partner.id) ?? room.partner).name
    const self = make('div', '', 'self') // one element that stays, for when a friend joins or the picture changes
    function drawMe() {
      const { picture } = myFace(), partner = partnerName(), name = accountName || (loginKey() ? 'You' : 'Guest'), names = make('div')
      const button = textButton('', () => picture ? openMenu(button, [['Change the picture\u2026', chooseFace], ['Remove the picture', () => setFace()]]) : chooseFace(), 'me')
      button.title = button.ariaLabel = picture ? 'Your picture. Friends see it too' : accountPhoto ? 'Choose a picture for your friends. They don\'t see the one of your account' : 'Choose a picture that your friends see'
      button.append(faceOf({ name, picture: picture ?? sized(accountPhoto, 128) }))
      names.append(make('b', name), app.badges.mark(), make('small', partner ? `${isTogether() ? 'Listening' : 'In a room'} with ${partner}` : accountHandle || (loginKey() ? 'YouTube Music' : 'Not signed in')))
      self.replaceChildren(button, names)
    }
    function drawProfile() {
      const mine = viewing, page = make('section', '', 'hub about')
      listen()
      const { seconds, days, together } = stats(), artists = topArtists(), top = mostPlayed(), heard = known()
      drawMe()
      myName().then(drawMe)

      const sums = make('div', '', 'sums'), sum = (art, value, label) => {
        const box = make('div'), names = make('div')
        names.append(make('b', value), make('small', label))
        box.append(drawing(art), names)
        return box
      }
      // "Drake & 21 Savage" is no other artist than "Drake".
      const main = artists.map(({ name }) => letters(name)), singers = new Set(heard.map(name => name.split(' ')[1]).filter(Boolean).map(singer => main.find(name => singer.startsWith(name)) ?? singer))
      const count = number => number >= 3000 ? '3,000+' : number.toLocaleString('en') // the list ends there
      sums.append(sum('recent', seconds >= 3600 && seconds < 36000 ? `${(seconds / 3600).toFixed(1)} h` : span(seconds), 'listened'), sum('note', count(heard.length), heard.length === 1 ? 'song' : 'songs'),
        sum('mic', count(singers.size), singers.size === 1 ? 'artist' : 'artists'))

      const cards = make('div', '', 'two cards'), tastes = make('div', '', 'card')
      const drawTastes = () => {
        const [[first, share] = [], ...others] = topTastes(topArtists())
        const bar = ([name, share]) => {
          const element = make('span', '', 'taste'), line = make('i')
          line.style.width = `${Math.max(4, share * 100)}%`
          element.append(make('small', name), make('small', `${Math.round(share * 100)} %`), line)
          return element
        }
        tastes.replaceChildren(make('h4', 'Your genres'), ...first ? [make('b', first), bar(['of your time', share]), ...others.slice(0, 2).map(bar)] : [make('small', artists.length ? 'Not known for your artists yet' : 'Play a few songs first')])
        tastes.title = first ? 'By the artists you play most and the playlists they are on' : ''
      }
      drawTastes()
      const week = make('div', '', 'card'), bars = make('div', '', 'bars')
      const last = Array.from({ length: 7 }, (_, i) => {
        const date = new Date()
        date.setDate(date.getDate() - 6 + i)
        return { name: date.toLocaleDateString('en', { weekday: 'long' }), seconds: days[dayName(date)] ?? 0, isKnown: dayName(date) >= Object.keys(days)[0] }
      })
      const most = Math.max(...last.map(({ seconds }) => seconds), 1), whole = last.reduce((sum, { seconds }) => sum + seconds, 0)
      bars.role = 'img'
      bars.ariaLabel = last.map(({ name, seconds }) => `${name}: ${span(seconds)}`).join(', ')
      bars.append(...last.map(({ name, seconds }) => {
        const day = make('span'), bar = make('i')
        bar.style.setProperty('--part', seconds && Math.max(.06, seconds / most))
        day.title = `${name}: ${span(seconds)}`
        day.append(bar, make('small', name[0]))
        return day
      }))
      week.append(make('h4', 'Last 7 days'), ...whole ? [make('b', span(whole)), bars, make('small', `${span(whole / last.filter(({ isKnown }) => isKnown).length)} a day`)] : [make('small', 'What you hear from now on shows up here')])
      cards.append(tastes, week)

      const stars = make('div', '', 'stars'), shown = artists.slice(0, 4)
      stars.append(...shown.map(({ name, id, song, plays: times }) => {
        const star = textButton('', () => id ? openArtist(id, name, wayBack()) : goTo(song, false, star), 'star')
        star.title = name
        star.append(faceOf({ name, picture: sized(song.thumb, 160) }), make('b', name), make('small', `${times} ${times === 1 ? 'play' : 'plays'}`))
        return star
      }))
      const drawStars = () => {
        const kept = artistsKept()
        shown.forEach(({ name, id }, i) => {
          const picture = kept[id]?.picture, old = stars.children[i].firstChild
          if (picture && old.src !== picture) old.replaceWith(faceOf({ name, picture }))
        })
      }
      drawStars()

      const songs = make('section'), drawSongs = () => {
        const top = mostPlayed(SPANS[spanName()]), rows = topSongs(top), choice = make('div', '', 'spans'), since = sinceWhen()
        rows.slice(0, Math.min(5, top.length)).forEach((element, i) => {
          const bar = make('u')
          bar.style.setProperty('--part', top[i].plays / top[0].plays)
          element.append(bar)
        })
        choice.append(...spanChips(drawSongs))
        songs.replaceChildren(make('h3', 'Top songs'), choice, ...rows, ...since || !top.length ? [make('p', [!top.length && 'Nothing was played in this time yet', since].filter(Boolean).join('. '), 'hint')] : [])
      }
      drawSongs()
      const [id, best] = Object.entries(together).sort(([, a], [, b]) => b.seconds - a.seconds)[0] ?? [], friend = friends.find(friend => friend.id === id)
      const mate = best?.seconds >= 60 && { name: friend?.name ?? best.name, picture: friend?.face?.picture }
      const others = Object.keys(together).length - 1
      const row = textButton('', () => profile('Friends', 'My friends'), 'alone'), names = make('div')
      names.append(make('b', mate ? mate.name : 'Listen together'), make('small', mate ? `${span(best.seconds)} together, ${best.songs} ${best.songs === 1 ? 'song' : 'songs'}` : 'Hear the same songs as a friend'))
      row.append(mate ? faceOf(mate) : drawing('together'), names, drawing('ahead'))
      page.append(self, sums, app.badges.card(), ...app.books.shelf(), cards, ...shown.length ? [make('h3', 'Top artists'), stars, ...artists.length > 4 ? [textButton(`See all ${Math.min(100, artists.length)}`, () => openTopArtists(), 'all')] : []] : [], ...top.length ? [songs] : [],
        make('h3', mate ? others > 0 ? 'You listen most with' : 'You listen with' : 'Friends'), row, ...app.social.numbers(), make('p', 'Only this app counts, and the numbers stay on this PC.', 'hint'))
      $('list').replaceChildren(page)
      nameArtists(artists.slice(0, 8), mine, () => { drawStars(); drawTastes() })
    }
    /** Asks for the artists that aren't known yet or not since long, one after the other, while the page `mine` is open. */
    async function nameArtists(artists, mine, draw) {
      mine.goOn = undefined
      for (const { id } of artists) {
        if (!id || Date.now() - artistsKept()[id]?.at < 60 * 864e5) continue
        try {
          keepArtist(id, await api('browse', { browseId: id }))
        } catch (error) {
          if (error === SIGNED_OUT || error instanceof TypeError) return // that is no network: the next time
          keepArtist(id)
        }
        if (viewing !== mine) return void (mine.goOn = () => { draw(); nameArtists(artists, mine, draw) }) // when the user comes back, see wayBack()
        draw()
      }
    }

    // ---------- library view ----------

    const TABS = { Playlists: 'FEmusic_liked_playlists', Songs: 'FEmusic_liked_videos', Albums: 'FEmusic_liked_albums', Artists: 'FEmusic_library_corpus_track_artists' }
    let viewing // marks the list on screen, so a slow answer for an older one is not drawn over it
    let sorting // what to do when a row of the list on screen was dragged, if it can be: gets the song and the one above it
    let heading = 'Library'
    const isAtRadio = () => heading === 'Radio' && viewing?.isRadio // a playlist can have that name too
    let searchSoon

    function show(view, name = heading) {
      clearTimeout(searchSoon) // the user went somewhere else
      linkCard?.close()
      const playing = view === 'player', apart = isApart()
      if (!playing && !isBeside('library')) setCompact(false) // there is no room for lists
      if (!playing && name !== 'Search') hideIdeas()
      if (!playing && name !== heading) {
        if ($('query').placeholder === 'Search radio stations' || name === 'Radio') $('query').value = '' // stations and songs are looked for with other words
        turning = true // not while typing a search
        $('query').placeholder = 'Search or paste link'
      }
      if (!playing) heading = $('place').textContent = name
      if (!playing) atPage()
      if (!apart) document.body.classList.toggle('playing', playing)
      $('heading').textContent = playing || apart ? from : heading
      if (!playing && !redrawing) raiseBeside('library', true)
      $('swap').innerHTML = playing ? ICONS.library : ICONS.note
      $('swap').title = playing ? 'Library' : 'Now playing'
      $('swap').setAttribute('aria-label', $('swap').title)
      $('swap').style.visibility = playing || current() ? '' : 'hidden'
      if (playing) redrawVisual()
      else earth?.draw()
      hideAt()
      drawGrid()
      beat()
    }

    let redrawing = false // not because of the user
    /** The button of the page on screen is marked in the bar. */
    function atPage(page) {
      const id = { Library: 'home', Radio: 'radio', Social: 'profile', 'Recently played': 'recent', Settings: 'options' }[heading]
      for (const button of $('go').children) {
        if (page ? button.dataset.page === page : button.id && button.id === id) button.ariaCurrent = 'page'
        else button.ariaCurrent = null
      }
    }
    /** Opens a page that another file added. `what` is for its draw(). */
    function openPage(name, ...what) {
      const mine = viewing = { page: name }
      show('browse', MORE.pages[name].label)
      viewing = mine
      $('tabs').replaceChildren()
      Object.assign($('list'), { onscroll: null, scrollTop: 0 })
      sorting = undefined
      atPage(name)
      emit('page', name)
      const box = document.createElement('div')
      box.className = 'part'
      $('list').replaceChildren(box)
      MORE.pages[name].draw(app, box, ...what)
      beat()
    }

    /** How large the pictures of a list are loaded. */
    const pictureSize = () => option('trayGrid') ? 240 : 120
    function row(item, sub, extra, action) {
      const element = document.createElement('button')
      element.className = 'row'
      element.onclick = action
      const image = document.createElement(item.thumb ? 'img' : 'i')
      if (item.thumb) Object.assign(image, { loading: 'lazy', alt: '', src: sized(item.thumb, pictureSize()) })
      if (item.thumb && isStation(item)) image.onerror = () => { Object.assign(image, { onerror: null, src: stationCover(item) }) } // many of them are gone
      const names = document.createElement('div'), title = document.createElement('b'), small = document.createElement('small'), end = document.createElement('small')
      title.textContent = item.title
      small.textContent = sub
      end.textContent = extra
      names.append(title, small)
      element.append(image, names, end)
      return element
    }
    function trackRow(track, action) {
      if (isStation(track)) {
        const element = row({ ...track, thumb: track.thumb ?? stationCover(track) }, [track.artist, ...track.tags?.slice(0, 2) ?? []].join(' \u2022 '), '', action)
        element.dataset.id = track.id
        markCurrent(element)
        return element
      }
      const element = row(track, '', track.length, action), under = element.querySelector('small'), album = track.links?.find(isAlbum)
      // Not buttons, which can't be inside of another one. The keyboard has the same in the menu of the song.
      const link = (name, open) => {
        if (isFile(track)) return name
        const part = Object.assign(document.createElement('span'), { textContent: name, title: name, className: 'link' })
        part.onclick = event => {
          event.stopPropagation()
          open()
        }
        return part
      }
      let rest = track.artist ?? ''
      for (const [name, id] of track.links ?? []) {
        const place = rest.indexOf(name)
        if (place < 0 || isAlbum([name, id])) continue
        under.append(rest.slice(0, place), link(name, () => openArtist(id, name, wayBack())))
        rest = rest.slice(place + name.length)
      }
      under.append(under.hasChildNodes() ? rest : link(rest, () => goTo(track, false, element)))
      if (track.by && option('trayBadges')) {
        const isMine = track.by === me, name = friends.find(({ id }) => id === track.by)?.name ?? room?.partner?.name ?? 'A friend'
        element.querySelector('b').prepend(app.figureOf(track.by, isMine ? 'You added this' : `${name} added this`))
      }
      if (track.album) under.append(' \u2022 ', track.album)
      if (album) under.append(' \u2022 ', link(album[0], () => open(album[1], album[0], wayBack())))
      element.dataset.id = track.id
      markCurrent(element)
      return element
    }
    function note(message, label, action) {
      const element = document.createElement('div')
      element.className = 'note'
      element.append(message)
      if (label) {
        const act = document.createElement('button')
        act.textContent = label
        act.onclick = action
        element.append(act)
      }
      $('list').replaceChildren(element)
    }
    function backTo(action) {
      const back = document.createElement('button')
      back.innerHTML = ICONS.back
      back.title = 'Back'
      back.setAttribute('aria-label', 'Back')
      back.onclick = action
      $('tabs').replaceChildren(back)
      $('list').scrollTop = 0
      $('list').onscroll = null // or it would keep what a search left behind
      sorting = undefined
    }

    /** Leads back to what is on screen now. A list comes back as it was, at the same place. */
    function wayBack() {
      if (isAtPlayer()) return () => { library(); show('player') } // so that the button at the top leads to the library again
      const box = $('list'), name = heading, view = viewing, sorter = sorting, { scrollTop, onscroll } = box, tabs = [...$('tabs').childNodes], rows = [...box.childNodes]
      return () => {
        show('browse', name)
        viewing = view
        sorting = view.sorter ?? sorter
        rows.push(...view.missed ?? [])
        delete view.missed
        $('tabs').replaceChildren(...tabs)
        box.replaceChildren(...rows.filter(row => !row.gone))
        box.querySelectorAll('[data-id]').forEach(markCurrent)
        Object.assign(box, { scrollTop, onscroll })
        if (MORE.pages[view.page]) atPage(view.page)
        beat()
        view.goOn?.()
        drawQueue() // if it is the queue
        if (view.failed) toast(`Couldn't load the whole list. ${view.failed}`)
      }
    }

    /** Draws a list page by page. `add` turns a page of raw items into rows. Returns what `viewing` is for it, once all of it is loaded. */
    async function fill(id, empty, add, keepOld = false) {
      const mine = viewing = {}
      if (!keepOld) note('Loading\u2026')
      let drawn = 0
      try {
        await browse(id, async (items, header, editable) => {
          const rows = await add(items, header, editable)
          items = header = undefined
          if (viewing !== mine) { // the user may come back, see wayBack()
            if (!id.query) return void (mine.missed ??= []).push(...rows)
            await new Promise(goOn => { mine.goOn = goOn }) // a search has no end, so stop there
          }
          if (!drawn && rows.length) $('list').replaceChildren()
          drawn += rows.length
          $('list').append(...rows)
          if (id.query && drawn) return nearEnd(mine) // without a result there is nothing to scroll
        })
        if (viewing === mine && !drawn) note(empty)
        return mine
      } catch (error) {
        if (viewing !== mine) return void (mine.failed = error.message)
        if (error === SIGNED_OUT) return askSignIn(error.message)
        if (drawn) toast(`Couldn't load the whole list. ${error.message}`)
        else return new Promise(done => note(`Couldn't load this. ${error.message}`, 'Try again', () => done(fill(id, empty, add))))
      }
    }

    /** Waits until the user has scrolled close to the end of the list. */
    const nearEnd = mine => new Promise(reached => {
      const box = $('list')
      box.onscroll = () => {
        if (viewing === mine && box.clientHeight && box.scrollTop + box.clientHeight > box.scrollHeight - 300) {
          box.onscroll = null
          reached()
        }
      }
      box.onscroll()
    })

    function trackPages(name, tracks = []) {
      return (items, header) => {
        const fresh = items.map(item => item.id ? item : toTrack(item, header)).filter(track => track.id)
        const offset = tracks.length
        tracks.push(...fresh)
        if (list === tracks) {
          queue.push(...(shuffle ? shuffled(fresh) : fresh))
          queueChanged()
        }
        return songRows(tracks, offset, name)
      }
    }
    /** Rows for the songs of a list from `offset` on. Clicking one plays the list from there. */
    function songRows(tracks, offset, name, most = Infinity) {
      return tracks.slice(offset, offset + most).map(track => {
        const plus = textButton('+ Add', () => add(track), 'add')
        plus.title = 'Add to the queue'
        plus.setAttribute('aria-label', `Add ${track.title} to the queue`)
        const item = songItem(track, () => {
          playSong(tracks, tracks.indexOf(track), name)
          show('player')
        }, plus, tracks.playlist && ['Remove from this playlist', async () => {
          const change = { action: 'ACTION_REMOVE_VIDEO', setVideoId: track.setId, removedVideoId: track.id }
          if (!await attempt(() => editPlaylist(tracks.playlist, change))) return
          if (last === track) last = tracks[tracks.indexOf(track) - 1] // the list goes on from there
          tracks.splice(tracks.indexOf(track), 1)
          item.gone = true // wayBack() may hold it
          item.remove()
        }])
        const soon = Object.assign(textButton('', () => add(track, me, true), 'soon soft'), { innerHTML: ICONS.soon, title: 'Play next', ariaLabel: `Play ${track.title} next` })
        plus.before(soon)
        return item
      })
    }
    function songItem(track, action, plus, remove) {
      const item = document.createElement('div'), more = document.createElement('button')
      item.className = 'item'
      item.track = track
      Object.assign(more, { type: 'button', className: 'more soft', title: 'More', innerHTML: ICONS.more })
      more.setAttribute('aria-label', `More for ${track.title}`)
      more.onclick = item.oncontextmenu = () => songMenu(more, track, remove)
      item.append(trackRow(track, action), plus ?? '', more)
      return item
    }
    /** Draws a list again after a change, unless the user went to another one, and without leaving the player. */
    function redraw(mine, draw) {
      if (viewing !== mine) return
      const playing = isAtPlayer(), small = compact
      compact = false // so that show() leaves the window as it is
      redrawing = true
      try { draw() } finally {
        compact = small
        redrawing = false
      } // before the player shows, which looks different on a disc
      if (playing) show('player')
    }
    async function open(id, name, back) {
      show('browse', name)
      backTo(back)
      const tracks = [], addPage = trackPages(name, tracks), tabs = $('tabs').firstChild
      const isMix = /^VLRD/.test(id) // YouTube Music made it
      const all = textButton('Play all', () => {
        const some = isMix ? fresher(tracks) : tracks
        playAll(some.length ? some : tracks, name)
        show('player')
      })
      let isTheirs = /^VL(?!LM|LL|WL|SE)/.test(id)
      const view = await fill(id, 'Nothing playable in here.', (items, header, editable) => {
        if (editable) isTheirs = false
        if (editable && !tracks.playlist) {
          tracks.playlist = id
          tracks.sortable = editable.sortable
          if (tabs.isConnected) $('tabs').append(textButton('Rename', rename), textButton('Delete', remove))
        }
        const rows = addPage(items, header)
        if (id.startsWith?.('MPREb')) for (const track of tracks) if (!track.links.some(isAlbum)) track.links.push([name, id]) // for the queue and the last songs
        if (tracks.length && !all.isConnected && tabs.isConnected) {
          // An album is known by another id there, which its page tells.
          const radio = id.startsWith?.('VL') ? id.replace('VL', 'RDAMPL') : find(header, 'playlistId').find(other => other.startsWith('RDAMPL'))
          const start = textButton('Radio', () => startRadio({ radio, title: name }))
          start.title = 'Play songs like these'
          tabs.after(all, ...(radio ? [start] : []), ...isMix ? [freshButton(app)] : [])
        }
        return rows
      })
      const place = button => {
        if (tabs.isConnected) return $('tabs').append(button)
        const { goOn } = view // the user is elsewhere, and may come back, see wayBack()
        view.goOn = () => { goOn?.(); $('tabs').append(button) }
      }
      if (view && tracks.length && isTheirs && loginKey()) {
        const take = textButton('Import', async () => {
          take.disabled = true
          await attempt(() => copyList(id, name))
          take.disabled = false
        }, 'give')
        take.title = 'Copy it into your own playlists'
        place(take)
      }
      if (view && tracks.length && friends.length) {
        const give = textButton('Send', () => pickFriend(give, friend => {
          const draft = draftFor(friend), use = () => {
            draft.name ||= name
            addFor(friend, tracks)
            makeFor(friend, wayBack())
          }
          if (draft.songs.every(song => tracks.some(({ id }) => id === song.id))) return use()
          openMenu(give, [[`Add to "${draft.name || 'New playlist'}"`, use], ['Replace that one', () => {
            Object.assign(draft, { name: '', words: '' })
            draft.songs.length = 0
            use()
          }]])
        }), 'give')
        give.title = 'Send it to a friend, after a look at it'
        place(give)
      }
      // Only once all songs are there: "after the last one" would mean another place before.
      if (!view || !tracks.sortable || !tracks.every(track => track.setId)) return
      view.sorter = (track, before) => {
        moveAfter(tracks, track, before)
        const next = tracks[tracks.indexOf(track) + 1]
        const change = { action: 'ACTION_MOVE_VIDEO_BEFORE', setVideoId: track.setId, movedSetVideoIdSuccessor: next?.setId }, mine = viewing
        attempt(() => editPlaylist(id, change)).then(done => { if (!done) redraw(mine, () => open(id, name, back)) })
      }
      if (viewing === view) sorting = view.sorter

      async function rename() {
        const mine = viewing, title = await ask('New name of the playlist', 'Rename', name)
        if (!title || title === name) return
        if (await attempt(() => editPlaylist(id, { action: 'ACTION_SET_PLAYLIST_NAME', playlistName: title }))) redraw(mine, () => open(id, title, back))
      }
      async function remove() {
        const mine = viewing
        if (!await ask(`Delete the playlist "${name}" from your account? This can't be undone.`, 'Delete')) return
        if (await attempt(() => api('playlist/delete', { playlistId: id.replace(/^VL/, '') }))) redraw(mine, back)
      }
    }

    /** An album, a playlist or an artist, with a sign for which one it is. */
    function cardRow(card, back) {
      const artist = card.id.startsWith('UC'), kind = /^(UC|MPLA)/.test(card.id) ? 'mic' : card.id.startsWith('MPREb') ? 'album' : 'playlist'
      const element = row(card, card.sub, '', () => (artist ? openArtist : open)(card.id, card.title, back))
      element.lastChild.innerHTML = ICONS[kind]
      return element
    }
    /** What an artist made. What YouTube Music suggests on their page is left out. */
    /** Opens the page of a song's album or artist, or asks which artist. */
    function goTo(track, album, anchor) {
      if (isFile(track)) return option('trayFiles') ? app.files.show(album ? track.album : track.artist) : undefined
      return attempt(async () => {
        const fits = link => isAlbum(link) === album
        if (!track.links?.some(fits)) {
          const song = find(await api('next', { videoId: track.id }), 'playlistPanelVideoRenderer')[0]
          track.links = linksOf(song?.longBylineText)
          if (!anchor.checkVisibility() || anchor === $('artist') && track !== current()) return // the user went somewhere else
        }
        const entries = track.links.filter(fits).map(([name, id]) => [name, () => (album ? open : openArtist)(id, name, wayBack())])
        if (entries.length > 1) openMenu(anchor, entries)
        else if (entries.length) entries[0][1]()
        else toast(`YouTube Music has no page for ${album ? 'the album of ' : ''}"${album ? track.title : track.artist}"`)
      })
    }
    /** Songs, artists and playlists like a song. Nothing plays until the user chooses something. */
    async function openRelated(track, back = wayBack()) {
      const again = () => openRelated(track, back)
      show('browse', 'Related music')
      backTo(back)
      const mine = viewing = {}
      note('Loading\u2026')
      emit('count', 'related.open', 1)
      try {
        const { tracks, related } = await radioPage(track), page = related && await api('browse', { browseId: related }).catch(() => undefined)
        if (viewing !== mine) return
        const shelf = name => find(page, 'musicCarouselShelfRenderer').find(({ header }) => text(header?.musicCarouselShelfBasicHeaderRenderer?.title) === name)?.contents
        const songsIn = name => find(shelf(name), 'musicResponsiveListItemRenderer').map(item => toTrack(item)).filter(({ id }) => id), cardsIn = name => once(find(shelf(name), 'musicTwoRowItemRenderer').map(toCard).filter(({ id }) => /^(UC|VL|MPREb)/.test(id)))
        const names = new Set([nameOf(track)]), like = songsIn('You might also like')
        const songs = Array.from({ length: Math.max(like.length, tracks.length) }, (_, i) => [like[i], tracks[i]]).flat().filter(song => song && song.id !== track.id && !names.has(nameOf(song)) && names.add(nameOf(song))).slice(0, 60)
        const back = () => openRelated(track, leave), parts = {
          Songs: () => songRows(songs, 0, `Like ${track.title}`), Artists: () => cardsIn('Similar artists').map(card => relatedCard(card)),
          Playlists: () => cardsIn('Recommended playlists').map(card => relatedCard(card)), Versions: () => songRows(songsIn('Other performances').filter(({ id }) => id !== track.id), 0, `Versions of ${track.title}`),
        }
        const relatedCard = card => {
          const element = cardRow(card)
          element.onclick = () => (card.id.startsWith('UC') ? openArtist : open)(card.id, card.title, wayBack()) // to the same place
          return element
        }
        const kept = Object.fromEntries(Object.entries(parts).map(([name, make]) => [name, make()]).filter(([, rows]) => rows.length)), all = Object.keys(kept)
        if (!all.length) return note(`YouTube Music has nothing like "${track.title}"`)
        const put = name => {
          const words = { Songs: `Songs like "${track.title}"`, Artists: `Artists like ${track.artist}`, Playlists: `Playlists with music like "${track.title}"`, Versions: `Others who play "${track.title}", and live` }
          turning = true
          $('list').scrollTop = 0
          $('list').replaceChildren(make('p', words[name], 'hint'), ...kept[name])
          for (const chip of $('tabs').querySelectorAll('[data-name]')) chip.ariaPressed = chip.dataset.name === name
        }
        if (all.length > 1) $('tabs').append(...chips(all, all[0], put))
        put(all[0])
      } catch (error) {
        if (viewing !== mine) return
        if (error === SIGNED_OUT) askSignIn(error.message)
        else note(`Couldn't load this. ${error.message}`, 'Try again', again)
      }
    }
    async function openArtist(id, name, back) {
      const again = () => openArtist(id, name, back)
      show('browse', name)
      backTo(back)
      const mine = viewing = {}
      note('Loading\u2026')
      try {
        const page = await api('browse', { browseId: id })
        if (viewing !== mine) return
        const rows = [...find(page, 'musicShelfRenderer'), ...find(page, 'musicCarouselShelfRenderer')].flatMap(shelf => {
          const top = shelf.header?.musicCarouselShelfBasicHeaderRenderer, title = text(shelf.title ?? top?.title)
          const items = [...find(shelf.contents, 'musicResponsiveListItemRenderer'), ...find(shelf.contents, 'musicTwoRowItemRenderer')]
          const tracks = items.map(item => toTrack(item)).filter(track => track.id)
          const isMade = card => card.id?.startsWith('MPREb') || title.startsWith('Playlists') && card.id?.startsWith('VL')
          const cards = tracks.length ? [] : items.map(toCard).filter(isMade)
          if (!tracks.length && !cards.length) return []
          const { browseId, params } = (shelf.bottomEndpoint ?? top?.moreContentButton?.buttonRenderer.navigationEndpoint)?.browseEndpoint ?? {}
          const rest = browseId?.startsWith('VL') ? browseId : { browseId, params }, label = `${name}: ${title === 'Top songs' ? 'Songs' : title}`
          // Some of these links lead back to the artist, and to an empty page.
          const all = browseId && browseId !== id && textButton('Show all', () => {
            if (tracks.length) return open(rest, label, again)
            show('browse', label)
            backTo(again)
            fill(rest, 'Nothing in here.', items => items.map(toCard).filter(isMade).map(card => cardRow(card, again)))
          }, 'add')
          if (all) all.setAttribute('aria-label', `Show all: ${title}`)
          return [line(title, all || ''), ...(tracks.length ? songRows(tracks, 0, `${name}: ${title}`) : cards.map(card => cardRow(card, again)))]
        })
        if (rows.length) $('list').replaceChildren(...rows)
        else note('Nothing playable in here.')
      } catch (error) {
        if (viewing !== mine) return
        if (error === SIGNED_OUT) askSignIn(error.message)
        else note(`Couldn't load this. ${error.message}`, 'Try again', again)
      }
    }

    /** With these songs, or with those of another playlist. */
    async function createPlaylist(name, videoIds, sourcePlaylistId) {
      const title = name.replace(/[<>]/g, '').trim().slice(0, 150) || 'Playlist' // YouTube refuses these signs
      if (!(await api('playlist/create', { title, privacyStatus: 'PRIVATE', videoIds, sourcePlaylistId })).playlistId) throw new Error("YouTube Music didn't create the playlist.")
    }
    async function newPlaylist(track) {
      const mine = viewing, title = await ask('Name of the new playlist', 'Create', '')
      if (!title) return
      if (!await attempt(() => createPlaylist(title, track && [track.id]))) return
      toast(track ? `Added "${track.title}" to "${title}"` : `Created "${title}"`)
      if (!track) redraw(mine, () => library('Playlists'))
    }

    async function choosePlaylist(anchor, track) {
      await attempt(async () => {
        const lists = await playlistsFor(track)
        if (!anchor.checkVisibility()) return // the user went somewhere else
        openMenu(anchor, [['New playlist\u2026', () => newPlaylist(track)], ...lists.map(list => [list.name, () => addToPlaylist(list, track)])])
      })
    }
    /** The name and id of each playlist that a song can be added to. */
    const playlistsFor = async track => find(await api('playlist/get_add_to_playlist', { videoIds: [track.id], excludeWatchLater: true }), 'playlistAddToOptionRenderer').map(list => ({ name: text(list.title), id: list.playlistId }))
    async function addToPlaylist({ name, id }, track) {
      // The liked songs are no playlist that can be changed: YouTube answers with error 400. A like is what adds to them.
      const isLiked = /^(VL)?(LM|LL)$/.test(id)
      if (await (isLiked ? rate('LIKE', track, true) : attempt(() => editPlaylist(id, { action: 'ACTION_ADD_VIDEO', addedVideoId: track.id })))) toast(`Added "${track.title}" to "${name}"`)
    }

    // ---------- changing the order by dragging ----------

    function moveAfter(tracks, track, before) {
      tracks.splice(tracks.indexOf(track), 1)
      tracks.splice(tracks.indexOf(before) + 1, 0, track)
    }
    const ROW = 56, CELL = [156, 3] // how high a line is, and in the grid how many are side by side. The same as in the styles
    const isGrid = () => option('trayGrid') === 1
    $('list').ondragstart = event => event.preventDefault() // the browser's own dragging of pictures
    $('list').onpointerdown = event => {
      const box = $('list'), item = event.target.closest('.item:not(.finds *)')
      // A finger scrolls the list instead.
      if (!sorting || !item || event.pointerType !== 'mouse' || event.button || event.target.closest('.add, .more')) return
      const dropped = sorting, start = item.previousElementSibling
      let x = event.clientX, y = event.clientY, scroll
      const place = () => {
        const { parentNode } = item, rows = [...parentNode.children], area = parentNode.getBoundingClientRect(), top = area.top - (parentNode === box ? box.scrollTop : 0)
        const [high, across] = parentNode === box && isGrid() ? CELL : [ROW, 1], beside = Math.min(across - 1, Math.max(0, Math.floor((x - area.left) / area.width * across)))
        const to = Math.min(rows.length - 1, Math.max(0, Math.floor((y - top) / high)) * across + beside), from = rows.indexOf(item)
        if (from >= 0 && to !== from) rows[to][to > from ? 'after' : 'before'](item)
      }
      box.onpointermove = move => {
        if (!move.buttons) return box.onpointerup() // let go outside the list
        if (!scroll && Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) < 6) return // still a click
        x = move.clientX
        y = move.clientY
        if (!scroll) {
          box.setPointerCapture(event.pointerId) // also keeps the row from being clicked
          item.classList.add('dragged')
          box.classList.add('dragging')
          scroll = setInterval(() => {
            const { top, bottom } = box.getBoundingClientRect()
            box.scrollTop += y < top + 30 ? -8 : y > bottom - 30 ? 8 : 0
            place()
          }, 16)
        }
        place()
      }
      box.onpointerup = box.onpointercancel = () => {
        box.onpointermove = box.onpointerup = box.onpointercancel = null
        clearInterval(scroll)
        item.classList.remove('dragged')
        box.classList.remove('dragging')
        if (item.isConnected && item.previousElementSibling !== start) dropped(item.track, item.previousElementSibling?.track)
        drawQueue() // it waits while a song is being dragged
      }
    }
    // The same with the keyboard: Alt and an arrow.
    $('list').onkeydown = event => {
      const item = event.target.closest('.item:not(.finds *)'), inGrid = isGrid() && item?.parentNode === $('list'), up = ['ArrowUp', inGrid && 'ArrowLeft'].includes(event.key)
      if (!sorting || !item || !event.altKey || !(up || ['ArrowDown', inGrid && 'ArrowRight'].includes(event.key))) return
      event.preventDefault()
      const all = [...item.parentNode.children], far = inGrid && /Up|Down/.test(event.key) ? CELL[1] : 1 // a whole line of the grid
      const other = all[all.indexOf(item) + (up ? -far : far)]
      if (!other) return
      other[up ? 'before' : 'after'](item)
      event.target.focus()
      sorting(item.track, item.previousElementSibling?.track)
    }

    function drawGrid() {
      $('list').classList.toggle('grid', isGrid())
      $('grid').innerHTML = isGrid() ? ICONS.rows : ICONS.grid
      $('grid').title = $('grid').ariaLabel = isGrid() ? 'List view' : 'Grid view'
    }
    $('grid').onclick = () => {
      localStorage.trayGrid = Number(!isGrid())
      drawGrid()
      for (const image of $('list').querySelectorAll('.row img')) if (/=[ws]\d/.test(image.src)) image.src = sized(image.src, pictureSize())
    }
    drawGrid()

    const askSignIn = message => note(message, 'Sign in with Google', () => { location.href = SIGN_IN })

    /** One button for each name. `pick` gets the name of the one that was clicked. */
    const chips = (names, chosen, pick) => names.map(name => {
      const chip = textButton(name, () => pick(name))
      chip.dataset.name = name
      chip.setAttribute('aria-pressed', name === chosen)
      return chip
    })

    // ---------- sessions: mixes above the playlists ----------

    /** The artists the user listened to the most lately, as pairs of a name and an id. */
    function favorites() {
      const songs = recentSongs().filter(song => secondsOf(song) >= HEARD), found = new Map()
      songs.forEach((song, i) => {
        const [name, id] = song.links?.find(link => !isAlbum(link)) ?? []
        if (id) found.set(id, { name, score: (found.get(id)?.score ?? 0) + Math.min(600, secondsOf(song)) * (1 - i / 100) })
      })
      return [...found].sort(([, a], [, b]) => b.score - a.score).slice(0, 4).map(([id, { name }]) => [name, id])
    }
    // The usual genres with their color. The rest comes from YouTube's list.
    const GENRES = {
      Rock: '#d0393f', Metal: '#8b63f0', 'Indie & alternative': '#2ba99b', 'Dance & electronic': '#2f9fd6', 'Hip-hop': '#d9822b', Pop: '#d94fa3',
      'R&B & soul': '#a04fd9', Jazz: '#4f7fd9', Blues: '#3b63c4', 'Folk & acoustic': '#4c9a4a', Classical: '#8c94a3', 'Reggae & caribbean': '#c9a227',
    }
    const once = cards => cards.filter(({ id }, i) => cards.findIndex(card => card.id === id) === i)
    /** The genres at YouTube, first those that these playlists are named after, which have the user's artists, then the usual ones. */
    function sortGenres(all, titles) {
      const plain = words => ` ${words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
      const usual = Object.keys(GENRES), place = name => usual.includes(name) ? usual.indexOf(name) : 99
      return all.map(genre => {
        return { ...genre, count: titles.filter(title => genre.name.split(' & ').some(part => plain(title).includes(plain(part)))).length }
      }).sort((a, b) => b.count - a.count || place(a.name) - place(b.name))
    }
    /** YouTube's playlists for the styles of these artists, for the whole world and for everybody, the artists' newest singles, single songs, its genres, and what went wrong if not all of it could be loaded. */
    async function findSessions(artists) {
      let problem
      const singles = [] // of each artist
      const get = body => api('browse', body).catch(error => { problem = error }) // the others are still there
      const cardsOf = page => find(page, 'musicTwoRowItemRenderer').map(toCard).filter(({ id }) => id?.startsWith('VL'))
      const start = get({ browseId: 'FEmusic_home' })
      const [songs, home, charts, genres, ...pages] = await Promise.all([
        option('trayPicks') ? start.then(recommend).catch(error => { problem = error }) : undefined,
        start.then(cardsOf),
        get({ browseId: 'FEmusic_charts', formData: { selectedValues: ['ZZ'] } }).then(cardsOf),
        get({ browseId: 'FEmusic_moods_and_genres' }).then(page => find(find(page, 'gridRenderer').find(({ header }) => text(header?.gridHeaderRenderer?.title) === 'Genres'), 'musicNavigationButtonRenderer')
          .map(({ buttonText, solid, clickCommand }) => ({ name: text(buttonText), color: `#${(solid?.leftStripeColor >>> 0).toString(16).slice(-6).padStart(6, '0')}`, params: clickCommand?.browseEndpoint?.params }))),
        ...artists.map(([artist, id], n) => get({ browseId: id }).then(page => {
          if (page) keepArtist(id, page)
          // Some are there twice, with another id.
          singles[n] = albumsOf(page).filter(({ sub }) => /^Single\b/.test(sub)).filter(({ title }, i, all) => all.findIndex(card => card.title === title) === i)
            .slice(0, 3).map(card => ({ ...card, sub: artist }))
          return cardsOf(featuredOn(page))
        })),
      ])
      const styles = new Map()
      pages.forEach((cards, n) => cards.forEach((card, i) => {
        const same = styles.get(card.id)
        // What several of the artists are on comes first, then the first ones of each artist.
        if (same) same.place -= 100
        else styles.set(card.id, { ...card, sub: `Like ${artists[n][0]}`, place: i })
      }))
      const best = [...styles.values()].sort((a, b) => a.place - b.place).slice(0, 4)
      // The ones that YouTube makes for this account come before those for everybody.
      const isOwn = ({ id }) => id.startsWith('VLRDTMAK')
      const rest = once(home).filter(({ id }) => id.startsWith('VLRD') && !best.some(card => card.id === id)).sort((a, b) => isOwn(b) - isOwn(a)).slice(0, 5)
      const cards = [...best, ...charts.slice(0, 2).map(card => ({ ...card, sub: 'Worldwide' })), ...rest.map(card => ({ ...card, sub: isOwn(card) ? 'For you' : 'Suggested' }))]
        .map(({ id, title, sub, thumb }) => ({ id, title, sub, thumb }))
      return { cards, songs, singles: once([0, 1, 2].flatMap(i => singles.flatMap(own => own[i] ?? []))), genres: sortGenres(genres, pages.flatMap(cards => cards.map(({ title }) => title))), problem }
    }
    /** The playlists of YouTube that an artist is on, from the artist's page. */
    const featuredOn = page => find(page, 'musicCarouselShelfRenderer').find(({ header }) => text(header?.musicCarouselShelfBasicHeaderRenderer?.title) === 'Featured on')
    /** Up to 20 single songs that weren't heard here yet: like the ones played most, others each day, in turns with those that YouTube has for this account on its start page. */
    async function recommend(home) {
      const starts = oneEach(mostPlayed().filter(isOnYouTube).slice(0, 20).sort((a, b) => placeToday(a) - placeToday(b)), 3)
      const own = find(home, 'musicCarouselShelfRenderer').map(shelf => find(shelf.contents, 'musicResponsiveListItemRenderer').map(item => toTrack(item)).filter(({ id }) => id)).find(songs => songs.length) ?? []
      const similar = starts.length ? await mixOf(starts) : []
      const lists = !starts.length ? [own] : loginKey() ? [similar, own] : [similar] // without an account and a song, those for everybody
      const names = new Set([...known(), ...dislikedNames()])
      return Array.from({ length: Math.max(...lists.map(({ length }) => length)) }, (_, i) => lists.map(songs => songs[i])).flat()
        .filter(song => song && !names.has(nameOf(song)) && names.add(nameOf(song))).slice(0, 20)
        .map(({ id, title, artist, length, thumb, links, like }) => ({ id, title, artist, length, thumb, links, like }))
    }
    /** The radios of these songs, in turns: the first song of each, then the second ones, and so on. */
    async function mixOf(starts) {
      const answers = await Promise.allSettled(starts.map(song => radioPage(song)))
      const radios = answers.flatMap(({ value }) => value ? [value.tracks] : [])
      if (!radios.length) throw answers[0]?.reason ?? new Error('Play a few songs first.')
      return Array.from({ length: Math.max(...radios.map(({ length }) => length)) }, (_, i) => radios.map(tracks => tracks[i])).flat().filter(Boolean)
    }
    /** Up to `count` of these songs, each by another artist. */
    const oneEach = (songs, count) => songs.filter(({ artist }, i) => songs.findIndex(song => song.artist === artist) === i).slice(0, count)
    const heardSongs = () => recentSongs().filter(song => isOnYouTube(song) && secondsOf(song) >= HEARD)
    const dislikedNames = () => recentSongs().filter(song => likeOf(song) === 'DISLIKE').map(nameOf)
    /** Songs like the ones the user listens to, without those already heard for longer than a few seconds. */
    async function unheard() {
      listen()
      const heard = heardSongs(), starts = oneEach([...shuffled(heard.slice(0, 20)), ...heard.slice(20)], 5)
      const elsewhere = loginKey() ? api('browse', { browseId: 'FEmusic_history' }).then(page => find(page, 'musicResponsiveListItemRenderer').map(item => toTrack(item)), () => []) : []
      const mixed = await mixOf(starts)
      const short = new Set(recentSongs().filter(song => secondsOf(song) < HEARD).map(nameOf)) // the account's history has these too
      const names = new Set([...known(), ...heard.map(nameOf), ...dislikedNames(), ...(await elsewhere).map(nameOf).filter(name => !short.has(name))])
      return mixed.filter(track => track.like !== 'LIKE' && !names.has(nameOf(track)) && names.add(nameOf(track))).slice(0, 50)
    }
    /** A number for a song that is another one each day, to sort by. */
    const placeToday = ({ id }) => [...new Date().toDateString() + id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt()) >>> 0, 0)
    /** Songs the user knows and others like them. It starts from other songs each day, whatever is played meanwhile. */
    async function dailyMix() {
      listen()
      const names = new Set(dislikedNames())
      return (await mixOf(oneEach(heardSongs().sort((a, b) => placeToday(a) - placeToday(b)), 3))).filter(track => !names.has(nameOf(track)) && names.add(nameOf(track))).slice(0, 120) // songsOf() takes 50
    }
    const albumsOf = page => once(find(page, 'musicTwoRowItemRenderer').map(toCard).filter(({ id }) => id?.startsWith('MPREb')))
    /** The latest albums and singles of the artists the user listens to. */
    async function latest() {
      const artists = favorites(), answers = await Promise.allSettled(artists.map(([, id]) => api('browse', { browseId: id })))
      if (answers.every(({ value }) => !value)) throw answers[0]?.reason ?? new Error('Play a few songs first.')
      const newest = cards => cards.sort((a, b) => b.year - a.year)
      // Ten of each, or one busy artist would fill the page.
      return newest(once(answers.flatMap(({ value }, n) => newest(albumsOf(value).map(card => ({ ...card, year: Number(/\b(?:19|20)\d\d\b/.exec(card.sub)?.[0] ?? 0) }))).slice(0, 10).map(card => ({ ...card, sub: `${artists[n][0]} \u2022 ${card.sub}` })))))
    }
    /** A page with songs, or with playlists and albums. `back` leads to where it was opened. `forget` makes `load` find others. */
    async function openMix(name, load, hasSongs = true, back = wayBack(), forget) {
      const again = () => openMix(name, load, hasSongs, back, forget)
      show('browse', name)
      backTo(back)
      const mine = viewing = {}
      note('Loading\u2026')
      try {
        const found = await load()
        if (viewing !== mine) return
        if (!found.length) return note('Nothing new was found this time.', 'Try again', again)
        if (hasSongs) $('tabs').append(textButton('Play all', () => {
          playAll(found, name)
          show('player')
        }))
        if (MIXES[name]) $('tabs').append(freshButton(app, again))
        if (forget) $('tabs').append(textButton('Other songs', () => {
          forget()
          again()
        }))
        $('list').replaceChildren(...hasSongs ? songRows(found, 0, name) : found.map(card => {
          const element = cardRow(card)
          element.onclick = () => open(card.id, card.title, wayBack()) // to the same place
          return element
        }))
      } catch (error) {
        if (viewing !== mine) return
        if (error === SIGNED_OUT) askSignIn(error.message)
        else note(`Couldn't load this. ${error.message}`, 'Try again', again)
      }
    }
    // shortcut: a page of a genre is up to 3 MB and shows its first 100 playlists. Ask for less when YouTube allows it.
    const openGenre = ({ name, params }) => openMix(name, async () => once(find(await api('browse', { browseId: 'FEmusic_moods_and_genres_category', params }), 'musicTwoRowItemRenderer').map(toCard).filter(({ id }) => id?.startsWith('VL'))).slice(0, 100), false)

    const drawing = name => document.createRange().createContextualFragment(ICONS[name])
    /** A button of the hub with a picture and two texts. The picture is `thumb`, an address, or `art`, the name of an icon. */
    function tile(cls, { title, sub, thumb, art = 'note' }, action) {
      const element = textButton('', action, cls), image = document.createElement(thumb ? 'img' : 'i'), names = document.createElement('div')
      if (thumb) Object.assign(image, { loading: 'lazy', alt: '', src: sized(thumb, 120) })
      else image.append(drawing(art))
      names.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('small'), { textContent: sub }))
      element.title = title
      element.append(image, names)
      return element
    }
    const SPANS = { 'Last 7 days': 7, 'Last 30 days': 30, 'All time': 0 }
    const spanName = () => localStorage.trayTopSpan in SPANS ? localStorage.trayTopSpan : 'All time'
    /** Buttons for the time that the songs played most are of. */
    const spanChips = draw => chips(Object.keys(SPANS), spanName(), name => {
      localStorage.trayTopSpan = name
      draw()
    })
    /** The plays of each day are only known since 0.9.3. Says so for as long as that matters, or nothing. */
    function sinceWhen() {
      const first = new Date(), since = localStorage.trayCounted
      first.setDate(first.getDate() - SPANS[spanName()] + 1)
      return SPANS[spanName()] && since > dayName(first) ? `Counted since ${new Date(`${since}T12:00`).toLocaleDateString('en', { month: 'long', day: 'numeric' })}` : ''
    }
    /** How often a song was played and how long that was, in two lines. */
    function tally({ plays, seconds, rough }) {
      const element = make('small', `${plays} ${plays === 1 ? 'play' : 'plays'}\n${rough ? '~ ' : ''}${span(seconds)}`, 'tally')
      if (rough) element.title = 'About this long: versions before 0.9.3 only counted the plays'
      return element
    }
    /** All of the songs played most, with the buttons for the time. */
    function openTop(back = wayBack()) {
      const isHere = heading === 'Top songs'
      show('browse', 'Top songs')
      backTo(back)
      viewing = {}
      listen()
      if (isHere) turning = false
      const songs = mostPlayed(SPANS[spanName()]), rows = songRows(songs, 0, 'Top songs'), since = sinceWhen()
      rows.forEach((item, i) => item.firstChild.lastChild.replaceWith(tally(songs[i])))
      const all = Object.assign(textButton('', () => { playAll(songs, 'Top songs'); show('player') }), { innerHTML: ICONS.play, title: 'Play all', ariaLabel: 'Play all' })
      $('tabs').append(...spanChips(() => openTop(back)), ...songs.length ? [all] : [])
      if (!songs.length) return note(since ? `Nothing was played in this time yet. ${since}.` : 'Songs you play here will show up in this list.')
      $('list').replaceChildren(...since ? [make('p', `${since}.`, 'hint')] : [], ...rows)
    }
    /** The first five of the songs played most, and a button for all of them. */
    const topSongs = top => [
      ...top.slice(0, 5).map((song, i) => {
        const element = tile('place', { ...song, sub: song.artist }, () => {
          playSong(top, i, 'Top songs')
          show('player')
        })
        element.track = song
        element.prepend(make('span', i + 1))
        element.append(tally(song))
        return element
      }),
      ...top.length > 5 ? [textButton(`See all ${top.length}`, () => openTop(), 'all')] : [],
    ]
    let unfolded // the title of the line that is open in the hub
    /** A line of the hub. A click unfolds it and folds the others. It hides until `put` gives it a preview, small pictures and a function that makes what is inside. */
    function hubLine(title, art) {
      const element = document.createElement('details'), head = document.createElement('summary'), names = document.createElement('div'), small = document.createElement('small'), peek = document.createElement('span'), box = document.createElement('div')
      let make = () => []
      const fold = open => {
        element.open = open
        box.replaceChildren(...open ? make() : []) // the pictures only load when someone wants to see them
      }
      head.dataset.name = title
      peek.className = 'peek'
      names.append(Object.assign(document.createElement('b'), { textContent: title }), small)
      head.append(drawing(art), names, peek, drawing('ahead'))
      element.append(head, box)
      head.onclick = event => {
        event.preventDefault() // the browser would do it later, and the list would jump
        const { top } = head.getBoundingClientRect(), list = $('list'), opens = !element.open
        unfolded = opens ? title : undefined
        for (const other of element.parentNode.children) other.fold?.(opens && other === element)
        list.scrollTop += head.getBoundingClientRect().top - top // the line stays under the mouse, if it can
        const below = element.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom
        if (opens && below > 0) list.scrollBy({ top: below, behavior: calm.matches ? 'auto' : 'smooth' })
      }
      element.hidden = true
      element.fold = fold
      element.put = (inside, pictures, cls, work) => {
        element.hidden = !inside
        small.textContent = inside
        peek.replaceChildren(...pictures)
        box.className = cls
        make = work
        fold(Boolean(inside) && unfolded === title)
      }
      return element
    }
    /** The first of these names, as many as fit in a line of the hub, and how many more there are. */
    function some(names, fits = 20) {
      const all = [...new Set(names)]
      let count = 1
      while (count < all.length && all.slice(0, count + 1).join(', ').length <= fits) count++
      return all.length > count ? `${all.slice(0, count).join(', ')} and ${all.length - count} more` : all.join(', ')
    }
    /** Plays the first song of a single, and then songs like it. */
    async function playSingle({ id, title }, card) {
      listen()
      const mine = ++started // of two quick clicks, the last one counts
      card.setAttribute('aria-busy', true)
      await attempt(async () => {
        const tracks = []
        await browse(id, (items, header) => { tracks.push(...items.map(item => toTrack(item, header)).filter(track => track.id)) })
        if (!tracks.length) throw new Error(`"${title}" can't be played here.`)
        if (mine !== started) return // something else was started meanwhile
        const [song] = tracks
        if (!song.links.some(isAlbum)) song.links.push([title, id])
        if (option('trayKeepQueue') && current() && !isGuest()) {
          playNow(song)
          show('player')
        } else await startRadio(song, false, true)
      })
      card.removeAttribute('aria-busy')
    }
    const MIXES = { 'Daily mix': dailyMix, 'Never heard': unheard }
    const mixes = {} // what they found, so that the button plays the songs that the user saw
    /** The songs of one of these mixes. A new choice comes each day, and of songs never heard every half hour. */
    async function songsOf(name) {
      listen()
      const day = new Date().toDateString(), kept = mixes[name]
      if (kept?.day !== day || name === 'Never heard' && Date.now() - kept.at > 1800e3) {
        const mine = mixes[name] = { day, at: Date.now(), songs: MIXES[name]() }
        const forget = () => { if (mixes[name] === mine) delete mixes[name] }
        mine.songs.then(songs => { if (!songs.length) forget() }, forget)
      }
      const mine = mixes[name], found = await mine.songs, gone = new Set([...dislikedNames(), ...name === 'Never heard' ? known() : [], ...option('trayFresh') ? lately() : []])
      const songs = found.filter(song => !gone.has(nameOf(song))).slice(0, 50)
      if (songs.length || mine !== kept) return songs
      if (mixes[name] === mine) delete mixes[name] // all of them were heard by now
      return songsOf(name)
    }
    /** Shows what is in a mix. For songs never heard, there is a button for others. */
    const openStart = name => openMix(name, () => songsOf(name), true, wayBack(), name === 'Never heard' && (() => { delete mixes[name] }))
    /** Two buttons in one: the round one plays the mix, and its name opens it. */
    function startTile(name, sub) {
      const element = document.createElement('div'), go = textButton('', () => playMix(name, element), 'go'), look = textButton('', () => openStart(name), 'look'), names = document.createElement('div'), sign = document.createElement('i')
      sign.append(drawing('play'))
      go.append(sign)
      names.append(Object.assign(document.createElement('b'), { textContent: name }), Object.assign(document.createElement('small'), { textContent: sub }))
      look.append(names, drawing('ahead'))
      go.title = go.ariaLabel = `Play ${name}`
      look.title = `See the songs of ${name}`
      element.className = 'start'
      element.append(go, look)
      return element
    }
    /** Finds the songs of a mix and plays them at once. */
    async function playMix(name, element) {
      const mine = ++started, view = viewing, small = element.querySelector('small'), button = element.firstChild, sub = small.textContent
      button.disabled = true
      element.setAttribute('aria-busy', true)
      small.textContent = 'Finding songs\u2026'
      await attempt(async () => {
        const tracks = await songsOf(name)
        if (mine !== started) return // something else was started meanwhile
        if (!tracks.length) throw new Error('Nothing new was found this time.')
        playAll(tracks, name)
        if (viewing === view) show('player') // or the user looks at something else by now
      })
      button.disabled = false
      element.removeAttribute('aria-busy')
      small.textContent = sub
    }
    const HUB = Object.keys(SETTINGS.Hub), hasHub = () => HUB.some(name => option(name))
    let sessionsSoon // while they load
    /** The first tab. It shows what was found last time until there is something newer. */
    function hub() {
      const element = document.createElement('section'), starts = document.createElement('div'), lines = document.createElement('div'), hint = document.createElement('p')
      const all = { trayPicks: hubLine('Recommended songs', 'spark'), traySessions: hubLine('Mixes', 'playlist'), traySingles: hubLine('Latest singles', 'album'), trayMostPlayed: hubLine('Most played', 'flame'), trayGenres: hubLine('Genres', 'guitar'), traySuggestions: hubLine('New releases and charts', 'radar') }
      const shown = Object.keys(all).filter(name => option(name))
      listen()
      const top = mostPlayed(), heard = heardSongs(), artists = favorites(), signedIn = Boolean(loginKey())
      const saved = JSON.parse(localStorage.traySessionCards ?? '{}'), isOurs = saved.singles && saved.signedIn === signedIn // 0.8.5 kept no singles
      const say = (message, label, action) => {
        hint.replaceChildren(message, ...label ? [textButton(label, action)] : [])
        hint.hidden = !message
      }
      const pictures = cards => cards.filter(({ thumb }) => thumb).slice(0, 3).map(({ thumb }) => Object.assign(document.createElement('img'), { loading: 'lazy', alt: '', src: sized(thumb, 60) }))
      const put = (name, items, ...rest) => all[name].put(...items.length ? rest : ['', [], '', () => []])
      const draw = ({ cards, singles, genres, songs = [] }) => {
        const isWorld = ({ sub }) => sub === 'Worldwide', mixes = cards.filter(card => !isWorld(card)), world = cards.filter(isWorld)
        const page = item => tile('cell', item, () => open(item.id, item.title, wayBack()))
        const like = mixes.flatMap(({ sub }) => /^Like (.+)/.exec(sub)?.[1] ?? [])
        put('trayPicks', songs, some(songs.map(({ title }) => title)), pictures(songs), '', () => [
          ...songRows(songs, 0, 'Recommended songs').slice(0, 5),
          ...songs.length > 5 ? [textButton(`See all ${songs.length}`, () => openMix('Recommended songs', async () => songs), 'all')] : [],
        ])
        put('traySessions', mixes, like.length ? `Like ${some(like, 15)}` : some(mixes.map(({ title }) => title)), pictures(mixes), 'two', () => mixes.map(page))
        put('traySingles', singles, some(singles.map(({ sub }) => sub)), pictures(singles), 'two', () => singles.map(single => {
          const element = tile('cell', single, () => playSingle(single, element)), sign = document.createElement('span')
          element.title = `Play ${single.title}`
          sign.append(drawing('play'))
          element.append(sign)
          return element
        }))
        put('trayMostPlayed', top.length < 3 ? [] : top, some(top.map(({ title }) => title)), pictures(top), '', () => {
          localStorage.trayTopSpan = 'All time' // what this line shows, and then also the page with all of them
          return topSongs(top)
        })
        const dot = ({ name, color }) => {
          const element = document.createElement('i')
          element.style.setProperty('--genre', GENRES[name] ?? color)
          return element
        }
        put('trayGenres', genres, some(genres.map(({ name }) => name.split(' & ')[0]), 22), genres.slice(0, 4).map(dot), 'two', () => {
          const kinds = genres.map(genre => {
            const element = textButton('', () => openGenre(genre), 'kind')
            element.title = genre.name
            element.append(dot(genre), Object.assign(document.createElement('b'), { textContent: genre.name }))
            return element
          })
          const rest = kinds.splice(12)
          if (rest.length < 3) return [...kinds, ...rest]
          const all = textButton(`See all ${genres.length}`, () => {
            all.replaceWith(...rest)
            rest[0].focus({ preventScroll: true })
          }, 'all')
          return [...kinds, all]
        })
        put('traySuggestions', [1], some(['New albums', ...world.map(({ title }) => title)], 40), [], 'two', () => [
          tile('cell', { title: 'New releases', sub: 'Albums & singles', art: 'album' }, () => openMix('New releases', async () => albumsOf(await api('browse', { browseId: 'FEmusic_new_releases_albums' })), false)),
          ...artists.length ? [tile('cell', { title: 'From your artists', sub: 'Their latest', art: 'mic' }, () => openMix('New from your artists', latest, false))] : [],
          ...world.map(page),
        ])
      }
      element.className = 'hub'
      starts.className = 'starts'
      hint.className = 'hint'
      say('')
      if (option('trayLounge')) element.append(lounge)
      element.append(...app.books.shelf(true))
      if (option('trayStarts')) {
        if (heard.length) starts.append(startTile('Daily mix', 'Songs you know'), startTile('Never heard', 'New to you'))
        element.append(heard.length ? starts : Object.assign(document.createElement('p'), { className: 'hint', textContent: 'Play a few songs, and mixes made for you show up here.' }))
        if (heard.length) element.append(freshLine(app))
      }
      lines.append(...shown.map(name => all[name]))
      element.append(lines, hint)
      draw(isOurs ? saved : { cards: [], singles: [], genres: [] })
      // Six hours, or at once when there are artists to go by for the first time. The most played ones are only on this PC.
      const isOld = !isOurs || Date.now() - saved.at > 6 * 3600e3 || !saved.byArtists && artists.length || option('trayPicks') && !saved.songs || saved.singles.some(({ sub }) => sub.startsWith('Single \u2022')) || [12, 13, 14].includes(saved.genres.length) // as 0.8.6 and 0.9.0 had them, fewer
      const isEmpty = () => shown.every(name => all[name].hidden)
      const refresh = () => {
        const first = !isOurs || isEmpty()
        if (first) say('Loading\u2026')
        sessionsSoon ??= findSessions(artists).finally(() => { sessionsSoon = undefined })
        sessionsSoon.then(({ problem, ...found }) => {
          say('')
          if (problem === SIGNED_OUT) say(problem.message, 'Sign in with Google', () => { location.href = SIGN_IN })
          else if (problem && first) say(`Couldn't load everything. ${problem.message}`, 'Try again', refresh)
          if (problem && isOurs) found = { cards: saved.cards, singles: saved.singles, genres: found.genres.length ? found.genres : saved.genres, songs: saved.songs?.length ? saved.songs : found.songs } // better than a part of the new ones
          if (!found.cards.length) return
          const at = Date.now() - (problem ? 6 * 3600e3 - 600e3 : 0) // or again in ten minutes
          if (option('trayPicks')) found.songs ??= [] // it was tried, and will be again with the rest
          localStorage.traySessionCards = JSON.stringify({ at, signedIn, byArtists: artists.length > 0, ...found })
          draw(found)
          if (!problem && isEmpty()) say('Nothing new was found this time.', 'Try again', refresh)
        })
      }
      if (isOld && shown.some(name => name !== 'trayMostPlayed')) refresh()
      return element
    }

    function library(tab = hasHub() ? 'Hub' : 'Playlists') {
      show('browse', 'Library')
      Object.assign($('list'), { onscroll: null, scrollTop: 0 })
      turning = true // also from one tab to another
      sorting = undefined
      const ownTabs = option('trayFiles') ? ['Files'] : []
      if (tab === 'Files' && ownTabs.length) {
        $('tabs').replaceChildren(...chips([...hasHub() || !loginKey() ? ['Hub'] : [], ...loginKey() ? Object.keys(TABS) : [], ...ownTabs], tab, library))
        app.files.draw($('list'))
        return beat()
      }
      if (!loginKey()) {
        $('tabs').replaceChildren(...ownTabs.length ? chips(['Hub', ...ownTabs], 'Hub', library) : [])
        viewing = {}
        if (!hasHub()) return askSignIn('Sign in to see your playlists and saved music.')
        const signIn = tile('alone', { title: 'Sign in with Google', sub: 'For your playlists and saved music', art: 'library' }, () => { location.href = SIGN_IN }), part = hub()
        signIn.append(drawing('ahead'))
        part.prepend(signIn)
        $('list').replaceChildren(part)
        return beat()
      }
      $('tabs').replaceChildren(...chips([...hasHub() ? ['Hub'] : [], ...Object.keys(TABS), ...ownTabs], tab, library))
      if (tab === 'Hub') {
        viewing = {}
        $('list').replaceChildren(hub())
        return beat()
      }
      if (tab === 'Playlists') {
        const plus = textButton('', () => openMenu(plus, [['New playlist\u2026', () => newPlaylist()], ['Import from a link\u2026', importList],
          ...listOf('trayOrder').length ? [['Order of YouTube Music', () => {
            delete localStorage.trayOrder
            library('Playlists')
          }]] : []]), 'plus')
        plus.innerHTML = ICONS.plus // the letter + would sit too low
        plus.title = 'New playlist, or import one'
        plus.setAttribute('aria-label', plus.title)
        $('tabs').append(plus)
      }
      const empty = `No saved ${tab.toLowerCase()} yet.`
      if (tab === 'Songs') return fill(TABS.Songs, empty, trackPages('Saved songs'))
      const cards = items => items.map(toCard).filter(card => card.id).map(card => cardRow(card, () => library(tab)))
      return tab === 'Playlists' ? ownOrder(cards, empty) : fill(TABS[tab], empty, cards)
    }
    /** The playlists in the order the user dragged them to. YouTube Music has no such order, so it stays on this PC. */
    async function ownOrder(cards, empty) {
      const rows = [], order = listOf('trayOrder') // their ids. New playlists come first, like on the site
      const mine = await fill(TABS.Playlists, empty, items => {
        const fresh = items.flatMap(item => {
          const [row] = cards([item]), element = document.createElement('div')
          if (!row) return []
          element.className = 'item'
          element.track = toCard(item)
          element.append(row)
          return element
        })
        rows.push(...fresh)
        return !order.length ? fresh : rows.sort((a, b) => order.indexOf(a.track.id) - order.indexOf(b.track.id)) // the ones that are already there move
      })
      if (!mine || mine.failed) return // the missing ones would lose their place
      mine.sorter = (card, before) => {
        moveAfter(rows, rows.find(({ track }) => track === card), rows.find(({ track }) => track === before))
        localStorage.trayOrder = JSON.stringify(rows.map(({ track }) => track.id))
      }
      if (viewing === mine) sorting = mine.sorter
    }

    /** Shows the song of a link in a card. Playlists, albums and artists open. */
    let linkCard // from listen.js
    /** The song of a link, after the user chose to play it. */
    function playLink(song) {
      if (option('trayKeepQueue') && current() && !isGuest()) playNow(song)
      else startRadio(song, true, true)
      show('player')
    }
    async function openLink({ video, list, page, handle }) {
      if (video) return (linkCard ??= newLinkCard(app)).open({ video, list })
      show('browse', 'Search')
      backTo(() => library())
      const mine = viewing = {}, back = () => library(), typed = $('query').value
      const isOld = () => viewing !== mine || $('query').value !== typed // more was typed, or something else clicked
      note('Loading\u2026')
      try {
        if (!list && !page) page = find(await api('navigation/resolve_url', { url: `https://music.youtube.com${handle}` }), 'browseEndpoint')[0]?.browseId
        const inside = !list && /^(UC|MPREb)/.test(page) ? await api('browse', { browseId: page }) : undefined
        if (!list && !['musicResponsiveListItemRenderer', 'musicTwoRowItemRenderer'].some(key => find(inside, key).length)) throw new Error('There is no music behind this link. Try the name in the search.')
        const { id, name } = list ? await listAt({ list }) : { id: page, name: titleOf(inside) }
        if (isOld()) return
        $('query').value = '';
        (id.startsWith('UC') ? openArtist : open)(id, name, back)
      } catch (error) {
        if (isOld()) return
        if (error === SIGNED_OUT) askSignIn(error.message)
        else note(error.message, 'Try again', search)
      }
    }
    const titleOf = page => text(['musicResponsiveHeaderRenderer', 'musicImmersiveHeaderRenderer', 'musicVisualHeaderRenderer'].map(key => find(page, key)[0]).find(Boolean)?.title) || 'From a link'
    /** Copies someone's playlist into the account. */
    async function copyList(id, name) {
      await createPlaylist(name, undefined, id.replace(/^VL/, ''))
      toast(`"${name}" is now one of your playlists`)
    }
    async function importList() {
      const mine = viewing, typed = await ask('Paste the link of a playlist or an album from YouTube or YouTube Music.', 'Import', '')
      if (!typed) return
      toast('Importing\u2026', 60000)
      if (await attempt(async () => {
        const found = await listAt(readLink(typed) ?? {})
        if (!found) throw new Error('That isn\'t the link of a playlist or an album from YouTube.')
        await copyList(found.list, found.name)
      })) redraw(mine, () => library('Playlists'))
    }

    let searchFor = 'Songs' // or another one of the filters
    function search() {
      if (viewing && viewing === draftView?.mine) return draftView.lookUp()
      const query = $('query').value.trim()
      if (isAtRadio()) return query ? searchStations(query) : radioView('Globe')
      if (!query) return library()
      const link = readLink(query)
      if (link) return openLink(link)
      if (isLink(query)) {
        show('browse', 'Search')
        backTo(() => library())
        viewing = {}
        return note('Only links of songs, playlists, albums and artists from YouTube and YouTube Music work here.')
      }
      const keepOld = heading === 'Search' // until the new results arrive, so typing doesn't make the list flicker
      show('browse', 'Search')
      backTo(() => library())
      const tabs = chips(Object.keys(FILTERS), searchFor, name => {
        searchFor = name
        search()
      })
      tabs.forEach((tab, i) => tab.insertAdjacentHTML('afterbegin', [ICONS.note, ICONS.video, ICONS.album, ICONS.playlist][i]))
      $('tabs').append(...tabs)
      const source = { query, params: FILTERS[searchFor] }, cards = items => items.map(toCard).filter(card => card.id).map(card => cardRow(card, search))
      const addPage = trackPages(`Search: ${query}`)
      const isSongs = searchFor === 'Songs'
      if (!isSongs && searchFor !== 'Videos') return fill(source, 'Nothing found.', cards, keepOld)
      const findArtists = () => api('search', { query, params: ONLY_ARTISTS })
        .then(page => find(page, 'musicResponsiveListItemRenderer').slice(0, 3), () => undefined) // the songs are still there
      const shown = new Set() // the first page may already have songs from the next ones
      let artists = isSongs ? findArtists() : []
      const all = isSongs ? api('search', { query }).catch(() => undefined) : undefined
      fill(source, 'Nothing found.', async items => {
        const tracks = items.map(item => toTrack(item))
        if (!artists) return addPage(tracks.filter(({ id }) => !shown.has(id)))
        const found = await artists ?? await findArtists() ?? [], known = found.map(toCard).filter(card => card.id), everything = await all
        artists = undefined
        const isOpen = viewing === mine && $('query').value.trim() === query // or more was typed, or something else clicked
        const [songs, lead] = await rankSongs(query, tracks, known, isOpen && everything)
        for (const { id } of songs) shown.add(id)
        const rows = addPage(songs)
        return [...rows.slice(0, lead), ...cards(found), ...rows.slice(lead)]
      }, keepOld)
      const mine = viewing
    }
    // ---------- radio view ----------

    const SIFT = { country: 'Anywhere', genre: 'Any genre', mood: 'Any theme' }
    const sift = { country: '', genre: '', mood: '' } // what the stations have to be
    const TOO_MANY = 12000 // dots on the globe
    let radioPart = 'Globe'
    let world // the stations on the globe without a filter: the ones played most, and those around the places the user looked at
    let earth, globe, dots = [] // the globe, its canvas, and the stations on it
    let looked = [] // the places that were asked for already
    const genresAndMoods = () => [sift.genre, sift.mood].filter(Boolean).join(',')
    const siftBy = () => ({ ...sift.country && { countrycode: sift.country }, ...genresAndMoods() && { tagList: genresAndMoods() } })
    const isSifted = () => Object.values(sift).some(Boolean)
    /** Plays one of these stations. The arrows then lead to the others. The one that plays already opens the player. */
    function playStation(station, stations) {
      if (station.id === current()?.id && isPlaying()) return show('player')
      const all = stations.includes(station) ? stations : [station, ...stations.filter(({ id }) => id !== station.id)]
      playSong(all, all.indexOf(station), 'Radio')
    }
    function stationRows(stations) {
      return stations.map(station => {
        const heart = Object.assign(textButton('', () => keepStation(station), 'more heart'), { innerHTML: ICONS.like })
        const item = songItem(station, () => playStation(station, stations), heart)
        drawHeart(item)
        return item
      })
    }
    function drawHeart(item) {
      const heart = item.querySelector('.heart'), on = heart && isKept(item.track)
      if (!heart) return
      heart.classList.toggle('on', on)
      heart.ariaPressed = on
      heart.title = heart.ariaLabel = on ? 'No longer a favorite' : 'Add to your favorite stations'
    }
    /** After another station plays, or a favorite came or went. */
    function stationsChanged() {
      if (!isAtRadio()) return
      $('list').querySelectorAll('.item').forEach(drawHeart)
      if (earth && radioPart === 'Globe') drawDots()
    }
    function stationMenu(anchor, station, remove, isPlayer) {
      const isNow = station.id === current()?.id
      openMenu(anchor, [
        [isKept(station) ? 'Remove from favorites' : 'Add to favorites', () => keepStation(station)],
        ...station.lat === undefined ? [] : [['Show on the globe', () => showOnGlobe(station)]],
        ...isNow && station.now ? [['Look for the song that plays', () => findSong(station.now)]] : [],
        ...isNow && isPlaying() ? [[recording ? 'Stop and save the recording' : 'Record', () => $('record').click()]] : [],
        ['Open the recordings', () => tellApp('recordings')],
        ...remove ? [remove] : [],
        ...isPlayer ? [timerEntry(anchor)] : [],
      ])
    }
    /** Searches YouTube Music for what a station says it plays. */
    function findSong(words) {
      if (!words) return
      library()
      take(words.replace(/\s+-\s+/, ' ').slice(0, 120))
    }
    function showOnGlobe({ lat, lng }) {
      for (const name in sift) sift[name] = ''
      $('query').value = ''
      radioView('Globe', true)
      earth.look({ lat, lng, zoom: 6 }, true)
    }
    const drawDots = () => earth.put(dots.map(station => ({ lat: station.lat, lng: station.lng, kind: station.id === current()?.id ? 2 : isKept(station) ? 1 : 0 })))
    /** Puts these stations on the globe, with the favorites and the one that plays. */
    function showDots(stations) {
      const more = [...kept, ...isStation(current()) ? [current()] : []]
      dots = once([...more, ...stations]).filter(({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng)).slice(0, TOO_MANY)
      drawDots()
    }
    function siftRow(changed) {
      const row = make('div', '', 'sift')
      const choices = { genre: RADIO_GENRES, mood: RADIO_MOODS }
      row.append(...Object.entries(SIFT).map(([name, all]) => {
        const field = Object.assign(document.createElement('select'), { ariaLabel: { country: 'Country', genre: 'Genre', mood: 'Theme or mood' }[name] })
        const fillIn = choices => {
          field.replaceChildren(new Option(all, ''), ...Object.entries(choices).map(([label, value]) => new Option(label, value)))
          field.value = sift[name]
          field.classList.toggle('chosen', Boolean(sift[name]))
        }
        fillIn(choices[name] ?? (sift.country ? { [countryOf(sift.country)]: sift.country } : {}))
        if (name === 'country') countries().then(fillIn, () => {})
        field.onchange = () => {
          sift[name] = field.value
          changed()
        }
        return field
      }))
      return row
    }
    let countryList
    const countries = () => countryList ??= askRadio('countries', { hidebroken: true }).then(all => Object.fromEntries(all.flatMap(({ iso_3166_1: code }) => countryOf(code) ? [[countryOf(code), code]] : []).sort(([a], [b]) => a.localeCompare(b)))).catch(error => {
      countryList = undefined
      throw error
    })
    const RADIO_PARTS = ['Globe', 'Favorites', 'Recent']
    /** The top of the page, and what puts a title and stations below it. */
    function stationPage(part) {
      show('browse', 'Radio')
      backTo(part ? () => library() : () => { $('query').value = ''; radioView() })
      const mine = viewing = { isRadio: true }, title = make('h3', '', 'found')
      $('query').placeholder = 'Search radio stations'
      $('tabs').append(...chips(RADIO_PARTS, part, part => { $('query').value = ''; radioView(part) }))
      const put = (words, stations, empty, again) => {
        if (viewing !== mine) return
        title.textContent = words
        while (title.nextSibling) title.nextSibling.remove()
        const hint = make('p', stations.length ? '' : empty, 'hint')
        if (again) hint.append(textButton('Try again', again))
        $('list').append(...stationRows(stations), ...stations.length ? [] : [hint])
      }
      return { mine, title, put }
    }
    async function radioView(part = radioPart, isLed = false) {
      radioPart = part
      const { mine, title, put } = stationPage(part)
      if (part !== 'Globe') {
        $('list').replaceChildren(title)
        return part === 'Favorites' ? put(kept.length ? 'Your favorite stations' : '', kept, 'Press the heart of a station, and it shows up here and in another color on the globe.')
          : put('', savedStations('trayTuned'), 'Stations you listened to show up here.')
      }
      const isFirst = !earth
      if (isFirst) {
        globe = Object.assign(document.createElement('canvas'), { id: 'globe', tabIndex: 0, ariaLabel: 'Globe with radio stations. Arrow keys turn it, plus and minus zoom, Enter plays the one in the middle' })
        earth = newEarth(globe, { onPick: pickDot, onHover: hoverDot, onTurn: () => globe.turned?.() })
      }
      earth.calm = calm.matches || wasAway
      earth.colors({ back: theme[0], accent: theme[1], ink: theme[2], dark: option('trayDark') === 1 })
      const nearby = () => { if (!isSifted()) put('Near the middle of the globe', earth.near(12).map(i => dots[i]), 'There are no stations here. Turn the globe or zoom out.') }
      globe.turned = async () => {
        if (viewing !== mine || isSifted() || !world) return
        nearby()
        if (await lookAround(earth.view()) && viewing === mine) {
          showDots(await world)
          nearby()
        }
      }
      $('list').replaceChildren(siftRow(() => radioView('Globe')), globe, title)
      title.textContent = 'Loading the stations\u2026'
      earth.resize()
      earth.draw()
      try {
        world ??= findStations({ limit: 3000, has_geo_info: true })
        const found = isSifted() ? await findStations({ limit: 500, ...siftBy() }) : await world
        if (viewing !== mine) return
        showDots(found)
        if (isSifted()) return put(found.length > 450 ? 'The ones played most' : `${found.length} ${found.length === 1 ? 'station' : 'stations'}`, found, 'No station is like that. Choose less.')
        if (isFirst && !isLed) goHome(found)
        nearby()
      } catch (error) {
        if (!isSifted()) world = undefined
        put('', [], error.message, () => radioView('Globe'))
      }
    }
    /** Turns the globe to the country that Windows is set to. */
    function goHome(stations) {
      const country = countryOf(new Intl.Locale(navigator.language).maximize().region), home = country && stations.find(({ artist }) => artist.endsWith(country))
      if (home) earth.look({ lat: home.lat, lng: home.lng, zoom: 1.6 }, true)
    }
    /** Gets the stations around a place that the user zoomed in to. Returns whether there are more now. */
    async function lookAround({ lat, lng, radius }) {
      const far = place => Math.hypot(place.lat - lat, ((place.lng - lng + 540) % 360 - 180) * Math.cos(lat * Math.PI / 180)) * 111
      if (radius > 2500 || looked.some(place => far(place) + radius < place.radius * 1.2)) return false
      const place = { lat, lng, radius: radius * 1.3 }
      looked.push(place)
      try {
        const found = await findStations({ geo_lat: lat, geo_long: lng, geo_distance: Math.round(place.radius * 1000), has_geo_info: true, limit: 800 }), all = await world, known = new Set(all.map(({ id }) => id))
        const fresh = found.filter(({ id }) => !known.has(id))
        all.push(...fresh)
        return fresh.length > 0
      } catch {
        looked = looked.filter(other => other !== place)
        return false
      }
    }
    function pickDot(i) {
      const station = dots[i]
      playStation(station, earth.near(12).map(i => dots[i]))
      earth.look({ lat: station.lat, lng: station.lng, zoom: earth.view().zoom }, true)
    }
    function hoverDot(i, x, y) {
      const label = $('at'), box = globe.getBoundingClientRect()
      label.hidden = i === undefined
      if (label.hidden) return
      label.textContent = `${dots[i].title}, ${dots[i].artist}`.slice(0, 60)
      label.style.left = `${Math.max(8, Math.min(innerWidth - 8 - label.offsetWidth, box.x + x - label.offsetWidth / 2))}px`
      label.style.top = `${box.y + y - label.offsetHeight - 12}px`
    }
    /** The search field looks for stations while the radio is open, and never anywhere else. */
    async function searchStations(words) {
      const isNew = !$('list').querySelector('.sift') || Boolean(globe?.isConnected), { mine, title, put } = stationPage()
      if (isNew) $('list').replaceChildren(siftRow(search), title)
      else $('list').querySelector('.found').replaceWith(title) // the old ones stay until the new ones are there
      if (isNew) title.textContent = 'Searching\u2026'
      try {
        const [names, ...others] = await Promise.all([{ name: words, limit: 200 }, { tag: words.toLowerCase(), limit: 60 }, { country: words, limit: 60 }].map((by, i) => findStations({ ...by, ...siftBy() }).catch(error => { if (!i) throw error; return [] })))
        const found = once([...names, ...others.flat()])
        put(`${found.length} ${found.length === 1 ? 'station' : 'stations'}`, found, 'No station found. Try its name, its country or a kind of music.')
      } catch (error) {
        put('', [], error.message, search)
      }
    }

    // YouTube Music's suggestions for what is being typed. They have a place of their own, so that they don't cover the results.
    let ideasSoon
    let ideasFor = '' // the words that they are, or will be, for
    function hideIdeas() {
      clearTimeout(ideasSoon)
      ideasFor = ''
      $('ideas').hidden = true
      $('ideas').replaceChildren() // or Enter would still take the chosen one
      $('query').ariaExpanded = false
      $('query').removeAttribute('aria-activedescendant')
    }
    async function suggest(words) {
      const page = await api('music/get_search_suggestions', { input: words }).catch(() => undefined) // the search says what is wrong
      if (words !== ideasFor) return
      const plain = typed => typed.trim().toLowerCase()
      const ideas = [...find(page, 'historySuggestionRenderer'), ...find(page, 'searchSuggestionRenderer')].map(({ suggestion }) => suggestion)
        .filter((idea, i, all) => text(idea) && plain(text(idea)) !== plain(words) && all.findIndex(other => text(other) === text(idea)) === i).slice(0, 4)
      if (!ideas.length) return hideIdeas()
      $('ideas').replaceChildren(...ideas.map((idea, i) => {
        const element = document.createElement('div')
        Object.assign(element, { id: `idea${i}`, role: 'option', ariaSelected: false, title: text(idea) })
        // Bold is what the user typed there. Here it is what comes after it.
        element.append(...idea.runs.map(({ text, bold }) => bold ? Object.assign(document.createElement('span'), { textContent: text }) : text))
        element.onmousedown = event => event.preventDefault() // the field stays active
        element.onclick = () => take(text(idea))
        return element
      }))
      $('ideas').hidden = false
      $('query').ariaExpanded = true
      $('query').removeAttribute('aria-activedescendant')
    }
    /** Searches for this now. */
    function take(words) {
      $('query').value = words
      clearTimeout(searchSoon)
      hideIdeas()
      search()
    }
    $('find').onsubmit = event => {
      event.preventDefault()
      if ($('query').value.trim()) take($('ideas').querySelector('[aria-selected=true]')?.title ?? $('query').value)
    }
    $('query').oninput = () => {
      for (const idea of $('ideas').children) idea.ariaSelected = false
      $('query').removeAttribute('aria-activedescendant')
      clearTimeout(searchSoon)
      searchSoon = setTimeout(search, 350)
      const words = $('query').value.trim()
      if (!words || isLink(words) || isAtRadio()) return hideIdeas()
      clearTimeout(ideasSoon)
      ideasFor = words
      ideasSoon = setTimeout(() => suggest(words), 150)
    }
    $('query').onkeydown = event => {
      if ($('ideas').hidden || event.isComposing) return
      if (event.key === 'Escape') hideIdeas()
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const ideas = [...$('ideas').children], count = ideas.length + 1 // one more for the field itself
        const at = (ideas.findIndex(idea => idea.ariaSelected === 'true') + (event.key === 'ArrowDown' ? 2 : count)) % count - 1
        ideas.forEach((idea, i) => { idea.ariaSelected = i === at })
        if (at < 0) $('query').removeAttribute('aria-activedescendant')
        else $('query').setAttribute('aria-activedescendant', ideas[at].id)
      } else return
      event.preventDefault()
    }
    $('home').onclick = () => library()
    for (const button of $('go').querySelectorAll('[data-page]')) button.onclick = () => openPage(button.dataset.page)
    $('recent').onclick = () => {
      viewing = {}
      show('browse', 'Recently played')
      backTo(() => library())
      const songs = recentSongs().filter(isHere)
      if (songs.length) $('list').replaceChildren(...songRows(songs, 0, 'Recently played'))
      else note('Songs you play here will show up in this list.')
    }

    let hideToast
    /** `act` is a button in it: its label and what it does. */
    function toast(message, time = 5000, act) {
      if (message === NO_NET && app.social.saysNoNet()) return // the line at the top says it already
      if ($('toast').ownerDocument !== usedDocument()) usedDocument().body.append($('toast'))
      $('toast').replaceChildren(message, ...act ? [textButton(act[0], () => { $('toast').hidden = true; act[1]() })] : [])
      $('toast').hidden = false
      clearTimeout(hideToast)
      hideToast = setTimeout(() => { $('toast').hidden = true }, time)
    }

    $('swap').onclick = () => {
      if (!document.body.classList.contains('playing')) return show('player')
      if (['Queue', 'Settings', 'Recently played', 'Social'].includes(heading)) return library()
      show('browse')
    }
    let leaving
    /** Away from the edge of the screen that the window sits at, or back from there. */
    const outwards = () => isPinned() || !(localStorage.trayCorner & 2) ? '0 16px' : '0 -16px'
    const stay = () => { leaving?.cancel(); leaving = undefined }
    function close() {
      if (document.hidden || calm.matches) return tellApp('hide')
      leaving ??= document.body.animate([{}, { opacity: 0, translate: outwards() }], { duration: 120, easing: 'ease-in', fill: 'forwards' })
      const mine = leaving
      mine.onfinish = () => {
        tellApp('hide')
        setTimeout(() => { if (leaving === mine && !document.hidden) stay() }, 500) // it should be closed by now
      }
    }
    $('close').onclick = close
    addEventListener('keydown', event => {
      if (event.defaultPrevented || event.beside || event.key !== 'Escape' || event.target === $('query') || document.querySelector(':popover-open, dialog[open]')) return
      if (form === 'full') setForm(formBefore)
      else close()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) peeked = false
      listen() // the app may be closed from the tray
      if (!document.hidden) {
        stay()
        appear(document.body, outwards())
      } else if (leaving?.playState !== 'finished') stay() // closed by something else, and it would close again after opening
      if (document.hidden && frame && !frame.played && !ranOut) tellApp('wake') // closed before the first song started: see load()
      drawProgress()
      drawLyrics()
      hideTip()
      hideAt()
      beat()
    })
    document.addEventListener('contextmenu', event => event.preventDefault())
    // A file that is dropped anywhere must not open in place of the app.
    for (const event of ['dragover', 'drop']) addEventListener(event, drag => {
      if (drag.defaultPrevented) return
      drag.preventDefault()
      if (event === 'dragover' && drag.dataTransfer) drag.dataTransfer.dropEffect = 'none'
    })

    let isUpdating = false
    /** A number to compare versions by. 0.8.6-2 is a second build of 0.8.6: it comes after that one and before 0.8.7. */
    const rank = version => [...version.split(/[.-]/), 0].slice(0, 4).reduce((sum, part) => sum * 1000 + Number(part), 0)
    /** What changed in each version, the newest first, from CHANGELOG.md at GitHub. */
    async function loadNews(tag = 'main') {
      const answer = await fetch(`https://raw.githubusercontent.com/MatPicolli/ytmusic-desktop-app/${encodeURIComponent(tag)}/CHANGELOG.md`, { signal: AbortSignal.timeout(8000) })
      if (!answer.ok) throw new Error(`GitHub answered ${answer.status}.`)
      return (await answer.text()).split(/^## /m).slice(1).map(part => {
        const [head, ...changes] = part.split(/^- /m), [, version, date] = /^([\d.-]+)(?: \((.*)\))?/.exec(head) ?? []
        return { version, date, changes: changes.map(change => change.replace(/\s+/g, ' ').trim()) }
      }).filter(({ version }) => version)
    }
    async function showNews() {
      const back = wayBack(), again = () => { back(); showNews() }
      show('browse', "What's new")
      backTo(back)
      const mine = viewing = {}
      note('Loading\u2026')
      try {
        const all = await loadNews()
        if (viewing !== mine) return
        $('list').replaceChildren(...all.map(({ version, date, changes }, i) => {
          const element = document.createElement('details'), heading = document.createElement('summary'), points = document.createElement('ul'), newer = rank(version) > rank(VERSION)
          element.className = 'group'
          element.open = i === 0 || newer || version === VERSION
          heading.textContent = [version, date, newer ? 'newer than yours' : version === VERSION && 'your version'].filter(Boolean).join(' \u2022 ')
          heading.insertAdjacentHTML('beforeend', ICONS.ahead)
          points.className = 'changes'
          points.append(...changes.map(change => Object.assign(document.createElement('li'), { textContent: change })))
          element.append(heading, points)
          return element
        }))
      } catch {
        if (viewing === mine) note("Couldn't load the list from GitHub.", 'Try again', again)
      }
    }
    /** The newest of the versions that `read` finds in GitHub's list of releases, as { version, tag }. */
    const newestOf = (releases, read) => releases.flatMap(release => read(release).map(name => ({ version: /^(?:YTM\.Tray_|v)?(\d+\.\d+\.\d+(?:-\d+)?)(?:_x64-setup\.exe)?$/.exec(name)?.[1], tag: release.tag_name })))
      .filter(({ version }) => version).sort((a, b) => rank(b.version) - rank(a.version))[0]
    /** Asks once each time the app starts. The version is in the installer's name, like "YTM.Tray_0.4.5_x64-setup.exe" or "YTM.Tray_0.8.6-2_x64-setup.exe".
     *  `isAsked` is for the button in the settings: it always checks, and always says what came of it. */
    async function checkUpdate(isAsked) {
      if (isUpdating) return toast('Downloading the update\u2026')
      if (sessionStorage.trayChecked && !isAsked) return // the page also starts again after signing in or out
      try {
        // Not only the release that is marked as the latest: a newer one may be beside it. And asking GitHub each time, not the browser's copy.
        const answer = await fetch('https://api.github.com/repos/MatPicolli/ytmusic-desktop-app/releases?per_page=10', { cache: 'no-cache', signal: AbortSignal.timeout(10000) })
        const releases = (await answer.json()).filter(release => !release.draft && !release.prerelease)
        const newest = newestOf(releases, ({ tag_name }) => [tag_name]), found = newestOf(releases, ({ assets }) => assets.filter(file => file.name.endsWith('.exe')).map(file => file.name))
        if (!found) throw new Error('No installer that this version can read.') // which is not the same as having the newest
        sessionStorage.trayChecked = 1
        const { version, tag } = found
        if (rank(version) <= rank(VERSION)) return isAsked && toast(newest && rank(newest.version) > rank(VERSION) ? `Version ${newest.version} is out, but its installer isn't there yet. Try again later.` : `You have the newest version, ${VERSION}.`)
        const news = (await loadNews(tag).catch(() => [])).filter(({ version }) => rank(version) > rank(VERSION)).flatMap(({ changes }) => changes)
        if ($('ask').open) return
        // With the panel closed, it can only be seen when that opens.
        if (document.hidden) document.addEventListener('visibilitychange', () => chime(POPUP), { once: true })
        else if (!isAsked) chime(POPUP)
        if (!await ask(`Version ${version} is out, and you have ${VERSION}. The update takes a few seconds and starts the app again.${news.length ? `\n\nWhat's new:\n${news.map(change => `\u2022 ${change}`).join('\n')}` : ''}`, 'Update', undefined, 'Not now')) return
        isUpdating = true
        toast('Downloading the update\u2026')
        tellApp('update', [version, tag])
      } catch {
        if (isAsked) return toast("Couldn't check for a new version. Try again later.")
        setTimeout(checkUpdate, 30 * 60000) // no network yet, or too many questions to GitHub from here: 60 an hour
      }
    }

    // What the other files may use. The ones that change are read when they are needed.
    const app = {
      $, ICONS, icon, LINE, VERSION, on, off, emit, count: (name, number = 1) => emit('count', name, number),
      make, press, line, group, foldable, foldAway, fields, optionRow, optionField, colorField, textButton, drawing, openMenu, ask, attempt, toast, note, chips,
      figureOf: () => '', get accountName() { return accountName }, get state() { return state }, hang, retune: () => { if (isStation(current())) tune(current()) },
      isTogether, setMusic, savedRoom, forgetRoom, goBack, songChanged, nameOfPerson: ({ id, name }) => friends.find(friend => friend.id === id)?.name ?? name, knows: (friend, since) => Boolean(friend.version) && rank(friend.version) >= rank(since),
      appear, calm, chime, clock, span, shuffled, redrawVisual,
      option, OPTIONS, SETTINGS, HINTS, applyOptions, showNeeded, setOption(name, value) { localStorage[name] = value; applyOptions(); redrawVisual() },
      tellApp, api, browse, find, text, thumb, sized, loginKey, toTrack, editPlaylist, choosePlaylist, createPlaylist, readLink, songAt, listAt,
      show, openPage, library, backTo, wayBack, redraw, fill, row, cardRow, trackRow, songRows, songItem, songMenu, queueRow, drawQueue, open, openArtist, goTo, openMix, profile, hub, markCurrent,
      settings, readLink, searchFor(text) { if (isAtRadio()) library(); $('query').value = text; search() }, openLink, playLink, openRelated, openTopArtists, newPlaylist, playlistsFor, addToPlaylist, addSomewhere, addForFriend, nameOf, lately, fresher, skip, mute, setFade, setMusicPart, openTimer: anchor => app.timer.open(anchor ?? $('more')), get sorting() { return sorting },
      shareQueue, add, addNext, playNow, playSong, clearQueue, restoreQueue, remix, mixUp, reverse, drop, play, playFrom, playAll, addAll, lengthen, startRadio, player, setSpeed, toggle: pressed.toggle, next: pressed.next, previous: pressed.previous, seek, moveDot, setShuffle, queueChanged, setVolume, isPlaying, current, remember, recentSongs, mostPlayed, heardSongs, topArtists, listOf,
      me, steady, hex, random, isGuest, tellHost, enterRoom, leaveRoom, drawRoom, onRoom, toRoom, friends, isOnline, onFriend, toFriend, saveFriends, tellFriends: () => tellNow(), safeTrack, myName, myFace, myColors: () => theme,
      setCompact, applyPin, applyShape, shape, disc, drawAway, isAway,
      // What the app looks like now: 'window', 'compact', 'bar', 'full' or 'side', where the lists are in a window of their own.
      // `form` is the same without that: what the window of the player is.
      get layout() { return isBeside('library') ? 'side' : form }, setLayout, get form() { return form }, drawApart, openSide: openBeside,
      get queue() { return queue }, get list() { return list }, get at() { return at }, get room() { return room }, get compact() { return compact }, get heading() { return heading }, get ad() { return ad },
      get viewing() { return viewing }, set viewing(value) { viewing = value }, get time() { return time + (state === 1 ? (Date.now() - timeAt) / 1000 * pace : 0) }, get duration() { return duration }, get volume() { return volume },
      get sound() { return heard }, get liveSound() { return liveSound }, get coverColors() { return coverColors }, get page() { return isAtPlayer() ? 'player' : viewing?.page ?? heading },
    }
    files = newFiles(app, {
      changed, tuneSound, loudness,
      tell(now, length) {
        if (Date.now() > holdUntil) [time, timeAt] = [now, Date.now()]
        if (length > 0 && length < Infinity) duration = length
        keepUp()
        drawProgress()
      },
      /** It can't be played. The queue goes on, but the one of a guest is the host's. */
      lost(why, button) {
        ranOut ||= isGuest() // only here: the host's music goes on
        changed(2)
        if (!isGuest()) return failed(why, button)
        toast(why, 15000, button)
        drawProgress()
      },
      /** Its picture came later. */
      covered() {
        $('art').src = sized(current().thumb, 544)
        sendCover(current())
      },
    })
    for (const part of MORE.parts) {
      try { part(app) } catch (error) { console.error(error) } // one that fails must not stop the music
    }
    window.panel.open = open
    library()
    giftsChanged()
    drawRoom()
    if (savedRoom()) toast(`You were in a room with ${savedRoom().partner.name}`, 15000, ['Go back', goBack])
    tellApp('sleep') // if the app started in the tray
    checkUpdate()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
})()

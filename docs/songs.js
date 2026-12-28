// The made-up songs of the demo, and the pictures drawn from them: each cover is also the wallpaper of the page.
// The page (index.html) and the demo inside it (demo.html) both load this.

const SONGS = (() => {
  // hues: top of the sky, bottom of the sky, sun, the far hills, the near hills
  const albums = {
    MPREbLastStop: { title: 'Last Stop', artist: 'Oslo Kites', year: 2026, scene: 'city', sun: 'moon', seed: 5, hues: [265, 200, 88, 215, 262] },
    MPREbHarbor: { title: 'Lights on the Water', artist: 'The Quiet Harbor', year: 2025, scene: 'sea', sun: 'low', seed: 11, hues: [22, 68, 90, 232, 248] },
    MPREbSmall: { title: 'Small Hours', artist: 'The Quiet Harbor', year: 2026, scene: 'forest', sun: 'moon', seed: 23, hues: [292, 332, 80, 300, 272] },
    MPREbOrbit: { title: 'Slow Orbit', artist: 'Marlow & Finch', year: 2024, scene: 'dunes', sun: 'rings', seed: 31, hues: [312, 28, 62, 372, 330] },
    MPREbGlass: { title: 'Glass Garden', artist: 'Ivory Tide', year: 2025, scene: 'forest', sun: 'full', seed: 42, hues: [195, 150, 108, 158, 190] },
    MPREbNorth: { title: 'Northbound', artist: 'Juno Field', year: 2026, scene: 'peaks', sun: 'full', seed: 57, hues: [228, 218, 45, 226, 250] },
    MPREbCopper: { title: 'Copper Rain', artist: 'Velvet Compass', year: 2023, scene: 'peaks', sun: 'rings', seed: 64, hues: [48, 38, 85, 30, 8] },
  }
  // id, title, album, length, and how it sounds: feel, beats per minute, key (as a MIDI note), scale, a chord for each bar
  const songs = [
    ['nightbus', 'Night Bus Home', 'MPREbLastStop', '3:25', 'lofi', 82, 50, 'dorian', [0, 3, 6, 4]],
    ['lanterns', 'Paper Lanterns', 'MPREbHarbor', '3:42', 'folk', 96, 48, 'major', [0, 4, 5, 3]],
    ['orbit', 'Slow Orbit', 'MPREbOrbit', '4:18', 'drift', 74, 53, 'major', [0, 5, 3, 4]],
    ['garden', 'Glass Garden', 'MPREbGlass', '2:57', 'house', 118, 45, 'minor', [0, 5, 2, 6]],
    ['north', 'Northbound', 'MPREbNorth', '5:06', 'pulse', 104, 52, 'minor', [0, 5, 2, 6]],
    ['copper', 'Copper Rain', 'MPREbCopper', '4:03', 'folk', 88, 50, 'dorian', [0, 6, 3, 0]],
    ['hours', 'Small Hours', 'MPREbSmall', '3:11', 'lofi', 76, 53, 'major', [3, 2, 1, 0]],
    ['lowtide', 'Low Tide', 'MPREbOrbit', '3:50', 'drift', 80, 50, 'major', [3, 0, 4, 5]],
    ['bloom', 'Static Bloom', 'MPREbGlass', '4:44', 'house', 122, 48, 'minor', [0, 2, 5, 3]],
    ['platform', 'Platform Nine, No Rush', 'MPREbLastStop', '2:48', 'lofi', 86, 48, 'major', [0, 5, 1, 4]],
    ['switchboard', 'Switchboard', 'MPREbNorth', '3:33', 'pulse', 110, 45, 'minor', [0, 6, 5, 6]],
    ['ferry', 'Ferry Weather', 'MPREbHarbor', '3:19', 'folk', 92, 55, 'major', [0, 3, 0, 4]],
    ['blinds', 'Light Through Blinds', 'MPREbSmall', '2:36', 'drift', 70, 52, 'dorian', [0, 3, 0, 4]],
    ['parade', 'Parade of One', 'MPREbCopper', '3:58', 'pulse', 98, 50, 'major', [0, 4, 5, 3]],
  ]
  const artists = { 'Oslo Kites': 'UCoslo', 'The Quiet Harbor': 'UCharbor', 'Marlow & Finch': 'UCmarlow', 'Ivory Tide': 'UCivory', 'Juno Field': 'UCjuno', 'Velvet Compass': 'UCvelvet' }
  return {
    albums, artists,
    list: songs.map(([id, title, album, length, feel, bpm, key, scale, chords], i) => ({ id, title, album, length, artist: albums[album].artist, music: { feel, bpm, key, scale, chords, seed: i + 1 } })),
  }
})()

/** Always the same "random" numbers for the same seed. */
function dice(seed) {
  let state = seed * 2654435761 >>> 0
  return () => {
    state = state + 0x6D2B79F5 >>> 0
    let t = Math.imul(state ^ state >>> 15, 1 | state)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

/** The parts of an album's picture, `width` by `height`: the sky with the sun, and five hills. The colors come from the classes. */
function landscape({ scene, sun, seed }, width, height, sunX = .5) {
  const random = dice(seed), parts = [], hills = [], between = (from, to) => from + (to - from) * random(), round = value => Math.round(value * 10) / 10
  const unit = Math.min(width, height), isWide = width > height
  parts.push(`<rect class="sky" width="${width}" height="${height}"/>`)
  if (sun === 'moon') for (let i = 0; i < (isWide ? 130 : 26); i++) {
    const across = random(), down = random() ** 1.5 * .6
    if (isWide && across < .56 && down > .09) continue // the page has its text there
    parts.push(`<circle class="star" cx="${round(across * width)}" cy="${round(down * height)}" r="${round(between(.6, 1.7) * (isWide ? 1.2 : 1))}" opacity="${round(between(.3, 1))}"/>`)
  }
  const x = width * sunX, y = height * (sun === 'low' ? .5 : isWide ? .27 : .34), r = unit * (sun === 'low' ? .2 : .15)
  if (sun === 'rings') for (let i = 4; i; i--) parts.push(`<circle class="ring" cx="${x}" cy="${round(y)}" r="${round(r * (1 + i * (isWide ? .3 : .42)))}" opacity="${round(.5 - i * .1)}"/>`)
  if (sun === 'moon') parts.push(`<path class="sun" d="M${round(x + r * .35)} ${round(y - r)}a${round(r)} ${round(r)} 0 1 0 ${round(r * .75)} ${round(r * 1.45)}a${round(r * .85)} ${round(r * .85)} 0 0 1 ${round(-r * .75)} ${round(-r * 1.45)}z"/>`)
  else parts.push(`<circle class="sun" cx="${x}" cy="${round(y)}" r="${round(r)}"/>`)

  for (let layer = 0; layer < 5; layer++) {
    const base = height * (.56 + layer * .088), left = -width * .02, right = width * 1.02, points = [], reach = unit * (.075 - layer * .006)
    let extra = ''
    if (scene === 'sea' || scene === 'dunes') {
      const waves = [1, 2.1, 3.7].map((times, i) => [between(.6, 1.3) * times * (scene === 'sea' ? 1.5 : .75) * (isWide ? width / height : 1), random() * 7, (scene === 'sea' ? .4 : .9) / (i + 1)])
      for (let i = 0; i <= 80; i++) {
        const at = i / 80, lift = waves.reduce((sum, [times, phase, size]) => sum + Math.sin(at * times * 6.28 + phase) * size, 0)
        points.push([left + at * (right - left), base + lift * reach])
      }
    } else if (scene === 'peaks') {
      const step = unit * (.17 - layer * .018)
      for (let at = left - random() * step, up = true; at < right + step; at += step * between(.3, .75), up = !up) points.push([at, base + (up ? -between(.8, 2.1) : between(-.1, .5)) * reach])
    } else if (scene === 'forest') {
      const step = unit * (.032 + layer * .008)
      for (let at = left; at < right + step; at += step) {
        const tall = between(.5, 2) * reach * (1 + layer * .12)
        points.push([at, base + reach * .4], [at + step * .5, base - tall], [at + step, base + reach * .4])
      }
    } else { // city
      const lit = []
      for (let at = left; at < right;) {
        const wide = unit * between(.045, .1), top = base - between(-.4, 2.3) * reach
        points.push([at, top], [at + wide, top])
        if (layer > 1) for (let wx = at + 7; wx < at + wide - 8; wx += 10) for (let wy = top + 9; wy < Math.min(top + unit * .16, height * (isWide ? .93 : 1)); wy += 13) if (random() < .3 && !(isWide && wx < width * .56 && wy < height * .69)) lit.push(`M${round(wx)} ${round(wy)}h4v5h-4z`)
        at += wide
      }
      if (lit.length) extra = `<path class="lit" d="${lit.join('')}"/>`
    }
    hills.push(`<g class="hill hill${layer}"><path d="M${round(left)} ${height * 1.05}L${points.map(([px, py]) => `${round(px)} ${round(py)}`).join('L')}L${round(right)} ${height * 1.05}z"/>${extra}</g>`)
  }
  return [parts.join(''), ...hills]
}

/** A cover as an address that an image can load. */
function coverOf(album) {
  const { hues: [top, low, sun, far, near] } = album
  const hills = [0, 1, 2, 3, 4].map(i => `.hill${i}{fill:oklch(${(.62 - i * .095).toFixed(3)} ${(.13 - i * .014).toFixed(3)} ${far + (near - far) * i / 4})}`).join('')
  const style = `.sky{fill:url(#s)}.a{stop-color:oklch(.5 .15 ${top})}.b{stop-color:oklch(.77 .13 ${low})}.sun,.star,.ring,.lit{fill:oklch(.9 .11 ${sun})}${hills}`
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="640" height="640"><style>${style}</style><linearGradient id="s" x2="0" y2="1"><stop class="a"/><stop class="b" offset=".7"/></linearGradient>${landscape(album, 320, 320).join('')}</svg>`)}`
}

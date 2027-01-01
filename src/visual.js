// The visualizer. It draws what hear() in sound.js hears, in place of the cover. Everything is counted pixel by pixel,
// because the app draws without the graphics card: that is much faster than thousands of lines on a canvas.

// Styles, palettes, color modes and morphs are saved by their place, so new ones go to the end.
const STYLES = ['Bars', 'Round bars', 'Scope', 'Ridges', 'Plasma', 'Tunnel', 'Stars', 'Globe', 'Rain', 'Galaxy', 'Kaleidoscope', 'Warp', 'Classic', 'Ribbons']
// From dark to bright. The panel fills in the empty ones.
const PALETTES = {
  'Theme color': [],
  'Green screen': ['#03140a', '#0b5a26', '#2fe36a', '#d9ffe3'],
  Amber: ['#140b02', '#6b3a05', '#ffa51f', '#fff0c9'],
  Sunset: ['#160a2e', '#8a1c7c', '#ff5e5b', '#ffe08a'],
  Neon: ['#0a0628', '#3d1fff', '#ff2bd6', '#6dfff4'],
  Ice: ['#04101f', '#0f5fa8', '#4cc9ff', '#f0fbff'],
  Rainbow: ['#0b0b14', '#e5383b', '#ff9f1c', '#ffe74c', '#3ddc84', '#3a86ff', '#c77dff'],
  'Cover of the song': [],
  'My colors': [],
}
const CHANGES = ['Palette', 'Cycle', 'Blend', 'Solid', 'Sound', 'Spectrum', 'Random', 'Contrast']
const MORPHS = ['Off', 'Crossfade', 'Fluid warp', 'Zoom bloom', 'Scatter']
const SPECTRUM = ['#04020d', '#2b1fff', '#0a84ff', '#00e0ff', '#1fff8f', '#d4ff2a', '#ffb01f', '#ff3d4f', '#ff2bd6'] // of the globe, unless other colors were chosen

/** One to three colors that stand out in a picture, the strongest first. `data` has 4 numbers for each pixel. Leaves out what is darker than `least`. */
function strongColors(data, least = 40) {
  const bins = new Map()
  for (let i = 0; i < data.length; i += 4) {
    const key = data[i] >> 5 << 6 | data[i + 1] >> 5 << 3 | data[i + 2] >> 5, bin = bins.get(key) ?? [0, 0, 0, 0]
    bins.set(key, bin.map((sum, n) => sum + (n < 3 ? data[i + n] : 1)))
  }
  const found = [...bins.values()].map(([red, green, blue, count]) => {
    const color = [red / count, green / count, blue / count], top = Math.max(...color)
    return { color, top, score: count * (.1 + (top - Math.min(...color)) / 255) } // few strong pixels count as much as many gray ones
  }).filter(({ top }) => top > least).sort((a, b) => b.score - a.score)
  const chosen = []
  for (const { color, score } of found) {
    const isOther = chosen.every(other => Math.hypot(...color.map((value, n) => value - other[n])) > 70)
    if (chosen.length < 3 && isOther && score > found[0].score * .05) chosen.push(color)
  }
  return chosen.length ? chosen : [[170, 170, 170]] // all black
}
/** Four colors of a picture, from dark to bright. */
function colorsOf(data) {
  const chosen = strongColors(data)
  const main = chosen[0], light = color => color[0] * .3 + color[1] * .6 + color[2] * .1
  while (chosen.length < 3) chosen.push(main.map(value => value + (255 - value) * .35 * chosen.length))
  const reach = (color, top) => color.map(value => value * top / Math.max(...color))
  const [low, middle, high] = chosen.sort((a, b) => light(a) - light(b))
  return [reach(main, 28), reach(low, 150), reach(middle, 225), reach(high, 255).map(value => value + (255 - value) * .25)]
}

/** The same brightness, another hue. The numbers are those of the CSS filter `hue-rotate`. */
function turnHue([red, green, blue], angle) {
  const c = Math.cos(angle), s = Math.sin(angle), limit = value => Math.max(0, Math.min(255, value))
  return [
    limit(red * (.213 + c * .787 - s * .213) + green * (.715 - c * .715 - s * .715) + blue * (.072 - c * .072 + s * .928)),
    limit(red * (.213 - c * .213 + s * .143) + green * (.715 + c * .285 + s * .14) + blue * (.072 - c * .072 - s * .283)),
    limit(red * (.213 - c * .213 - s * .787) + green * (.715 - c * .715 + s * .715) + blue * (.072 + c * .928 + s * .072)),
  ]
}
const mix = (from, to, part) => from.map((value, n) => value + (to[n] - value) * part)


/**
 * The colors of all styles: 256 steps from the background to the brightest, and that for each of the BANDS parts of the
 * sound. Most modes have the same steps for all of them. A style says how bright something is and which part of the
 * sound it belongs to, so every mode works with every style, and on a light background as well.
 */
function newColors() {
  const shades = new Float32Array(BANDS * 768), goal = new Float32Array(BANDS * 768), numbers = new Uint32Array(BANDS * 256)
  const turned = new Float32Array(BANDS) // how far each part of the sound has gone to another hue
  const random = { hue: 0, apart: [0, .05, .1], left: 0 }
  let key, parts, strongest, home, isGray, isLight, settled // settled: what is fully on screen, if it doesn't change
  let range = [70, 255], turn = 0, sway = 0, energy = 0, burst = 0, aim = 0

  const read = color => color.map ? color : color.startsWith('#') ? color.match(/\w\w/g).map(pair => parseInt(pair, 16)) : color.match(/[\d.]+/g).slice(0, 3).map(Number)
  /** A color of this hue (1 is once around), by OKLCH, in which all hues look equally bright. */
  function hueColor(light, strong, hue) {
    const a = strong * Math.cos(hue * 2 * Math.PI), b = strong * Math.sin(hue * 2 * Math.PI)
    const long = (light + .3963 * a + .2158 * b) ** 3, middle = (light - .1056 * a - .0639 * b) ** 3, short = (light - .0895 * a - 1.2915 * b) ** 3
    return [4.0767 * long - 3.3077 * middle + .231 * short, -1.2684 * long + 2.6098 * middle - .3413 * short, -.0042 * long - .7034 * middle + 1.7076 * short]
      .map(value => 255 * Math.max(0, Math.min(1, value)) ** (1 / 2.2))
  }
  /** From the background through a dark and a strong to a bright color. On a light background, it ends with a dark one. */
  const ramp = (hue, [low, middle, high] = [0, .03, .07], bold = 1) => isLight
    ? [parts[0], hueColor(.84, .1 * bold, hue + low), hueColor(.62, .19 * bold, hue + middle), hueColor(.36, .1, hue + high)]
    : [parts[0], hueColor(.42, .14 * bold, hue + low), hueColor(.72, .18 * bold, hue + middle), hueColor(.95, .06, hue + high)]
  function study(palette) {
    parts = palette.map(read)
    const wide = color => Math.max(...color) - Math.min(...color), bright = ([red, green, blue]) => red * .3 + green * .6 + blue * .1
    strongest = parts.slice(1).sort((a, b) => wide(b) * (bright(b) + 130) - wide(a) * (bright(a) + 130))[0]
    isLight = bright(parts[0]) > 128
    isGray = wide(strongest) < 40
    // The hue that points the same way from gray as the strongest color.
    const way = color => color.map(value => value - (color[0] + color[1] + color[2]) / 3)
    const alike = hue => { const a = way(strongest), b = way(hueColor(.7, .12, hue)); return a.reduce((sum, value, n) => sum + value * b[n], 0) / Math.hypot(...b) }
    home = isGray ? .7 : Array.from({ length: 48 }, (_, i) => i / 48).sort((a, b) => alike(b) - alike(a))[0]
  }

  /** The colors from the background on for one part of the sound. */
  const stops = {
    Palette: () => parts,
    Cycle: () => parts.map(color => turnHue(color, turn * 2 * Math.PI)),
    Blend() { // each color turns into the next one, but the background stays
      const [back, ...others] = parts, at = turn * others.length, other = i => others[(i + Math.floor(at)) % others.length]
      return [back, ...others.map((_, i) => mix(other(i), other(i + 1), at % 1))]
    },
    Solid: () => [parts[0], mix(parts[0], strongest, .5), strongest, mix(strongest, isLight ? [0, 0, 0] : [255, 255, 255], .6)],
    Sound(band) {
      const around = sway * .5 + turned[band] * .22, [back, ...others] = isGray ? ramp(home + around) : parts
      return [back, ...others.map(color => mix(back, isGray ? color : turnHue(color, around * 2 * Math.PI), .55 + .45 * Math.max(energy, turned[band])))]
    },
    Spectrum: band => ramp(home + band / BANDS * .86, undefined, .95),
    Random: () => ramp(random.hue, random.apart),
    Contrast: band => ramp(home + sway * .8 + turned[band], undefined, 1 + burst * .2),
  }

  return {
    shades, numbers,
    /** How often all colors went around: for what moves through them in every mode. */
    get turn() { return turn },
    /** The steps with the strongest colors: from the first one that isn't the background any more. */
    get range() { return range },
    update(ear, jumps, palette, change, speed, seconds) {
      if (key !== String(palette)) {
        key = String(palette)
        study(palette)
      }
      const mode = stops[change] ? change : 'Palette', ease = rate => 1 - Math.exp(-rate * seconds)
      turn += seconds * speed / 15
      sway += (ear.high - ear.low + .2 - sway) * ease(2) // much treble turns to the one side, much bass to the other
      energy += (Math.min(1, ear.loud * 1.3) - energy) * ease(5)
      if (ear.beat) aim = ear.beat
      aim *= Math.exp(-3 * seconds)
      burst += (aim - burst) * ease(aim > burst ? 30 : 8)
      // Contrast: a hard beat throws the low part to the opposite hue, and sharp high tones go to a third one. All hues are
      // equally bright, so nothing flashes.
      for (let band = 0; band < BANDS; band++) {
        const way = mode === 'Contrast' ? band < 14 ? Math.min(.5, burst * .7) : Math.max(0, jumps[band] - .35) * -.4 : jumps[band]
        turned[band] += (way - turned[band]) * ease(way > turned[band] ? 20 : 6)
      }
      random.left -= seconds * Math.max(.3, speed)
      if (random.left < 0 || ear.drop && random.left < 8) {
        const choice = [[0, .05, .1], [0, .5, .56], [0, .1, .42], [0, .33, .6], [0, -.08, -.18]]
        Object.assign(random, { hue: random.hue + .2 + Math.random() * .6, apart: choice[Math.floor(Math.random() * choice.length)], left: 12 })
      }

      range = mode === 'Spectrum' || mode === 'Random' || mode === 'Contrast' ? [85, 205] : [Math.round(210 / (stops[mode](0).length - 1)), 255]
      const still = (mode === 'Palette' || mode === 'Solid') && mode + key
      if (still && still === settled) return
      const same = mode !== 'Sound' && mode !== 'Spectrum' && mode !== 'Contrast'
      for (let band = 0, at = 0; band < (same ? 1 : BANDS); band++) {
        const colors = stops[mode](band)
        for (let i = 0; i < 256; i++) {
          const place = i / 255 * (colors.length - 1), from = Math.min(colors.length - 2, place | 0), part = place - from, low = colors[from], high = colors[from + 1]
          for (let n = 0; n < 3; n++) goal[at++] = low[n] + (high[n] - low[n]) * part
        }
      }
      if (same) for (let size = 768; size < goal.length; size *= 2) goal.copyWithin(size, 0, size)
      // Other colors come in softly, like those of the next cover.
      const part = settled === undefined && !numbers[0] ? 1 : ease(mode === 'Contrast' ? 24 : mode === 'Random' ? 1.8 : 5)
      let most = 0
      for (let i = 0; i < goal.length; i++) {
        const step = goal[i] - shades[i]
        if (step > most || -step > most) most = Math.abs(step)
        shades[i] += step * part
      }
      settled = most <= .5 || part === 1 ? still : undefined
      for (let i = 0, at = 0; i < numbers.length; i++, at += 3) numbers[i] = 255 << 24 | shades[at + 2] + .5 << 16 | shades[at + 1] + .5 << 8 | shades[at] + .5
    },
  }
}

const SPOTS = 18, NEAR = 8 // the places on the globe that react to a part of the sound each, and how many of them move one point
const DEPTH = 64 // how many thirtieths of a second the globe remembers what each place did
/** The points of a wire globe, and how the waves of the places near each one get there. */
function newGlobe(rows) {
  const columns = Math.round(rows * 1.8), count = (rows + 1) * columns, numbers = size => new Float32Array(size)
  const globe = { rows, columns, points: numbers(count * 3), band: numbers(count), spot: new Uint8Array(count * NEAR), late: numbers(count * NEAR), weight: numbers(count * NEAR), cosine: numbers(count * NEAR), sine: numbers(count * NEAR), x: numbers(count), y: numbers(count), z: numbers(count), lift: numbers(count), spark: numbers(count) }
  // Evenly spread, with low and high tones next to each other. Bass moves a whole area, in which treble makes fine rings.
  const spots = Array.from({ length: SPOTS }, (_, i) => {
    const y = 1 - (i + .5) * 2 / SPOTS, around = Math.sqrt(1 - y * y), turn = i * 2.39996, tone = i * 7 % SPOTS
    return { x: around * Math.cos(turn), y, z: around * Math.sin(turn), tone, ...kindOf(tone) }
  })
  for (let i = 0; i < count; i++) {
    const down = .03 + Math.floor(i / columns) / rows * (Math.PI - .06), turn = i % columns / columns * 2 * Math.PI
    const point = [Math.sin(down) * Math.cos(turn), Math.cos(down), Math.sin(down) * Math.sin(turn)]
    globe.points.set(point, i * 3)
    const near = spots.map(({ x, y, z, tone, width, folds, slow }) => {
      const far = Math.acos(Math.max(-1, Math.min(1, x * point[0] + y * point[1] + z * point[2])))
      return { tone, far, folds, slow, weight: Math.max(0, 1 - (far / width) ** 2) ** 2 }
    }).sort((a, b) => b.weight - a.weight).slice(0, NEAR)
    globe.band[i] = near.reduce((sum, { tone, weight }) => sum + tone * weight, 0) / near.reduce((sum, { weight }) => sum + weight, .001) * (BANDS - 1) / (SPOTS - 1)
    near.forEach(({ tone, far, folds, slow, weight }, n) => {
      const at = i * NEAR + n
      globe.spot[at] = tone
      globe.late[at] = Math.min(DEPTH - 3, far * slow)
      globe.weight[at] = weight
      globe.cosine[at] = Math.cos(far * folds)
      globe.sine[at] = Math.sin(far * folds)
    })
  }
  return globe
}
/** How a place on the globe moves: how far it reaches, how close its rings are, how long they take for the length of the radius, and how high they get. */
const kindOf = tone => tone < 5 ? { width: 1.45, folds: 0, slow: 7, high: .36, fast: 14, fall: 4 }
  : tone < 11 ? { width: 1.15, folds: 9, slow: 12, high: .3, fast: 24, fall: 9 }
  : { width: .9, folds: 25, slow: 9, high: .17, fast: 60, fall: 16 }

/** Returns what draws one picture on the canvas. */
function newVisual(canvas) {
  const pen = canvas.getContext('2d', { alpha: false })
  const colors = newColors(), { shades, numbers } = colors
  // What the sound is like: `levels` is how loud each part is, `jumps` how much louder than it was lately, which also
  // moves in songs that are equally loud all the time.
  const levels = new Float32Array(BANDS), jumps = new Float32Array(BANDS), floors = new Float32Array(BANDS), tops = new Float32Array(BANDS), wave = new Float32Array(WAVE)
  const ear = { low: 0, mid: 0, high: 0, loud: 0, kick: 0, hiss: 0, beat: 0, snap: 0, drop: 0 } // beat, snap and drop: only in the picture where the bass, the treble or the whole music sets in
  let sinceBeat = 9, sinceSnap = 9, sinceDrop = 9, usual = 0, quietKick = 1, quietHiss = 1
  let bass = 0, loud = 0, pulse = 0, time = 0, seconds = .033, round, glow // softened, so that nothing flashes with the beat

  const sheets = {} // what each style draws on, in its own size
  let sheet, width, height, pixels, light, tint // those of the style that is drawn now. tint: light times band
  let last, old, part = 1, out // the style before, and how far the new one has come

  const between = (value, low = 0, high = 1) => value < low ? low : value > high ? high : value
  const ease = rate => 1 - Math.exp(-rate * seconds)
  const mean = (list, from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += list[i]; return sum / (to - from) }
  const smooth = value => value * value * (3 - 2 * value)
  /** Any number to 0 to 1, always the same one. */
  const chance = value => { const big = Math.sin(value * 127.1 + 11.7) * 43758.5; return big - Math.floor(big) }

  function listen(sound, gain, more, moreHigh) {
    const [rise, calm, up, drop] = [40, .4, 10, 9].map(ease)
    for (let i = 0; i < BANDS; i++) {
      const strength = gain * (1 + (more - 1) * between((12 - i) / 6) + (moreHigh - 1) * between((i - 16) / 6)), raw = (sound?.bands[i] ?? 0) / 255
      const level = strength > 1 ? 1 - (1 - raw) ** strength : raw * strength // never cut off at the top, where nothing would move any more
      levels[i] = Math.max(level, levels[i] - 3.6 * seconds)
      floors[i] += (level - floors[i]) * (level < floors[i] ? up : calm)
      tops[i] += (level - tops[i]) * (level > tops[i] ? rise : calm)
      const jump = between((level - floors[i]) / Math.max(.16, tops[i] - floors[i])) * Math.min(1, level * 2.5)
      jumps[i] += (jump - jumps[i]) * (jump > jumps[i] ? rise : drop)
    }
    for (let i = 0; i < WAVE; i++) wave[i] = between(((sound?.wave[i] ?? 128) - 128) / 128 * gain, -1)
    Object.assign(ear, { low: mean(levels, 0, 7), mid: mean(levels, 8, 20), high: mean(levels, 20, BANDS), loud: mean(levels, 0, BANDS), kick: mean(jumps, 0, 5), hiss: mean(jumps, 18, BANDS), beat: 0, snap: 0, drop: 0 })
    sinceBeat += seconds
    sinceSnap += seconds
    sinceDrop += seconds
    // Something sets in when it gets clearly louder than at its quietest since the last time.
    quietKick = Math.min(quietKick, ear.kick)
    quietHiss = Math.min(quietHiss, ear.hiss)
    if (ear.kick - quietKick > .3 && sinceBeat > .33) { // never more than three in a second
      ear.beat = (.6 + ear.kick * .4) * Math.min(1, ear.low * 1.4)
      quietKick = ear.kick
      sinceBeat = 0
    }
    if (ear.hiss - quietHiss > .25 && sinceSnap > .15) {
      ear.snap = ear.hiss
      quietHiss = ear.hiss
      sinceSnap = 0
    }
    if (ear.loud - usual > .2 && sinceDrop > 4) ear.drop = 1, sinceDrop = 0
    usual += (ear.loud - usual) * ease(.35)
    bass += (ear.low - bass) * ease(13)
    loud += (ear.loud - loud) * ease(6.7)
    pulse += (ear.kick * Math.min(1, ear.low * 1.3) - pulse) * ease(ear.kick > pulse ? 20 : 5)
    time += seconds * (.25 + loud * 2.5)
  }

  // ---------- drawing ----------

  // These styles have fine lines or soft light, and use up to this many pixels in a row. The others show their pixels.
  const FINE = { Globe: 400, Rain: 280, Galaxy: 300, Kaleidoscope: 300, Warp: 250, Ribbons: 240 }
  function newSheet(w, h) {
    const image = new ImageData(w, h)
    return { w, h, image, pixels: new Uint32Array(image.data.buffer), light: new Float32Array(w * h), tint: new Float32Array(w * h) }
  }
  function use(style, size) {
    const across = canvas.clientWidth, down = canvas.clientHeight
    const cell = FINE[style] ? Math.max(1, size / 3) * Math.max(1 / devicePixelRatio, Math.sqrt(across * down) / FINE[style]) : size
    const w = Math.max(8, Math.round(across / cell)), h = Math.max(8, Math.round(down / cell))
    sheet = sheets[style]
    if (sheet?.w !== w || sheet.h !== h) sheet = sheets[style] = newSheet(w, h)
    ;({ w: width, h: height, pixels, light, tint } = sheet)
    return sheet
  }
  /** What can be seen of the canvas, for the styles that fill a box. */
  const box = () => {
    const w = Math.floor(width * (round ? .74 : .92)), h = Math.floor(height * (round ? .62 : .84))
    return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h }
  }
  function fill(x, y, w, h, number) {
    for (let row = Math.max(0, y); row < Math.min(height, y + h); row++) pixels.fill(number, row * width + Math.max(0, x), row * width + Math.min(width, x + w))
  }
  /** Turns the light into colors. With a small `soft`, little light shows more, and much light doesn't get flat. */
  function develop(soft = 1e9) {
    const [all, glowing, tinted, colored, back, most] = [pixels, light, tint, numbers, numbers[0], 255 * (1 + soft)]
    for (let i = 0; i < all.length; i++) {
      const bright = glowing[i]
      if (bright < .002) { all[i] = back; continue }
      const shade = bright * most / (soft + bright)
      all[i] = colored[Math.min(BANDS - 1, tinted[i] / bright) << 8 | (shade > 255 ? 255 : shade)]
    }
  }
  /** The light gets weaker: this part of it is left after a thirtieth of a second. */
  function fade(keep) {
    const left = keep ** (seconds * 30)
    for (let i = 0; i < light.length; i++) {
      const bright = light[i] * left
      light[i] = bright < .004 ? 0 : bright
      tint[i] = bright < .004 ? 0 : tint[i] * left
    }
  }
  /** Adds a soft point of light. */
  function dot(x, y, strength, band) {
    x -= .5
    y -= .5
    const column = Math.floor(x), row = Math.floor(y)
    if (!(column >= 0 && row >= 0 && column < width - 1 && row < height - 1)) return
    const at = row * width + column, right = (x - column) * strength, left = strength - right, under = y - row
    const a = left * (1 - under), b = right * (1 - under), c = left * under, d = right * under
    light[at] += a
    light[at + 1] += b
    light[at + width] += c
    light[at + width + 1] += d
    tint[at] += a * band
    tint[at + 1] += b * band
    tint[at + width] += c * band
    tint[at + width + 1] += d * band
  }
  /** A line with smooth edges. Where there is light already, the brighter one stays. */
  function line(x, y, toX, toY, thick, strength, band) {
    const isFlat = Math.abs(toX - x) > Math.abs(toY - y)
    let [from, start, to, end] = isFlat ? [x, y, toX, toY] : [y, x, toY, toX]
    if (from > to) [from, start, to, end] = [to, end, from, start]
    const slope = (end - start) / (to - from || 1), half = Math.max(.5, thick / 2 * Math.sqrt(1 + slope * slope)), [long, wide] = isFlat ? [width, height] : [height, width]
    for (let along = Math.max(0, Math.floor(from)); along <= to && along < long; along++) {
      const middle = start + (between(along + .5, from, to) - from) * slope
      for (let beside = Math.max(0, Math.floor(middle - half - .5)); beside < wide && beside < middle + half + .5; beside++) {
        const bright = strength * Math.min(1, half + .5 - Math.abs(beside + .5 - middle)), at = isFlat ? beside * width + along : along * width + beside
        if (bright > light[at]) {
          light[at] = bright
          tint[at] = bright * band
        }
      }
    }
  }

  const MESH = 40, WIDE = MESH + 1, mesh = new Float32Array(WIDE * WIDE * 5), strip = new Float32Array(WIDE * 5) // a coarse grid of up to five numbers, with soft steps in between
  function stretch(row, rows, count) {
    const down = row / rows * MESH, from = Math.min(MESH - 1, down | 0), under = down - from, at = from * WIDE * count, next = at + WIDE * count
    for (let n = 0; n < WIDE * count; n++) strip[n] = mesh[at + n] + (mesh[next + n] - mesh[at + n]) * under
  }
  /** Adds the light and the tint in the grid to the picture. */
  function spread() {
    const [glowing, tinted, wide, step] = [light, tint, width, MESH / width]
    for (let row = 0, at = 0; row < height; row++) {
      stretch(row, height, 2)
      for (let column = 0; column < wide; column++, at++) {
        const right = column * step, x = right | 0, beside = right - x, from = x * 2
        glowing[at] += strip[from] + (strip[from + 2] - strip[from]) * beside
        tinted[at] += strip[from + 1] + (strip[from + 3] - strip[from + 1]) * beside
      }
    }
  }
  /** Between smooth and not: otherwise everything that moves for long gets blurred. */
  const sharp = part => part * (.3 + part * (2.1 - 1.4 * part))
  /** Moves all light: the grid holds from where each place gets it. This part of it is left. */
  function flow(keep) {
    const fromLight = light, fromTint = tint, wide = width, toLight = sheet.nextLight ?? new Float32Array(light.length), toTint = sheet.nextTint ?? new Float32Array(light.length), step = MESH / width, lastX = width - 1.001, lastY = height - 1.001
    for (let row = 0, at = 0; row < height; row++) {
      stretch(row, height, 2)
      for (let column = 0; column < wide; column++, at++) {
        const right = column * step, place = right | 0, beside = right - place, from = place * 2
        const x = between(strip[from] + (strip[from + 2] - strip[from]) * beside, 0, lastX), y = between(strip[from + 1] + (strip[from + 3] - strip[from + 1]) * beside, 0, lastY)
        const left = x | 0, top = y | 0, over = sharp(x - left), under = sharp(y - top), source = top * wide + left, below = source + wide
        const d = over * under, c = under - d, b = over - d, a = 1 - over - c
        const bright = (fromLight[source] * a + fromLight[source + 1] * b + fromLight[below] * c + fromLight[below + 1] * d) * keep, isLit = bright > .004
        toLight[at] = isLit ? bright : 0
        toTint[at] = isLit ? (fromTint[source] * a + fromTint[source + 1] * b + fromTint[below] * c + fromTint[below + 1] * d) * keep : 0
      }
    }
    Object.assign(sheet, { light: toLight, tint: toTint, nextLight: fromLight, nextTint: fromTint })
    light = toLight
    tint = toTint
  }

  // ---------- the styles ----------

  const peaks = [], ridges = []
  const stars = Array.from({ length: 140 }, (_, i) => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), band: i % BANDS }))
  let turned = 0

  const draw = {
    Bars() {
      pixels.fill(numbers[0])
      const { x, y, w, h } = box(), count = Math.min(BANDS, Math.floor(w / 4)), step = Math.floor(w / count), left = x + Math.floor((w - step * count) / 2)
      const block = Math.max(2, Math.round(h / 22)), rows = Math.floor(h / block)
      for (let i = 0; i < count; i++) {
        const band = Math.floor(i * BANDS / count), lit = Math.round(levels[band] * rows)
        peaks[i] = Math.max(lit, (peaks[i] ?? 0) - 7.5 * seconds)
        const bar = (row, shade) => fill(left + i * step, y + h - (row + 1) * block, step - 1, block - 1, numbers[band << 8 | shade])
        for (let row = 0; row < rows; row++) bar(row, row < lit ? 110 + Math.round(row / rows * 145) : 18)
        if (peaks[i] >= 1) bar(Math.min(rows, Math.round(peaks[i])) - 1, 255)
      }
    },
    'Round bars'() {
      fade(0)
      const size = Math.min(width, height), inner = size * (.17 + bass * .05), reach = size * .3, count = BANDS * 2
      for (let i = 0; i < count; i++) {
        const band = i < BANDS ? i : count - 1 - i, angle = (i + .5) / count * 2 * Math.PI + Math.PI / 2, across = Math.cos(angle), down = Math.sin(angle), end = inner + 1 + levels[band] * reach
        line(width / 2 + across * inner, height / 2 + down * inner, width / 2 + across * end, height / 2 + down * end, Math.max(1, size / 45), .35 + levels[band] * .65, band)
      }
      develop()
    },
    Scope() {
      fade(glow ? .78 : 0)
      const { x, w, h } = box(), at = i => [x + i / (WAVE - 1) * w, height / 2 + wave[i] * h * .5]
      for (let i = 1; i < WAVE; i++) line(...at(i - 1), ...at(i), Math.max(1, height / 90), .85, i / WAVE * BANDS)
      develop()
    },
    Ridges() {
      const { x, y, w, h } = box(), rows = 16, pace = 1 / 15
      ridges.part = (ridges.part ?? 0) + seconds / pace
      while (ridges.part >= 1 || !ridges.length) {
        ridges.unshift(levels.slice())
        ridges.part = Math.max(0, ridges.part - 1)
      }
      ridges.length = Math.min(ridges.length, rows)
      fade(0)
      for (let row = ridges.length - 1; row >= -1; row--) {
        const back = row < 0 ? 0 : (row + ridges.part) / rows, base = y + h - back * h * .8, list = ridges[row] ?? levels, strength = (1 - back * .67) * (row === rows - 1 ? 1 - ridges.part : 1)
        // Quiet at both ends, with the bass in the middle.
        const top = column => {
          const off = Math.abs(column / w * 2 - 1), band = Math.min(BANDS - 1.01, off * BANDS * .9), low = band | 0
          return base - (list[low] + (list[low + 1] - list[low]) * (band - low)) * (1 - off) ** .7 * h * .28
        }
        for (let column = 0; column < w; column++) for (let at = Math.max(0, Math.floor(top(column))) * width + x + column; at < base * width; at += width) light[at] = tint[at] = 0
        for (let column = 1; column <= w; column++) line(x + column - 1, top(column - 1), x + column, top(column), Math.max(1, height / 130), strength, Math.abs(column / w * 2 - 1) * BANDS * .9)
      }
      develop()
    },
    Plasma() {
      if (!sheet.swirl) { // what never changes, to only multiply and add for each pixel
        sheet.swirl = new Float32Array(light.length)
        sheet.other = new Float32Array(light.length)
        for (let i = 0; i < light.length; i++) {
          const x = i % width - width / 2 + .5, y = Math.floor(i / width) - height / 2 + .5, far = Math.hypot(x, y) / Math.max(width, height), turn = far * 22 - Math.sin(Math.atan2(y, x)) * Math.min(2, far * 16)
          sheet.swirl[i] = Math.sin(turn)
          sheet.other[i] = Math.cos(turn)
        }
      }
      const { swirl, other } = sheet, cosine = Math.cos(time * 2), sine = Math.sin(time * 2), strength = .12 + loud * .6, sway = 9 + bass * 4.5
      const across = Float32Array.from({ length: width }, (_, x) => Math.sin(x / width * sway + time)), slant = Float32Array.from({ length: width + height }, (_, i) => Math.sin(i / width * 7 + time * .6))
      for (let y = 0, at = 0; y < height; y++) {
        const down = Math.sin(y / width * 8 - time * .8)
        for (let x = 0; x < width; x++, at++) {
          const sum = across[x] + down, shade = strength * ((sum + slant[x + y] + swirl[at] * cosine - other[at] * sine) / 4 + 1) * .85 + .04
          pixels[at] = numbers[(sum + 2) * 7.99 << 8 | shade * 255]
        }
      }
    },
    Tunnel() {
      if (!sheet.far) {
        sheet.far = new Float32Array(light.length)
        sheet.angle = new Float32Array(light.length)
        for (let i = 0; i < light.length; i++) {
          const x = i % width - width / 2 + .5, y = Math.floor(i / width) - height / 2 + .5
          sheet.far[i] = Math.hypot(x, y) / Math.max(width, height)
          sheet.angle[i] = (Math.atan2(y, x) / Math.PI + 1) * 8
        }
      }
      const { far, angle } = sheet, turn = time * .48 + 16, ahead = time * 3.2
      for (let i = 0; i < far.length; i++) {
        const near = far[i], band = between(31 - near * 62, 0, 31) | 0 // the bass is close, the treble far away
        const tile = (.7 / (near + .02) + ahead | 0) + (angle[i] + turn | 0) & 1
        pixels[i] = numbers[band << 8 | Math.min(1, near * 2.4) * Math.min(1, tile ? .28 + loud * .45 + levels[band] * .32 : .08 + bass * .22) * 255]
      }
    },
    Stars() {
      fade(glow ? .65 : 0)
      const speed = (.12 + loud * .9) * seconds, at = (star, depth) => [width / 2 + star.x / depth * width * .35, height / 2 + star.y / depth * height * .35]
      for (const star of stars) {
        star.z -= speed
        if (star.z <= .02) Object.assign(star, { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: 1 })
        line(...at(star, star.z), ...at(star, star.z + speed * 1.5 + .01), star.z < .35 ? 2 : 1, between(1 - star.z * .8 + jumps[star.band] * .3), star.band)
      }
      develop()
    },
    Globe: newGlobeStyle(),
    Rain: newRain(),
    Galaxy: newGalaxy(),
    Kaleidoscope: newKaleidoscope(),
    Warp: newWarp(),
    Classic() {
      // A small screen of glowing segments: the wave above, the spectrum below.
      const { x, y, w, h } = box(), count = Math.floor((w + 1) / 4), left = x + Math.floor((w - count * 4 + 1) / 2), high = Math.floor(h * .34), rows = Math.floor((h - high - 4) / 2), floor = y + h
      pixels.fill(numbers[0])
      for (let row = y; row < y + high; row += 3) for (let column = left; column < x + w; column += 3) fill(column, row, 1, 1, numbers[22])
      let before
      for (let i = 0; i < count * 4 - 1; i++) {
        const level = wave[Math.floor(i / (count * 4) * WAVE)], now = Math.round(y + (high - 1) * (.5 + level * .5)), band = i / (count * 4) * BANDS | 0
        const top = Math.min(now, before ?? now), end = Math.max(now, before ?? now)
        for (let row = top; row <= end; row++) fill(left + i, row, 1, 1, numbers[band << 8 | Math.round(150 + 105 * Math.min(1, Math.abs(row - y - high / 2) / high * 3))])
        before = now
      }
      for (let i = 0; i < count; i++) {
        const band = Math.floor(i * BANDS / count), lit = Math.round(levels[band] * rows), peak = peaks[i + 99] ??= { at: 0, fall: 0 }
        // The cap waits a moment, and then falls faster and faster.
        peak.fall += seconds * rows * 2.6
        peak.at -= Math.max(0, peak.fall - rows * .9) * seconds
        if (lit >= peak.at) Object.assign(peak, { at: lit, fall: 0 })
        for (let row = 0; row < rows; row++) fill(left + i * 4, floor - row * 2 - 1, 3, 1, numbers[band << 8 | (row < lit ? 100 + Math.round(row / rows * 130) : 20)])
        if (peak.at >= 1) fill(left + i * 4, floor - Math.round(peak.at) * 2 - 1, 3, 1, numbers[band << 8 | 255])
      }
    },
    Ribbons: newRibbons(),
  }

  // ---------- the globe ----------

  /** A wire globe. Bass makes whole areas of it bulge, other tones send rings over them, and treble makes fine ones with sparks. Behind it are clouds that follow the bass. */
  function newGlobeStyle() {
    let globe, spin = 0, drift = Math.random() * 40, clock = DEPTH, written = DEPTH, ring = 9
    const waves = new Float32Array(SPOTS * DEPTH), kinds = Array.from({ length: SPOTS }, (_, i) => kindOf(i)), swing = new Float32Array(SPOTS), turnCosine = new Float32Array(SPOTS), turnSine = new Float32Array(SPOTS)
    const clouds = [
      (x, y) => { // veils
        const bentX = x * 1.7 + .7 * Math.sin(y * 2.1 + drift * .7), bentY = y * 1.7 + .7 * Math.sin(x * 2.6 - drift * .5)
        return (Math.sin(bentX * 1.9 + drift * .4) + Math.sin(bentY * 2.3 - drift * .3) + 2) * .16 + (1 - Math.abs(Math.sin(bentX * .9 + bentY * 2.4 + drift * .6))) ** 3 * .8
      },
      (x, y) => { // arms that turn around the globe
        const far = Math.hypot(x, y), turn = Math.atan2(y, x)
        return (.5 + .5 * Math.sin(turn * 3 + Math.log(far + .08) * 5 - drift * 1.1 + Math.sin(far * 7 + drift * .5))) ** 2 * (.75 + .25 * Math.sin(turn * 7 - drift * .8))
      },
      (x, y) => { // curtains, like northern lights
        const fold = x * 3.4 + 1.3 * Math.sin(y * 1.8 + drift * .5) + .5 * Math.sin(y * 4.1 - drift * .9)
        return (1 - Math.abs(Math.sin(fold + drift * .25))) ** 2.5 * (.75 + .35 * Math.sin(y * 2.5 - drift * .7)) + .12
      },
      (x, y) => { // smoke
        const up = Math.sin(x * 2.4 + 1.8 * Math.sin(y * 2.2 + drift * .5) + drift * .3), side = Math.sin(y * 2.7 + 1.8 * Math.sin(x * 2.1 - drift * .4 + up))
        return (.5 + .5 * up * side) ** 2 * 1.1
      },
    ]
    let lowest, highest
    /** There and back again through all colors but the darkest, so that no edge shows where they start over. */
    const shadeAt = (place, band) => (band * 256 + lowest + (Math.abs((place - Math.floor(place)) * 2 - 1) * (highest - lowest) | 0)) * 3
    /** Adds a thin, smooth line. */
    function glowLine(x, y, toX, toY, color, strength) {
      const { data } = sheet.image, red = shades[color] * strength, green = shades[color + 1] * strength, blue = shades[color + 2] * strength
      const across = toX - x, down = toY - y, isFlat = Math.abs(across) > Math.abs(down), steps = Math.ceil(Math.max(Math.abs(across), Math.abs(down)))
      for (let step = 0; step < steps; step++) {
        const atX = x + across * step / steps, atY = y + down * step / steps
        const column = Math.floor(isFlat ? atX + .5 : atX), row = Math.floor(isFlat ? atY : atY + .5), there = isFlat ? atY - row : atX - column, here = 1 - there
        if (column < 0 || row < 0 || column >= width - 1 || row >= height - 1) continue
        const at = (row * width + column) * 4, next = at + (isFlat ? width * 4 : 4)
        data[at] += red * here
        data[at + 1] += green * here
        data[at + 2] += blue * here
        data[next] += red * there
        data[next + 1] += green * there
        data[next + 2] += blue * there
      }
    }
    return () => {
      [lowest, highest] = colors.range
      drift += seconds * (.35 + loud * .8 + pulse * 1.6)
      ring = ear.beat ? 0 : ring + seconds * 1.7
      // The clouds: one kind for a while, then it turns into the next one.
      const scene = drift * .055 % clouds.length, kind = scene | 0, next = smooth(between((scene - kind) * 3 - 2)), here = clouds[kind], there = clouds[(kind + 1) % clouds.length]
      const reach = .85 + pulse * .75, dark = Math.min(1, 48 / Math.max(shades[0], shades[1], shades[2], 1)) // light can't be seen on a light background
      for (let i = 0; i < WIDE * WIDE; i++) {
        const x = i % WIDE / MESH * 2 - 1, y = Math.floor(i / WIDE) / MESH * 2 - 1, far = Math.hypot(x, y)
        const thick = Math.max(0, 1 - (far / reach) ** 2) * ((next < 1 ? here(x, y) * (1 - next) : 0) + (next > 0 ? there(x, y) * next : 0)) * (.3 + pulse * .75) + Math.max(0, 1 - Math.abs(far - .5 - ring) * 6) * Math.max(0, 1 - ring * 1.4) * .22
        const at = shadeAt(x * .16 + y * .1 + Math.sin(far * 2 - drift * .2) * .2 + colors.turn * .7 + .35, between((1 - far) * 20 + 4, 0, 31) | 0)
        for (let n = 0; n < 3; n++) mesh[i * 3 + n] = Math.min(255, shades[n] * dark + shades[at + n] * thick)
      }
      const all = pixels, wide = width, step = MESH / width
      for (let row = 0, at = 0; row < height; row++) {
        stretch(row, height, 3)
        for (let column = 0; column < wide; column++, at++) {
          const right = column * step, x = right | 0, beside = right - x, from = x * 3
          const red = strip[from] + (strip[from + 3] - strip[from]) * beside, green = strip[from + 1] + (strip[from + 4] - strip[from + 1]) * beside, blue = strip[from + 2] + (strip[from + 5] - strip[from + 2]) * beside
          all[at] = 255 << 24 | blue << 16 | green << 8 | red
        }
      }
      // The waves start at the places. What they did is kept in steps of a thirtieth of a second, at any rate of pictures.
      clock += seconds * 30
      for (; written < Math.floor(clock) + 1; written++) for (let i = 0; i < SPOTS; i++) waves[i * DEPTH + (written + 1) % DEPTH] = waves[i * DEPTH + written % DEPTH]
      for (let i = 0; i < SPOTS; i++) {
        const { high, fast, fall, folds, slow } = kinds[i], from = Math.floor(i * BANDS / SPOTS), level = Math.max(levels[from], levels[from + 1]), jump = Math.max(jumps[from], jumps[from + 1])
        const goal = high * level * (.18 + 1.1 * jump)
        swing[i] += (goal - swing[i]) * ease(goal > swing[i] ? fast : fall)
        waves[i * DEPTH + written % DEPTH] = swing[i]
        turnCosine[i] = folds ? Math.cos(clock * folds / slow) : 1
        turnSine[i] = Math.sin(clock * folds / slow) // the rings run as fast as the sound does
      }
      const calmRadius = Math.min(width, height) * (round ? .24 : .27), radius = calmRadius * (.97 + pulse * .13), rows = Math.max(14, Math.min(50, Math.round(calmRadius / 2.3)))
      if (globe?.rows !== rows) globe = newGlobe(rows)
      const { columns, points, band, spot, late, weight, cosine, sine, x, y, z, lift, spark } = globe, count = lift.length
      spin += seconds * (.22 + loud * .5)
      const [turnCos, turnSin, tiltCos, tiltSin, leanCos, leanSin] = [spin, .62 + Math.sin(drift * .13) * .12, -.42].flatMap(angle => [Math.cos(angle), Math.sin(angle)])
      for (let i = 0; i < count; i++) {
        let sum = 0
        for (let at = i * NEAR; at < i * NEAR + NEAR && weight[at]; at++) { // the strongest comes first
          const place = spot[at], then = clock - late[at], whole = Math.floor(then), part = then - whole, line = place * DEPTH, folded = kinds[place].folds
          const level = waves[line + whole % DEPTH] * (1 - part) + waves[line + (whole + 1) % DEPTH] * part
          sum += weight[at] * level * (folded ? .25 + .75 * (cosine[at] * turnCosine[place] + sine[at] * turnSine[place]) : 1)
        }
        lift[i] = sum
        const size = 1 + sum / (1 + sum * .9), pointX = points[i * 3] * size, pointY = points[i * 3 + 1] * size, pointZ = points[i * 3 + 2] * size
        const aroundX = pointX * turnCos + pointZ * turnSin, aroundZ = pointZ * turnCos - pointX * turnSin
        const upY = pointY * tiltCos - aroundZ * tiltSin
        z[i] = pointY * tiltSin + aroundZ * tiltCos
        const near = radius * 3.2 / (3.2 - z[i])
        x[i] = width / 2 + (aroundX * leanCos - upY * leanSin) * near
        y[i] = height / 2 - (aroundX * leanSin + upY * leanCos) * near
      }
      for (let sparks = ear.hiss * ear.high * seconds * 900 + Math.random(); sparks > 1; sparks--) spark[Math.floor(Math.random() * count)] = 1
      const dim = Math.exp(-9 * seconds)
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / columns), column = i % columns, isBack = z[i] < .12
        const place = column / columns + row / rows * .45 + lift[i] * .5 + colors.turn, color = shadeAt(place, band[i] | 0), strength = isBack ? .15 : Math.min(1, .36 + Math.max(0, lift[i]) * 2)
        // The far side shows through, with every second line.
        const beside = column + 1 < columns ? i + 1 : i + 1 - columns, below = i + columns
        if (!isBack || row % 2 === 0) glowLine(x[i], y[i], x[beside], y[beside], color, strength)
        if (row < rows && (!isBack || column % 2 === 0)) glowLine(x[i], y[i], x[below], y[below], color, strength)
        if (spark[i] < .05) continue
        const bright = (BANDS * 256 - 1) * 3, size = 1 + spark[i] * 1.5
        if (!isBack) for (const [across, down] of [[size, 0], [0, size]]) glowLine(x[i] - across, y[i] - down, x[i] + across, y[i] + down, bright, spark[i])
        spark[i] *= dim
      }
    }
  }

  // ---------- rain ----------

  /** Rain over a lake at night. The lights above it are the sound, with the bass in the middle. Beats send a big wave over the water. */
  function newRain() {
    const W = 128, H = 100, CELL = .055, FAR = .15 // the water, its cells, and how close to the horizon it ends
    let water = new Float32Array(W * H), before = new Float32Array(W * H), steps = 0
    const slopes = new Float32Array(W * H * 2), row1 = new Float32Array(W * 2)
    const COLUMNS = 64, ROWS = 32, lights = new Float32Array((COLUMNS + 2) * (ROWS + 2) * 2)
    const drops = Array.from({ length: 64 }, (_, i) => newDrop({ rank: i / 64 }, Math.random())), splashes = []
    function newDrop(drop, up = 1) {
      const depth = 1 / (FAR + (1 - FAR) * Math.random() ** .7)
      return Object.assign(drop, { depth, x: (Math.random() * 2 - 1) * 1.15 * depth * .55, up: up * (1.1 + Math.random() * .5), fast: 2.6 + Math.random() * .8 })
    }
    const push = (x, z, size, strength) => { // into the water, at a place in cells
      for (let down = Math.max(1, Math.floor(z - size)); down <= Math.min(H - 2, z + size); down++) for (let across = Math.max(1, Math.floor(x - size)); across <= Math.min(W - 2, x + size); across++) {
        const far = Math.hypot(across - x, down - z) / size
        if (far < 1) before[down * W + across] -= Math.cos(far * Math.PI / 2) ** 2 * strength // pushed down, and on its way
      }
    }
    return () => {
      const horizon = height * .42, unit = Math.sqrt(width * height) / 2, deep = height - horizon
      // The lights above the lake, and how bright they still are higher up.
      for (let column = 0; column <= COLUMNS + 1; column++) {
        const off = Math.abs(column / COLUMNS * 2 - 1), band = Math.min(BANDS - 1.01, off * 30), low = band | 0, level = levels[low] + (levels[low + 1] - levels[low]) * (band - low), jump = jumps[low]
        const ray = .72 + .28 * Math.sin(column * 1.1 + time * .7) * Math.sin(column * .37 - time * .4), high = .08 + level * level * .75, strength = (.1 + level * .55 + jump * .3) * ray
        for (let row = 0; row <= ROWS + 1; row++) {
          const up = row / ROWS / high, at = (row * (COLUMNS + 2) + column) * 2, bright = strength / (1 + up * up * 1.6) * Math.max(0, 1 - row / ROWS * .8)
          lights[at] = bright
          lights[at + 1] = bright * band
        }
      }
      const glowing = light, tinted = tint, wide = width, LINE = (COLUMNS + 2) * 2
      const glowAt = (x, up, strength, at) => { // x from 0 to 1, up from 0 to 1
        const right = (x < 0 ? -x : x > 1 ? 2 - x : x) * COLUMNS, high = Math.min(ROWS, Math.abs(up) * ROWS), column = right | 0, row = high | 0, beside = right - column
        const from = row * LINE + column * 2, over = from + LINE, d = beside * (high - row) * strength, b = beside * strength - d, c = (high - row) * strength - d, a = strength - b - c - d
        glowing[at] = lights[from] * a + lights[from + 2] * b + lights[over] * c + lights[over + 2] * d
        tinted[at] = lights[from + 1] * a + lights[from + 3] * b + lights[over + 1] * c + lights[over + 3] * d
      }
      const shore = Math.floor(horizon)
      for (let row = 0, at = 0; row < shore; row++) for (let column = 0; column < wide; column++, at++) glowAt(column / wide, (horizon - row) / horizon, 1, at)

      // The water moves sixty times a second, at any rate of pictures.
      if (ear.beat) push(W / 2 + (Math.random() - .5) * 24, H * .32, 6, 2.2 * ear.beat)
      if (ear.snap) push(W * (.2 + Math.random() * .6), H * (.15 + Math.random() * .4), 3.5, ear.snap)
      for (steps += seconds * 60; steps >= 1; steps--) {
        for (let row = 1; row < H - 1; row++) for (let at = row * W + 1; at < row * W + W - 1; at++) {
          const next = water[at] + (water[at] - before[at]) * .975 + (water[at - 1] + water[at + 1] + water[at - W] + water[at + W] - 4 * water[at]) * .24
          before[at] = next
        }
        [water, before] = [before, water]
      }
      for (let row = 1; row < H - 1; row++) for (let at = row * W + 1; at < row * W + W - 1; at++) {
        slopes[at * 2] = water[at + 1] - water[at - 1]
        slopes[at * 2 + 1] = water[at + W] - water[at - W]
      }
      for (let row = shore; row < height; row++) {
        const close = FAR + (1 - FAR) * (row + .5 - horizon) / deep, depth = 1 / close, z = (depth - 1) * .95 / CELL + 8, cell = Math.min(H - 2, z | 0), under = between(z - cell)
        for (let n = 0; n < W * 2; n++) row1[n] = slopes[cell * W * 2 + n] * (1 - under) + slopes[(cell + 1) * W * 2 + n] * under
        const step = depth * .55 / unit / CELL, weak = Math.min(1, close * 2.4) / (.6 + close)
        let x = W / 2 - width / 2 * step
        for (let column = 0, at = row * wide; column < wide; column++, at++, x += step) {
          const place = x < 0 ? 0 : x > W - 2 ? W - 2 : x | 0, beside = x - place, isOut = x < 1 || x > W - 2, from = place * 2
          const across = isOut ? 0 : row1[from] + (row1[from + 2] - row1[from]) * beside, along = isOut ? 0 : row1[from + 1] + (row1[from + 3] - row1[from + 1]) * beside
          glowAt(column / wide + across * .35 * weak, (row - horizon) / deep * .9 + along * .5 * weak, .75, at)
          const shine = (Math.abs(along) + Math.abs(across) * .5) * weak * (.25 + loud * .5)
          glowing[at] += shine
          tinted[at] += shine * 3
        }
      }

      // The rain: more of it with more treble.
      const many = .18 + loud * .5 + ear.high * .45, ground = drop => horizon + (1 / drop.depth - FAR) / (1 - FAR) * deep
      for (const drop of drops) {
        drop.up -= drop.fast * seconds
        if (drop.up < 0) {
          if (!drop.isOff) {
            const x = W / 2 + drop.x / CELL, z = (drop.depth - 1) * .95 / CELL + 8
            push(x, z, 2.2, .3 + jumps[drop.rank * 31 | 0] * .4)
            if (drop.depth < 3.4 && splashes.length < 120) for (let n = 0; n < 3; n++) splashes.push({ x: width / 2 + drop.x / drop.depth / .55 * unit, y: ground(drop), side: (Math.random() - .5) * unit * .5 / drop.depth, up: -unit * (.35 + Math.random() * .45 + ear.hiss * .5) / Math.sqrt(drop.depth), ground: ground(drop), band: drop.rank * 31 })
          }
          newDrop(drop)
          drop.isOff = drop.rank > many
        }
        if (drop.isOff) continue
        const x = width / 2 + drop.x / drop.depth / .55 * unit, scale = unit * 1.5 / Math.sqrt(drop.depth), y = ground(drop) - drop.up * scale
        line(x, y, x + scale * .004, Math.min(ground(drop), y + scale * (.1 + loud * .1)), 1, .3 + .45 / drop.depth + jumps[drop.rank * 31 | 0] * .25, drop.rank * 31)
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const splash = splashes[i]
        splash.up += unit * 3.6 * seconds
        splash.x += splash.side * seconds
        splash.y += splash.up * seconds
        if (splash.y > splash.ground) splashes.splice(i, 1)
        else dot(splash.x, splash.y, .9, splash.band)
      }
      develop(1.5)
    }
  }

  // ---------- galaxy ----------

  /** Three out of four stars are near one of the arms. Each star belongs to a middle tone: the higher, the farther out. */
  function newGalaxy() {
    const COUNT = 3200, mist = new Float32Array(WIDE * WIDE * 2), blur = new Float32Array(WIDE * WIDE * 2)
    const far = new Float32Array(COUNT), place = new Float32Array(COUNT), high = new Float32Array(COUNT), size = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      far[i] = .04 + 1.06 * chance(i) ** 1.15
      // Two long arms, and two with fewer stars. All stars turn together, or the arms would wind up.
      const arm = [0, 2, 0, 2, 0, 2, 1, 3][i % 8] * Math.PI / 2 - Math.log(far[i] + .03) * 2.9, off = (chance(i + .1) + chance(i + .15) + chance(i + .2) - 1.5)
      place[i] = i % 5 ? arm + off * (.25 + .5 * chance(i + .4) ** 2) : chance(i + .3) * 2 * Math.PI
      high[i] = (chance(i + .5) + chance(i + .6) + chance(i + .7) - 1.5) * (.05 + .2 * Math.max(0, .35 - far[i]))
      size[i] = .35 + .65 * chance(i + .9) ** 2 + (i % 23 ? 0 : 1.6)
    }
    let spin = 2, shock = 9, force = 0
    return () => {
      spin += seconds * (.06 + loud * .2)
      shock += seconds * 1.15
      if (ear.beat) shock = 0, force = ear.beat
      const unit = Math.min(width, height) / 2 * (round ? .95 : 1.25), tilt = .9 + Math.sin(time * .05) * .1, flat = Math.cos(tilt), up = Math.sin(tilt), leanCos = Math.cos(-.38), leanSin = Math.sin(-.38)
      light.fill(0)
      tint.fill(0)
      // Far away, other stars that twinkle with the treble.
      for (let i = 0; i < 90; i++) dot(chance(i + 7e3) * width, chance(i + 8e3) * height, .12 + .5 * chance(i + 9e3) * (.5 + .5 * Math.sin(time * 2 + i * 2.4)) + jumps[20 + i % 12] * .5, 20 + i % 12)
      mesh.fill(0)
      for (let i = 0; i < COUNT; i++) {
        const radius = far[i], band = Math.min(25, 3 + radius * 21) | 0, jump = jumps[band], turn = place[i] + spin, wide = radius * (1 + Math.max(0, 1 - Math.abs(radius - shock) * 5) * force * .16 * Math.max(0, 1 - shock * .7))
        const x = Math.cos(turn) * wide, y = Math.sin(turn) * wide * flat - (high[i] * (1 + pulse) + jump * levels[band] * .09 * (i % 5 ? .25 : 1)) * up
        const atX = width / 2 + (x * leanCos - y * leanSin) * unit, atY = height / 2 + (x * leanSin + y * leanCos) * unit
        const strength = size[i] * (.1 + .25 * levels[band] + .75 * jump * levels[band]) * Math.min(1, .2 + radius * 1.6)
        dot(atX, atY, strength, band)
        const column = atX / width * MESH | 0, row = atY / height * MESH | 0
        if (column > 0 && row > 0 && column < MESH && row < MESH) {
          const at = (row * WIDE + column) * 2
          mesh[at] += strength
          mesh[at + 1] += strength * band
        }
      }
      // The same stars give the mist between them its light: blurred, and a moment later.
      const soft = ease(9)
      for (let turn = 0; turn < 2; turn++) {
        for (let at = WIDE * 2 + 2; at < (WIDE * MESH - 1) * 2; at++) blur[at] = mesh[at] * .28 + (mesh[at - 2] + mesh[at + 2] + mesh[at - WIDE * 2] + mesh[at + WIDE * 2]) * .18
        mesh.set(blur)
      }
      for (let i = 0; i < WIDE * WIDE; i++) {
        const x = i % WIDE / MESH * 9, y = Math.floor(i / WIDE) / MESH * 9, wisp = (.62 + .38 * Math.sin(x + 1.7 * Math.sin(y * .8 + time * .1)) * Math.sin(y * 1.3 - 1.5 * Math.sin(x * .9 - time * .12))) * .2
        for (let n = 0; n < 2; n++) mesh[i * 2 + n] = mist[i * 2 + n] += (mesh[i * 2 + n] * wisp - mist[i * 2 + n]) * soft
      }
      // The core breathes with the bass.
      const core = .3 + bass * .3 + pulse * .5
      for (let i = 0; i < WIDE * WIDE; i++) {
        const across = (i % WIDE / MESH - .5) * width / unit, down = (Math.floor(i / WIDE) / MESH - .5) * height / unit
        const x = across * leanCos + down * leanSin, y = (down * leanCos - across * leanSin) * 1.5, bright = core * .009 / (.009 + (x * x + y * y) * (1.5 - pulse * .7)) - .02
        if (bright < 0) continue
        mesh[i * 2] += bright
        mesh[i * 2 + 1] += bright * 2
      }
      spread()
      develop(.9)
    }
  }

  // ---------- kaleidoscope ----------

  /** Pieces of colored glass between mirrors. Only one of the twelve equal parts is calculated. */
  function newKaleidoscope() {
    const COUNT = 15, SLICE = Math.PI / 6, x = new Float32Array(COUNT), y = new Float32Array(COUNT), lit = new Float32Array(COUNT), bands = Float32Array.from({ length: COUNT }, (_, i) => i * 4 % COUNT * 31 / (COUNT - 1))
    let clock = Math.random() * 60, ring = 9
    return () => {
      const radius = Math.hypot(width, height) / 2, unit = Math.min(width, height) / 2, W = Math.ceil(radius) + 3, H = Math.ceil(radius * Math.tan(SLICE)) + 4
      if (!sheet.from) { // where each pixel finds itself in the one part
        const { length } = light
        Object.assign(sheet, { from: new Uint32Array(length), over: new Float32Array(length), under: new Float32Array(length), glass: new Float32Array(W * H), piece: new Uint8Array(W * H) })
        for (let i = 0; i < length; i++) {
          const across = i % width - width / 2 + .5, down = Math.floor(i / width) - height / 2 + .5, far = Math.hypot(across, down)
          const turn = Math.abs(Math.atan2(down, across) + Math.PI / 6) % (SLICE * 2), fold = turn > SLICE ? SLICE * 2 - turn : turn, u = far * Math.cos(fold), v = far * Math.sin(fold) + 1
          sheet.from[i] = (v | 0) * W + (u | 0)
          sheet.over[i] = u % 1
          sheet.under[i] = v % 1
        }
      }
      const { from, over, under, glass, piece } = sheet
      clock += seconds * (.18 + loud * .5)
      ring = ear.beat ? 0 : ring + seconds * 1.5
      for (let i = 0; i < COUNT; i++) { // the pieces slide past each other, and the bass pushes them outwards
        const far = (.1 + 1.3 * (i + .5) / COUNT + .16 * Math.sin(clock * (.5 + chance(i) * .5) + i * 2)) * (1 + pulse * .16) * Math.max(1, radius / unit / 1.42), turn = SLICE * (.5 + .9 * Math.sin(clock * (.3 + chance(i + .5) * .45) + i * 1.9))
        x[i] = far * Math.cos(turn) * unit
        y[i] = far * Math.sin(turn) * unit + 1
        const level = levels[bands[i] | 0], goal = .1 + .16 * (i % 3) + level * (.2 + .6 * jumps[bands[i] | 0])
        lit[i] += (goal - lit[i]) * ease(goal > lit[i] ? 12 : 4) // large areas change their light slowly
      }
      const edge = unit * (.02 + ear.hiss * .02), shine = .5 + ear.high * .5, slope = Math.tan(SLICE)
      for (let row = 0; row < H; row++) for (let column = Math.max(0, Math.floor((row - 4) / slope)), at = row * W + column; column < W; column++, at++) {
        let first = 1e9, second = 1e9, which = 0
        for (let i = 0; i < COUNT; i++) {
          const across = column - x[i], down = row - y[i], far = across * across + down * down
          if (far < first) {
            second = first
            first = far
            which = i
          } else if (far < second) second = far
        }
        const close = Math.sqrt(first), gap = Math.sqrt(second) - close, far = Math.sqrt(column * column + row * row) / unit
        const facet = .72 + .55 * ((column - x[which]) * .6 - (row - y[which]) * .8) / unit, bead = Math.abs(close / unit - .085 - lit[which] * .05)
        let bright = lit[which] * facet * Math.min(1, .35 + gap / edge * .12)
        if (gap < edge) bright += (1 - gap / edge) * shine // the edges catch the light
        if (bead < .014) bright += (1 - bead / .014) * .55 * lit[which]
        const wave = 1 - Math.abs(far - ring) * 7
        if (wave > 0) bright += wave * .25 * Math.max(0, 1 - ring * .7)
        glass[at] = bright
        piece[at] = bands[which]
      }
      for (let i = 0; i < from.length; i++) {
        const at = from[i], right = over[i], down = under[i], above = glass[at] + (glass[at + 1] - glass[at]) * right, below = glass[at + W] + (glass[at + W + 1] - glass[at + W]) * right, bright = above + (below - above) * down
        pixels[i] = numbers[piece[at] << 8 | (bright > 1 ? 255 : bright < 0 ? 0 : bright * 255)]
      }
    }
  }

  // ---------- warp ----------

  /** Each picture is the one before, a bit bigger and bent, with the wave drawn on top: so the wave leaves trails that become patterns. */
  function newWarp() {
    // How much it grows, turns, swirls and ripples, how far the wave is a circle (1) or a line (0), and how many of them there are.
    const WARPS = [[1.022, .006, .012, .6, 1, 1], [1.012, -.014, .03, 1, 0, 2], [.985, .01, -.02, .5, 1, 2], [1.035, .002, 0, 1.4, 0, 1], [1.016, .022, -.03, .3, 1, 3], [1.006, -.004, .05, 1.2, .5, 2]]
    let goal = 0, left = 9, turn = 0, loudest = .3
    const now = [...WARPS[0]]
    return () => {
      left -= seconds
      if (left < 0 || ear.drop && left < 8) {
        goal = (goal + 1 + Math.floor(Math.random() * (WARPS.length - 1))) % WARPS.length
        left = 13
      }
      now.forEach((value, i) => { now[i] = value + (WARPS[goal][i] - value) * ease(.9) })
      const [grow, spin, swirl, ripple, circle, count] = now, unit = Math.min(width, height) / 2
      turn += seconds * (.15 + loud * .5)
      const top = wave.reduce((most, level) => Math.max(most, Math.abs(level)), .12), boost = .65 / (loudest = Math.max(top, loudest - seconds * .1)) // quiet songs move as well
      for (let rest = seconds * 30; rest > 0; rest -= 1) { // large steps would tear the trails
        const part = Math.min(1, rest), zoom = (grow + pulse * .028) ** -part
        for (let i = 0; i < WIDE * WIDE; i++) {
          const x = (i % WIDE / MESH - .5) * width / unit, y = (Math.floor(i / WIDE) / MESH - .5) * height / unit, far = Math.hypot(x, y)
          const angle = (-spin - swirl * Math.sin(far * 5 - time * .9) * (.5 + bass)) * part, cos = Math.cos(angle) * zoom, sin = Math.sin(angle) * zoom, bend = ripple * .007 * part * (.4 + loud)
          mesh[i * 2] = ((x * cos - y * sin) + Math.sin(y * 5.2 + time * 1.1) * bend + Math.sin(y * 11 - time * 1.7) * bend * .4) * unit + width / 2
          mesh[i * 2 + 1] = ((x * sin + y * cos) + Math.sin(x * 4.6 - time * 1.3) * bend + Math.sin(x * 9 + time * 1.5) * bend * .4) * unit + height / 2
        }
        flow(.95 ** part)
      }
      for (let copy = 0; copy < count; copy++) {
        const strength = Math.min(1, count - copy) * (.55 + loud * .6), lean = turn + copy * Math.PI / Math.ceil(count), cos = Math.cos(lean), sin = Math.sin(lean)
        let fromX, fromY
        for (let i = 0; i <= WAVE; i++) {
          // The circle closes: the end of the wave turns into its start.
          const seam = between((i - WAVE * .85) / (WAVE * .15)), level = (wave[i % WAVE] * (1 - seam) + wave[i * .1 | 0] * seam) * boost * (.25 + .4 * loud), around = i / WAVE * 2 * Math.PI, band = Math.abs(i / WAVE * 2 - 1) * (BANDS - 1) | 0, far = .1 + bass * .16 + level * .4 + jumps[band] * levels[band] * .3
          const along = (i / WAVE - .5) * 1.7, across = level * .9 + Math.sin(along * 2 + turn) * .18
          const flatX = along + (Math.cos(around) * far - along) * circle, flatY = across + (Math.sin(around) * far - across) * circle
          const x = width / 2 + (flatX * cos - flatY * sin) * unit, y = height / 2 + (flatX * sin + flatY * cos) * unit
          if (i) line(fromX, fromY, x, y, Math.max(1.1, unit * (.01 + pulse * .016)), strength, i / WAVE * BANDS)
          fromX = x
          fromY = y
        }
      }
      // Treble throws in sparks.
      for (let sparks = ear.hiss * ear.high * seconds * 160 + Math.random(); sparks > 1; sparks--) {
        const angle = Math.random() * 2 * Math.PI, far = (.2 + Math.random() * .7) * unit, x = width / 2 + Math.cos(angle) * far, y = height / 2 + Math.sin(angle) * far
        line(x - 1, y, x + 1, y, 2, 1, 20 + Math.random() * 11)
      }
      develop(3)
    }
  }

  // ---------- ribbons ----------

  /** Silky ribbons of many fine threads, that twist and leave an afterglow. Each belongs to a part of the sound. */
  function newRibbons() {
    const COUNT = 5, THREADS = 11, swing = new Float32Array(COUNT)
    let clock = Math.random() * 30
    return () => {
      clock += seconds * (.22 + loud * .75)
      const unit = Math.min(width, height) / 2, steps = Math.ceil(unit * 2.6)
      for (let rest = seconds * 30; rest > 0; rest -= 1) {
        const part = Math.min(1, rest), zoom = 1 - .012 * part * (.4 + pulse)
        for (let i = 0; i < WIDE * WIDE; i++) {
          const x = (i % WIDE / MESH - .5) * width, y = (Math.floor(i / WIDE) / MESH - .5) * height
          mesh[i * 2] = x * zoom + Math.sin(y / unit * 3 + clock) * unit * .006 * part + width / 2
          mesh[i * 2 + 1] = y * zoom + Math.sin(x / unit * 3 - clock * 1.2) * unit * .006 * part + height / 2
        }
        flow((glow ? .9 : .7) ** part)
      }
      const rate = 1 - .9 ** (seconds * 30)
      for (let ribbon = 0; ribbon < COUNT; ribbon++) {
        const from = ribbon * 6, level = mean(levels, from, from + 7), jump = mean(jumps, from, from + 7), t = clock * (.8 + ribbon * .11) + ribbon * 2.3, band = from + 3
        swing[ribbon] += (level * .5 + jump * .6 - swing[ribbon]) * ease(8)
        const big = .22 + swing[ribbon] * .5 * (1 - ribbon * .1), fine = (.03 + ribbon * .012) * (.3 + jump)
        for (let step = 0; step < steps; step++) {
          const along = step / (steps - 1) * 2 - 1, ends = 1 - along * along
          const x = Math.sin(along * 1.75 + Math.sin(t * .31) * .5) * 1.05 + Math.sin(along * 3.1 - t * .6) * .16
          const y = Math.sin(along * 2.6 + t * .7) * big + Math.sin(along * 4.3 - t * .9 + ribbon) * big * .45 + wave[(step / steps * WAVE + ribbon * 20 | 0) % WAVE] * .16 * ends * (ribbon < 2 ? 1 : .5)
          const twist = Math.sin(along * 3.4 + t * 1.1), wide = (.05 + .16 * swing[ribbon]) * twist, lean = along * 2 + t * .4, sideX = Math.cos(lean) * wide, sideY = Math.sin(lean) * wide
          // Threads that lie close together are brighter: that is what makes it look like silk.
          const strength = rate * unit / 110 * ends * (.3 + swing[ribbon]) * (.55 + .45 * (1 - Math.abs(twist)))
          const curl = ribbon > 2 ? Math.sin(along * 40 + t * 9) * fine : 0
          for (let thread = 0; thread < THREADS; thread++) {
            const off = thread / (THREADS - 1) * 2 - 1
            dot(width / 2 + (x + sideX * off) * unit, height / 2 + (y + sideY * off + curl * off) * unit, strength * (thread % (THREADS - 1) ? 1 : 2.2), band)
          }
        }
      }
      develop(.7)
    }
  }

  // ---------- from one style to the next ----------

  /** The picture on its way from one style to the next. */
  function morphInto(morph, from, to, part) {
    const scale = Math.max(from.w * from.h, to.w * to.h) / 9e4, most = from.w > to.w ? from : to, w = Math.round(most.w / Math.sqrt(Math.max(1, scale))), h = Math.round(most.h / Math.sqrt(Math.max(1, scale)))
    if (out?.w !== w || out.h !== h) out = newSheet(w, h)
    const a = from.pixels, b = to.pixels, { pixels: result } = out, fromW = from.w, fromH = from.h, toW = to.w, toH = to.h
    if (morph === 'Scatter') {
      result.fill(numbers[0])
      const size = Math.max(2, Math.round(Math.sqrt(w * h) / 75)), far = Math.sqrt(w * h)
      for (let top = 0, i = 0; top < h; top += size) for (let left = 0; left < w; left += size, i++) {
        // Each piece flies off in its own time and way, and comes back as a piece of the other picture.
        const own = between(part * 1.5 - chance(i) * .5), away = Math.sin(own * Math.PI), isNew = own > .5, turn = chance(i + .5) * 2 * Math.PI + own * 2, way = away * far * (.03 + chance(i + .25) * .2)
        const small = Math.max(1, Math.round(size * (1 - away * .6))), x = Math.round(left + Math.cos(turn) * way), y = Math.round(top + Math.sin(turn) * way)
        for (let down = 0; down < small; down++) for (let across = 0; across < small; across++) {
          const column = x + across, row = y + down
          if (column < 0 || row < 0 || column >= w || row >= h || left + across >= w || top + down >= h) continue
          result[row * w + column] = isNew ? b[((top + down) * toH / h | 0) * toW + ((left + across) * toW / w | 0)] : a[((top + down) * fromH / h | 0) * fromW + ((left + across) * fromW / w | 0)]
        }
      }
      return out
    }
    // The others: the grid holds from where each place gets the old and the new picture, and how much of the new one it shows.
    const eased = smooth(part), gone = part * part, rest = (1 - part) ** 2
    for (let i = 0; i < WIDE * WIDE; i++) {
      const x = i % WIDE / MESH, y = Math.floor(i / WIDE) / MESH
      let [oldX, oldY, newX, newY, share] = [x, y, x, y, eased]
      if (morph === 'Fluid warp') {
        const flowX = Math.sin(y * 9 + part * 2) + .6 * Math.sin(x * 7 - y * 12 + 2), flowY = Math.sin(x * 8 - part * 2 + 1) + .6 * Math.sin(y * 8 + x * 11)
        oldX += flowX * gone * .2
        oldY += flowY * gone * .2
        newX -= flowX * rest * .2
        newY -= flowY * rest * .2
        share = smooth(between(part * 2.2 - .6 + (flowX - flowY) * .18))
      } else if (morph === 'Zoom bloom') {
        const big = 1 + gone * 1.6, small = 1 - rest * .55, far = Math.hypot(x - .5, y - .5)
        oldX = .5 + (x - .5) / big
        oldY = .5 + (y - .5) / big
        newX = .5 + (x - .5) * small
        newY = .5 + (y - .5) * small
        share = smooth(between((eased * 1.25 - far) * 3.2))
      }
      mesh.set([oldX * fromW, oldY * fromH, newX * toW, newY * toH, share * 256], i * 5)
    }
    for (let row = 0, at = 0; row < h; row++) {
      stretch(row, h, 5)
      for (let column = 0; column < w; column++, at++) {
        const right = (column + .5) / w * MESH, place = right | 0, beside = right - place, n = place * 5
        const oldX = strip[n] + (strip[n + 5] - strip[n]) * beside, oldY = strip[n + 1] + (strip[n + 6] - strip[n + 1]) * beside, newX = strip[n + 2] + (strip[n + 7] - strip[n + 2]) * beside, newY = strip[n + 3] + (strip[n + 8] - strip[n + 3]) * beside
        const share = strip[n + 4] + (strip[n + 9] - strip[n + 4]) * beside | 0
        const before = a[(between(oldY, 0, fromH - 1) | 0) * fromW + (between(oldX, 0, fromW - 1) | 0)], after = b[(between(newY, 0, toH - 1) | 0) * toW + (between(newX, 0, toW - 1) | 0)]
        // Two of the three colors at once.
        result[at] = 255 << 24 | ((before & 0xff00ff) * (256 - share) + (after & 0xff00ff) * share) / 256 & 0xff00ff | ((before >> 8 & 255) * (256 - share) + (after >> 8 & 255) * share) & 0xff00
      }
    }
    return out
  }

  return function show(sound, { style, palette, change, speed, size, gain, bass: more = 1, treble = 1, morph = 'Off', morphTime = .9, ...rest }) {
    seconds = between(rest.seconds, .001, .1)
    round = rest.round
    glow = rest.glow
    listen(sound, gain, more, treble)
    colors.update(ear, jumps, palette, change, speed, seconds)
    if (style !== last) {
      // In the middle of a morph, what is on screen goes on from there, and stands still.
      if (last && MORPHS.indexOf(morph) > 0) old = part < 1 ? { still: { ...out, pixels: out.pixels.slice() } } : { style: last, rest: 0 }
      else old = undefined
      part = old ? 0 : 1
      last = style
    }
    if (part < 1) part = Math.min(1, part + seconds / Math.max(.05, morphTime))
    if (part === 1) {
      old = undefined
      for (const name in sheets) if (name !== style) delete sheets[name]
    }
    if (old) old.rest += seconds
    if (old?.style && (!old.still || old.rest > .05)) { // both at once are much to draw, so the one that leaves moves in larger steps
      const step = seconds
      seconds = between(old.rest, 0, .1)
      old.rest = 0
      old.still = use(old.style, size)
      draw[old.style]()
      seconds = step
    }
    let shown = use(style, size)
    draw[style]()
    if (old) shown = morphInto(morph, old.still, shown, part)
    if (canvas.width !== shown.w || canvas.height !== shown.h) Object.assign(canvas, { width: shown.w, height: shown.h })
    canvas.style.imageRendering = (FINE[style] || FINE[old?.style]) && size < 6 ? 'auto' : '' // the soft ones, where the canvas is a bit smaller than the screen's own pixels
    pen.putImageData(shown.image, 0, 0)
  }
}

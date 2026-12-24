// The visualizer. The music plays in YouTube's own frame, where this script runs too: hear() listens along there, and
// the panel draws what it hears in place of the cover.

const ASK_SOUND = '{"sound":1}'
const BANDS = 32, WAVE = 128

/** In YouTube's frame: tells the panel when an advertisement starts and ends. */
function tellAds() {
  const player = document.querySelector('.html5-video-player')
  if (!player) return
  removeEventListener('timeupdate', tellAds, true)
  let told = false
  const look = () => {
    const ad = player.classList.contains('ad-showing')
    if (ad !== told) parent.postMessage({ ad: told = ad }, 'https://music.youtube.com')
  }
  new MutationObserver(look).observe(player, { attributeFilter: ['class'] })
  look()
}

/** In YouTube's frame: answers the panel with how the music sounds now. Doesn't change what is played. */
function hear() {
  if (location.hostname !== 'www.youtube.com' || !location.pathname.startsWith('/embed/')) return
  addEventListener('timeupdate', tellAds, true) // the player isn't there yet
  let context, meter, video, stream, track, input, tired
  // From 40 Hz to 16 kHz, each band as many times higher than the one before, like the ear hears it.
  const edge = i => Math.round(40 * 400 ** (i / BANDS) / (context.sampleRate / meter.fftSize))
  function capture() {
    stream = video.captureStream()
    stream.onaddtrack = tidy
    tidy()
  }
  /** Each song adds its own tracks, also while nobody asks. Pictures would be copied all the time, so stop those at once. */
  function tidy() {
    for (const old of stream.getTracks()) {
      if (old === stream.getAudioTracks().at(-1)) continue
      old.stop()
      stream.removeTrack(old)
    }
  }
  addEventListener('message', ({ source, origin, data }) => {
    if (source !== parent || origin !== 'https://music.youtube.com' || data !== ASK_SOUND) return
    if (!context) {
      context = new AudioContext({ latencyHint: 'playback' })
      meter = new AnalyserNode(context, { fftSize: 2048, smoothingTimeConstant: .7, minDecibels: -85, maxDecibels: -18 })
    }
    clearTimeout(tired)
    tired = setTimeout(() => context.suspend(), 1000) // nobody asks any more
    if (context.state === 'suspended') context.resume()
    const now = document.querySelector('video')
    if (now && now !== video) {
      video = now
      capture()
      // A song that ended takes its tracks along, and playing it again brings no new ones.
      video.addEventListener('playing', () => { if (!stream.getAudioTracks().length) capture() })
    }
    const newest = stream?.getAudioTracks()[0]
    if (newest !== track) {
      input?.disconnect()
      track = newest
      input = track && context.createMediaStreamSource(new MediaStream([track]))
      input?.connect(meter)
    }
    const tones = new Uint8Array(meter.frequencyBinCount), shape = new Uint8Array(meter.fftSize)
    meter.getByteFrequencyData(tones)
    meter.getByteTimeDomainData(shape)
    const bands = Uint8Array.from({ length: BANDS }, (_, i) => Math.max(...tones.subarray(edge(i), Math.max(edge(i) + 1, edge(i + 1)))))
    // Starts where the wave goes up through the middle, or it would jump about.
    const start = Math.max(0, shape.subarray(0, 1024).findIndex((level, i) => level < 128 && shape[i + 1] >= 128))
    source.postMessage({ bands, wave: Uint8Array.from({ length: WAVE }, (_, i) => shape[start + i * 8]) }, origin)
  })
}

const STYLES = ['Bars', 'Round bars', 'Scope', 'Ridges', 'Plasma', 'Tunnel', 'Stars']
// From dark to bright. They are saved by their place, so new ones go to the end. The panel fills in the empty ones.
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
const CHANGES = ['None', 'Spectrum shift', 'Morph']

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

/** 256 steps through some colors, as [red, green, blue]. `turn` is how far the colors have changed: 1 is one round. */
function shadesOf(colors, change, turn) {
  let parts = colors.map(color => color.map ? color : color.startsWith('#') ? color.match(/\w\w/g).map(pair => parseInt(pair, 16)) : color.match(/\d+/g).slice(0, 3).map(Number))
  if (change === 'Spectrum shift') parts = parts.map(color => turnHue(color, turn * 2 * Math.PI))
  if (change === 'Morph') { // each color turns into the next one, but the background stays
    const [back, ...others] = parts, at = turn * others.length, other = i => others[(i + Math.floor(at)) % others.length]
    parts = [back, ...others.map((_, i) => mix(other(i), other(i + 1), at % 1))]
  }
  return Array.from({ length: 256 }, (_, i) => {
    const at = i / 255 * (parts.length - 1), from = Math.min(parts.length - 2, Math.floor(at))
    return mix(parts[from], parts[from + 1], at - from)
  })
}

/** Returns what draws one picture on the canvas. `round`: its corners can't be seen. */
function newVisual(canvas) {
  const pen = canvas.getContext('2d', { alpha: false })
  let width, height, image, pixels
  let far, angle // for each pixel its distance from the middle and its angle, for the styles that need it
  let shades, css, numbers, settled, turn = 0 // settled: the palette that is fully on screen, if it doesn't change
  let time = 0, loud = 0, bass = 0, levels = [], wave = []
  const peaks = [], ridges = []
  const stars = Array.from({ length: 140 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }))

  function resize(size) {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map(length => Math.max(8, Math.round(length / size)))
    if (w === width && h === height) return
    canvas.width = width = w
    canvas.height = height = h
    image = pen.createImageData(w, h)
    pixels = new Uint32Array(image.data.buffer)
    far = undefined
  }
  function findPlaces() {
    if (far) return
    far = new Float32Array(pixels.length)
    angle = new Float32Array(pixels.length)
    for (let i = 0; i < far.length; i++) {
      const x = i % width - width / 2 + .5, y = Math.floor(i / width) - height / 2 + .5
      far[i] = Math.hypot(x, y) / Math.max(width, height)
      angle[i] = (Math.atan2(y, x) / Math.PI + 1) / 2
    }
  }
  const clear = (strength = 1) => {
    pen.globalAlpha = strength
    pen.fillStyle = css[0]
    pen.fillRect(0, 0, width, height)
    pen.globalAlpha = 1
  }
  /** Colors every pixel by a number from 0 to 1. */
  function paint(shade) {
    for (let i = 0; i < pixels.length; i++) pixels[i] = numbers[Math.max(0, Math.min(255, shade(i) * 255 | 0))]
    pen.putImageData(image, 0, 0)
  }
  /** What can be seen of the canvas, for the styles that fill a box. */
  const box = round => {
    const part = round ? .74 : .92, w = Math.floor(width * part), h = Math.floor(height * (round ? .62 : .84))
    return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h }
  }

  const draw = {
    Bars(round) {
      clear()
      const { x, y, w, h } = box(round), count = Math.min(BANDS, Math.floor(w / 4)), step = Math.floor(w / count), left = x + Math.floor((w - step * count) / 2)
      const block = Math.max(2, Math.round(h / 22)), rows = Math.floor(h / block)
      for (let i = 0; i < count; i++) {
        const lit = Math.round(levels[Math.floor(i * BANDS / count)] * rows)
        peaks[i] = Math.max(lit, (peaks[i] ?? 0) - .25)
        const bar = (row, shade) => {
          pen.fillStyle = css[shade]
          pen.fillRect(left + i * step, y + h - (row + 1) * block, step - 1, block - 1)
        }
        for (let row = 0; row < rows; row++) bar(row, row < lit ? 110 + Math.round(row / rows * 145) : 18)
        if (peaks[i] >= 1) bar(Math.min(rows, Math.round(peaks[i])) - 1, 255)
      }
    },
    'Round bars'() {
      clear()
      const inner = Math.min(width, height) * (.17 + bass * .05), reach = Math.min(width, height) * .3, count = BANDS * 2
      pen.lineWidth = Math.max(1, Math.min(width, height) / 45)
      for (let i = 0; i < count; i++) {
        const level = levels[i < BANDS ? i : count - 1 - i], angle = (i + .5) / count * 2 * Math.PI + Math.PI / 2
        const [across, down] = [Math.cos(angle), Math.sin(angle)], end = inner + 1 + level * reach
        pen.strokeStyle = css[90 + Math.round(level * 165)]
        pen.beginPath()
        pen.moveTo(width / 2 + across * inner, height / 2 + down * inner)
        pen.lineTo(width / 2 + across * end, height / 2 + down * end)
        pen.stroke()
      }
    },
    Scope(round, glow) {
      clear(glow ? .22 : 1)
      const { x, w, h } = box(round)
      pen.lineWidth = Math.max(1, height / 90)
      pen.strokeStyle = css[215]
      pen.beginPath()
      wave.forEach((level, i) => pen.lineTo(x + i / (WAVE - 1) * w, height / 2 + level * h * .5))
      pen.stroke()
    },
    Ridges(round) {
      const { x, y, w, h } = box(round), rows = 16
      if (!ridges.length || (ridges.ticks = (ridges.ticks ?? 0) + 1) % 2 === 0) ridges.unshift(levels.slice())
      ridges.length = Math.min(ridges.length, rows)
      clear()
      pen.lineWidth = Math.max(1, height / 130)
      for (let row = ridges.length - 1; row >= 0; row--) {
        const base = y + h - row / rows * h * .8
        pen.beginPath()
        pen.moveTo(x, base)
        // Quiet at both ends, with the bass in the middle.
        for (let i = 0; i <= 40; i++) {
          const off = Math.abs(i - 20) / 20
          pen.lineTo(x + i / 40 * w, base - ridges[row][Math.min(BANDS - 1, Math.floor(off * BANDS * .9))] * (1 - off) ** .7 * h * .28)
        }
        pen.fillStyle = css[0]
        pen.fill()
        pen.strokeStyle = css[255 - Math.round(row / rows * 170)]
        pen.stroke()
      }
    },
    Plasma() {
      findPlaces()
      const sway = 1 + bass * .5
      paint(i => {
        const x = i % width / width, y = Math.floor(i / width) / width
        const sum = Math.sin(x * 9 * sway + time) + Math.sin(y * 8 - time * .8) + Math.sin((x + y) * 7 + time * .6) + Math.sin(far[i] * 22 - time * 2 + Math.sin(angle[i] * 2 * Math.PI) * 2)
        return (.12 + loud * .6) * (sum / 4 + 1) * .85 + .04
      })
    },
    Tunnel() {
      findPlaces()
      paint(i => {
        const deep = .35 / (far[i] + .02) + time * 1.6
        const tile = (Math.floor(deep * 2) + Math.floor((angle[i] + time * .03) * 16)) & 1
        return Math.min(1, far[i] * 2.4) * (tile ? .3 + loud * .75 : .1 + bass * .22)
      })
    },
    Stars(round, glow) {
      clear(glow ? .35 : 1)
      const speed = .004 + loud * .03
      for (const star of stars) {
        star.z -= speed
        if (star.z <= .02) Object.assign(star, { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: 1 })
        const at = depth => [width / 2 + star.x / depth * width * .35, height / 2 + star.y / depth * height * .35]
        pen.strokeStyle = css[Math.round(255 - star.z * 190)]
        pen.lineWidth = star.z < .35 ? 2 : 1
        pen.beginPath()
        pen.moveTo(...at(star.z))
        pen.lineTo(...at(star.z + speed * 1.5 + .01))
        pen.stroke()
      }
    },
  }
  function show(sound, { style, palette, change, speed, size, gain, round, glow, seconds }) {
    resize(size)
    turn += seconds * speed / 15
    const still = change === 'None' && String(palette), goal = still && still === settled ? undefined : shadesOf(palette, change, turn)
    if (goal && shades && goal.every((shade, i) => shade.every((value, n) => Math.abs(value - shades[i][n]) <= .5))) settled = still
    else if (goal) {
      settled = undefined
      shades = shades ? goal.map((shade, i) => mix(shades[i], shade, .15)) : goal // other colors come in softly, like those of the next cover
      const whole = shades.map(shade => shade.map(Math.round))
      css = whole.map(shade => `rgb(${shade})`)
      numbers = whole.map(([red, green, blue]) => (255 << 24 | blue << 16 | green << 8 | red) >>> 0)
    }
    levels = Array.from(sound?.bands ?? new Uint8Array(BANDS), (level, i) => Math.max(Math.min(1, level / 255 * gain), (levels[i] ?? 0) - .12))
    wave = Array.from(sound?.wave ?? new Uint8Array(WAVE).fill(128), level => Math.max(-1, Math.min(1, (level - 128) / 128 * gain)))
    // Softened, so that nothing flashes with the beat.
    bass += (levels.slice(0, 7).reduce((sum, level) => sum + level) / 7 - bass) * .35
    loud += (levels.reduce((sum, level) => sum + level) / BANDS - loud) * .2
    time += seconds * (.25 + loud * 2.5)
    draw[style](round, glow)
  }
  return show
}

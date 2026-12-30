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

const STYLES = ['Bars', 'Round bars', 'Scope', 'Ridges', 'Plasma', 'Tunnel', 'Stars', 'Globe']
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
const CHANGES = ['Off', 'Rainbow', 'Blend']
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

/** 256 steps through some colors, as [red, green, blue]. `turn` is how far the colors have changed: 1 is one round. */
function shadesOf(colors, change, turn) {
  let parts = colors.map(color => color.map ? color : color.startsWith('#') ? color.match(/\w\w/g).map(pair => parseInt(pair, 16)) : color.match(/\d+/g).slice(0, 3).map(Number))
  if (change === 'Rainbow') parts = parts.map(color => turnHue(color, turn * 2 * Math.PI))
  if (change === 'Blend') { // each color turns into the next one, but the background stays
    const [back, ...others] = parts, at = turn * others.length, other = i => others[(i + Math.floor(at)) % others.length]
    parts = [back, ...others.map((_, i) => mix(other(i), other(i + 1), at % 1))]
  }
  return Array.from({ length: 256 }, (_, i) => {
    const at = i / 255 * (parts.length - 1), from = Math.min(parts.length - 2, Math.floor(at))
    return mix(parts[from], parts[from + 1], at - from)
  })
}

const SPOTS = 16, NEAR = 7 // the places on the globe that react to a part of the sound each, and how many of them move one point
const DEPTH = 64, LATENESS = 13, FOLDS = 9 // how many pictures a wave lasts, how many it takes for the length of the radius, and how close its rings are
/** The points of a wire globe, and how the waves of the places near each one get there. */
function newGlobe(rows) {
  const columns = Math.round(rows * 1.8), count = (rows + 1) * columns, numbers = size => new Float32Array(size)
  const globe = { rows, columns, points: numbers(count * 3), spot: new Uint8Array(count * NEAR), late: numbers(count * NEAR), weight: numbers(count * NEAR), cosine: numbers(count * NEAR), sine: numbers(count * NEAR), x: numbers(count), y: numbers(count), z: numbers(count), lift: numbers(count) }
  // Evenly spread, with low and high tones next to each other.
  const spots = Array.from({ length: SPOTS }, (_, i) => {
    const y = 1 - (i + .5) * 2 / SPOTS, around = Math.sqrt(1 - y * y), turn = i * 2.39996
    return { x: around * Math.cos(turn), y, z: around * Math.sin(turn), tone: i * 7 % SPOTS }
  })
  for (let i = 0; i < count; i++) {
    const down = .03 + Math.floor(i / columns) / rows * (Math.PI - .06), turn = i % columns / columns * 2 * Math.PI
    const point = [Math.sin(down) * Math.cos(turn), Math.cos(down), Math.sin(down) * Math.sin(turn)]
    globe.points.set(point, i * 3)
    const near = spots.map(({ x, y, z, tone }) => ({ tone, far: Math.acos(Math.max(-1, Math.min(1, x * point[0] + y * point[1] + z * point[2]))) })).sort((a, b) => a.far - b.far)
    near.slice(0, NEAR).forEach(({ tone, far }, n) => {
      const at = i * NEAR + n
      globe.spot[at] = tone
      globe.late[at] = Math.min(DEPTH - 2, far * LATENESS)
      globe.weight[at] = Math.max(0, 1 - (far / 1.25) ** 2) ** 2 // none is cut off while it still moves the point
      globe.cosine[at] = Math.cos(far * FOLDS)
      globe.sine[at] = Math.sin(far * FOLDS)
    })
  }
  return globe
}

/** Returns what draws one picture on the canvas. `round`: its corners can't be seen. */
function newVisual(canvas) {
  const pen = canvas.getContext('2d', { alpha: false })
  let width, height, image, pixels
  let far, angle // for each pixel its distance from the middle and its angle, for the styles that need it
  let shades, css, numbers, settled, turn = 0 // settled: the palette that is fully on screen, if it doesn't change
  let lowest = 70 // the first shade that isn't the background any more
  let time = 0, loud = 0, bass = 0, levels = [], wave = []
  const peaks = [], ridges = []
  let globe, spin = 0, drift = 0, pulse = 0, usual = 0, phase = 0, now = 0 // now: the picture in `waves` that is on screen
  const waves = new Float32Array(SPOTS * DEPTH), calm = new Float32Array(SPOTS) // what each place did lately, and how loud it usually is
  const CLOUD = 40, cloud = new Float32Array((CLOUD + 1) ** 2 * 3), strip = new Float32Array((CLOUD + 1) * 3)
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
  /** Adds a thin, smooth line to the image. The app draws without the graphics card, for which thousands of lines on the canvas would be slow. */
  function glowLine(x, y, toX, toY, [red, green, blue], strength) {
    const { data } = image, across = toX - x, down = toY - y, isFlat = Math.abs(across) > Math.abs(down), steps = Math.ceil(Math.max(Math.abs(across), Math.abs(down)))
    for (let step = 0; step < steps; step++) {
      const atX = x + across * step / steps, atY = y + down * step / steps
      const column = Math.floor(isFlat ? atX + .5 : atX), row = Math.floor(isFlat ? atY : atY + .5), part = isFlat ? atY - row : atX - column
      if (column < 0 || row < 0 || column >= width - 1 || row >= height - 1) continue
      const at = (row * width + column) * 4, next = at + (isFlat ? width * 4 : 4), here = (1 - part) * strength, there = part * strength
      data[at] += red * here
      data[at + 1] += green * here
      data[at + 2] += blue * here
      data[next] += red * there
      data[next + 1] += green * there
      data[next + 2] += blue * there
    }
  }
  /** There and back again through all colors but the darkest, so that no edge shows where they start over. */
  const shadeAt = place => shades[Math.round(lowest + Math.abs((place - Math.floor(place)) * 2 - 1) * (255 - lowest))]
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
    /** A wire globe. Each place on it sends rings over the surface when its part of the sound gets louder. The cloud behind it follows the bass. */
    Globe(round, glow, seconds) {
      // The cloud, on a coarse grid with soft steps in between.
      const low = levels.slice(0, 6).reduce((sum, level) => sum + level) / 6
      usual += (low - usual) * .04
      const push = Math.min(1, low * .3 + Math.max(0, low - usual) * 2.4)
      pulse += (push - pulse) * (push > pulse ? .6 : .14)
      drift += seconds * (.35 + pulse * 2)
      const wide = CLOUD + 1, reach = .8 + pulse * .9, dark = Math.min(1, 48 / Math.max(...shades[0], 1)) // light can't be seen on a light background
      for (let i = 0; i < wide * wide; i++) {
        const x = i % wide / CLOUD * 2 - 1, y = Math.floor(i / wide) / CLOUD * 2 - 1
        const bentX = x * 1.7 + .7 * Math.sin(y * 2.1 + drift * .7), bentY = y * 1.7 + .7 * Math.sin(x * 2.6 - drift * .5)
        const puff = (Math.sin(bentX * 1.9 + drift * .4) + Math.sin(bentY * 2.3 - drift * .3) + Math.sin((bentX + bentY) * 1.4 + drift * .25)) / 3
        const veil = 1 - Math.abs(Math.sin(bentX * .9 + bentY * 2.4 + drift * .6))
        const color = shadeAt(puff * .22 + x * .16 + y * .1 + turn * .7 + .35), thick = Math.max(0, 1 - (x * x + y * y) / reach ** 2) * ((puff + 1) * .3 + veil ** 3 * .8) * (.22 + pulse * .8)
        for (let n = 0; n < 3; n++) cloud[i * 3 + n] = shades[0][n] * dark + color[n] * thick
      }
      for (let row = 0, at = 0; row < height; row++) {
        const down = row / height * CLOUD, y = Math.floor(down), under = down - y, step = CLOUD / width
        for (let n = 0; n < wide * 3; n++) strip[n] = cloud[y * wide * 3 + n] * (1 - under) + cloud[(y + 1) * wide * 3 + n] * under
        for (let column = 0; column < width; column++, at++) {
          const right = column * step, x = right | 0, beside = right - x, from = x * 3
          const red = strip[from] + (strip[from + 3] - strip[from]) * beside, green = strip[from + 1] + (strip[from + 4] - strip[from + 1]) * beside, blue = strip[from + 2] + (strip[from + 5] - strip[from + 2]) * beside
          pixels[at] = 255 << 24 | Math.min(255, blue) << 16 | Math.min(255, green) << 8 | Math.min(255, red)
        }
      }
      // The waves: new ones start at the places, the others have gone on by one picture.
      now = (now + 1) % DEPTH
      for (let i = 0; i < SPOTS; i++) {
        const level = Math.max(levels[i * 2], levels[i * 2 + 1]) * (1 + i / SPOTS * .5)
        calm[i] += (level - calm[i]) * .07
        const before = waves[i * DEPTH + (now + DEPTH - 1) % DEPTH], next = Math.min(1, level * .45 + Math.max(0, level - calm[i]) * 1.9)
        waves[i * DEPTH + now] = before + (next - before) * (next > before ? .55 : .3) // round, not like a step
      }
      const calmRadius = Math.min(width, height) * (round ? .27 : .31), radius = calmRadius * (1 + pulse * .07), rows = Math.max(14, Math.min(52, Math.round(calmRadius / 2.1)))
      if (globe?.rows !== rows) globe = newGlobe(rows)
      const { columns, points, spot, late, weight, cosine, sine, x, y, z, lift } = globe, count = lift.length
      spin += seconds * (.22 + loud * .5)
      const [turnCos, turnSin, tiltCos, tiltSin, leanCos, leanSin] = [spin, .62 + Math.sin(drift * .13) * .12, -.42].flatMap(angle => [Math.cos(angle), Math.sin(angle)])
      phase += FOLDS / LATENESS // the rings run as fast as the sound does
      const phaseCos = Math.cos(phase), phaseSin = Math.sin(phase)
      for (let i = 0; i < count; i++) {
        let sum = 0
        for (let at = i * NEAR; at < i * NEAR + NEAR; at++) {
          if (!weight[at]) break // they are sorted by distance
          const whole = late[at] | 0, part = late[at] - whole, line = spot[at] * DEPTH
          const level = waves[line + (now - whole + DEPTH) % DEPTH] * (1 - part) + waves[line + (now - whole - 1 + DEPTH) % DEPTH] * part
          sum += weight[at] * level * (.35 + .65 * (cosine[at] * phaseCos + sine[at] * phaseSin))
        }
        lift[i] = sum
        const size = 1 + sum * .3, pointX = points[i * 3] * size, pointY = points[i * 3 + 1] * size, pointZ = points[i * 3 + 2] * size
        const aroundX = pointX * turnCos + pointZ * turnSin, aroundZ = pointZ * turnCos - pointX * turnSin
        const upY = pointY * tiltCos - aroundZ * tiltSin
        z[i] = pointY * tiltSin + aroundZ * tiltCos
        const near = radius * 3.2 / (3.2 - z[i])
        x[i] = width / 2 + (aroundX * leanCos - upY * leanSin) * near
        y[i] = height / 2 - (aroundX * leanSin + upY * leanCos) * near
      }
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / columns), column = i % columns, isBack = z[i] < .12
        const color = shadeAt(column / columns + row / rows * .45 + lift[i] * .12 + turn), strength = isBack ? .16 : Math.min(1, .42 + Math.max(0, lift[i]) * .8)
        // The far side shows through, with every second line.
        const beside = column + 1 < columns ? i + 1 : i + 1 - columns, below = i + columns
        if (!isBack || row % 2 === 0) glowLine(x[i], y[i], x[beside], y[beside], color, strength)
        if (row < rows && (!isBack || column % 2 === 0)) glowLine(x[i], y[i], x[below], y[below], color, strength)
      }
      pen.putImageData(image, 0, 0)
    },
  }
  function show(sound, { style, palette, change, speed, size, gain, round, glow, seconds }) {
    // Thin lines need the screen's own pixels, up to a size that stays light to draw.
    resize(style === 'Globe' ? Math.max(1, size / 3) * Math.max(1 / devicePixelRatio, Math.min(canvas.clientWidth, canvas.clientHeight) / 400) : size)
    canvas.style.imageRendering = style === 'Globe' && size < 6 ? 'auto' : '' // its thin lines, where the canvas is a bit smaller than the screen's own pixels
    lowest = Math.round(210 / (palette.length - 1))
    turn += seconds * speed / 15
    const still = change === 'Off' && String(palette), goal = still && still === settled ? undefined : shadesOf(palette, change, turn)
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
    draw[style](round, glow, seconds)
  }
  return show
}

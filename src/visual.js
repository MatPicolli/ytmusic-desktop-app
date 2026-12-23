// The visualizer. The music plays in YouTube's own frame, where this script runs too: hear() listens along there, and
// the panel draws what it hears in place of the cover.

const ASK_SOUND = '{"sound":1}'
const BANDS = 32, WAVE = 128

/** In YouTube's frame: answers the panel with how the music sounds now. Doesn't change what is played. */
function hear() {
  if (location.hostname !== 'www.youtube.com' || !location.pathname.startsWith('/embed/')) return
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
// From dark to bright. The first one is made from the accent color.
const PALETTES = {
  'Theme color': [],
  'Green screen': ['#03140a', '#0b5a26', '#2fe36a', '#d9ffe3'],
  Amber: ['#140b02', '#6b3a05', '#ffa51f', '#fff0c9'],
  Sunset: ['#160a2e', '#8a1c7c', '#ff5e5b', '#ffe08a'],
  Neon: ['#0a0628', '#3d1fff', '#ff2bd6', '#6dfff4'],
  Ice: ['#04101f', '#0f5fa8', '#4cc9ff', '#f0fbff'],
}

/** 256 steps through some colors, as [red, green, blue]. */
function shadesOf(colors) {
  const parts = colors.map(color => color.match(/^#/) ? color.match(/\w\w/g).map(pair => parseInt(pair, 16)) : color.match(/\d+/g).slice(0, 3).map(Number))
  return Array.from({ length: 256 }, (_, i) => {
    const at = i / 255 * (parts.length - 1), from = Math.min(parts.length - 2, Math.floor(at))
    return parts[from].map((value, n) => Math.round(value + (parts[from + 1][n] - value) * (at - from)))
  })
}

/** Returns what draws one picture on the canvas. `round`: its corners can't be seen. */
function newVisual(canvas) {
  const pen = canvas.getContext('2d', { alpha: false })
  let width, height, image, pixels, map // for each pixel its distance from the middle and its angle
  let colors, css, numbers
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
    map = Array.from({ length: w * h }, (_, i) => {
      const x = i % w - w / 2 + .5, y = Math.floor(i / w) - h / 2 + .5
      return [Math.hypot(x, y) / Math.max(w, h), (Math.atan2(y, x) / Math.PI + 1) / 2]
    })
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
      const sway = 1 + bass * .5
      paint(i => {
        const [far, angle] = map[i], x = i % width / width, y = Math.floor(i / width) / width
        const sum = Math.sin(x * 9 * sway + time) + Math.sin(y * 8 - time * .8) + Math.sin((x + y) * 7 + time * .6) + Math.sin(far * 22 - time * 2 + Math.sin(angle * 2 * Math.PI) * 2)
        return (.12 + loud * .6) * (sum / 4 + 1) * .85 + .04
      })
    },
    Tunnel() {
      paint(i => {
        const [far, angle] = map[i], deep = .35 / (far + .02) + time * 1.6
        const tile = (Math.floor(deep * 2) + Math.floor((angle + time * .03) * 16)) & 1
        return Math.min(1, far * 2.4) * (tile ? .3 + loud * .75 : .1 + bass * .22)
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
  function show(sound, { style, palette, size, gain, round, glow, seconds }) {
    resize(size)
    if (colors !== String(palette)) {
      colors = String(palette)
      const shades = shadesOf(palette)
      css = shades.map(shade => `rgb(${shade})`)
      numbers = shades.map(([red, green, blue]) => (255 << 24 | blue << 16 | green << 8 | red) >>> 0)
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

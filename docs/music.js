// Plays the made-up songs. There are no sound files: each song is a few numbers in songs.js, and this turns them into
// notes while it plays. `player` answers like YouTube's own player does, because panel.js talks to that one.

const SCALES_OF = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] }
const PENTATONIC = { major: [0, 1, 2, 4, 5], minor: [0, 2, 3, 4, 6], dorian: [0, 2, 3, 4, 6] }
// How much goes on, for each four bars.
const ENERGY = [.3, .6, .8, 1, .5, .9, 1, .7]

/** What the notes go through: `dry` and `wet` (with echo of a room) lead to `out`. */
function studio(context, out) {
  const squeeze = new DynamicsCompressorNode(context, { threshold: -16, ratio: 4, attack: .004, release: .18 })
  const seconds = 2.4, size = Math.round(context.sampleRate * seconds), room = context.createBuffer(2, size, context.sampleRate), random = dice(7)
  for (const side of [0, 1]) room.getChannelData(side).forEach((_, i, data) => { data[i] = (random() * 2 - 1) * (1 - i / size) ** 3.2 })
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
  noise.getChannelData(0).forEach((_, i, data) => { data[i] = random() * 2 - 1 })
  const dry = new GainNode(context), wet = new GainNode(context, { gain: .5 })
  dry.connect(squeeze)
  wet.connect(new ConvolverNode(context, { buffer: room })).connect(squeeze)
  squeeze.connect(out)
  return { context, dry, wet, noise }
}

/** Plays what the song has at this step, a sixteenth of a bar, at the time `at`. The same step always sounds the same. */
function playStep({ context, dry, wet, noise }, { feel, bpm, key, scale, chords, seed }, step, at) {
  const beat = 60 / bpm, sixteenth = beat / 4, bar = step >> 4, s = step & 15, energy = ENERGY[(bar >> 2) % ENERGY.length], chord = chords[bar % chords.length]
  const note = degree => key + 12 * Math.floor(degree / 7) + SCALES_OF[scale][(degree % 7 + 7) % 7]
  const fold = (midi, low) => { while (midi < low) midi += 12; while (midi >= low + 12) midi -= 12; return midi }
  const voices = [0, 2, 4, 6].map(part => fold(note(chord + part), 57)).sort((a, b) => a - b)
  const random = dice(seed * 1000 + step % 128)
  if (feel === 'lofi' && s % 2) at += sixteenth * .28 // it swings

  const tone = (type, midi, length, loud, { attack = .005, cutoff, close, detune = 0, room = .2, when = at, pan = 0 } = {}) => {
    const source = new OscillatorNode(context, { type, frequency: 440 * 2 ** ((midi - 69) / 12), detune }), fade = new GainNode(context, { gain: 0 })
    fade.gain.setValueAtTime(0, when)
    fade.gain.linearRampToValueAtTime(loud, when + attack)
    fade.gain.setTargetAtTime(0, when + Math.max(attack, length * .35), length * .28)
    let last = source
    if (cutoff) {
      last = source.connect(new BiquadFilterNode(context, { frequency: cutoff, Q: .8 }))
      if (close) {
        last.frequency.setValueAtTime(cutoff, when)
        last.frequency.exponentialRampToValueAtTime(close, when + length * .6)
      }
    }
    last = last.connect(fade)
    if (pan) last = last.connect(new StereoPannerNode(context, { pan }))
    last.connect(dry)
    if (room) last.connect(new GainNode(context, { gain: room })).connect(wet)
    source.start(when)
    source.stop(when + length * 1.9)
  }
  const hiss = (type, frequency, length, loud, room = .1) => {
    const source = new AudioBufferSourceNode(context, { buffer: noise }), fade = new GainNode(context, { gain: loud })
    fade.gain.setValueAtTime(loud, at)
    fade.gain.exponentialRampToValueAtTime(.0001, at + length)
    const last = source.connect(new BiquadFilterNode(context, { type, frequency, Q: .7 })).connect(fade)
    last.connect(dry)
    if (room) last.connect(new GainNode(context, { gain: room })).connect(wet)
    source.start(at, random() * .5, length + .02)
  }
  const kick = (loud = .55) => {
    const source = new OscillatorNode(context, { frequency: 130 }), fade = new GainNode(context, { gain: loud })
    source.frequency.setValueAtTime(130, at)
    source.frequency.exponentialRampToValueAtTime(46, at + .09)
    fade.gain.setValueAtTime(loud, at)
    fade.gain.exponentialRampToValueAtTime(.0001, at + .32)
    source.connect(fade).connect(dry)
    source.start(at)
    source.stop(at + .34)
  }
  const snare = (loud = .2) => {
    hiss('bandpass', 1900, .17, loud, .3)
    tone('triangle', 55, .09, loud * .6, { room: .1 })
  }
  const pad = (loud, cutoff) => {
    if (s === 0) for (const [i, midi] of voices.entries()) for (const detune of [-6, 6]) tone('sawtooth', midi, beat * 3.6, loud, { attack: beat * .8, cutoff, detune, room: .5, pan: (i - 1.5) * .3 })
  }
  const bass = (length, loud = .24) => {
    const midi = fold(note(chord), 33)
    tone('sine', midi, length, loud, { room: 0 })
    tone('triangle', midi, length, loud * .4, { cutoff: 500, room: 0 })
  }
  // A melody of two bars, that comes back with small changes.
  const melody = (type, loud, options) => {
    const place = dice(seed * 77 + step % 32), again = dice(seed * 31 + step % 64)
    if (energy < .7 || s % 2 || place() > (s % 4 ? .24 : .52)) return
    const steps = PENTATONIC[scale], pick = Math.floor(again() * steps.length)
    const degree = s === 0 ? chord + [0, 2, 4][Math.floor(place() * 3)] : steps[pick]
    tone(type, fold(note(degree), 69), beat * (place() > .6 ? 1.4 : .7), loud, { room: .6, ...options })
  }

  if (feel === 'lofi') {
    if (s === 0 || s === 10 && random() < .55) for (const [i, midi] of voices.entries()) {
      const when = at + i * .012, length = s ? beat * 1.1 : beat * 2.2
      tone('sine', midi, length, .085, { when, room: .3 })
      tone('sine', midi + 12, length * .5, .03, { when, room: .3 })
      tone('triangle', midi, length * .6, .03, { when, cutoff: 1800, room: .2 })
    }
    if (s === 0 || s === 7 || s === 10 && energy > .6) bass(beat * (s ? .8 : 1.5))
    if (energy > .4) {
      if (s === 0 || s === 10 || s === 7 && random() < .3) kick()
      if (s === 4 || s === 12) snare(.17)
      if (s % 2 === 0) hiss('highpass', 7500, .045, s % 4 ? .07 : .045, .05)
    }
    melody('sine', .09)
  } else if (feel === 'folk') {
    const pick = [0, 2, 1, 3, 2, 1, 3, 2][s >> 1]
    if (s % 2 === 0) tone('sawtooth', voices[pick] + (s === 6 || s === 14 ? 12 : 0), beat * .9, .11, { cutoff: 2600, close: 420, room: .35, pan: s % 4 ? .25 : -.2 })
    if (s === 0 || s === 8) bass(beat * 1.6, .2)
    if (energy > .5) pad(.012, 900)
    if (energy > .7) {
      if (s === 0 || s === 8) kick(.32)
      if (s === 4 || s === 12) snare(.07)
      if (s % 2) hiss('highpass', 6000, .05, .035, .1)
    }
    melody('triangle', .1, { cutoff: 2400 })
  } else if (feel === 'drift') {
    pad(.024, 650 + 700 * energy)
    if (s === 0) bass(beat * 3, .2)
    if (s % 2 === 0 && random() < .3 + energy * .4) tone('triangle', voices[Math.floor(random() * 4)] + (random() < .4 ? 24 : 12), beat * 1.2, .06, { room: .9, pan: random() * 1.4 - .7 })
    if (energy > .6) {
      if (s === 0 || s === 8) kick(.3)
      if (s === 12) hiss('bandpass', 2400, .22, .05, .6)
    }
    melody('sine', .08)
  } else if (feel === 'house') {
    if (s % 4 === 0 && energy > .4) kick(.6)
    if (s % 4 === 2) hiss('highpass', 8000, .07, energy > .5 ? .1 : .05, .05)
    if ((s === 4 || s === 12) && energy > .6) snare(.12)
    if (s % 4 === 2) bass(beat * .4, .26)
    if ([3, 6, 11, 14].includes(s) || s === 0 && energy < .6) for (const [i, midi] of voices.entries()) tone('sawtooth', midi, beat * .5, .036, { cutoff: 900 + energy * 1700, close: 300, room: .5, pan: (i - 1.5) * .35 })
    pad(.008, 1100)
    melody('triangle', .08, { cutoff: 3200 })
  } else { // pulse
    if (s % 2 === 0) bass(beat * .42, s % 4 ? .19 : .25)
    pad(.017, 700 + energy * 1100)
    if (energy > .5) tone('sawtooth', voices[[0, 1, 2, 3, 2, 1, 2, 3][s % 8]] + 12, beat * .32, .034, { cutoff: 1300 + energy * 1500, close: 500, room: .5, pan: Math.sin(step) * .6 })
    if (energy > .4) {
      if (s === 0 || s === 8 || s === 10 && energy > .8) kick(.58)
      if (s === 4 || s === 12) snare(.24)
      if (s % 2 === 0) hiss('highpass', 8500, .04, .055, .05)
    }
    melody('square', .035, { cutoff: 1900 })
  }
}

/** Stands in for YouTube's player. `send` gets what that one would tell. */
function newPlayer(send) {
  let context, studioOut, level, meter, bus // the sound, once there is any
  let song, seconds = 0, state = -1, base = 0, since = 0, volume = 60, nextStep, timer, waiting
  const isOn = () => state === 1
  const now = () => Math.min(seconds, base + (isOn() && context ? context.currentTime - since : 0))
  const tell = more => send({ event: 'infoDelivery', info: { currentTime: now(), currentTimeLastUpdated_: Date.now() / 1000, duration: seconds, ...more } })
  const loudness = () => (volume / 100) ** 1.6 * .9

  function wire() {
    if (context) return
    context = new AudioContext({ latencyHint: 'playback' })
    level = new GainNode(context, { gain: loudness() })
    meter = new AnalyserNode(context, { fftSize: 2048, smoothingTimeConstant: .7, minDecibels: -85, maxDecibels: -18 }) // like hear() in visual.js
    meter.connect(level).connect(context.destination)
    studioOut = meter
  }
  function silence() {
    clearInterval(timer)
    clearTimeout(waiting)
    if (!bus) return
    const old = bus
    bus = undefined
    old.gain.setTargetAtTime(0, context.currentTime, .03)
    setTimeout(() => {
      old.disconnect()
      if (!isOn()) context.suspend() // or the sound card stays awake
    }, 300)
  }
  /** Goes on from `base`. */
  function sound() {
    silence()
    bus = new GainNode(context, { gain: 0 })
    bus.gain.setTargetAtTime(1, context.currentTime, .06)
    bus.connect(studioOut)
    const kit = studio(context, bus), sixteenth = 15 / song.music.bpm, end = seconds - 4
    since = context.currentTime
    nextStep = Math.ceil(base / sixteenth)
    const work = () => {
      // Far ahead, because a page in the background only gets to work once a second.
      while (nextStep * sixteenth < now() + 1.6 && nextStep * sixteenth < end) {
        playStep(kit, song.music, nextStep, Math.max(context.currentTime, since + nextStep * sixteenth - base) + .02)
        nextStep++
      }
      tell()
    }
    work()
    timer = setInterval(() => now() >= seconds ? finish() : work(), 250)
  }
  function finish() {
    silence()
    base = seconds
    state = 0
    tell({ playerState: 0 })
  }
  function start() {
    if (!song) return
    wire()
    if (state === 0) base = 0
    context.resume()
    since = context.currentTime
    state = 1
    sound()
    tell({ playerState: 1 })
    // Browsers keep a page silent until something on it was pressed.
    waiting = setTimeout(() => { if (context.state !== 'running' && isOn()) stop() }, 600)
  }
  function stop() {
    if (!isOn()) return
    base = now()
    state = 2
    silence()
    tell({ playerState: 2 })
  }
  return {
    load(id, from = 0, isPaused = false) {
      if (isOn()) silence()
      song = SONGS.list.find(song => song.id === id)
      const [minutes, rest] = song.length.split(':').map(Number)
      seconds = minutes * 60 + rest
      base = from
      state = -1
      if (!isPaused) return start()
      state = 2
      tell({ playerState: 2 })
    },
    play: () => { if (!isOn()) start() },
    pause: stop,
    seek(to) {
      base = Math.max(0, Math.min(seconds, to))
      if (isOn()) sound()
      else if (state === 0) { // after its end, YouTube's player goes on from there
        state = 2
        return start()
      }
      tell({ playerState: state })
    },
    loud(value) {
      volume = value
      level?.gain.setTargetAtTime(loudness(), context.currentTime, .02)
    },
    tell: () => song && tell({ playerState: state }),
    /** The same numbers as from hear() in visual.js: 32 bands from low to high, and the shape of the sound. */
    hear() {
      if (!meter || !isOn()) return
      const tones = new Uint8Array(meter.frequencyBinCount), shape = new Uint8Array(meter.fftSize)
      meter.getByteFrequencyData(tones)
      meter.getByteTimeDomainData(shape)
      const edge = i => Math.round(40 * 400 ** (i / 32) / (context.sampleRate / meter.fftSize))
      const bands = Uint8Array.from({ length: 32 }, (_, i) => Math.max(...tones.subarray(edge(i), Math.max(edge(i) + 1, edge(i + 1)))))
      const start = Math.max(0, shape.subarray(0, 1024).findIndex((level, i) => level < 128 && shape[i + 1] >= 128))
      return { bands, wave: Uint8Array.from({ length: 128 }, (_, i) => shape[start + i * 8]) }
    },
  }
}

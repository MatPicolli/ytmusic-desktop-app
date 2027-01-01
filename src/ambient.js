// Rain, fire, waves and other sounds for the background, all made here, and their mixer.
// Each sound has layers of noise that always play, with filters and levels that wander, and single things on top: drops,
// crackles, waves, notes. Those come at random times, so nothing ever repeats. The noise and the many tiny drops are
// made once, when a sound is used for the first time, and forgotten again some time after everything is off.

const AMBIENT_RATE = 32000 // samples per second, here and of the whole mixer: enough for 16 kHz, and a third less work than usual

/** What the sounds are made of, by name. Each is made when it is first asked for, in pieces that never hold up the page. */
function newAmbientStock() {
  const { random, floor, sin, cos, exp, abs, PI, min, max, round } = Math
  const between = (low, high) => low + random() * (high - low), pick = all => all[floor(random() * all.length)]
  const RATE = AMBIENT_RATE
  // A message, and not a timer: those wait for up to a second while the window is closed.
  const breathe = () => new Promise(done => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => { port1.close(); done() }
    port2.postMessage(0)
  })
  const empty = (seconds, sides = 2) => new AudioBuffer({ length: round(seconds * RATE), numberOfChannels: sides, sampleRate: RATE })
  const wrap = samples => {
    const buffer = new AudioBuffer({ length: samples.length, sampleRate: RATE })
    buffer.copyToChannel(samples, 0)
    return buffer
  }
  function level(samples, peak = 1) {
    let most = 0
    for (const value of samples) if (value > most) most = value; else if (-value > most) most = -value
    if (most) for (let i = 0; i < samples.length; i++) samples[i] *= peak / most
    return samples
  }
  /** Adds a tone that dies away, as from something that was hit. */
  function ring(out, at, frequency, decay, loud, phase = 0) {
    const turn = 2 * PI * frequency / RATE, fall = exp(-1 / (decay * RATE)), by = 2 * fall * cos(turn), before = fall * fall
    let last = loud * sin(phase - turn) / fall, now = loud * sin(phase)
    for (let i = round(at * RATE), end = min(out.length, i + round(decay * 7 * RATE)); i < end; i++) {
      out[i] += now
      const next = by * now - before * last
      last = now
      now = next
    }
  }
  /** Noise through a resonance, for as long as `loud(seconds)` lets it in. `frequency` can wander in the same way. */
  function rub(out, frequency, width, loud, gain = 1) {
    const pitch = typeof frequency === 'number' ? () => frequency : frequency
    let a = 0, b = 0, by, fall, much
    for (let i = 0; i < out.length; i++) {
      if (i % 32 === 0) {
        const hertz = pitch(i / RATE)
        fall = exp(-PI * hertz * width / RATE)
        by = 2 * fall * cos(2 * PI * hertz / RATE)
        fall *= fall
        much = loud(i / RATE) * gain * (1 - fall)
      }
      const now = (random() * 2 - 1) * much + by * a - fall * b
      b = a
      a = now
      out[i] += now
    }
  }
  /** Makes the end quiet, so that it can't click. */
  function soften(out, seconds = .004) {
    const count = min(out.length, round(seconds * RATE))
    for (let i = 0; i < count; i++) out[out.length - 1 - i] *= i / count
    return out
  }
  /** Strews short sounds all over a long one. They don't reach both ears at quite the same time, which makes it wide. */
  async function strew(out, bank, perSecond, loud) {
    const sides = [out.getChannelData(0), out.getChannelData(1)], { length } = sides[0]
    let work = 0
    for (let n = round(perSecond * length / RATE); n > 0; n--) {
      const grain = pick(bank), start = floor(random() * (length - grain.length - 30)), much = loud(), place = between(.05, .95) * PI / 2
      const gains = [cos(place) * much, sin(place) * much], starts = [start + floor(random() * 30), start]
      for (const side of [0, 1]) {
        const into = sides[side], gain = gains[side], from = starts[side]
        for (let i = 0; i < grain.length; i++) into[from + i] += grain[i] * gain
      }
      work += grain.length
      if (work > 3e5) {
        work = 0
        await breathe()
      }
    }
    return out
  }

  /** A copy of it, `loud` times as loud, through filters like ['lowpass', 800]. What never changes is done once here, and not all the time while it plays. */
  async function sift(buffer, loud, ...filters) {
    const out = new AudioBuffer({ length: buffer.length, numberOfChannels: 2, sampleRate: RATE })
    for (const side of [0, 1]) {
      const from = buffer.getChannelData(side), into = out.getChannelData(side)
      for (let i = 0; i < from.length; i++) into[i] = from[i] * loud
      for (const [kind, frequency, sharp = .6] of filters) {
        const turn = 2 * PI * frequency / RATE, c = cos(turn), slope = sin(turn) / (2 * sharp), all = 1 + slope
        const middle = (kind === 'lowpass' ? 1 - c : kind === 'highpass' ? -1 - c : 0) / all, first = kind === 'bandpass' ? slope / all : abs(middle) / 2, last = kind === 'bandpass' ? -first : first
        const back = 2 * c / all, further = (slope - 1) / all
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0
        for (let i = 0; i < into.length; i++) {
          const x = into[i], y = first * x + middle * x1 + last * x2 + back * y1 + further * y2
          x2 = x1; x1 = x; y2 = y1; y1 = y
          into[i] = y
        }
        await breathe()
      }
    }
    return out
  }
  /** Adds the second to the first. */
  function blend(out, other) {
    for (const side of [0, 1]) {
      const into = out.getChannelData(side), from = other.getChannelData(side)
      for (let i = 0; i < into.length; i++) into[i] += from[i]
    }
    return out
  }

  // ---------- small sounds ----------

  /** A drop that hits something: a leaf, a roof, a stone. */
  function dropSound() {
    const frequency = 900 * 9 ** random(), decay = between(.0008, .0045) * (frequency < 2500 ? 1.6 : 1), out = new Float32Array(round(decay * 8 * RATE) + 40)
    rub(out, frequency, between(.25, .7), t => exp(-t / (decay * .35)))
    rub(out, min(13000, frequency * between(1.5, 2.3)), .5, t => exp(-t / (decay * .2)), .6)
    return soften(level(out), .002)
  }
  /** A bubble in water. Its tone follows from its size, and rises while it comes to the surface (van den Doel, 2005). */
  function bubble(frequency, rise) {
    const size = 3 / frequency, fall = .13 / size + .0072 * size ** -1.5, seconds = min(.16, 6 / fall), out = new Float32Array(round(seconds * RATE))
    let phase = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE
      phase += 2 * PI * frequency * (1 + rise * fall * t) / RATE
      out[i] = sin(phase) * exp(-fall * t) * min(1, t * frequency * 1.5)
    }
    return soften(out)
  }
  /** Burning wood: a tiny tear, often with a few smaller ones right after it. The big ones also shake the log. */
  function crackle(big) {
    const out = new Float32Array(round(between(.03, big ? .16 : .07) * RATE)), seconds = out.length / RATE
    const bursts = [[0, 1], ...Array.from({ length: floor(between(0, big ? 7 : 4)) }, () => [random() ** 1.5 * seconds * .7, between(.15, .6)])]
    for (const [at, loud] of bursts) {
      const piece = new Float32Array(min(out.length - round(at * RATE), round(.02 * RATE))), decay = between(.0004, big ? .004 : .002)
      rub(piece, between(1400, 7500), between(.3, .9), t => exp(-t / decay))
      level(piece, loud)
      const start = round(at * RATE)
      for (let i = 0; i < piece.length; i++) out[start + i] += piece[i]
      if (big) ring(out, at, between(160, 420), between(.008, .03), loud * between(.3, .8))
    }
    return soften(level(out))
  }
  /** One move of a quill: the paper holds the tip and lets it go again, hundreds of times a second. */
  function stroke() {
    const seconds = between(.07, .26), out = new Float32Array(round(seconds * RATE)), curve = between(.5, .9), wobble = between(8, 22), phase = between(0, 6)
    const speed = t => sin(PI * min(1, t / seconds)) ** curve * (.78 + .22 * sin(wobble * t + phase))
    const pitch = between(2600, 4300)
    rub(out, t => pitch * (.7 + .5 * speed(t)), .55, t => speed(t) ** 1.4)
    rub(out, 7200, .6, t => speed(t) ** 2, .5)
    rub(out, between(650, 1100), .5, t => speed(t), .55)
    let grip = 1, goal = 1, next = 0
    for (let i = 0; i < out.length; i++) {
      if (i >= next) {
        goal = random() < .3 ? between(.1, .4) : between(.5, 1.3)
        next = i + RATE / between(160, 620)
      }
      grip += (goal - grip) * .06
      out[i] *= grip
    }
    return soften(level(out), .01)
  }
  /** What sounds on after it was hit, like a tube or a tongue of steel: pairs of how many times higher, how loud, and for how long. */
  function struck(frequency, seconds, modes, knock) {
    const out = new Float32Array(round(seconds * RATE))
    for (const [times, loud, decay, apart = 0] of modes) {
      if (frequency * times > RATE * .45) continue
      // Nothing is perfectly round, so each tone is two that lie close together and beat.
      ring(out, 0, frequency * times - apart / 2, decay, loud * .6)
      if (apart) ring(out, 0, frequency * times + apart / 2, decay * .9, loud * .4)
    }
    const attack = round(knock * RATE)
    for (let i = 0; i < attack; i++) out[i] *= sin(PI / 2 * i / attack)
    return soften(level(out, .9), seconds * .25)
  }

  // ---------- birds ----------

  /** Whistles the notes of a bird, each { at, seconds, from, over, to, loud, shake, rate, rough }, and adds the echo of the wood around it. */
  function whistle(notes, far) {
    const end = max(...notes.map(({ at, seconds }) => at + seconds)), out = new Float32Array(round((end + .9) * RATE))
    for (const { at, seconds, from, over = (from + to) / 2, to, loud = 1, shake = 0, rate = 30, rough = .06 } of notes) {
      let phase = 0
      const start = round(at * RATE), count = round(seconds * RATE)
      let step = 0, much = 0, more = 0
      for (let i = 0; i < count; i++) {
        if (i % 16 === 0) {
          const x = i / count, rest = 1 - x
          step = 2 * PI * (from * rest * rest + 2 * over * x * rest + to * x * x + shake * sin(2 * PI * rate * i / RATE)) / RATE
          more = (loud * sin(PI * min(1, x + 16 / count) ** .7) - much) / 16
        }
        phase += step
        much += more
        const wave = sin(phase)
        out[start + i] += much * (wave + rough * (2 * wave * wave - 1) * (1 + .8 * wave)) // the square and the cube add the tones twice and three times as high
      }
    }
    // Further away it is duller, and more of it comes back from the trees.
    const dull = 1 - exp(-2 * PI * (11000 - 7500 * far) / RATE), { length } = out
    for (let i = 0, last = 0; i < length; i++) out[i] = last += dull * (out[i] - last)
    const dry = out.slice()
    for (let n = 0; n < 9; n++) {
      const late = between(.03, .6), by = round(late * RATE), much = (.05 + .2 * far) * exp(-late * 4) * (random() < .5 ? -1 : 1)
      for (let i = by; i < length; i++) out[i] += dry[i - by] * much
    }
    return wrap(soften(level(out, .9), .1))
  }
  const SONGS = {
    /** Like a blackbird: a few round, lazy notes, then a hasty end. */
    fluty() {
      const notes = []
      let at = 0
      for (let n = floor(between(3, 7)); n > 0; n--) {
        const from = between(1700, 2900), to = from * between(.75, 1.3), seconds = between(.1, .28)
        notes.push({ at, seconds, from, over: between(1700, 3200), to, loud: between(.6, 1), rough: .05 })
        at += seconds + between(.02, .12)
      }
      for (let n = floor(between(2, 7)); n > 0; n--) {
        const from = between(3200, 5600), seconds = between(.03, .07)
        notes.push({ at, seconds, from, over: from * between(.8, 1.3), to: from * between(.7, 1.2), loud: between(.15, .35) })
        at += seconds + between(.01, .03)
      }
      return notes
    },
    /** Like a great tit: two notes, again and again. */
    teacher() {
      const high = between(4300, 5300), low = high * between(.68, .8), step = between(.15, .21), isLowFirst = random() < .5
      return Array.from({ length: 2 * floor(between(2, 6)) }, (_, i) => {
        const tone = (i % 2 === 0) === isLowFirst ? low : high
        return { at: i * step + (i % 2) * .02, seconds: step * .62, from: tone * .97, over: tone * 1.02, to: tone * .98, loud: i % 2 ? 1 : .75, rough: .1 }
      })
    },
    /** Like a chaffinch: a rattle that gets lower and faster, with a flourish at its end. */
    rattle() {
      const count = floor(between(9, 15)), top = between(5200, 6200), notes = []
      let at = 0
      for (let i = 0; i < count; i++) {
        const part = i / count, tone = top - part * 2400
        notes.push({ at, seconds: .05, from: tone * 1.15, over: tone * .9, to: tone * .8, loud: .45 + part * .5 })
        at += .115 - part * .045
      }
      return [...notes, { at, seconds: .12, from: 2600, over: 5600, to: 4100, loud: 1 }, { at: at + .13, seconds: .09, from: 4600, over: 3800, to: 2600, loud: .8 }]
    },
    /** Like a sparrow. */
    chirps() {
      const notes = []
      let at = 0
      for (let n = floor(between(1, 5)); n > 0; n--) {
        const tone = between(3000, 4300)
        notes.push({ at, seconds: between(.06, .13), from: tone, over: tone * between(1.2, 1.6), to: tone * between(.75, .95), shake: between(0, 260), rate: between(40, 90), loud: between(.5, 1), rough: .22 })
        at += between(.16, .42)
      }
      return notes
    },
    /** Like a robin: thin, high and quick, and always something else. */
    trickle() {
      const notes = []
      let at = 0
      for (let n = floor(between(6, 14)); n > 0; n--) {
        const from = between(2800, 7000), seconds = between(.03, .16)
        notes.push({ at, seconds, from, over: from * between(.7, 1.35), to: between(2800, 6600), loud: between(.25, 1), shake: random() < .3 ? between(100, 500) : 0, rate: between(25, 50), rough: .04 })
        at += seconds + between(0, .06)
      }
      return notes
    },
    /** Like a wood pigeon, somewhere in the distance. */
    coo() {
      const tone = between(430, 500)
      return [[0, .22, .7], [.32, .5, 1], [.92, .42, .9], [1.6, .2, .6], [1.9, .26, .7]].map(([at, seconds, loud]) => ({ at, seconds, from: tone * .94, over: tone * 1.06, to: tone * .93, loud, rough: .12, shake: 9, rate: 24 }))
    },
  }
  const birdSong = (kind, far) => whistle(SONGS[kind](), far)
  const BIRDS = Object.keys(SONGS)

  /** The air tears along the whole way of the lightning, and each piece of that is a short N-shaped wave that comes at its own time. */
  function crack(seconds = 1.6) {
    const out = empty(seconds)
    for (const side of [0, 1]) {
      const into = out.getChannelData(side)
      const tear = (at, long, loud) => {
        for (let i = 0, start = round(at * RATE); i < long && start + i < into.length; i++) into[start + i] += loud * (1 - 2 * i / long) * min(1, i / 3) * min(1, (long - i) / 3)
      }
      tear(.012 + random() * .002, 190, .9)
      for (let n = 0; n < 260; n++) {
        const at = random() ** 2.4 * seconds * .8
        tear(.012 + at, round(between(5, 42) + at * 200), between(.1, .8) * exp(-at * 2.6))
      }
      for (let i = 0; i < into.length; i++) into[i] = .8 * Math.tanh(into[i]) // the ear does that too, when it is this loud
      soften(into, .4)
    }
    return out
  }

  // ---------- what is kept ----------

  const many = (count, make) => Array.from({ length: count }, make)
  async function inPieces(count, make) {
    const all = []
    for (let i = 0; i < count; i++) {
      all.push(make(i))
      await breathe()
    }
    return all
  }
  const NOTES = { chimes: [0, 2, 4, 7, 9, 12].map(step => 587.3 * 2 ** (step / 12)), drum: [0, 3, 5, 7, 10, 12, 15, 17].map(step => 196 * 2 ** (step / 12)) }
  const RECIPES = {
    /** What fizzes when a wave runs out. */
    async foam() {
      const out = empty(9.5)
      for (const side of [0, 1]) {
        const into = out.getChannelData(side)
        for (let i = 0; i < into.length; i++) into[i] = random() * 2 - 1
        await breathe()
      }
      return sift(out, 1, ['highpass', 2700], ['lowpass', 9500])
    },
    /** The same loudness in each octave (filter by Paul Kellet). */
    async pink() {
      const out = empty(9.5)
      for (const side of [0, 1]) {
        const into = out.getChannelData(side)
        let a = 0, b = 0, c = 0
        for (let i = 0; i < into.length; i++) {
          const white = random() * .22 - .11
          a = .99765 * a + white * .0990460
          b = .96300 * b + white * .2965164
          c = .57000 * c + white * 1.0526913
          into[i] = a + b + c + white * .1848
        }
        await breathe()
      }
      return out
    },
    drops: () => inPieces(4, () => many(8, dropSound)).then(all => all.flat()),
    dropBuffers: async () => (await ask('drops'))[0].map(wrap),
    /** Far drops, so many that they can't be told from noise, and nearer ones on top of them. */
    rain: async () => strew(await sift((await ask('pink'))[0], .34, ['highpass', 620, .5], ['lowpass', 8800]), (await ask('drops'))[0], 190, () => .03 + .45 * random() ** 5),
    async downpour() {
      const [[pink], [drops]] = await Promise.all([ask('pink'), ask('drops')]), roar = await sift(pink, .42, ['lowpass', 420])
      return strew(blend(roar, await sift(pink, .5, ['highpass', 190, .5], ['lowpass', 10500])), drops, 750, () => .03 + .33 * random() ** 5)
    },
    rumble: async () => sift((await ask('pink'))[0], 2, ['highpass', 75, .8]), // small speakers can't play what is lower than that
    sea: async () => blend(await sift((await ask('pink'))[0], .55, ['lowpass', 480]), await sift((await ask('pink'))[0], .09, ['bandpass', 1500])),
    surf: async () => sift((await ask('pink'))[0], .2, ['lowpass', 800]), // what goes on between the waves
    banks: async () => blend(await sift((await ask('pink'))[0], .1, ['lowpass', 520]), await sift((await ask('pink'))[0], .02, ['bandpass', 2600])),
    breeze: async () => sift((await ask('pink'))[0], .025, ['bandpass', 700]),
    drizzle: async () => sift((await ask('pink'))[0], .035, ['highpass', 1200], ['lowpass', 8000]),
    bubbles: () => inPieces(5, () => many(12, () => bubble(320 * 9 ** (random() ** 1.3), random() < .35 ? between(.05, .25) : 0))).then(all => all.flat()),
    bubbleBuffers: async () => (await ask('bubbles'))[0].map(wrap),
    brook: async () => strew(await sift((await ask('pink'))[0], .1, ['highpass', 420], ['lowpass', 3600]), (await ask('bubbles'))[0], 280, () => .04 + .5 * random() ** 3),
    plops: async () => many(14, () => wrap(bubble(between(210, 720), random() < .6 ? between(.08, .3) : .02))),
    crackles: () => inPieces(4, i => many(6, () => wrap(crackle(i === 3)))).then(all => all.flat()), // the last six are the big ones
    /** The fire itself: a low flutter, and the hiss of the smallest sparks. */
    async embers() {
      const out = await sift((await ask('pink'))[0], .05, ['highpass', 2500], ['lowpass', 7000])
      for (const side of [0, 1]) {
        const into = out.getChannelData(side)
        let a = 0, b = 0, c = 0, shake = .5, goal = .5
        const slow = 1 - exp(-2 * PI * 260 / RATE), quick = 1 - exp(-2 * PI * 9 / RATE)
        for (let i = 0; i < into.length; i++) {
          if (i % 2400 === 0) goal = .12 + random() ** 1.6
          shake += quick * (goal - shake)
          a += slow * (random() * 2 - 1 - a)
          b += slow * (a - b)
          c += .012 * (b - c) // what is too low to hear
          into[i] = into[i] * shake + (b - c) * shake * 5
        }
        await breathe()
      }
      return strew(out, many(20, () => crackle(false).slice(0, 700)), 30, () => .02 + .3 * random() ** 5)
    },
    strokes: () => inPieces(8, () => many(3, () => wrap(stroke()))).then(all => all.flat()),
    glass: async () => [wrap(struck(2350, .25, [[1, 1, .03], [2.3, .5, .016], [3.9, .3, .009]], .0004))],
    chimes: () => inPieces(NOTES.chimes.length, i => wrap(struck(NOTES.chimes[i], 4.6, [[1, 1, 1.9, .9], [2.756, .55, 1, 1.6], [5.404, .3, .42, 2.5], [8.933, .14, .16]], .0006))),
    drum: () => inPieces(NOTES.drum.length, i => wrap(struck(NOTES.drum[i], 3.2, [[1, 1, .95, .5], [2.005, .42, .55, .8], [3.01, .16, .25], [5.2, .05, .07], [8.1, .025, .03]], .0035))),
  }
  const made = {}
  /** Its end goes over into its beginning, so that it can play around and around without a click. That makes it a little shorter. */
  function close(buffer) {
    const count = round(.3 * RATE), length = buffer.length - count, out = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: RATE })
    for (const side of [0, 1]) {
      const from = buffer.getChannelData(side), into = out.getChannelData(side)
      into.set(from.subarray(0, length))
      for (let i = 0; i < count; i++) into[i] = from[i] * sin(i / count * PI / 2) + from[length + i] * cos(i / count * PI / 2)
    }
    return out
  }
  const ask = (...names) => Promise.all(names.map(name => made[name] ??= RECIPES[name]().then(what => what instanceof AudioBuffer ? close(what) : what))) // the others are lists of short sounds
  /** Forgets all big ones but these. */
  const keep = names => { for (const name in made) if (!['pink', 'drops', 'bubbles', ...names].includes(name)) delete made[name] }
  return { ask, keep, birdSong, BIRDS, crack, between, pick }
}

/** The sounds, in the order of the mixer. `near` ones are in the room with you, and not behind its walls. `loud` makes them equally loud. */
const AMBIENT_SOUNDS = {
  rain: { label: 'Rain', loud: 1.5, async make(s) {
    const [rain, drops] = await s.ask('rain', 'dropBuffers')
    s.drift(s.bed(rain), .8, 1.2)
    s.every(at => {
      s.hit(s.pick(drops), at, .1 + .32 * s.random() ** 2, { rate: s.between(.45, 1) })
      return s.wait(3)
    })
  } },
  heavy: { label: 'Heavy rain', loud: 1.1, async make(s) {
    const [downpour, drops] = await s.ask('downpour', 'dropBuffers')
    s.drift(s.bed(downpour), .7, 1.2, 2, 7)
    s.every(at => {
      s.hit(s.pick(drops), at, .15 + .35 * s.random() ** 2, { rate: s.between(.3, .8) })
      return s.wait(3)
    })
  } },
  distant: { label: 'Distant thunder', loud: 0.5, async make(s) {
    const [rumble] = await s.ask('rumble')
    s.strike = (at, strong = s.between(.35, 1)) => s.roll(rumble, at, { strong, top: 420, seconds: s.between(7, 15), claps: 6 })
    s.every(at => s.isStormy() ? 20 : (s.strike(at), s.between(16, 48)), .4)
  } },
  close: { label: 'Close thunder', loud: 0.84, async make(s) {
    const [rumble] = await s.ask('rumble')
    s.strike = (at, strong = s.between(.5, 1)) => {
      const tear = s.pan(s.between(-.5, .5)), air = s.filter('lowpass', 3500 + strong * 7000, .3), loud = s.gain(.5 + .6 * strong)
      s.play(s.crack(), at, { rate: s.between(.75, 1.1) }, air, loud, tear)
      s.roll(rumble, at + .03, { strong: .9 * strong, top: 1500, seconds: 2.6, claps: 1, side: 0 })
      s.roll(rumble, at + s.between(.3, .8), { strong: .62 * strong, top: 620, seconds: s.between(7, 12), claps: 7 })
    }
    s.every(at => s.isStormy() ? 20 : (s.strike(at), s.between(22, 60)), .4)
  } },
  wind: { label: 'Wind', loud: 0.85, async make(s) {
    const [pink] = await s.ask('pink')
    const body = s.filter('bandpass', 380, .7), low = s.filter('lowpass', 210, .5), whistle = s.filter('bandpass', 760, 13)
    const loud = s.bed(pink, 0, body, low, whistle)
    let gust = .4, lean = 1
    s.every(at => {
      // It swells quicker than it dies down.
      const next = Math.min(1, Math.max(.08, gust + s.between(-.4, .42))), slow = next > gust ? 1 : 1.7
      gust = next
      lean = Math.min(1.25, Math.max(.8, lean * s.between(.88, 1.14)))
      s.glide(body.frequency, 240 + 520 * gust, at, slow)
      s.glide(whistle.frequency, 760 * (.72 + .6 * gust) * lean, at, slow)
      s.glide(loud[0], .16 + 1.1 * gust ** 1.5, at, slow)
      s.glide(loud[1], .3 + .7 * gust, at, slow)
      s.glide(loud[2], 1.9 * gust ** 3 * s.between(.3, 1), at, slow)
      return s.between(.8, 2.8)
    })
  } },
  chimes: { label: 'Wind chimes', loud: 1.2, async make(s) {
    const [breeze, tubes, drops] = await s.ask('breeze', 'chimes', 'dropBuffers')
    s.drift(s.bed(breeze), .4, 1.5)
    let gust = .6, last = 2
    s.every(at => {
      gust = Math.min(1, Math.max(0, gust + s.between(-.3, .28)))
      // The clapper swings from a tube to one beside it.
      last = (last + s.pick([-2, -1, 1, 2, 3]) + tubes.length) % tubes.length
      const loud = (.15 + .32 * gust) * s.between(.35, 1)
      s.hit(tubes[last], at, loud, { side: (last - 2.5) * .22 })
      s.hit(s.pick(drops), at, loud * .12, { side: (last - 2.5) * .22 })
      return s.random() < .16 - .12 * gust ? s.between(2.5, 7) : .09 + s.wait(.9 + 2.3 * gust * gust)
    })
  } },
  ocean: { label: 'Ocean', loud: 0.85, async make(s) {
    const [pink, sea] = await s.ask('pink', 'sea')
    s.drift(s.bed(sea), .75, 1.2, 3, 8)
    s.every(at => {
      s.swell(pink, at, { seconds: s.between(11, 17), top: .48, from: 170, to: s.between(800, 2000), loud: s.between(.55, 1.1), side: s.between(-.5, .5), fall: 1.6 })
      return s.between(4, 8)
    })
  } },
  shore: { label: 'Shore', loud: 1.1, async make(s) {
    const [pink, surf, foam] = await s.ask('pink', 'surf', 'foam')
    s.drift(s.bed(surf), .3, .6, 3, 7)
    s.every(at => {
      const seconds = s.between(7.5, 10.5), side = s.between(-.45, .45), loud = s.between(.6, 1)
      s.swell(pink, at, { seconds, top: .33, from: 260, to: s.between(2200, 3800), loud: loud * .95, side, fall: 3.2 })
      // The foam fizzes while the water runs back.
      s.swell(foam, at + seconds * .26, { seconds: seconds * .85, top: .18, loud: loud * .1, side: side * .6, fall: 3 })
      return seconds * s.between(.72, .95)
    })
  } },
  waves: { label: 'Waves', loud: 1.1, async make(s) {
    const [pink, surf, foam] = await s.ask('pink', 'surf', 'foam')
    s.drift(s.bed(surf), .75, 1.3, 2, 6)
    s.every(at => {
      const seconds = s.between(6, 9), side = s.between(-.6, .6), loud = s.between(.55, 1)
      s.swell(pink, at, { seconds, top: .38, from: 320, to: s.between(1300, 2600), loud, side, fall: 2.4 })
      s.swell(foam, at + seconds * .3, { seconds: seconds * .6, top: .25, loud: loud * .07, side, fall: 3 })
      return s.between(3, 5.4)
    })
  } },
  crash: { label: 'Waves crash', loud: 1.5, async make(s) {
    const [pink, surf, foam, drops] = await s.ask('pink', 'surf', 'foam', 'dropBuffers')
    s.drift(s.bed(surf), .7, 1.4, 2, 6)
    s.every(at => {
      const side = s.between(-.5, .5), loud = s.between(.6, 1), hit = at + s.between(1.6, 2.4)
      s.swell(pink, at, { seconds: hit - at + 1.4, top: .7, from: 120, to: 620, loud: loud * .6, side, fall: 2 }) // it comes
      s.swell(pink, hit, { seconds: s.between(4.5, 6.5), top: .035, from: 500, to: 7500, loud: loud * 1.25, side, fall: 4.6 }) // it breaks
      s.swell(pink, hit - .02, { seconds: 1.6, top: .06, from: 50, to: 150, loud: loud * 1.4, side: side / 2, fall: 4 })
      s.swell(foam, hit + .15, { seconds: s.between(4, 6), top: .1, loud: loud * .13, side, fall: 3.6 })
      for (let n = 0; n < 16; n++) s.hit(s.pick(drops), hit + .25 + 1.9 * s.random() ** 1.5, loud * s.between(.04, .22), { rate: s.between(.4, .9) })
      return s.between(7, 12.5)
    }, -1)
  } },
  lake: { label: 'Lake', loud: 2.6, async make(s) {
    const [pink, banks, plops] = await s.ask('pink', 'banks', 'plops')
    s.drift(s.bed(banks), .7, 1.3, 2, 5)
    s.every(at => {
      const seconds = s.between(1.3, 2.4), side = s.between(-.6, .6), loud = s.between(.35, 1)
      s.swell(pink, at, { seconds, top: .35, from: 260, to: s.between(700, 1500), loud: loud * .34, side, fall: 2.6 })
      for (let n = Math.floor(s.between(2, 9)); n > 0; n--) s.hit(s.pick(plops), at + seconds * s.between(.2, .85), loud * (.06 + .3 * s.random() ** 2), { rate: s.between(.75, 1.35), side: side + s.between(-.2, .2) })
      return s.random() < .2 ? s.between(2.4, 4) : s.between(.9, 2.1)
    })
  } },
  water: { label: 'Water', loud: 0.64, async make(s) {
    const [brook, bubbles] = await s.ask('brook', 'bubbleBuffers')
    s.drift(s.bed(brook), .5, .85, 1, 3)
    s.every(at => {
      s.hit(s.pick(bubbles), at, .05 + .3 * s.random() ** 2, { rate: s.between(.5, 1.3) })
      return s.wait(4)
    })
  } },
  fire: { label: 'Fireplace', near: true, loud: 1.7, async make(s) {
    const [embers, crackles] = await s.ask('embers', 'crackles')
    s.drift(s.bed(embers), .2, .4, 1, 4)
    let busy = .4
    s.every(at => {
      // Quiet for a while, then a whole handful.
      if (s.random() < .12) busy = s.random() ** 1.6
      const isBig = s.random() < .09
      s.hit(crackles[Math.floor(isBig ? 18 + s.random() * 6 : s.random() * 18)], at, isBig ? s.between(.3, .75) : .05 + .6 * s.random() ** 3, { rate: s.between(.7, 1.3), side: s.between(-.5, .5) })
      return s.wait(1.2 + 13 * busy)
    })
  } },
  writing: { label: 'Parchment writing', near: true, loud: 0.78, async make(s) {
    const [strokes, glass] = await s.ask('strokes', 'glass')
    let letters = 5, words = 6, at0 = -.4 // from the left to the right, line by line
    s.every(at => {
      const buffer = s.pick(strokes), rate = s.between(.85, 1.2), seconds = buffer.duration / rate
      s.hit(buffer, at, s.between(.35, .9), { rate, side: at0 })
      if (--letters > 0) return seconds + s.between(.01, .07)
      letters = Math.floor(s.between(2, 10))
      at0 += .09
      if (--words > 0) return seconds + s.between(.14, .42)
      words = Math.floor(s.between(4, 10))
      at0 = -.4
      const dips = s.random() < .6, pause = s.between(1.2, 3)
      if (dips) for (const later of [.45, .62]) s.hit(glass[0], at + seconds + pause * later, s.between(.05, .12), { side: .5, rate: s.between(.95, 1.05) })
      return seconds + pause
    })
  } },
  birds: { label: 'Birds', loud: 0.68, async make(s) {
    const [breeze] = await s.ask('breeze')
    s.drift(s.bed(breeze), .4, 1.2)
    // Each sits somewhere, and has its own song and its own pauses.
    for (const [i, kind] of ['fluty', 'teacher', 'trickle', 'rattle', 'chirps', 'coo'].entries()) {
      const far = kind === 'coo' ? .9 : s.between(.1, .9), side = s.between(-.85, .85), pause = s.between(4, 9) * (kind === 'coo' ? 2.5 : 1)
      s.every(at => {
        const song = s.birdSong(kind, far)
        s.hit(song, at, (kind === 'coo' ? .3 : .62) * (1 - .72 * far) * s.between(.7, 1), { side })
        return song.duration + (s.random() < .35 ? s.between(.4, 1.5) : pause * s.between(.5, 1.6))
      }, i * s.between(.8, 2.4))
    }
  } },
  drum: { label: 'Rain drum', loud: 0.78, async make(s) {
    const [drizzle, tongues, drops] = await s.ask('drizzle', 'drum', 'dropBuffers')
    s.drift(s.bed(drizzle), .6, 1.4)
    let last = 3
    s.every(at => {
      // Mostly not far from the note before, which makes it sound like a tune.
      last = s.random() < .25 ? Math.floor(s.random() * tongues.length) : Math.min(tongues.length - 1, Math.max(0, last + s.pick([-2, -1, -1, 1, 1, 2])))
      const loud = .12 + .5 * s.random() ** 1.5, side = (last - 3.5) * .13
      s.hit(tongues[last], at, loud, { side })
      s.hit(s.pick(drops), at, loud * .18, { side })
      return s.random() < .1 ? s.between(1.2, 2.6) : .07 + s.wait(2.6)
    })
  } },
}

/** One sound in `context`, on its way to `out`. `until(time)` plans everything that starts before then. */
function newAmbientSound(name, stock, context, out, isStormy = () => false) {
  const { random, log, max, min, exp, sin, cos, PI } = Math, { between, pick } = stock
  const plans = [], uses = [], places = {}
  let isOver = false
  const s = {
    ...stock, random, isStormy,
    ask: (...names) => { uses.push(...names); return stock.ask(...names) },
    /** Until the next one, if there are so many in a second at random. */
    wait: perSecond => min(20 / perSecond, -log(1 - random()) / perSecond),
    gain: gain => new GainNode(context, { gain }),
    /** One whose level wanders slowly. Setting it 375 times a second is enough, and much less work than for each sample. */
    fader(gain) {
      const node = s.gain(gain)
      node.gain.automationRate = 'k-rate'
      return node
    },
    pan: pan => new StereoPannerNode(context, { pan: min(1, max(-1, pan)) }),
    filter(type, frequency, Q = .7, gain = 0) {
      const filter = new BiquadFilterNode(context, { type, frequency, Q, gain })
      for (const param of [filter.frequency, filter.Q, filter.gain]) param.automationRate = 'k-rate' // a-rate would work out the filter for each sample
      return filter
    },
    glide: (param, value, at, slow = .5) => { param.setTargetAtTime(value, at, slow) },
    /** Plays a buffer once, or a part of a longer one if `seconds` is given, through these nodes. */
    play(buffer, at, { rate = 1, seconds } = {}, ...nodes) {
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate, loop: Boolean(seconds) })
      ;[source, ...nodes, out].reduce((from, to) => from.connect(to))
      if (seconds) {
        source.start(at, random() * buffer.duration)
        source.stop(at + seconds)
      } else source.start(at)
      source.onended = () => nodes.at(-1)?.disconnect()
      return source
    },
    /** Plays something short at one of nine places between left and right, which all of them share. */
    hit(buffer, at, loud, { rate = 1, side = between(-.7, .7) } = {}) {
      const place = max(-4, min(4, Math.round(side * 4)))
      if (!places[place]) (places[place] = s.pan(place / 4)).connect(out)
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate }), level = s.gain(loud)
      source.connect(level).connect(places[place])
      source.start(at)
      source.onended = () => level.disconnect()
    },
    /** Goes on for good, and returns its level, or those behind each of the filters. It goes from one random piece of the buffer to the next, so there is no loop. */
    bed(buffer, loud = 1, ...filters) {
      const levels = (filters.length ? filters : [undefined]).map(filter => {
        const level = s.fader(loud)
        filter?.connect(level)
        level.connect(out)
        return level
      }), over = .9, into = filters.length ? filters : levels
      s.every(at => {
        const seconds = between(4, 7), fade = s.fader(0), source = new AudioBufferSourceNode(context, { buffer, loop: true })
        s.shape(fade.gain, at, over, x => sin(x * PI / 2), 16)
        s.shape(fade.gain, at + seconds, over, x => cos(x * PI / 2), 16)
        source.connect(fade)
        for (const node of into) fade.connect(node)
        source.start(at, random() * buffer.duration) // anywhere, or the middle would be heard much more often than the ends
        source.stop(at + seconds + over)
        source.onended = () => fade.disconnect()
        return seconds
      }, 0, 8)
      return filters.length ? levels.map(({ gain }) => gain) : levels[0].gain
    },
    /** `play(time)` is called for each time at which something starts, and returns the seconds until the next. `early`: how long before. */
    every: (play, first = 0, early) => { plans.push({ at: context.currentTime + .05 + max(0, first), play, early }) },
    drift: (param, low, high, quick = 1.5, slow = 5) => s.every(at => {
      const seconds = between(quick, slow)
      s.glide(param, between(low, high), at, seconds / 2.5)
      return seconds
    }),
    shape(param, at, seconds, shape, points = 96) {
      param.setValueCurveAtTime(Float32Array.from({ length: points + 1 }, (_, i) => shape(i / points)), at, seconds)
    },
    /** Noise that comes and goes once, like a wave. It is loudest at `top`, from 0 to 1 of its time, and brightest if it has a tone to go `from` and `to`. */
    swell(buffer, at, { seconds, top, from, to, loud, side, fall }) {
      const level = s.fader(0), body = x => x < top ? (x / top) ** 2 * (3 - 2 * x / top) : exp(-(x - top) * fall) * (1 - ((x - top) / (1 - top)) ** 3)
      const filters = from ? [s.filter('lowpass', from, .4)] : []
      for (const { frequency } of filters) s.shape(frequency, at, seconds, x => from * (to / from) ** body(x))
      s.shape(level.gain, at, seconds, x => loud * body(x))
      s.play(buffer, at, { seconds }, ...filters, level, s.pan(side))
    },
    /** Thunder rolls: the same bang from places that are further and further away. */
    roll(buffer, at, { strong, top, seconds, claps, side = between(-.6, .6) }) {
      const points = 240, loud = new Float32Array(points + 1)
      for (let n = 0; n < claps; n++) {
        const start = n ? random() ** 1.3 * .55 : 0, much = (n ? between(.25, .9) : .8) * exp(-start * 1.8), rise = between(.012, .05) * (claps > 1 ? 1 : .15), fall = between(.07, .22)
        for (let i = 0; i <= points; i++) {
          const t = i / points - start
          if (t > 0) loud[i] += much * (1 - exp(-t / rise)) * exp(-t / fall)
        }
      }
      const peak = max(...loud), filter = s.filter('lowpass', top, .5), second = s.filter('lowpass', top * 1.4, .5), level = s.gain(0)
      for (const node of [filter, second]) s.shape(node.frequency, at, seconds, x => max(95, top * (.35 + .65 * strong) * exp(-x * 2.2)))
      s.shape(level.gain, at, seconds, x => strong * 2.2 * loud[Math.round(x * points)] / peak * (1 - x ** 4), points)
      s.play(buffer, at, { seconds, rate: between(.6, .85) }, filter, second, level, s.pan(side))
    },
  }
  return {
    ready: AMBIENT_SOUNDS[name].make(s),
    uses,
    /** Plans what comes in the next seconds. */
    plan() {
      const soon = context.currentTime + .03
      for (const plan of plans) {
        if (plan.at < soon) plan.at = soon // the PC slept, or the page was busy
        while (!isOver && plan.at < soon + (plan.early ?? (document.hidden ? 3 : 2))) plan.at += max(.02, plan.play(plan.at))
      }
    },
    /** Thunder for a lightning, `later` seconds from now. */
    strike: (later, strong) => s.strike?.(context.currentTime + later, strong),
    stop() {
      isOver = true
      out.disconnect()
    },
  }
}

/** Strikes a singing bowl or a gong, softly, and returns when it is silent again, in seconds of the context. */
function ringAmbientBell(context, out, isGong, at = context.currentTime + .05) {
  // How many times higher than the lowest tone, how loud, for how long, how far apart the two tones are that beat, and how slowly it comes up.
  const [base, loud, tones] = isGong
    ? [92, .62, [[1, .8, 5.5, .5, .03], [1.47, .6, 5, .7, .05], [2.02, .8, 4.6, .9, .06], [2.41, .5, 4, 0, .1], [2.97, .55, 3.6, 1.3, .14], [3.62, .4, 3, 0, .2], [4.31, .34, 2.6, 1.9, .26], [5.13, .24, 2.1, 0, .32], [6.4, .16, 1.6, 0, .36], [7.9, .09, 1.2, 0, .4]]]
    : [207, .4, [[1, 1, 6.5, .45, .012], [2.76, .5, 4, .8, .009], [5.15, .17, 2, 1.4, .006], [8.1, .05, .9, 0, .004]]]
  let silent = at
  for (const [times, much, decay, apart, rise] of tones) {
    for (const side of apart ? [-1, 1] : [0]) {
      const tone = new OscillatorNode(context, { frequency: base * times + side * apart / 2 }), level = new GainNode(context, { gain: 0 }), end = at + rise * 4 + decay * 8
      level.gain.setTargetAtTime(loud * much * (side ? side > 0 ? .58 : .42 : 1) / (isGong ? 2 : 1), at, rise)
      level.gain.setTargetAtTime(0, at + rise * 4, decay)
      tone.connect(level).connect(out)
      tone.start(at)
      tone.stop(end)
      tone.onended = () => level.disconnect()
      silent = Math.max(silent, end)
    }
  }
  return silent
}

/**
 * Plays the sounds that are wanted. There is no AudioContext until something is, and none any more soon after nothing is.
 * `isStormy()` tells whether the thunder comes with the lightning of the background, and `onTick` is called about once
 * a second while something plays.
 */
function newAmbience(isStormy, onTick) {
  const sounds = new Map() // by name, those that play or are about to
  let stock, context, forgetting
  let fade, volume, far, near, wall, body, room, wet, bell // the way of the sound, see open()
  let levels = {}, indoors = 0, loudness = 0, isOn = false
  let ticking, tickAt, clockAt, ringsUntil = 0, closing

  /** The timers of a page that is hidden and silent for a while run only once a minute if they start each other, but not if a message is in between. */
  function later(action, ms) {
    return setTimeout(() => {
      const { port1, port2 } = new MessageChannel()
      port1.onmessage = () => { port1.close(); action() }
      port2.postMessage(0)
    }, ms)
  }
  const glide = (param, value, slow = .08) => param.setTargetAtTime(value, context.currentTime, slow)

  function open() {
    clearTimeout(closing)
    closing = undefined
    if (context) return
    clearTimeout(forgetting)
    stock ??= newAmbientStock()
    context = new AudioContext({ latencyHint: .1, sampleRate: AMBIENT_RATE }) // it wakes up seldom, and a slider still answers at once
    const gain = (gain = 1) => new GainNode(context, { gain })
    fade = gain(0)
    volume = gain(loudness)
    far = gain()
    near = gain()
    bell = gain()
    // What is outside is duller behind a wall, and the room adds a hum and a little echo.
    wall = new BiquadFilterNode(context, { type: 'lowpass', frequency: 15000, Q: -2 })
    body = new BiquadFilterNode(context, { type: 'peaking', frequency: 190, Q: .9, gain: 0 })
    wet = gain(0)
    // Never more than the speakers can take: what is too loud is rounded off.
    const rounder = new WaveShaperNode(context, { curve: Float32Array.from({ length: 4097 }, (_, i) => {
      const level = i / 1024 - 2, over = Math.abs(level) - .7
      return over < 0 ? level : Math.sign(level) * (.7 + .28 * Math.tanh(over / .28))
    }) }), half = gain(.5)
    far.connect(wall).connect(body).connect(fade)
    near.connect(fade)
    fade.connect(volume).connect(half).connect(rounder).connect(context.destination)
    bell.connect(half)
    wet.connect(half)
    room = undefined
    setRoom(true)
    context.onstatechange = () => { if (context?.state === 'suspended') context.resume() } // without speakers it stops on its own
    context.resume()
  }
  /** The room is only there while it can be heard, because an echo is the most work of all. */
  function setRoom(atOnce) {
    const slow = atOnce ? .001 : .08
    // Nothing may get louder by going inside.
    glide(wall.frequency, 15000 * .09 ** indoors, slow)
    glide(body.gain, 2.5 * indoors, slow)
    glide(far.gain, 1 - .1 * indoors, slow)
    glide(wet.gain, .3 * indoors, slow)
    if (indoors && !room) {
      const echo = new AudioBuffer({ length: Math.round(.42 * AMBIENT_RATE), numberOfChannels: 2, sampleRate: AMBIENT_RATE })
      for (const side of [0, 1]) {
        const into = echo.getChannelData(side)
        for (let i = 200, last = 0; i < into.length; i++) into[i] = last += .35 * ((Math.random() * 2 - 1) * Math.exp(-i / AMBIENT_RATE * 15) - last)
      }
      room = new ConvolverNode(context, { buffer: echo })
      volume.connect(room)
      bell.connect(room)
      room.connect(wet)
    } else if (!indoors && room) {
      room.disconnect()
      volume.disconnect(room)
      bell.disconnect(room)
      room = undefined
    }
  }

  function start(name) {
    const mine = { level: new GainNode(context, { gain: 0 }) }
    sounds.set(name, mine)
    mine.level.connect(AMBIENT_SOUNDS[name].near ? near : far)
    mine.sound = newAmbientSound(name, stock, context, mine.level, isStormy)
    mine.sound.ready.then(() => {
      mine.isReady = true
      if (sounds.get(name) === mine) mine.sound.plan()
    }, error => {
      console.error(error)
      if (sounds.get(name) === mine) sounds.delete(name)
    })
  }
  function stop(name) {
    const { sound, level } = sounds.get(name)
    sounds.delete(name)
    sound.stop()
    level.disconnect()
    stock.keep([...sounds.values()].flatMap(other => other.sound.uses))
  }

  function tick() {
    ticking = undefined
    if (!context) return
    const now = performance.now(), passed = (now - tickAt) / 1000
    tickAt = now
    // It can hang after the PC slept or the speakers changed. Then a new one takes over.
    if (context.currentTime === clockAt && passed > .5 && context.state === 'running') {
      shut()
      return set({ levels, indoors, loudness, isOn })
    }
    if (context.state === 'suspended') context.resume()
    clockAt = context.currentTime
    for (const [name, { isReady, sound, silentAt }] of sounds) {
      if (silentAt < context.currentTime) stop(name)
      else if (isReady) sound.plan()
    }
    if (sounds.size) onTick(Math.min(5, passed))
    if (sounds.size || ringsUntil > context.currentTime) ticking = later(tick, 900)
    else shut()
  }
  function shut() {
    for (const name of [...sounds.keys()]) stop(name)
    clearTimeout(ticking)
    ticking = undefined
    if (context) {
      context.onstatechange = null
      context.close()
    }
    context = room = clockAt = undefined
    ringsUntil = 0
    // What was made for the sounds takes some memory. It is kept for a moment, in case they come back.
    clearTimeout(forgetting)
    forgetting = setTimeout(() => { if (!context) stock = undefined }, 60000)
  }
  // A bit less than a second: the timers of a hidden page only go off at full seconds.
  function keepTicking() {
    if (ticking || !context) return
    tickAt = performance.now()
    clockAt = undefined
    ticking = later(tick, 900)
  }

  /** Each of `levels` and the others go from 0 to 1. */
  function set(wish) {
    ;({ levels, indoors, loudness, isOn } = wish)
    const wanted = isOn ? Object.keys(levels).filter(name => levels[name] > 0) : []
    if (!wanted.length && !context) return
    open()
    setRoom()
    glide(volume.gain, loudness)
    // All of it comes and goes slowly, and a single sound quickly, because someone moves its slider.
    const isFirst = !sounds.size
    for (const name of wanted) {
      if (!sounds.has(name)) start(name)
      const mine = sounds.get(name)
      mine.silentAt = Infinity
      glide(mine.level.gain, levels[name] * AMBIENT_SOUNDS[name].loud, isFirst ? .01 : .25)
    }
    if (wanted.length) glide(fade.gain, 1, .6)
    else glide(fade.gain, 0, .35)
    for (const [name, mine] of sounds) {
      if (wanted.includes(name) || mine.silentAt < Infinity) continue
      if (wanted.length) glide(mine.level.gain, 0, .25)
      mine.silentAt = context.currentTime + (wanted.length ? 1.6 : 2.4)
    }
    keepTicking()
  }
  return {
    set,
    /** One tone of the bell, as loud as `loud`, from 0 to 1. */
    ring(isGong, loud) {
      open()
      glide(bell.gain, loud, .01)
      ringsUntil = ringAmbientBell(context, bell, isGong)
      keepTicking()
    },
    bellVolume(loud) { if (context) glide(bell.gain, loud) },
    /** Thunder that belongs to a lightning. Returns whether one of the two is there. */
    strike(strong) {
      const close = sounds.get('close'), distant = sounds.get('distant')
      if (close?.isReady && (strong > .45 || !distant)) close.sound.strike(.2 + 1.3 * (1 - strong) * Math.random(), .4 + .6 * strong)
      else if (distant?.isReady) distant.sound.strike(1.2 + 3 * Math.random(), .4 + .6 * strong)
      return Boolean(close || distant)
    },
    later,
    get context() { return context },
    get names() { return [...sounds.keys()] },
  }
}

// ---------- the mixer ----------

const AMBIENT_PRESETS = {
  'Cozy cabin': { levels: { fire: 62, rain: 40, wind: 26, distant: 30 }, indoors: 65 },
  'Stormy night': { levels: { heavy: 58, wind: 46, distant: 50, close: 42 }, indoors: 20 },
  'Ocean breeze': { levels: { ocean: 40, shore: 52, wind: 22, chimes: 18 }, indoors: 0 },
  'Quiet study': { levels: { writing: 48, fire: 42, rain: 34 }, indoors: 45 },
}
const AMBIENT_FOCUS = ['Even', 'Music', 'Ambient', 'Own']
const AMBIENT_BELLS = [0, 5, 10, 15, 20, 30, 60, 120, -1] // minutes, and -1 for the own number
Object.assign(MORE.icons, {
  leaf: 'M5 19C5 10 10 5 19.500 5c0 9.500-5 14.500-14.500 14zM5 19c2-4.500 5-7.500 9-9.500',
  ambrain: 'M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.300 1.200A3.500 3.500 0 0 1 17 14zM8.500 17.500l-.8 2.500M12.500 17.500l-.8 2.500M16.500 17.500l-.8 2.500',
  ambheavy: 'M7 12a4 4 0 0 1 .5-8 5 5 0 0 1 9.300 1.200A3.500 3.500 0 0 1 17 12zM7 15l-2 6M11 15l-2 6M15 15l-2 6M19 15l-2 6',
  ambdistant: 'M8 11.500a3.300 3.300 0 0 1 .4-6.600 4.200 4.200 0 0 1 7.900 1A3 3 0 0 1 16.300 11.500zM12.500 13.500l-1.500 2.500h2.500l-1.500 2.500M3 21h18',
  ambclose: 'M13.500 2.500L5 13.500h6l-1.500 8 9-11.500h-6z',
  ambwind: 'M3 9h10.500a2.700 2.700 0 1 0-2.600-3.400M3 13h15a2.700 2.700 0 1 1-2.600 3.400M3 17h7.500a2.200 2.200 0 1 1-2.100 2.800',
  ambchimes: 'M4 5h16M12 2v3M7 5v2.500M12 5v2.500M17 5v2.500M6 7.500h2v8H6zM11 7.500h2v12h-2zM16 7.500h2v9.500h-2z',
  ambocean: 'M3 8q2.250-2.800 4.500 0t4.500 0 4.500 0 4.500 0M3 13q2.250-2.800 4.500 0t4.500 0 4.500 0 4.500 0M3 18q2.250-2.800 4.500 0t4.500 0 4.500 0 4.500 0',
  ambshore: 'M13 19.500c.3-5-.2-8-1.500-11M11.500 8.500C9 6 6 6 4 9M11.500 8.500C11 5.500 13 3.500 16 4M11.500 8.500c3-1.200 6 0 7 3.500M3 19.500h18',
  ambwaves: 'M2 17.500c4.500 0 5.500-9 12-9 4.500 0 7 2.800 7 5.600a3.100 3.100 0 0 1-6 .9M2 21h20',
  ambcrash: 'M2 19.500c4.500 0 4-6.500 9-6.500M13 20l3-8 5.500 8zM10.500 9.500L9 7M13.500 8V4.500M16.500 8.500L18.500 6',
  amblake: 'M7 11a5 5 0 0 1 10 0M3 11h18M6 15h12M9 19h6M12 3v.5M4.500 6l.5.400M19.500 6l-.5.400',
  ambwater: 'M12 3.500c3.500 4.500 5.700 7.400 5.700 10.500a5.700 5.700 0 0 1-11.400 0c0-3.100 2.200-6 5.700-10.500zM9.300 14.500a2.700 2.700 0 0 0 2.700 2.700',
  ambfire: 'M12 2.500c.8 4 5.200 5.800 5.200 10.300a5.200 5.200 0 0 1-10.400 0c0-2.200 1-3.600 2.100-4.500.2 1.500.9 2.300 1.700 2.500C10.400 8 10.700 5 12 2.500zM4 21.500l16-2M4 19.500l16 2',
  ambwriting: 'M20 3.500C11.500 3.500 7.500 9 7 16c8-.3 12-4.500 13-12.500zM5 20.500c1-4 4-8 8-10.500M11 20.500h9',
  ambbirds: 'M2.500 14.500c3.500 0 5.500-1.300 7-4.200 1.200-2.400 3-3.800 5.200-3.400 1.500.3 2.500 1.300 2.800 2.600l3.500 1.200-3.500 1.300c-.6 4.600-3.600 7-8 7-3.400 0-5.700-1.700-7-4.500zM14.500 9.800h.01M10 19v2.500M13 18.500v3',
  ambdrum: 'M4 13a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 13v4c0 2 3.600 3.500 8 3.500s8-1.500 8-3.500v-4M12 2.500v4M7.500 4.500v2.500M16.500 4.500v2.500',
  ambbell: 'M4 11h16c0 5.200-3.200 8-8 8s-8-2.800-8-8zM9 21.500h6M14.500 7.500l5-5',
  ambbeside: 'M3.500 5h10v14h-10zM17 5h3.500v14H17z',
})
MORE.settings['Ambient sounds'] = {
  trayAmbientVolume: ['Volume (%)', 80, 0, 100],
  trayAmbientWith: ['Play', 0, ['Always', 'Only without music', 'Only with music']],
  trayAmbientFocus: ['Focus', 0, AMBIENT_FOCUS],
  trayAmbientFocusMusic: ['Music (%)', 60, 0, 100],
  trayAmbientFocusSounds: ['Ambient sounds (%)', 60, 0, 100],
  trayAmbientRain: ['Follow the rain background', 1],
  trayAmbientBell: ['Bell', 0, ['Off', ...AMBIENT_BELLS.slice(1, 6).map(minutes => `Every ${minutes} minutes`), 'Every hour', 'Every 2 hours', 'Own time']],
  trayAmbientBellOwn: ['Minutes between two rings', 45, 1, 720],
  trayAmbientBellKind: ['Sound of the bell', 0, ['Singing bowl', 'Gong']],
  trayAmbientBellVolume: ['Volume of the bell (%)', 50, 1, 100],
  trayAmbientTogether: ['Hear the same when listening together', 0],
  trayAmbientNap: ['Stop with the sleep timer', 1],
  trayAmbientStart: ['Start with the app', 0],
  trayAmbientProfiles: ['My mixes'],
}
Object.assign(MORE.hints, {
  'Ambient sounds': 'Rain, fire, waves and more, on the page with the leaf. They go on while the window is closed.',
  trayAmbientFocus: 'Music: quieter sounds. Ambient: quieter music. Only while both play',
  trayAmbientRain: 'Rain gets stronger and weaker with the drops, and thunder comes with the lightning',
  trayAmbientBell: 'By the clock: every 15 minutes is at 10:00, 10:15 and so on',
  trayAmbientBellOwn: 'Counted from midnight',
  trayAmbientTogether: 'Either of you can change the sounds. If off, each has an own mix',
  trayAmbientStart: 'If they were on when it was closed',
})
Object.assign(MORE.needs, {
  trayAmbientFocusMusic: () => localStorage.trayAmbientFocus === '3',
  trayAmbientFocusSounds: () => localStorage.trayAmbientFocus === '3',
  trayAmbientBellOwn: () => AMBIENT_BELLS[localStorage.trayAmbientBell] === -1,
  trayAmbientBellKind: () => Number(localStorage.trayAmbientBell) > 0,
  trayAmbientBellVolume: () => Number(localStorage.trayAmbientBell) > 0,
})
MORE.fields.trayAmbientProfiles = app => app.ambient.profileList()
Object.assign(MORE.actions, {
  ambient: { label: 'Ambient sounds on or off', group: 'Ambient sounds', keys: 'Shift+KeyA', run: app => app.ambient.toggle(true) },
  ambientNext: { label: 'Next mix', group: 'Ambient sounds', keys: 'Ctrl+Shift+KeyA', run: app => app.ambient.nextPreset() },
  ambientFocus: { label: 'Focus on music or ambient sounds', group: 'Ambient sounds', keys: 'Alt+KeyA', run: app => app.ambient.nextFocus() },
})
MORE.pages.Ambient = { icon: 'leaf', label: 'Ambient sounds', order: 40, draw: (app, box) => box.append(app.ambient.mixer()) }
MORE.styles.push(`
  .ambmix { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 0 8px 8px } .ambmix .option { padding: 0 4px; min-height: 44px }
  .ambalone { flex: 1; min-height: 0; overflow-y: auto; align-content: start; padding: 18px; scrollbar-width: thin; scrollbar-color: var(--line) transparent }
  .ambtop { display: grid; grid-template-columns: 52px minmax(0, 1fr) auto; align-items: center; gap: 2px 12px; padding: 10px 12px; border-radius: 16px; background: var(--tint) }
  .ambtop .ambplay { grid-row: span 2; width: 52px; height: 52px; border-radius: 50%; background: var(--ink); color: var(--bg) } .ambtop .ambplay:hover { opacity: .85 } .ambplay svg { width: 24px; height: 24px }
  .ambtop > div { min-width: 0 } .ambtop b { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .ambtop small { display: block; font-size: 12px; opacity: .7; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .ambtop .ambbeside { min-width: 32px; height: 32px } .ambtop .level { grid-column: 2 / -1; height: 24px } .ambtop .level svg { flex: none; width: 17px; height: 17px; opacity: .7 } .ambtop .level output { flex: none; width: 38px; text-align: right; font-size: 12px; font-variant-numeric: tabular-nums; opacity: .7 }
  .ambchips { display: flex; flex-wrap: wrap; gap: 6px } .ambchips button { height: 30px; padding: 0 12px; border-radius: 15px; font-size: 13px; background: var(--tint); max-width: 100%; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .ambchips button:hover { background: var(--line) }
  .ambchips [aria-pressed=true] { background: var(--ink); color: var(--bg) } .ambchips [aria-pressed=true]:hover { background: var(--ink); opacity: .85 } .ambchips .ambsave { background: none; border: 1px dashed var(--line) }
  .ambname { display: flex; gap: 6px; min-width: 0 } .ambname input { flex: 1; min-width: 0; height: 32px; margin: 0; padding: 0 12px; border: 0; border-radius: 10px; background: var(--tint); font: inherit; font-size: 13px; color: inherit; user-select: text } .ambname button { flex: none; height: 32px; padding: 0 12px; border-radius: 10px; font-size: 13px; background: var(--tint) } .ambname button:hover { background: var(--line) }
  .ambfaders { display: grid; grid-template-columns: repeat(auto-fit, minmax(46px, 1fr)); gap: 8px 2px; padding: 10px 6px 8px; border-radius: 16px; background: var(--tint); transition: opacity .2s }
  .ambfader { display: grid; grid-template-rows: 30px 80px 26px; justify-items: center; gap: 3px; min-width: 0 } .ambfader button { min-width: 30px; width: 30px; height: 30px; opacity: .5 } .ambfader button svg { width: 20px; height: 20px } .ambfader.on { color: inherit } .ambfader.on button { opacity: 1; color: var(--accent) }
  .ambfader span { font-size: 10.500px; line-height: 13px; text-align: center; opacity: .75; max-width: 100%; overflow-wrap: break-word } .ambfader.on span { opacity: 1 } .ambrests .ambfader.on :is(button, input) { opacity: .55 }
  .ambfader input { appearance: none; writing-mode: vertical-lr; direction: rtl; width: 22px; height: 80px; margin: 0; cursor: pointer; border-radius: 11px; outline-offset: 0;
    background: linear-gradient(to top, var(--accent) calc(9px + var(--level, 0) * (100% - 18px)), transparent 0) center / 5px 100% no-repeat, linear-gradient(var(--line), var(--line)) center / 5px 100% no-repeat }
  .ambfader:not(.on) input { background: linear-gradient(var(--line), var(--line)) center / 5px 100% no-repeat }
  .ambfader input::-webkit-slider-thumb { appearance: none; width: 18px; height: 18px; border: 0; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 2px var(--bg) } .ambfader:not(.on) input::-webkit-slider-thumb { background: color-mix(in srgb, var(--ink) 45%, var(--bg)) } .chess .ambfader input::-webkit-slider-thumb { border-radius: 4px; height: 12px }
  .ambbox { padding: 4px 12px 8px; border-radius: 16px; background: var(--tint) } .ambbox h3 { padding: 8px 4px 2px; font-size: 13px; font-weight: 600; opacity: .7 } .ambbox .ambchips { padding: 4px 4px 6px } .ambbox .ambchips button, .ambbox .option > button { background: var(--bg) } .ambbox .ambchips button:hover { background: var(--line) } .ambbox .ambchips [aria-pressed=true] { background: var(--ink) } .ambbox .option > button { height: 32px; padding: 0 14px }
  .ambbox .option input[type=number] { background: var(--bg) } .ambbox p { padding: 2px 4px 6px; font-size: 12px; line-height: 1.4; opacity: .7 } .ambbox .option input[type=range] { flex: 0 1 150px; min-width: 0 }
  .ambwhere { display: flex; align-items: center; gap: 10px; padding: 0 4px; min-height: 40px; font-size: 13px } .ambwhere input { flex: 1; min-width: 0 }
  .option:has(.ambprofiles) { flex-wrap: wrap; gap: 0 16px } .ambprofiles { flex: 1 1 100%; display: grid; gap: 8px; padding-bottom: 10px } .ambprofiles p { padding: 0; font-size: 12px; opacity: .7 } .ambprofiles .ambname input[type=text] { width: auto !important; text-align: left; cursor: text; background: var(--bg) } .option:has(.ambprofiles) > span { padding: 12px 0 8px }
  .crystal :is(.ambtop, .ambfaders, .ambbox, .ambchips button, .ambname :is(input, button)) { box-shadow: var(--edge) } .chess :is(.ambtop, .ambfaders, .ambbox, .ambchips button, .ambname :is(input, button)) { border-radius: 6px } .chess .ambplay { border-radius: 8px !important }
`)

MORE.parts.push(app => {
  const NAMES = Object.keys(AMBIENT_SOUNDS)
  const option = name => Number.isFinite(app.option(name)) ? app.option(name) : app.OPTIONS[name][1] // what is saved can be broken
  const percent = value => Math.min(100, Math.max(0, Math.round(Number(value) || 0)))
  const isMix = value => Boolean(value) && typeof value === 'object'
  /** Only what a mix needs, because it may be broken, or from someone else's PC. */
  function safeMix(value) {
    const from = isMix(value) ? value : {}, all = isMix(from.levels) ? from.levels : {}
    return { levels: Object.fromEntries(NAMES.filter(name => Object.hasOwn(all, name) && percent(all[name])).map(name => [name, percent(all[name])])), indoors: percent(from.indoors) }
  }
  const sameMix = (a, b) => a.indoors === b.indoors && NAMES.every(name => (a.levels[name] ?? 0) === (b.levels[name] ?? 0))
  const copyOf = mix => ({ levels: { ...mix.levels }, indoors: mix.indoors })

  let mix = safeMix(readSaved('trayAmbientMix'))
  let isOn = false // whether the user wants to hear them now
  const before = {} // how loud a sound was before it was switched off with its icon

  // ---------- profiles ----------

  const savedProfiles = readSaved('trayAmbientMixes', [])
  let profiles = (Array.isArray(savedProfiles) ? savedProfiles : []).filter(isMix).map(({ name, mix }) => ({ name: String(name ?? '').slice(0, 40), mix: safeMix(mix) })).filter(({ name, mix }) => name && Object.keys(mix.levels).length).slice(0, 50)
  const saveProfiles = () => { save('trayAmbientMixes', profiles); redraw() }
  const choices = () => [...Object.entries(AMBIENT_PRESETS).map(([name, mix]) => ({ name, mix: safeMix(mix) })), ...profiles]
  const chosen = () => choices().find(other => sameMix(other.mix, mix))
  /** A name that no other mix has, with a number if it has to. */
  function freeName(wish, self) {
    const name = wish.trim().slice(0, 40) || 'My mix', taken = new Set(choices().filter(other => other !== self).map(({ name }) => name.toLowerCase()))
    let free = name
    for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${name} ${n}`
    return free
  }
  function keepProfile(name) {
    const old = profiles.find(profile => profile.name.toLowerCase() === name.trim().toLowerCase())
    if (old) old.mix = copyOf(mix)
    else {
      profiles.push({ name: freeName(name), mix: copyOf(mix) })
      app.count('ambient.profile')
    }
    saveProfiles()
  }

  // ---------- what is heard ----------

  let isMusic = app.isPlaying(), musicTimer
  const mayPlay = () => option('trayAmbientWith') === 0 || (option('trayAmbientWith') === 2) === isMusic
  const hasSounds = () => Object.keys(mix.levels).length > 0
  const isHeard = () => isOn && mayPlay() && hasSounds()

  const curve = part => part ** 1.5 // so that the lower half of a slider has the soft levels
  /** How much of each is left: of the sounds while there is music, and of the music while there are sounds. */
  const parts = () => [[1, 1], [1, .4], [.35, 1], [option('trayAmbientFocusMusic') / 100, option('trayAmbientFocusSounds') / 100]][option('trayAmbientFocus')] ?? [1, 1]
  let musicPart = 1, musicWish = 1, gliding
  /** In a few steps, or the music would jump. */
  function glideMusic() {
    clearTimeout(gliding)
    const step = musicWish - musicPart
    musicPart = Math.abs(step) < .08 || document.hidden ? musicWish : musicPart + Math.sign(step) * .07
    app.setMusicPart(musicPart)
    if (musicPart !== musicWish) gliding = setTimeout(glideMusic, 50)
  }

  const isRainy = () => option('trayAmbientRain') === 1 && /rain/i.test(SCENES[option('trayScene')]) && !app.calm.matches
  let drops = 1, flashAt = -Infinity
  /** How strong the rain in the background is. It rests while the window is closed or the music is paused, so the last one counts then. */
  function look() {
    if (isRainy() && !document.hidden && app.isPlaying() && rainLevel() > .02) drops = Math.min(1, rainLevel())
     else if (!isRainy()) drops = 1
  }

  let seconds = 0
  function countTime(passed) {
    seconds += passed
    if (seconds < 60) return
    app.count('ambient.seconds', Math.floor(seconds))
    seconds %= 1
  }
  const ambience = newAmbience(() => isRainy() && performance.now() - flashAt < 90000, passed => {
    countTime(passed)
    if (!isRainy() || !(mix.levels.rain || mix.levels.heavy)) return
    const was = drops
    look()
    if (Math.abs(was - drops) > .02) playNow()
  })

  let mostSounds = 0, faded = 1
  function playNow() {
    const heard = isHeard(), [music, sounds] = parts(), levels = {}
    look()
    for (const [name, level] of Object.entries(mix.levels)) levels[name] = curve(level / 100) * (name === 'rain' || name === 'heavy' ? .25 + .75 * drops ** .6 : 1)
    ambience.set({ levels, indoors: mix.indoors / 100, loudness: curve(option('trayAmbientVolume') / 100) * (isMusic ? sounds : 1) * faded, isOn: heard })
    const wish = heard ? music : 1
    if (wish !== musicWish) {
      musicWish = wish
      glideMusic()
    }
    if (heard && Object.keys(levels).length > mostSounds) app.count('ambient.channels', mostSounds = Object.keys(levels).length)
  }
  app.on('state', () => {
    clearTimeout(musicTimer)
    // Between two songs the music stops for a moment.
    musicTimer = setTimeout(() => {
      if (isMusic === app.isPlaying()) return
      isMusic = app.isPlaying()
      if (isOn) changed()
    }, 1500)
  })
  // The sleep timer takes them along.
  app.on('fade', part => {
    if (!isOn || !option('trayAmbientNap')) return
    faded = part
    if (part === 0) {
      isOn = false
      changed()
      faded = 1
    } else playNow()
  })
  app.on('lightning', strong => {
    if (!isHeard() || option('trayAmbientRain') !== 1) return
    if (ambience.strike(Math.min(1, Math.max(0, Number(strong) || .5)))) flashAt = performance.now()
  })

  // ---------- the bell ----------

  let bellTimer, bellAt
  const bellMinutes = () => {
    const minutes = AMBIENT_BELLS[option('trayAmbientBell')] ?? 0
    return minutes < 0 ? Math.min(720, Math.max(1, option('trayAmbientBellOwn') || 45)) : minutes
  }
  const bellLoudness = () => 1.4 * curve(option('trayAmbientBellVolume') / 100)
  const ring = () => ambience.ring(option('trayAmbientBellKind') === 1, bellLoudness())
  function setBell() {
    const minutes = isOn ? bellMinutes() : 0
    if (!minutes) {
      clearTimeout(bellTimer)
      bellAt = undefined
      return
    }
    const midnight = new Date().setHours(0, 0, 0, 0), every = minutes * 60000
    const tomorrow = new Date(midnight).setDate(new Date(midnight).getDate() + 1)
    const next = Math.min(tomorrow, midnight + (Math.floor((Date.now() - midnight) / every) + 1) * every)
    if (next === bellAt) return
    bellAt = next
    clearTimeout(bellTimer)
    bellTimer = ambience.later(() => {
      const isLate = Date.now() - bellAt > 90000 // the PC slept over it
      bellAt = undefined
      if (!isLate) {
        ring()
        app.count('ambient.bell')
      }
      setBell()
      redraw()
    }, Math.max(0, next - Date.now()))
  }

  // ---------- hearing the same as the other person ----------

  let isShared = false // in this room
  let saidNo = false // the user switched it off in this room, so the other person can't switch it on
  let number = 0 // of the last change of either side. The higher one counts, and of two that are equal the host's
  let own // what this side had or chose last, for when it ends
  let sentAt = -Infinity, sending, reminding
  const partnerName = () => app.room?.partner?.name ?? 'your friend'
  const state = () => ({ on: true, number, playing: isOn, levels: mix.levels, indoors: mix.indoors, bell: [option('trayAmbientBell'), option('trayAmbientBellOwn'), option('trayAmbientBellKind')] })
  const isSame = other => isOn === other.playing && sameMix(mix, safeMix(other)) && String(state().bell) === String(other.bell)
  const keepOwn = () => { own = { ...state(), ...copyOf(mix) } }
  /** At most two a second. The last one always goes out. */
  function tell() {
    if (sending) return
    const wait = sentAt + 500 - performance.now()
    sending = setTimeout(() => {
      sending = undefined
      if (!isShared) return
      sentAt = performance.now()
      app.toRoom('ambient', state())
    }, Math.max(0, wait))
  }
  /** One that got lost is made up for by the next, or by this. */
  function remind() {
    clearInterval(reminding)
    if (isShared) reminding = setInterval(tell, 30000)
  }
  function take({ playing, levels, indoors, bell }) {
    mix = safeMix({ levels, indoors })
    save('trayAmbientMix', mix)
    isOn = playing === true
    if (Array.isArray(bell)) {
      const [kind, minutes, sound] = bell.map(Number)
      if (Number.isInteger(kind) && kind >= 0 && kind < AMBIENT_BELLS.length) localStorage.trayAmbientBell = kind
      if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 720) localStorage.trayAmbientBellOwn = minutes
      if (sound === 0 || sound === 1) localStorage.trayAmbientBellKind = sound
    }
    lastSounds = String(state().bell)
    app.showNeeded()
    changed(false)
  }
  function beginSharing() {
    keepOwn()
    isShared = true
    remind()
  }
  function endSharing() {
    if (!isShared) return
    isShared = false
    remind()
    const back = own
    own = undefined
    if (back) take(back)
  }
  /** What the user says about it, here or in the settings. */
  function share(on) {
    localStorage.trayAmbientTogether = lastWish = Number(Boolean(on))
    saidNo = !on
    if (app.room?.partner && on !== isShared) {
      if (on) {
        beginSharing()
        number++
        tell()
      } else {
        app.toRoom('ambient', { on: false })
        endSharing()
      }
    }
    redraw()
    app.emit('ambient')
  }
  app.onRoom('ambient', data => {
    if (!isMix(data)) return
    if (data.on !== true) {
      if (!isShared) return
      endSharing()
      localStorage.trayAmbientTogether = lastWish = 0
      app.toast(`${partnerName()} has their own ambient sounds now, and you have yours back.`)
      redraw()
      return app.emit('ambient')
    }
    if (!Number.isInteger(data.number) || data.number < 0 || data.number > 1e12) return
    const isNew = !isShared
    if (isNew) {
      if (saidNo) {
        app.toRoom('ambient', { on: false })
        return app.toast(`${partnerName()} wants to hear the same ambient sounds as you. You can switch that on on the page with the leaf.`, 8000)
      }
      beginSharing()
      app.toast(`You and ${partnerName()} hear the same ambient sounds now. Either of you can change them.`, 8000)
    }
    // Who plays nothing doesn't silence the one who does, when it starts.
    if ((isNew || number <= 1) && isOn && hasSounds() && data.playing !== true) {
      number = Math.max(number, data.number) + 1
      tell()
    } else if (!isSame(data)) {
      if (isNew || data.number > number || (data.number === number && !app.room?.host)) take(data)
      else tell() // it missed something
    }
    number = Math.max(number, data.number)
    redraw()
    app.emit('ambient')
  })
  app.on('room', partner => {
    saidNo = false
    number = 0
    if (!partner) endSharing()
    else if (option('trayAmbientTogether') === 1) {
      beginSharing()
      number = 1
      tell()
    }
    redraw()
  })

  // ---------- changes ----------

  /** After everything that changes what is heard. `isMine` is false if it came from the other person. */
  function changed(isMine = true) {
    playNow()
    setBell()
    ambience.bellVolume(bellLoudness())
    localStorage.trayAmbientOn = Number(isOn)
    redraw()
    app.emit('ambient')
    if (!isShared || !isMine) return
    number++
    keepOwn()
    tell()
  }
  let saving
  function setMix(next) {
    mix = safeMix(next)
    clearTimeout(saving)
    saving = setTimeout(() => save('trayAmbientMix', mix), 300) // not for each step of a slider
  }
  function setLevel(name, value) {
    const wasEmpty = !hasSounds()
    setMix({ ...mix, levels: { ...mix.levels, [name]: value } })
    if (value > 0) before[name] = value
    if (value > 0 && wasEmpty) isOn = true // whoever moves the first slider wants to hear it
    changed()
  }
  function choose({ mix: next }) {
    setMix(copyOf(next))
    isOn = true
    changed()
  }
  function toggle(isKey) {
    if (isKey && !isOn && !hasSounds() && !bellMinutes()) return app.openPage('Ambient') // nothing was ever chosen, so a key alone makes no noise
    isOn = !isOn
    if (isOn && !hasSounds() && !bellMinutes()) setMix(AMBIENT_PRESETS['Cozy cabin'])
    changed()
    if (isKey) app.toast(isOn ? `Ambient sounds: ${nowText() || 'only the bell'}` : 'Ambient sounds are off')
  }
  function setVolume(name, value) {
    localStorage[name] = value
    playNow()
    ambience.bellVolume(bellLoudness())
    redraw()
  }
  function setFocus(index) {
    app.setOption('trayAmbientFocus', index)
  }

  /** What is heard, in a few words. */
  const nowText = (all = Object.entries(mix.levels).sort((a, b) => b[1] - a[1]).map(([name]) => AMBIENT_SOUNDS[name].label)) =>
    all.length < 3 ? all.join(' and ') : all.length === 3 ? `${all[0]}, ${all[1]} and ${all[2]}` : `${all[0]}, ${all[1]} and ${all.length - 2} more`

  let lastWish = option('trayAmbientTogether'), lastSounds = ''
  app.on('options', () => {
    const wish = option('trayAmbientTogether')
    if (wish !== lastWish) share(wish === 1)
    // Only what the other person gets too counts as a change of the mix.
    const bell = String(state().bell), isChange = lastSounds && bell !== lastSounds
    lastSounds = bell
    if (isChange) changed()
    else {
      playNow()
      ambience.bellVolume(bellLoudness())
      redraw()
    }
  })

  // ---------- what is shown ----------

  const shown = new Set(), draws = new WeakMap() // the mixers and lists, for as long as they are somewhere, and what redraws each: that knows its element, so it may not be kept in any other way
  function redraw() {
    for (const one of shown) {
      const element = one.deref()
      if (element) draws.get(element)(element)
      else shown.delete(one)
    }
  }
  function keepDrawn(element, draw) {
    shown.add(new WeakRef(element))
    draws.set(element, draw)
    draw(element)
    return element
  }
  const make = (kind, cls = '', words = '') => Object.assign(document.createElement(kind), { className: cls, textContent: words })
  function slider(label, value, moved) {
    const input = Object.assign(make('input'), { type: 'range', min: 0, max: 100, step: 1, value, ariaLabel: label })
    input.oninput = () => moved(Number(input.value))
    return input
  }
  const setIfNew = (input, value) => { if (Number(input.value) !== value) input.value = value } // or the one in the hand would jump
  function nameField(label, value, done) {
    const input = Object.assign(make('input'), { type: 'text', value, maxLength: 40, ariaLabel: label, placeholder: label, autocomplete: 'off' })
    input.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation() // Escape would close the window
      done(event.key === 'Enter' ? input.value : undefined, input)
    }
    return input
  }

  /** The own mixes, each with its name to change, and a button to delete it. */
  function profileList() {
    const box = make('div', 'ambprofiles')
    let drawn
    return keepDrawn(box, box => {
      const now = JSON.stringify(profiles)
      if (now === drawn) return
      drawn = now
      if (!profiles.length) return box.replaceChildren(make('p', '', 'None yet. Save one on the page for ambient sounds.'))
      box.replaceChildren(...profiles.map(profile => profileRow(profile)))
    })
  }
  function profileRow(profile) {
    const row = make('div', 'ambname'), rename = value => {
      const name = value?.trim() && value.trim() !== profile.name ? freeName(value, profile) : profile.name
      input.value = name
      if (name === profile.name) return
      profile.name = name
      saveProfiles()
    }
    const input = nameField('Name of this mix', profile.name, value => { rename(value); input.select() })
    input.onchange = () => rename(input.value)
    const play = app.textButton('Play', () => choose(profile)), drop = app.textButton('Delete', () => {
      if (drop.textContent === 'Delete') {
        drop.textContent = 'Really?'
        return void setTimeout(() => { drop.textContent = 'Delete' }, 3000)
      }
      profiles = profiles.filter(other => other !== profile)
      saveProfiles()
    })
    play.title = `Play ${profile.name}`
    drop.title = `Delete ${profile.name}`
    row.append(input, play, drop)
    return row
  }

  /** The whole mixer as one element. There can be more than one, and all show the same. */
  function mixer(isBeside) {
    const box = make('div', isBeside ? 'ambmix ambalone' : 'ambmix')
    const button = (icon, title, action, cls = '') => {
      const element = Object.assign(make('button', cls), { type: 'button', title, ariaLabel: title, onclick: action })
      element.innerHTML = app.ICONS[icon]
      return element
    }

    const top = make('div', 'ambtop'), play = button('play', 'Play', () => toggle(), 'ambplay'), words = make('div'), title = make('b'), sub = make('small')
    const beside = button('ambbeside', 'Open beside the window', () => app.openSide?.('mixer', mixer(true), { title: 'Ambient sounds', width: 470, height: 640 }), 'ambbeside soft')
    const level = make('div', 'level'), volume = slider('Volume of all ambient sounds', option('trayAmbientVolume'), value => setVolume('trayAmbientVolume', value)), loudness = make('output')
    words.append(title, sub)
    level.innerHTML = app.ICONS.volume
    level.append(volume, loudness)
    top.append(play, words, beside, level)

    const chips = make('div', 'ambchips'), naming = make('div', 'ambname')
    chips.role = 'group'
    chips.ariaLabel = 'Mixes'
    naming.hidden = true
    let isNaming = false
    const field = nameField('Name of this mix', '', finish), keep = app.textButton('Save', () => finish(field.value)), cancel = app.textButton('Cancel', () => finish())
    naming.append(field, keep, cancel)
    function finish(name) {
      if (name !== undefined && !name.trim()) return field.focus()
      isNaming = false
      if (name !== undefined) keepProfile(name)
      draw()
      chips.querySelector(name === undefined ? '.ambsave' : '[aria-pressed=true]')?.focus()
    }
    function startNaming() {
      isNaming = true
      field.value = freeName('My mix')
      draw()
      field.focus()
      field.select()
    }

    const faders = make('div', 'ambfaders'), rows = NAMES.map(name => {
      const { label } = AMBIENT_SOUNDS[name], fader = make('div', 'ambfader'), input = slider(label, 0, value => setLevel(name, value))
      const icon = button(`amb${name}`, label, () => setLevel(name, mix.levels[name] ? 0 : before[name] ?? 50))
      fader.append(icon, input, make('span', '', label))
      return { name, label, fader, input, icon }
    })
    faders.role = 'group'
    faders.ariaLabel = 'Sounds'
    faders.append(...rows.map(({ fader }) => fader))

    const place = make('div', 'ambbox'), where = make('div', 'ambwhere'), indoors = slider('How far indoors you are', 0, value => { setMix({ ...mix, indoors: value }); changed() })
    where.title = 'Indoors, what is outside sounds duller, as behind a window'
    where.append(make('span', '', 'Outdoors'), indoors, make('span', '', 'Indoors'))
    place.append(where)

    const options = []
    const optionLine = name => {
      const row = app.optionRow(name), input = row.querySelector('input, select')
      if (input) options.push([name, input])
      return row
    }
    const focus = make('div', 'ambbox'), focusChips = make('div', 'ambchips'), focusWords = make('p'), focusOwn = make('div')
    focusChips.role = 'group'
    focusChips.ariaLabel = 'Focus'
    focusOwn.append(...[['Music', 'trayAmbientFocusMusic'], ['Ambient sounds', 'trayAmbientFocusSounds']].map(([label, name]) => {
      const input = slider(label, option(name), value => { setVolume(name, value) })
      options.push([name, input])
      return app.line(label, input)
    }))
    focus.append(make('h3', '', 'Focus'), focusChips, focusWords, focusOwn)

    const bell = make('div', 'ambbox'), bellVolume = slider('Volume of the bell', option('trayAmbientBellVolume'), value => setVolume('trayAmbientBellVolume', Math.max(1, value))), bellRows = make('div'), bellWords = make('p')
    options.push(['trayAmbientBellVolume', bellVolume])
    bellRows.append(optionLine('trayAmbientBellKind'), app.line('Volume of the bell', bellVolume), app.line('How it sounds', app.textButton('Hear it', ring)))
    bell.append(optionLine('trayAmbientBell'), optionLine('trayAmbientBellOwn'), bellRows, bellWords)

    const more = make('div', 'ambbox'), same = Object.assign(make('input'), { type: 'checkbox' }), sameRow = app.line('Hear the same', same, 'Either of you can change the sounds')
    same.ariaLabel = 'Hear the same'
    same.onchange = () => share(same.checked)
    more.append(sameRow, optionLine('trayAmbientWith'), optionLine('trayAmbientRain'))

    box.append(top, chips, naming, faders, place, focus, bell, more)

    let drawnChips
    function draw() {
      const empty = !hasSounds(), now = chosen()
      play.innerHTML = app.ICONS[isOn ? 'pause' : 'play']
      play.title = play.ariaLabel = isOn ? 'Pause the ambient sounds' : 'Play ambient sounds'
      title.textContent = nowText() || 'Nothing chosen yet'
      title.title = Object.entries(mix.levels).map(([name, level]) => `${AMBIENT_SOUNDS[name].label} ${level} %`).join(', ')
      sub.textContent = !isOn ? empty ? 'Move a slider or pick a mix' : 'Paused' : empty ? bellMinutes() ? 'Only the bell' : 'All sliders are down' : mayPlay() ? now?.name ?? 'Your mix' : isMusic ? 'Waiting until the music stops' : 'Waiting for the music'
      beside.hidden = isBeside || !app.openSide
      const loud = option('trayAmbientVolume')
      setIfNew(volume, loud)
      loudness.textContent = `${loud} %`
      faders.classList.toggle('ambrests', !isHeard())
      for (const { name, label, fader, input, icon } of rows) {
        const value = mix.levels[name] ?? 0
        setIfNew(input, value)
        fader.classList.toggle('on', value > 0)
        fader.style.setProperty('--level', value / 100)
        input.title = `${label}: ${value} %`
        icon.title = icon.ariaLabel = value ? `Switch ${label} off` : `Switch ${label} on`
        icon.ariaPressed = value > 0
      }
      const names = choices().map(({ name }) => name), look = JSON.stringify([names, now?.name, empty])
      if (look !== drawnChips) {
        const hadFocus = chips.contains(chips.ownerDocument.activeElement) && chips.ownerDocument.activeElement.dataset.name
        drawnChips = look
        const save = app.textButton('+ Save this mix', startNaming, 'ambsave')
        save.hidden = empty || Boolean(now)
        chips.replaceChildren(...app.chips(names, now?.name, name => choose(choices().find(other => other.name === name))), save)
        if (hadFocus) [...chips.children].find(chip => chip.dataset.name === hadFocus)?.focus()
      }
      naming.hidden = !isNaming
      setIfNew(indoors, mix.indoors)
      const index = option('trayAmbientFocus')
      if (focusChips.dataset.now !== String(index)) {
        const hadFocus = focusChips.contains(focusChips.ownerDocument.activeElement)
        focusChips.dataset.now = index
        focusChips.replaceChildren(...app.chips(AMBIENT_FOCUS, AMBIENT_FOCUS[index], name => setFocus(AMBIENT_FOCUS.indexOf(name))))
        if (hadFocus) focusChips.children[index].focus()
      }
      focusWords.textContent = ['Music and sounds are as loud as you set them.', 'The sounds are quieter while music plays.', 'The music is quieter while the sounds play.', 'How much is left of each while both play.'][index] ?? ''
      focusOwn.hidden = index !== 3
      for (const [name, input] of options) {
        if (input.type === 'checkbox') input.checked = option(name) === 1
        else if (input.ownerDocument.activeElement !== input || input.type === 'range') setIfNew(input, option(name))
      }
      bellRows.hidden = !option('trayAmbientBell')
      bell.querySelectorAll('[data-needs]').forEach(row => { row.hidden = !MORE.needs[row.dataset.needs]() })
      bellWords.hidden = !option('trayAmbientBell')
      bellWords.textContent = bellAt ? `Rings next at ${new Date(bellAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}, also while the sounds wait for the music.` : 'Rings while the ambient sounds are switched on.'
      const partner = app.room?.partner
      sameRow.hidden = !partner
      if (partner) sameRow.querySelector('span').firstChild.textContent = `Hear the same as ${partner.name}`
      same.checked = isShared
    }
    return keepDrawn(box, draw)
  }

  app.ambient = {
    /** Whether any of them can be heard now. */
    isPlaying: isHeard,
    isOn: () => isOn,
    toggle,
    /** What is heard, like "Rain and Fireplace", or nothing. */
    now: () => isHeard() ? nowText() : '',
    isShared: () => app.room?.partner ? isShared : option('trayAmbientTogether') === 1,
    share,
    nextPreset() {
      const all = choices(), next = all[(all.findIndex(other => sameMix(other.mix, mix)) + 1) % all.length]
      choose(next)
      app.toast(`Ambient sounds: ${next.name}`)
    },
    nextFocus() {
      const next = (option('trayAmbientFocus') + 1) % AMBIENT_FOCUS.length
      setFocus(next)
      app.toast(`Focus: ${['music and ambient sounds evenly', 'music', 'ambient sounds', 'your own'][next]}`)
    },
    mixer, profileList,
  }
  lastSounds = String(state().bell)
  if (option('trayAmbientStart') === 1 && localStorage.trayAmbientOn === '1') {
    isOn = true
    changed()
  }
})

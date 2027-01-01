// What is done with the sound: a boost, an equalizer, and listening along for the visualizer. YouTube's music plays in
// its own frame, where this script runs too, so there hear() does it for the panel. The radio plays in the panel itself.

const ASK_SOUND = '{"sound":1}'
const BANDS = 32, WAVE = 128
const EQ_TONES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] // Hz
const EQ_PRESETS = { // dB for each of the tones
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  Vocal: [-4, -3, -2, 0, 2, 3, 4, 3, 1, 0],
  Electronic: [5, 4.5, 2, 0, -2, -1, 0.5, 2, 4, 4.5],
  Rock: [4, 3.5, 2, 0, -1.5, -1, 1, 2.5, 3.5, 4],
}

/**
 * Carries the sound of an <audio> or <video>. It can only be led through here for good, so unless `atOnce`, it stays as
 * it is until the first boost or equalizer.
 */
function newSound(atOnce = true) {
  const ours = new WeakSet() // the elements that were led through here
  let element, context, tired
  let meter, loud, shape, askedAt = 0
  let heard, stream, track, input // what is listened to: the element, its copy, and the newest track of that
  let filters, booster, boost = 1, tones = EQ_PRESETS.Flat
  let onCopy // who else gets the copy
  const limit = (value, low, high) => Math.min(high, Math.max(low, value))

  function open() {
    context = new AudioContext({ latencyHint: 'playback' })
    meter = new AnalyserNode(context, { fftSize: 2048, minDecibels: -85, maxDecibels: -18 })
    loud = new Uint8Array(meter.frequencyBinCount)
    shape = new Uint8Array(meter.fftSize)
  }

  /** Sleeps after a second in which nobody asked, but not while it carries the music. */
  function rest() {
    clearTimeout(tired)
    tired = setTimeout(() => {
      if (!ours.has(element) || element.paused) return context.suspend()
      context.resume() // it also stops on its own, when the speakers are gone for example
      rest()
    }, 1000)
  }

  /** Equalizer, boost, and a limiter that holds back what would be too loud for the speakers. */
  function build() {
    filters = EQ_TONES.map((tone, i) => i === 0 ? new BiquadFilterNode(context, { type: 'lowshelf', frequency: 44 })
      : i === 9 ? new BiquadFilterNode(context, { type: 'highshelf', frequency: 11300 })
      : new BiquadFilterNode(context, { type: 'peaking', frequency: tone, Q: 1.4 }))
    booster = new GainNode(context)
    const threshold = -2, ratio = 20
    const limiter = new DynamicsCompressorNode(context, { threshold, ratio, knee: 0, attack: .003, release: .25 })
    // Chromium makes everything louder by 60% of what the limiter takes from the loudest sound: undone here.
    const quieter = new GainNode(context, { gain: 10 ** (threshold * (1 - 1 / ratio) * .6 / 20) / 2 })
    // The last bit that still gets past the limiter is rounded off. Goes from -2 to 2, hence the half above.
    const rounder = new WaveShaperNode(context, { curve: Float32Array.from({ length: 4097 }, (_, i) => {
      const level = i / 1024 - 2, over = Math.abs(level) - .9
      return over < 0 ? level : Math.sign(level) * (.9 + .1 * Math.tanh(over / .1))
    }) })
    void [...filters, booster, limiter, quieter, rounder, context.destination].reduce((from, to) => from.connect(to))
  }

  /** Changes glide, or they would crackle. */
  function glide() {
    const to = (param, value) => param.setTargetAtTime(value, context.currentTime, .03)
    filters?.forEach((filter, i) => to(filter.gain, tones[i]))
    if (booster) to(booster.gain, boost)
  }

  /** Leads the element through here, if that is wanted. Not before the sound can really come out, or it would fall silent. */
  async function lead() {
    const mine = element, stream = mine?.srcObject, from = stream ?? mine
    if (!mine || !ours.has(from) && !atOnce && boost === 1 && !tones.some(Boolean)) return
    if (!context) open()
    rest()
    await context.resume()
    if (ours.has(from) || context.state !== 'running') return
    ours.add(from)
    ours.add(mine)
    if (!filters) build()
    glide()
    if (stream) return leadStream(mine, stream)
    try { context.createMediaElementSource(mine).connect(filters[0]) } catch {} // the page did that itself already: plays on as it is
  }

  /** What comes from another PC can't be led through its element, which would fall silent. So that is muted, and its volume followed here. */
  function leadStream(mine, stream) {
    const part = new GainNode(context, { gain: mine.volume })
    mine.muted = true
    mine.addEventListener('volumechange', () => part.gain.setTargetAtTime(mine.volume, context.currentTime, .03))
    context.createMediaStreamSource(stream).connect(part).connect(filters[0])
  }

  function forget() {
    if (stream) stream.onaddtrack = null
    stream?.getTracks().forEach(old => old.stop())
  }
  function capture() {
    forget()
    heard = element
    stream = element.captureStream()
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
    const [newest] = stream.getAudioTracks()
    if (newest) onCopy?.(newest)
  }

  // From 40 Hz to 16 kHz, each band as many times higher than the one before, like the ear hears it.
  const edge = i => Math.round(40 * 400 ** (i / BANDS) / (context.sampleRate / meter.fftSize))
  function again({ target }) {
    sound.attach(target)
    // A song that ended takes its tracks along, and playing it again brings no new ones.
    if (heard === target && !stream.getAudioTracks().length) capture()
  }

  const sound = {
    attach(next) {
      element = next
      next.addEventListener('playing', again)
      lead()
    },
    /** `boost` from 1 to 3, and dB for each of EQ_TONES, or nothing for no equalizer. */
    tune(wish) {
      boost = limit(Number(wish.boost) || 1, 1, 3)
      tones = EQ_TONES.map((_, i) => limit(Number(wish.tones?.[i]) || 0, -12, 12))
      glide()
      lead()
    },
    /** How the music sounds now. Listens to a copy, which has neither the volume nor the boost nor the equalizer in it. */
    hear() {
      if (!element) return
      if (!context) open()
      rest()
      if (context.state !== 'running') context.resume()
      if (heard !== element) capture()
      const newest = stream.getAudioTracks()[0]
      if (newest !== track) {
        input?.disconnect()
        track = newest
        input = track && context.createMediaStreamSource(new MediaStream([track]))
        input?.connect(meter)
      }
      // Falls off equally fast, however often it is asked.
      meter.smoothingTimeConstant = .7 ** limit((context.currentTime - askedAt) * 30, 0, 3)
      askedAt = context.currentTime
      meter.getByteFrequencyData(loud)
      meter.getByteTimeDomainData(shape)
      const bands = Uint8Array.from({ length: BANDS }, (_, i) => Math.max(...loud.subarray(edge(i), Math.max(edge(i) + 1, edge(i + 1)))))
      // Starts where the wave goes up through the middle, or it would jump about.
      const start = Math.max(0, shape.subarray(0, 1024).findIndex((level, i) => level < 128 && shape[i + 1] >= 128))
      return { bands, wave: Uint8Array.from({ length: WAVE }, (_, i) => shape[start + i * 8]) }
    },
    /** Gives the track of the copy, now and whenever there is a new one, or stops that. An element only feeds its newest copy, so there can't be a second. */
    share(hand) {
      onCopy = hand
      if (!hand) return
      if (heard !== element) capture()
      else tidy()
    },
    /** Nothing is played for now. Goes on when the element plays again. */
    release() {
      forget()
      input?.disconnect()
      element = heard = stream = track = input = undefined
      context?.suspend()
    },
  }
  return sound
}

/** In YouTube's frame: answers the panel with how the music sounds now, changes the sound as it says, and tells it about advertisements. */
function hear() {
  if (location.hostname !== 'www.youtube.com' || !location.pathname.startsWith('/embed/')) return
  const PANEL = 'https://music.youtube.com', sound = newSound(false)
  let wish = {}, ad = false
  const tune = () => sound.tune(ad ? { ...wish, boost: 1 } : wish)
  /** The player isn't there yet when this script starts. */
  function tellAds() {
    const player = document.querySelector('.html5-video-player')
    if (!player) return
    removeEventListener('timeupdate', tellAds, true)
    const look = () => {
      if (ad === player.classList.contains('ad-showing')) return
      parent.postMessage({ ad: ad = !ad }, PANEL)
      tune()
    }
    new MutationObserver(look).observe(player, { attributeFilter: ['class'] })
    look()
  }
  addEventListener('timeupdate', tellAds, true)
  addEventListener('playing', ({ target }) => sound.attach(target), true)
  addEventListener('message', ({ source, origin, data }) => {
    if (source !== parent || origin !== PANEL || typeof data !== 'string') return
    if (data === ASK_SOUND) {
      const now = sound.hear()
      if (now) source.postMessage(now, origin)
    } else if (data.startsWith('{"tune":')) {
      try { wish = JSON.parse(data).tune ?? {} } catch { return }
      tune()
    }
  })
}

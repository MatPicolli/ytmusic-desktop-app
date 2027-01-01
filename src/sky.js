// The backgrounds Night sky and Fractal, for scene.js, and what several backgrounds share: colors, and what they hear.

const limitTo = (value, low = 0, high = 1) => value < low ? low : value > high ? high : value
const isColor = color => Array.isArray(color) ? color.length > 2 : typeof color === 'string' && (/^#[\da-f]{6}/i.test(color) || color.startsWith('rgb'))
/** Red, green and blue of a color as CSS writes it. What can't be read is gray. */
const readColor = color => !isColor(color) ? [150, 150, 150] : color.map ? color : color.startsWith('#') ? color.match(/\w\w/g).slice(0, 3).map(pair => parseInt(pair, 16)) : color.match(/[\d.]+/g).slice(0, 3).map(Number)
/** Another lightness and hue for a color. What is gray stays gray. */
function tintColor(color, turn, light) {
  const top = Math.max(...color), low = Math.min(...color), gray = (top + low) / 510, strong = top - low
  const [red, green, blue] = color, hue = !strong ? 0 : top === red ? (green - blue) / strong : top === green ? 2 + (blue - red) / strong : 4 + (red - green) / strong
  const rich = strong / 255 / (1 - Math.abs(2 * gray - 1) || 1) * Math.min(light, 1 - light)
  return [0, 8, 4].map(n => {
    const at = (((n + (hue * 60 + turn) / 30) % 12) + 12) % 12
    return 255 * (light - rich * Math.max(-1, Math.min(at - 3, 9 - at, 1)))
  })
}
const packColor = ([red, green, blue]) => blue << 16 | green << 8 | red // as a pixel without its alpha
const MUCH_COLOR = ['Natural', 'Highlight color', 'Cover of the song', 'My color', 'Amber', 'Sunset', 'Neon', 'Ice', 'Rainbow'] // saved by their place
/** One to six colors that can be seen on the background. Only the user's own one stays just as it is. */
function pickColors(choice, own, natural, { accent, cover, dark }) {
  const main = readColor(accent)
  const chosen = choice === 'Highlight color' ? [main, tintColor(main, 28, .6), tintColor(main, -28, .6)] : choice === 'Cover of the song' ? (cover ?? [main]).slice(-3)
    : choice === 'My color' ? [readColor(own)] : choice === 'Natural' ? natural : PALETTES[choice].slice(1).map(readColor)
  if (choice === 'Natural' || choice === 'My color') return chosen
  return chosen.map(color => {
    const light = (Math.max(...color) + Math.min(...color)) / 510
    return dark ? tintColor(color, 0, Math.max(.6, light)) : tintColor(color, 0, Math.min(.5, light))
  })
}

/** What the backgrounds hear: how loud the parts of the sound are now and lately, and what sets in. */
function newSceneEar() {
  const jumps = new Float32Array(BANDS), floors = new Float32Array(BANDS), before = new Float32Array(BANDS)
  const ear = { jumps, low: 0, high: 0, loud: 0, usualLow: 1, usualHigh: 1, sudden: 0, usualSudden: 0, part: 0, song: 0, peak: .5, beat: 0, drop: 0, heard: 0 }
  let sinceBeat = 9, sinceDrop = 9
  ear.hear = (sound, seconds) => {
    const toward = rate => 1 - Math.exp(-rate * seconds), quick = toward(9), slow = toward(.5)
    let low = 0, high = 0, loud = 0, sudden = 0
    for (let i = 0; i < BANDS; i++) {
      const level = (sound?.bands[i] ?? 0) / 255
      loud += level
      if (i < 4) low += level / 4
      if (i > 20) high += level / (BANDS - 21)
      sudden += Math.max(0, level - before[i])
      before[i] += (level - before[i]) * toward(16)
      floors[i] += (level - floors[i]) * (level < floors[i] ? quick : slow)
      const jump = limitTo((level - floors[i]) * 3)
      jumps[i] += (jump - jumps[i]) * (jump > jumps[i] ? toward(36) : quick)
    }
    loud /= BANDS
    sudden /= BANDS
    const follow = (name, value, up, down) => { ear[name] += (value - ear[name]) * toward(value > ear[name] ? up : down) }
    follow('usualLow', low, 5, 1.2)
    follow('usualHigh', high, 5, 1.2)
    follow('usualSudden', sudden, 2, 1)
    follow('part', loud, .8, .8)
    follow('song', loud, .05, .05)
    ear.heard = sound ? ear.heard + seconds : 0
    if (ear.heard < 2) ear.song = ear.part = loud // nothing to compare with yet
    ear.peak = ear.heard < 2 ? Math.max(loud, .2) : Math.max(loud, ear.peak - seconds * .006)
    sinceBeat += seconds
    sinceDrop += seconds
    ear.beat = low > .35 && low > ear.usualLow + .07 && sinceBeat > .33 ? low : 0
    ear.drop = ear.part > ear.song + .2 && sinceDrop > 8 ? 1 : 0
    if (ear.beat) sinceBeat = 0
    if (ear.drop) sinceDrop = 0
    Object.assign(ear, { low, high, loud, sudden })
  }
  return ear
}

/** A soft round spot, or a streak if it has a tail. Where two meet, the one that covers more wins. `alpha` goes to 255. */
function putSpot(pixels, width, height, x, y, reach, color, alpha, tailX = 0, tailY = 0) {
  const { min, max, floor } = Math, square = reach * reach, long = tailX * tailX + tailY * tailY, isLong = long > .5
  const left = max(0, floor(min(x, x + tailX) - reach)), right = min(width - 1, floor(max(x, x + tailX) + reach))
  const bottom = min(height - 1, floor(max(y, y + tailY) + reach))
  for (let row = max(0, floor(min(y, y + tailY) - reach)); row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      let across = column + .5 - x, down = row + .5 - y
      if (isLong) {
        const share = limitTo((across * tailX + down * tailY) / long)
        across -= tailX * share
        down -= tailY * share
      }
      const near = 1 - (across * across + down * down) / square
      if (near <= 0) continue
      const cover = min(255, near * near * alpha) | 0, at = row * width + column // a star that flares up is brighter than 255
      if (cover > pixels[at] >>> 24) pixels[at] = color | cover << 24
    }
  }
}

// ---------- Night sky ----------

const METEOR_WAYS = ['Any', 'Down to the left', 'Down to the right', 'To the left', 'To the right', 'Straight down']

/** Stars in three depths, and behind them a cloth with the nebulas and clusters, which is woven once and then only moved. */
function newNightSky() {
  const { sin, cos, min, max, floor, ceil, round, hypot, random: chance, PI } = Math
  const between = (low, high) => low + chance() * (high - low), smooth = value => value * value * (3 - 2 * value)
  const EDGE = 30 // pixels of the window that the sky can move aside
  const seed = floor(chance() * 1e9), mouse = { x: 0, y: 0, toX: 0, toY: 0, heard: false }
  let stars = [], meteors = [], drift = 0, cloth, loom, woven = '', shownCloth = 0, lastLook, lastWidth, lastHeight

  const look = event => {
    mouse.toX = limitTo(event.clientX / innerWidth * 2 - 1, -1)
    mouse.toY = limitTo(event.clientY / innerHeight * 2 - 1, -1)
  }
  const lookAhead = () => { mouse.toX = mouse.toY = 0 }
  function followMouse(on) {
    if (mouse.heard === on) return
    mouse.heard = on
    if (!on) lookAhead()
    const change = on ? 'addEventListener' : 'removeEventListener'
    window[change]('pointermove', look, { passive: true })
    document.documentElement[change]('pointerleave', lookAhead)
  }

  function* weave({ width, height, scale, wide, high }, { nebulas, nebulaColors, clusters, clusterColors, dark }) {
    const dice = newDice(seed), edge = ceil(EDGE * scale), w = width + edge * 2, h = height + edge * 2, sheet = new Uint32Array(w * h)
    const table = Float32Array.from({ length: 4096 }, dice)
    const noise = (x, y) => {
      const left = floor(x), top = floor(y), a = smooth(x - left), b = smooth(y - top), row = (top & 63) << 6, below = (top + 1 & 63) << 6, here = left & 63, next = left + 1 & 63
      return (table[row | here] * (1 - a) + table[row | next] * a) * (1 - b) + (table[below | here] * (1 - a) + table[below | next] * a) * b
    }
    const clouds = (x, y, times) => {
      let sum = 0, all = 0
      for (let i = 0, strong = 1; i < times; i++, strong *= .55, x = x * 2.03 + 7.1, y = y * 2.03 + 3.7) {
        sum += noise(x, y) * strong
        all += strong
      }
      return sum / all
    }
    if (nebulas) {
      const cell = max(2, round(6 * scale)), across = ceil(w / cell) + 1, down = ceil(h / cell) + 1, field = new Float32Array(across * down * 4)
      const [one, two = tintColor(one, 50, .55), three = two] = nebulaColors, least = .68 - nebulas * .33
      for (let row = 0, at = 0; row < down; row++) {
        for (let column = 0; column < across; column++, at += 4) {
          const x = column * cell / scale / 150, y = row * cell / scale / 150, bent = clouds(x, y, 4)
          const dense = limitTo((clouds(x + 5.2 + bent * 1.9, y + 1.3 + bent * 1.4, 5) - least) / .26), other = limitTo((clouds(x * .8 + 9, y * .8 + 4, 3) - .36) / .28), core = dense ** 3 * .6
          for (let n = 0; n < 3; n++) field[at + n] = (one[n] * (1 - other) + two[n] * other) * (1 - core) + three[n] * core
          field[at + 3] = smooth(dense) * (dark ? 150 : 105)
        }
        yield
      }
      for (let row = 0; row < h; row++) {
        const y = row / cell | 0, b = row / cell - y
        for (let column = 0; column < w; column++) {
          const x = column / cell | 0, a = column / cell - x, at = (y * across + x) * 4, under = at + across * 4
          const p = (1 - a) * (1 - b), q = a * (1 - b), r = (1 - a) * b, s = a * b
          const alpha = field[at + 3] * p + field[at + 7] * q + field[under + 3] * r + field[under + 7] * s + table[row * 61 + column * 17 & 4095] - .5 // without the noise, such faint light has edges
          if (alpha < 1) continue
          const value = n => field[at + n] * p + field[at + 4 + n] * q + field[under + n] * r + field[under + 4 + n] * s
          sheet[row * w + column] = alpha << 24 | value(2) << 16 | value(1) << 8 | value(0)
        }
        yield
      }
    }
    /** A soft light on top of the nebulas. */
    const shine = (x, y, reach, color, alpha) => {
      for (let row = max(0, floor(y - reach)); row < min(h, y + reach); row++) {
        for (let column = max(0, floor(x - reach)); column < min(w, x + reach); column++) {
          const near = 1 - ((column - x) ** 2 + (row - y) ** 2) / (reach * reach)
          if (near <= 0) continue
          const at = row * w + column, old = sheet[at], above = near ** 3 * alpha / 255, below = (old >>> 24) / 255 * (1 - above), all = above + below, mixed = (n, shift) => (color[n] * above + (old >>> shift & 255) * below) / all
          sheet[at] = all * 255 << 24 | mixed(2, 16) << 16 | mixed(1, 8) << 8 | mixed(0, 0)
        }
      }
    }
    if (clusters) {
      const colors = clusterColors.map(packColor)
      for (let count = round((1 + clusters * 5) * max(.6, Math.sqrt(wide * high / 270000))); count > 0; count--) {
        const x = (.06 + dice() * .88) * w, y = (.05 + dice() * .9) * h, reach = (18 + dice() * 30) * scale, flat = .55 + dice() * .45, turn = dice() * 3, isOpen = dice() < .35
        shine(x, y, reach * 1.7, clusterColors[0], isOpen ? 22 : 52)
        for (let star = isOpen ? 22 + dice() * 20 : 70 + dice() * 110; star > 0; star--) {
          const far = reach * (isOpen ? Math.sqrt(dice()) : dice() ** 1.7) * 1.1, angle = dice() * 2 * PI, right = cos(angle) * far, under = sin(angle) * far * flat
          putSpot(sheet, w, h, x + right * cos(turn) - under * sin(turn), y + right * sin(turn) + under * cos(turn), (1 + dice() ** 4 * (isOpen ? 1.6 : 1)) * max(1, scale), colors[dice() * colors.length | 0], 90 + dice() * 150)
        }
        yield
      }
    }
    return { sheet, w, h, edge }
  }

  /** Works on the cloth for a few milliseconds, or until it is done. */
  function goOnWeaving(all) {
    const until = performance.now() + 5
    for (;;) {
      const { value, done } = loom.next()
      if (done) {
        cloth = value
        loom = undefined
        shownCloth = 0
        return
      }
      if (!all && performance.now() > until) return
    }
  }

  const waitFor = often => often ? -Math.log(1 - chance()) * (1.2 + (1 / often - 1) * 3.6) : Infinity // seconds
  const newStar = ({ twinkle, vanish }) => ({
    x: chance(), y: chance(), deep: .25 + chance() ** 1.5 * .75, size: chance(), color: chance(), bright: between(.45, 1),
    shimmer: 9, slow: 1, nextShimmer: waitFor(twinkle), gone: 9, stay: 1, nextGone: waitFor(vanish / 4),
  })
  const GOING = 1.6 // seconds for a star to fade away or come back

  function moveStar(star, step, { twinkle, vanish }) {
    star.shimmer += step / star.slow
    star.gone += step
    if ((star.nextShimmer -= step) < 0) {
      star.nextShimmer = waitFor(twinkle)
      star.shimmer = 0
      star.slow = between(.7, 2)
    }
    if ((star.nextGone -= step) < 0) {
      star.gone = 0
      star.stay = between(1, 5)
      star.nextGone = waitFor(vanish / 4) + GOING * 2 + star.stay
    }
    const back = GOING + star.stay
    if (star.gone >= back && star.gone - step < back) { // it comes back somewhere else
      star.x = chance()
      star.y = chance()
    }
  }
  function brightness(star) {
    const { gone, stay, shimmer } = star
    const there = gone < GOING ? 1 - gone / GOING : gone < GOING + stay ? 0 : min(1, (gone - GOING - stay) / GOING)
    return star.bright * smooth(there) * (shimmer < 1 ? 1 - sin(shimmer * PI) * .75 * sin(shimmer * 11) : 1)
  }

  function newMeteor({ wide, high }, way) {
    const range = [[20, 160], [115, 150], [30, 65], [172, 188], [-8, 8], [84, 96]][way] ?? [20, 160] // degrees, 0 is to the right and 90 is down
    const angle = between(...range) * PI / 180, x = cos(angle), y = sin(angle), fast = between(420, 800), life = between(.6, 1.2), far = fast * life
    // It crosses a place somewhere in the upper part halfway.
    return { x: between(.1, .9) * wide - x * far / 2, y: between(.06, .7) * high - y * far / 2, goX: x * fast, goY: y * fast, life, age: 0, long: between(70, 150), fat: between(1.1, 1.9) }
  }

  return {
    draw(view, look, isCalm) {
      const { pixels, width, height, scale, wide, high, seconds, step, felt } = view
      const { amount, size, colors, twinkle, vanish, meteors: often, way, nebulas, clusters, nebulaColors, clusterColors, dark, useMouse } = look
      const toward = rate => 1 - Math.exp(-rate * seconds)
      followMouse(useMouse && !isCalm)
      mouse.x += (mouse.toX - mouse.x) * toward(3)
      mouse.y += (mouse.toY - mouse.y) * toward(3)
      const shiftX = limitTo(mouse.x * -14 - felt[0] * .3, -EDGE + 1, EDGE - 1), shiftY = limitTo(mouse.y * -14 - felt[1] * .3, -EDGE + 1, EDGE - 1)

      const isNew = look !== lastLook || width !== lastWidth || height !== lastHeight
      lastLook = look
      lastWidth = width
      lastHeight = height
      const wanted = !isNew ? woven : nebulas || clusters ? [width, height, nebulas, clusters, nebulas && nebulaColors, clusters && clusterColors, dark].join() : ''
      if (woven !== wanted) {
        woven = wanted
        loom = wanted ? weave(view, look) : undefined
        if (!wanted || cloth && (cloth.w - cloth.edge * 2 !== width || cloth.h - cloth.edge * 2 !== height)) cloth = undefined
      }
      if (loom) goOnWeaving(isCalm)
      if (cloth) {
        shownCloth = isCalm ? 1 : min(1, shownCloth + seconds * .8)
        const { sheet, w, edge } = cloth, part = smooth(shownCloth) * 256 | 0, left = round(edge - shiftX * .35 * scale), top = round(edge - shiftY * .35 * scale)
        for (let row = 0, to = 0; row < height; row++) {
          let from = (row + top) * w + left
          if (part > 255) for (let column = 0; column < width; column++) pixels[to++] = sheet[from++]
          else for (let column = 0; column < width; column++) {
            const pixel = sheet[from++]
            pixels[to++] = pixel & 0xffffff | (pixel >>> 24) * part >> 8 << 24
          }
        }
      } else pixels.fill(0)

      const count = min(2400, round(300 * amount * (wide * high / 270000) ** .8)), spanX = wide + EDGE * 2, spanY = high + EDGE * 2
      while (stars.length < count) stars.push(newStar(look))
      stars.length = count
      if (look.twinkle !== stars.twinkle || look.vanish !== stars.vanish) {
        for (const star of stars) Object.assign(star, { nextShimmer: waitFor(twinkle), nextGone: waitFor(vanish / 4) })
        stars.twinkle = twinkle
        stars.vanish = vanish
      }
      drift += step * 1.5
      const shades = colors.map(packColor), fine = max(1, scale)
      for (const star of stars) {
        if (!isCalm) moveStar(star, step, look)
        const { deep, color } = star, big = (.55 + star.size ** 7 * 1.5) * size * (.75 + deep * .35), light = brightness(star)
        if (light < .02) continue
        let x = (star.x * spanX + drift * deep) % spanX - EDGE + shiftX * deep, y = star.y * spanY - EDGE + shiftY * deep
        const reach = big * 1.9 * scale, seen = min(1, reach / (1.25 * fine)) ** 2 // what is smaller than a pixel is fainter instead
        x *= scale
        y *= scale
        const shade = shades[color * shades.length | 0]
        if (big > 1.15) putSpot(pixels, width, height, x, y, reach * 3.2, shade, light * 44)
        putSpot(pixels, width, height, x, y, max(1.25 * fine, reach), shade, light * seen * 255)
      }

      if (!isCalm && often && meteors.length < 5 && chance() < step * often / 60) {
        meteors.push(newMeteor(view, way))
        look.tell?.('meteor', 1)
      }
      for (const meteor of meteors) {
        meteor.age += step
        meteor.x += meteor.goX * step
        meteor.y += meteor.goY * step
        const { x, y, goX, goY, age, life, fat } = meteor, light = sin(limitTo(age / life) * PI) ** .7, fast = hypot(goX, goY)
        const long = min(meteor.long, age * fast), pieces = 9, tailX = -goX / fast * long / pieces * scale, tailY = -goY / fast * long / pieces * scale
        for (let i = 0; i < pieces; i++) putSpot(pixels, width, height, x * scale + tailX * i, y * scale + tailY * i, max(1.2, fat * (1 - i / pieces * .6) * scale), shades[0], light * (1 - i / pieces) ** 1.6 * 255, tailX, tailY)
      }
      if (meteors.length) meteors = meteors.filter(({ age, life }) => age < life)
    },
    rest() {
      followMouse(false)
      stars = []
      meteors = []
      cloth = loom = undefined
      woven = ''
    },
  }
}

// ---------- Fractal ----------

const FRACTALS = ['Squares', 'Mandelbrot', 'Julia', 'Sierpinski', 'Koch snowflake', 'Lorenz attractor'] // saved by their place
const ZOOM_WAYS = ['In', 'Out', 'In and out']
const FRACTAL_FINE = [{ dots: 8000, most: 70 }, { dots: 18000, most: 120 }, { dots: 44000, most: 190 }] // pixels of a picture, and steps at most for each

/**
 * Returns what draws one picture, row by row, so that it can be done in parts. This also runs in a Worker, which gets it as
 * text: it must not use anything from outside.
 */
function newFractalPainter() {
  const { sin, cos, exp, log, log2, abs, min, max, floor, ceil, sqrt, hypot, PI } = Math
  const fract = value => value - floor(value), smooth = (value, low, high) => { const t = max(0, min(1, (value - low) / (high - low))); return t * t * (3 - 2 * t) }
  let job, pixels // what is painted now
  /** `light` from 0 to 1, and `tone`: which part of the sound it belongs to, from 0 to 1. */
  const put = (at, light, tone) => {
    const step = max(0, min(255, light * 255 | 0))
    pixels[at] = job.numbers[(tone * 31.99 | 0) * 256 + step] & 0xffffff | min(255, step * 1.5) * job.fade << 24
  }
  /** Where in the zoom this is, for those that have to start again at some depth: how deep, how often it started, and how much of it is seen. */
  function lap(depth) {
    if (job.swings) return { deep: depth * (.5 - .5 * cos(job.zoom * PI / depth)), turn: 0, seen: 1 }
    const turn = floor(job.zoom / depth), deep = job.zoom - turn * depth // the first time it neither comes in nor waits
    return { deep, turn: abs(turn), seen: (turn === 0 ? 1 : smooth(deep, 0, .5)) * (turn === -1 ? 1 : smooth(depth - deep, 0, .5)) }
  }
  const endless = () => job.swings ? 2.5 - 2.5 * cos(job.zoom * .6) : job.zoom

  /**
   * Light in bands, by how many steps a point took to get away. `slope` is how fast its place changes there, from one point
   * to the next: near the figure the bands get narrower than a pixel, and would only be noise, so there they fade to their middle.
   */
  function putEscape(at, steps, x, y, slope, seen) {
    if (steps < 0) return slope > 4 ? put(at, .56 * seen, .4) : void (pixels[at] = 0) // it still moves apart from its neighbors: not inside, it only takes longer
    const square = x * x + y * y, far = sqrt(square), clear = smooth(far * log(far) / slope, .25, 1.6)
    const fine = steps + 1 - log2(max(1, log2(square) / 2)), phase = log2(fine + 2) * 1.55 - job.time * .05
    put(at, (.12 + .88 * (.5 - .5 * cos(phase * 2 * PI) * clear)) * smooth(fine, 1, 7) * seen, fract(phase * .5) * clear + .4 * (1 - clear))
  }
  /** What lies inside has no light, and next to it there is a lot: without something in between, its edge is a stair of large pixels. */
  function* soften(seen) {
    const { width, height } = job, edge = []
    for (let row = 1; row < height - 1; row++) {
      for (let at = row * width + 1, end = at + width - 2; at < end; at++) {
        if (pixels[at]) continue
        let lit = 0
        for (const near of [at - width - 1, at - width, at - width + 1, at - 1, at + 1, at + width - 1, at + width, at + width + 1]) if (pixels[near]) lit++
        if (lit) edge.push(at, lit)
      }
      yield
    }
    for (let i = 0; i < edge.length; i += 2) put(edge[i], .07 * edge[i + 1] * seen, .4)
  }
  // Places on the edge of the Mandelbrot set where there is much to see all the way down.
  const PLACES = [[-.743643887, .131825904], [-.5622, .6428], [-.1528, 1.0397], [-.77568377, .13646737], [.3602404, -.6413131], [-.235125, .827215]]
  const draw = {
    *Mandelbrot() {
      const { width, height, most } = job, { deep, turn, seen } = lap(7.5), [toX, toY] = PLACES[turn % PLACES.length]
      const size = 3 / min(width, height) * exp(-deep), share = exp(-deep * .9) // starts with the whole figure in the middle
      const middleX = toX + (-.6 - toX) * share, middleY = toY * (1 - share), turned = job.time * .01, c = cos(turned) * size, s = sin(turned) * size
      for (let row = 0, at = 0; row < height; row++) {
        for (let column = 0; column < width; column++, at++) {
          const right = column - width / 2, down = row - height / 2, cx = middleX + right * c - down * s, cy = middleY + right * s + down * c
          let x = 0, y = 0, xx = 0, yy = 0, dx = 0, dy = 0, steps = 0
          const q = (cx - .25) ** 2 + cy * cy
          if (q * (q + cx - .25) < cy * cy * .25 || (cx + 1) ** 2 + cy * cy < .0625) steps = most // in the large parts of the set, which would take longest
          while (steps < most && xx + yy < 64) {
            const before = dx
            dx = 2 * (x * dx - y * dy) + 1
            dy = 2 * (x * dy + y * before)
            y = 2 * x * y + cy
            x = xx - yy + cx
            xx = x * x
            yy = y * y
            steps++
          }
          putEscape(at, steps < most ? steps : -1, x, y, sqrt(dx * dx + dy * dy) * size, seen)
        }
        yield
      }
      yield* soften(seen)
    },
    *Julia() {
      const { width, height, most } = job, { deep, seen } = lap(4.5), angle = 1.9 + job.time * .035
      const cx = (cos(angle) * .5 - cos(angle * 2) * .25) * 1.035, cy = (sin(angle) * .5 - sin(angle * 2) * .25) * 1.035 // just outside the edge of the Mandelbrot set
      // The fixed point belongs to every Julia set, which looks the same at any size around it. It is half of 1 + the root of 1 - 4c.
      const a = 1 - 4 * cx, b = -4 * cy, long = hypot(a, b), fixedX = .5 + sqrt((long + a) / 2) / 2, fixedY = (b < 0 ? -1 : 1) * sqrt((long - a) / 2) / 2
      const size = 2.9 / min(width, height) * exp(-deep), share = 1 - exp(-deep * 1.1), turned = job.time * .02, c = cos(turned) * size, s = sin(turned) * size
      for (let row = 0, at = 0; row < height; row++) {
        for (let column = 0; column < width; column++, at++) {
          const right = column - width / 2, down = row - height / 2
          let x = fixedX * share + right * c - down * s, y = fixedY * share + right * s + down * c, xx = x * x, yy = y * y, dx = 1, dy = 0, steps = 0
          while (steps < most && xx + yy < 64) {
            const before = dx
            dx = 2 * (x * dx - y * dy)
            dy = 2 * (x * dy + y * before)
            y = 2 * x * y + cy
            x = xx - yy + cx
            xx = x * x
            yy = y * y
            steps++
          }
          putEscape(at, steps < most ? steps : -1, x, y, sqrt(dx * dx + dy * dy) * size, seen)
        }
        yield
      }
      yield* soften(seen)
    },
    // The next ones look the same at every size around their middle, so their zoom never ends.
    *Squares() {
      const { width, height } = job, zoom = endless(), unit = min(width, height) / 2, c = cos(job.time * .03), s = sin(job.time * .03), step = log(3)
      const first = ceil((log(hypot(width, height) / unit * 1.6) - zoom) / step) // the largest square that can be seen
      for (let row = 0, at = 0; row < height; row++) {
        for (let column = 0; column < width; column++, at++) {
          const right = (column + .5 - width / 2) / unit, down = (row + .5 - height / 2) / unit, x = abs(right * c - down * s), y = abs(right * s + down * c)
          let light = 0, tone = 0
          for (let level = first; ; level--) {
            const size = exp(level * step + zoom), dots = size * unit / 3 // how wide its hole is
            if (dots < 1.2) break
            const a = fract(x / size) * 3, b = fract(y / size) * 3
            if (a < 1 || a >= 2 || b < 1 || b >= 2) continue
            const edge = min(a - 1, 2 - a, b - 1, 2 - b) * dots
            light = (.2 + .1 * sin(level * 2.4 + job.time * .6) + .7 * exp(-edge / (1.2 + dots * .09))) * smooth(dots, 1.2, 5)
            tone = fract(level * .137 + 8)
            break
          }
          put(at, light, tone)
        }
        yield
      }
    },
    *Sierpinski() {
      const { width, height } = job, zoom = endless(), unit = min(width, height) / 2, c = cos(job.time * .03), s = sin(job.time * .03), step = log(2), sixth = PI / 3
      const first = ceil((log(hypot(width, height) / unit * 1.3) - zoom) / step)
      for (let row = 0, at = 0; row < height; row++) {
        for (let column = 0; column < width; column++, at++) {
          const right = (column + .5 - width / 2) / unit, down = (row + .5 - height / 2) / unit, far = sqrt(right * right + down * down)
          let angle = fract(Math.atan2(right * s + down * c, right * c - down * s) / sixth) // one of six triangles around the middle
          angle *= sixth
          let b = far * sin(angle) / sin(sixth), a = far * cos(angle) - b / 2, size = exp(first * step + zoom), light = 0, tone = 0
          a /= size
          b /= size
          for (let level = first; ; level--, size /= 2) {
            const dots = size * unit * .29 // from the middle of its hole to the edge
            if (dots < .8) break
            if (a >= .5) a -= .5
            else if (b >= .5) b -= .5
            else if (a + b > .5) {
              const edge = min(.5 - a, .5 - b, a + b - .5) * .87 * size * unit
              light = (.18 + .1 * sin(level * 2.4 + job.time * .6) + .72 * exp(-edge / (1.1 + dots * .12))) * smooth(dots, .8, 4)
              tone = fract(level * .137 + 8)
              break
            }
            a *= 2
            b *= 2
          }
          put(at, light, tone)
        }
        yield
      }
    },
    // A snowflake holds one that is smaller by the root of 3 and turned by 30 degrees, and so on.
    *'Koch snowflake'() {
      const { width, height } = job, zoom = endless(), unit = min(width, height) / 2, step = log(3) / 2, turned = job.time * .03
      const high = Math.tan(PI * 5 / 6) * .5, nx = sin(PI * 5 / 6), ny = cos(PI * 5 / 6), mx = sin(PI * 2 / 3), my = cos(PI * 2 / 3)
      /** How far a point is inside the edge of the flake with sides of 1, and less than 0 outside. */
      const inside = (x, y) => {
        x = abs(x)
        y = high - y
        let d = max(0, (x - .5) * nx + y * ny) * 2, scale = 1
        x += .5 - nx * d
        y -= ny * d
        for (let i = 0; i < 4; i++) {
          x = abs(x * 3 - 1.5) - .5
          y *= 3
          scale *= 3
          d = min(0, x * mx + y * my) * 2
          x -= mx * d
          y -= my * d
        }
        const beside = x - max(-1, min(1, x))
        return sqrt(beside * beside + y * y) / scale * (y < 0 ? 1 : -1)
      }
      const LONG = sqrt(3) // the side of a flake whose tips are 1 from the middle
      const LEAST = ceil((log(.004) - zoom) / step) - 5, flakes = Array.from({ length: ceil(log(hypot(width, height) / unit / .004) / step) + 9 }, (_, i) => {
        const level = LEAST + i, size = exp(level * step + zoom) * LONG, angle = turned + (level & 1) * PI / 6, dots = size * unit
        return { c: cos(angle) / size, s: sin(angle) / size, dots, light: .13 + .09 * sin(level * 2.4 + job.time * .6), seen: smooth(dots / LONG, 2, 9), wide: 1 + dots / LONG * .035, tone: fract(level * .137 + 8) }
      })
      const flake = (x, y, level) => {
        const { c, s, dots } = flakes[level - LEAST]
        return inside(x * c - y * s, x * s + y * c) * dots
      }
      for (let row = 0, at = 0; row < height; row++) {
        for (let column = 0; column < width; column++, at++) {
          const x = (column + .5 - width / 2) / unit, y = (row + .5 - height / 2) / unit, far = max(.004, sqrt(x * x + y * y))
          let level = ceil((log(far) - zoom) / step + 1), outer = flake(x, y, level), inner // here it is surely inside
          for (let i = 0; i < 4; i++) {
            inner = flake(x, y, level - 1)
            if (inner < 0) break
            outer = inner
            level--
          }
          const { light, wide, seen, tone } = flakes[level - LEAST]
          put(at, (light + .78 * max(exp(-abs(outer) / wide), .6 * exp(-abs(inner) / wide))) * seen, tone)
        }
        yield
      }
    },
    *'Lorenz attractor'() {
      const { width, height } = job, { deep, turn, seen } = lap(1.9), all = width * height
      if (!path) {
        path = new Float32Array(LONG_PATH * 3)
        for (let i = 0; i < LONG_PATH * 2; i++) walk()
      }
      for (let more = min(400, max(1, job.seconds * 110)) | 0; more > 0; more--) walk()
      if (glow?.length !== all) {
        glow = new Float32Array(all)
        tones = new Float32Array(all)
      }
      glow.fill(0)
      const angle = job.time * .12, c = cos(angle), s = sin(angle), share = 1 - exp(-deep * 1.6), side = turn % 2 ? -1 : 1, unit = min(width / 46, height / 52) * exp(deep)
      const across = (x, y) => width / 2 + (x * c - y * s - side * 8 * (c - s) * share) * unit, up = z => height / 2 - (z - 25) * unit
      let x = across(path[head * 3], path[head * 3 + 1]), y = up(path[head * 3 + 2])
      const fat = 1 + deep * .6
      for (let i = 1; i < LONG_PATH; i++) {
        const at = (head + i) % LONG_PATH * 3, toX = across(path[at], path[at + 1]), toY = up(path[at + 2]), far = hypot(toX - x, toY - y), age = i / LONG_PATH, strong = (.1 + .9 * age ** 3) * fat
        const pieces = max(1, ceil(far))
        for (let n = 0; n < pieces; n++) {
          const px = x + (toX - x) * n / pieces, py = y + (toY - y) * n / pieces, left = floor(px), top = floor(py), a = px - left, b = py - top
          if (left < 0 || top < 0 || left > width - 2 || top > height - 2) continue
          const spot = top * width + left, light = strong * far / pieces * .75
          glow[spot] += light * (1 - a) * (1 - b)
          glow[spot + 1] += light * a * (1 - b)
          glow[spot + width] += light * (1 - a) * b
          glow[spot + width + 1] += light * a * b
          tones[spot] = tones[spot + 1] = tones[spot + width] = tones[spot + width + 1] = age
        }
        x = toX
        y = toY
        if (i % 100 === 0) yield
      }
      for (let at = 0; at < all; at++) put(at, glow[at] ? (1 - exp(-glow[at] * 1.3)) * seen : 0, tones[at])
    },
  }
  const LONG_PATH = 3600
  let path, head = 0, glow, tones, px = 1, py = 1, pz = 20 // where the point of the attractor was, oldest at `head`
  function walk() {
    const time = .0065
    for (let i = 0; i < 2; i++) {
      const x = px + 10 * (py - px) * time / 2, y = py + (px * (28 - pz) - py) * time / 2, z = pz + (px * py - 8 / 3 * pz) * time / 2
      px = x
      py = y
      pz = z
    }
    path[head * 3] = px
    path[head * 3 + 1] = py
    path[head * 3 + 2] = pz
    head = (head + 1) % LONG_PATH
  }
  return function* paint(next, buffer) {
    job = next
    pixels = buffer
    yield* draw[job.kind]()
  }
}

/** Shows the pictures that a Worker draws, as many as were asked for, each much smaller than the window. Without a Worker it draws them here, a few milliseconds at a time. */
function newFractal(canvas, pen) {
  let worker, painting, painter, isBusy = false, spare, colors, isShown = false
  let time = Math.random() * 400, zoom = 0, due = 0, since = 0, beat = 0, drop = 0, kind, rest = 0, seen = 0, calmKey

  function show(buffer, width, height) {
    isBusy = false
    spare = buffer
    if (!isShown) return
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.putImageData(new ImageData(new Uint8ClampedArray(buffer), width, height), 0, 0)
  }
  function hire() {
    if (worker !== undefined) return
    try {
      const address = URL.createObjectURL(new Blob([`const paint = (${newFractalPainter})()
        onmessage = ({ data: { job, buffer } }) => {
          const size = job.width * job.height * 4
          if (buffer?.byteLength !== size) buffer = new ArrayBuffer(size)
          for (const row of paint(job, new Uint32Array(buffer)));
          postMessage({ buffer, width: job.width, height: job.height }, [buffer])
        }`], { type: 'text/javascript' }))
      const mine = worker = new Worker(address)
      worker.onmessage = ({ data }) => { if (worker === mine) show(data.buffer, data.width, data.height) }
      worker.onerror = () => { // not allowed here
        if (worker !== mine) return
        worker = null
        isBusy = false
        due = 0
      }
      setTimeout(() => URL.revokeObjectURL(address), 10000)
    } catch { worker = null }
  }
  function dismiss() {
    worker?.terminate()
    worker = worker === null ? null : undefined
    painting = spare = undefined
    isBusy = false
    due = 0
  }
  const sleep = () => { if (document.hidden) dismiss() } // comes back with the next picture

  /** For when there is no Worker. Returns whether the picture is done. */
  function goOnPainting(all) {
    const until = performance.now() + 4
    while (!painting.rows.next().done) if (!all && performance.now() > until) return false
    const { buffer, width, height } = painting
    painting = undefined
    show(buffer, width, height)
    return true
  }
  function paint(job) {
    isBusy = true
    hire()
    if (worker) return worker.postMessage({ job, buffer: spare }, spare ? [spare] : [])
    painter ??= newFractalPainter()
    const size = job.width * job.height * 4, buffer = spare?.byteLength === size ? spare : new ArrayBuffer(size)
    painting = { rows: painter(job, new Uint32Array(buffer)), buffer, width: job.width, height: job.height }
  }

  return {
    draw({ wide, high, seconds, step }, { fractal, cycle, cycleTime, palette, change, zoomSpeed, zoomWay, pictures, fine }, ear, isCalm) {
      if (!isShown) document.addEventListener('visibilitychange', sleep)
      isShown = true
      colors ??= newColors()
      beat = Math.max(beat, ear.beat)
      drop = Math.max(drop, ear.drop)
      time += step
      since += seconds
      zoom += step * zoomSpeed * .34 * (zoomWay === 'Out' ? -1 : 1)
      // One goes before the next comes.
      kind ??= fractal
      rest = isCalm ? 0 : rest + seconds
      const isLeaving = cycle && !isCalm ? rest > cycleTime : kind !== fractal
      seen = isCalm ? 1 : limitTo(seen + (isLeaving ? -1.1 : 1.1) * seconds)
      if (isLeaving && !seen || isCalm && kind !== fractal) {
        kind = cycle && !isCalm ? FRACTALS[(FRACTALS.indexOf(kind) + 1) % FRACTALS.length] : fractal
        rest = zoom = 0
      }
      if (!cycle && kind === fractal) rest = 0
      if (painting && !goOnPainting(isCalm)) return true
      if (!isCalm) calmKey = undefined
      const { dots, most } = FRACTAL_FINE[fine] ?? FRACTAL_FINE[1], share = Math.min(1, Math.sqrt(dots / (wide * high)))
      if ((due -= seconds) > 0 || isBusy) return true
      const key = isCalm && [kind, palette, change, wide, high, fine].join()
      if (isCalm && calmKey === key) return false
      calmKey = key
      due = Math.max(0, due + 1 / pictures)
      ear.beat = beat
      ear.drop = drop
      colors.update(ear, ear.jumps, palette, change, 1, isCalm ? 9 : since)
      const swings = zoomWay === 'In and out'
      paint({
        kind, width: Math.max(8, Math.round(wide * share)), height: Math.max(8, Math.round(high * share)), most, time, zoom: isCalm ? 1.2 : zoomWay === 'Out' ? zoom - 1e-9 : zoom,
        swings, seconds: since, fade: seen * seen * (3 - 2 * seen), numbers: colors.numbers,
      })
      since = beat = drop = 0
      if (painting) goOnPainting(isCalm)
      return true
    },
    rest() {
      if (!isShown) return
      isShown = false
      document.removeEventListener('visibilitychange', sleep)
      dismiss()
      kind = calmKey = undefined
      seen = rest = zoom = 0
      colors = undefined
    },
  }
}

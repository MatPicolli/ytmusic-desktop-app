// What moves behind the whole window: clouds of color, rain on a pane of glass, rings on a river, snow, and what is in
// sky.js: the night sky and fractals. Where nothing is drawn the canvas stays empty, so that the window's own background, whatever the style, shows through.

// All of these are saved by their place, so new ones go to the end.
const SCENES = ['Off', 'Fluid', 'Rain on glass', 'River ripples', 'Snow', 'Night sky', 'Fractal']
const WEATHERS = ['Calm rain', 'Storm', 'Thunderstorm', 'Random'], SNOWS = ['Light flurries', 'Snowfall', 'Blizzard', 'Random']
const FEW_COLORS = ['Natural', 'Highlight color', 'Cover of the song', 'My color']
const ANGLES = ['By the weather', 'Slanted', 'Each its own way', 'Moved by the music', 'In the wind'] // the words of DROP_FALLS
// What can set off lightning, each worth its bit in trayFlashBy.
const SPARKS = { itself: ['By itself', 1], bass: ['Bass', 2], loud: ['Loud parts', 4], treble: ['Treble', 8], sudden: ['Sudden beats', 16], peak: ['Peaks', 32] }

let rainNow = 0
/** How hard it rains on screen now, from 0 to 1, for the sound of it. */
const rainLevel = () => rainNow

/** Returns what draws one picture on the canvas, which the page stretches over the window. */
function newScene(canvas) {
  const pen = canvas.getContext('2d'), { exp, sin, cos, hypot, min, max, round, floor, random: chance } = Math
  const between = (low, high) => low + chance() * (high - low), part = value => max(0, min(1, value))
  const blend = (from, to, share) => from.map((value, n) => value + (to[n] - value) * share)
  const css = (color, alpha = 1) => `rgb(${color.map(round).join(' ')} / ${alpha})`
  const number = ([red, green, blue], alpha) => (part(alpha) * 255 << 24 | blue << 16 | green << 8 | red) >>> 0 // as a pixel of an ImageData
  /** How much of the way to go in this picture, so that things settle equally fast at any number of pictures a second. */
  const toward = rate => 1 - exp(-rate * seconds)

  let seconds = 0, time = between(0, 900), pace = 1, shown = 'Off', fade = 0, strength = -1
  let wide = 0, high = 0, scale = 1, image, pixels, slopes, key, tones, nightSky, fractal
  const ear = newSceneEar()
  // How far the window was pulled to the right and down lately, and whether the song has just changed. What is felt follows
  // that a little later, so nothing ever jumps.
  const pushed = [0, 0, 0], felt = [0, 0, 0]

  /** `water` is the color of the drops, if they have one. */
  function learnColors({ back, ink, accent }, dark, water) {
    const now = `${back}|${ink}|${accent}|${dark}|${water}`
    if (now === key) return
    key = now
    back = readColor(back); ink = readColor(ink); accent = readColor(accent)
    const tint = tintColor
    tones = {
      deep: dark ? .42 : .34, thick: dark ? .8 : 1, // bright text suffers sooner
      clouds: dark ? [tint(accent, 0, .5), tint(accent, -42, .46), tint(accent, 12, .68)] : [tint(accent, 0, .64), tint(accent, -42, .7), tint(accent, 26, .66)],
      mark: blend(ink, accent, .3), // stands out from the background
      lit: dark ? blend([255, 255, 255], accent, .15) : [255, 255, 255],
      crest: dark ? blend([255, 255, 255], accent, .35) : blend([255, 255, 255], tint(accent, 0, .6), .6),
      shade: dark ? blend(back, [0, 0, 0], .7) : blend(ink, accent, .3),
      spark: dark ? blend([255, 255, 255], accent, .25) : tint(accent, 0, .5),
      snow: dark ? [255, 255, 255] : blend([104, 128, 170], accent, .12), // white can't be seen on white
    }
    if (water) Object.assign(tones, { mark: water, lit: blend([255, 255, 255], water, dark ? .5 : .35), shade: dark ? blend(back, water, .45) : blend(water, [0, 0, 0], .25) })
    drops.clear()
    mist = undefined
    waterShades = undefined
  }

  /** As many pixels as the picture needs: the page smooths the coarse ones. */
  function resize(size) {
    const w = max(2, round(wide * size)), h = max(2, round(high * size))
    if (canvas.width === w && canvas.height === h && image?.width === w && image.height === h) return
    canvas.width = w
    canvas.height = h
    image = pen.createImageData(w, h)
    pixels = new Uint32Array(image.data.buffer)
    slopes = new Float32Array(w * h)
  }

  // ---- Fluid: a few waves that bend each other, which folds the color like silk.

  const SINES = Float32Array.from({ length: 4096 }, (_, i) => sin(i / 2048 * Math.PI))
  const wave = at => SINES[at * 651.9 & 4095]
  const seed = Array.from({ length: 8 }, () => between(0, 6.28))

  function drawFluid() {
    resize(1 / max(5, Math.sqrt(wide * high / 12000)))
    const { width, height } = image, [one, two, three] = tones.clouds, t = time * .16, size = 1 / 210 / width * wide
    const [right, down, stir] = felt, swirl = stir * .9
    let i = 0
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        let x = (column - width / 2) * size, y = (row - height / 2) * size
        if (swirl > .002) { // the middle turns further than the edges
          const turn = swirl / (1 + (x * x + y * y) * 1.6), c = cos(turn), s = sin(turn), before = x
          x = x * c - y * s
          y = before * s + y * c
        }
        const deep = .6 + .4 * wave(x * 1.3 - y * 1.1 + seed[0]) // parts of it hang behind further than others
        x += right * .0035 * deep
        y += down * .0035 * deep
        const bentX = x + .42 * wave(y * 1.7 + t * .9 + seed[1]) + .2 * wave(y * 3.1 - x * 1.9 - t * .7 + seed[2])
        const bentY = y + .42 * wave(x * 1.5 - t * .8 + seed[3]) + .2 * wave(x * 2.9 + y * 1.3 + t * .6 + seed[4])
        const fold = bentX * 1.9 + bentY * 1.3 + .7 * wave(bentY * 2.3 - bentX * .9 + t + seed[5])
        const dense = .5 + .5 * wave(fold + t * .5), other = .5 + .5 * wave(bentY * 2.2 - bentX * 1.4 - t * .6 + seed[6])
        const sheen = max(0, wave(fold * 1.5 - bentY * .8 - t * .4 + seed[7])) ** 6 * .55
        const mixed = other * (1 - sheen)
        const first = 1 - mixed - sheen, alpha = (.07 + .5 * dense * dense + .14 * sheen) * tones.thick
        pixels[i++] = alpha * 255 << 24 | one[2] * first + two[2] * mixed + three[2] * sheen << 16 | one[1] * first + two[1] * mixed + three[1] * sheen << 8 | one[0] * first + two[0] * mixed + three[0] * sheen
      }
    }
    pen.putImageData(image, 0, 0)
  }

  // ---- River ripples: rings that run outward, each with a few crests behind the first.

  const LIFE = 11, FLOW = 58 // seconds, and pixels a second
  let rings = [], waterShades, nextRing = 0, nextEdge = 0, speedBefore = 0
  function addRing(x, y, power, age = 0, from = 0) {
    rings.push({ x, y, power, age, from })
    if (rings.length > 14) rings.shift() // the oldest one has nearly faded
  }
  /** A drop that falls in, and the smaller one that it throws up. */
  function splash(x, y, power, age = 0) {
    addRing(x, y, power, age)
    addRing(x, y, power * .55, age - 1.3)
  }

  function startRipples() {
    rings = []
    for (let i = 0; i < 4; i++) splash(between(0, wide), between(0, high), between(.6, 1), i * 2.3 + 1)
    nextRing = 1
  }
  function moveRipples(step, { moved }) {
    for (const ring of rings) ring.age += step * (1 + felt[2] * .5)
    rings = rings.filter(ring => ring.age < LIFE)
    if ((nextRing -= step) < 0) {
      nextRing = between(1.8, 4.2)
      splash(between(-.05, 1.05) * wide, between(0, 1) * high, between(.5, 1))
    }
    // Water that is carried along spills over at the edge behind, and at the one in front when it is stopped.
    const pace = hypot(moved.x, moved.y) / seconds, fast = pace > 500, stopped = speedBefore > 350 && pace < speedBefore * .3
    nextEdge -= seconds
    if ((fast || stopped) && nextEdge < 0) {
      nextEdge = .45
      const [right, down] = felt, length = hypot(right, down) || 1, side = stopped ? 1 : -1, far = 260 // from far away, a ring looks like a front
      const [x, y] = [right / length * side, down / length * side], reach = min(Math.abs(wide / 2 / (x || .001)), Math.abs(high / 2 / (y || .001)))
      addRing(wide / 2 + x * (reach + far), high / 2 + y * (reach + far), .75, 0, far - 20)
    }
    speedBefore += (pace - speedBefore) * toward(14)
  }
  function drawRipples() {
    resize(1 / max(3.5, Math.sqrt(wide * high / 24000)))
    const { width, height } = image, cell = wide / width
    waterShades ??= Uint32Array.from({ length: 512 }, (_, i) => {
      const slope = (i - 256) / 256, steep = Math.abs(slope)
      return slope > 0 ? number(tones.crest, steep * .55 + steep ** 4 * .45) : number(tones.shade, steep * tones.deep)
    })
    // Nothing is quite round or still in a river.
    const t = time * .5, rows = Float32Array.from({ length: height }, (_, row) => 3 * sin(row * cell * .013 + t) + 1.2 * sin(row * cell * .041 - t * .7))
    const columns = Float32Array.from({ length: width }, (_, column) => 3 * sin(column * cell * .015 - t * .8) + 1.2 * sin(column * cell * .037 + t * .6))
    for (let row = 0, i = 0; row < height; row++) {
      for (let column = 0; column < width; column++, i++) slopes[i] = .05 * wave((column + rows[row]) * cell * .011 + row * cell * .034 + t) * wave(column * cell * .021 - row * cell * .013 - t * .8)
    }
    for (const { x, y, power, age, from } of rings) {
      if (age <= 0) continue // still to come
      const front = from + 4 + age * FLOW, length = 17 + age * 1.5 // the waves get longer on their way
      const inner = max(0, front - length * 4.2), outer = front + length, strong = power * 1.5 * min(1, age * 2) * (1 - age / LIFE) ** 1.2
      for (let row = max(0, floor((y - outer) / cell)); row < min(height, (y + outer) / cell + 1); row++) {
        const down = row * cell - y, reach = Math.sqrt(max(0, outer * outer - down * down)), hole = Math.sqrt(max(0, inner * inner - down * down))
        const shore = (from, to) => { // the part of the ring on one side
          for (let column = max(0, floor(from / cell)); column < min(width, to / cell + 1); column++) {
            const across = column * cell + rows[row] - x, along = down + columns[column], far = Math.sqrt(across * across + along * along)
            const behind = (far - front) / length // 1 in front of the first crest, -4.2 behind the last one
            if (behind > 1 || behind < -4.2) continue
            const swell = behind > 0 ? 1 - behind : 1 + behind / 4.2
            slopes[row * width + column] += wave(behind * 4.6) * swell * swell * strong * (across * -.5 + along * -.86) / (far + 4)
          }
        }
        if (hole > cell * 2) {
          shore(x - reach, x - hole - cell)
          shore(x + hole, x + reach)
        } else shore(x - reach, x + reach)
      }
    }
    for (let i = 0; i < pixels.length; i++) pixels[i] = waterShades[max(0, min(511, slopes[i] * 256 + 256 | 0))]
    pen.putImageData(image, 0, 0)
  }

  // ---- Rain on glass. Small beads sit still and grow by what hits them, until they are heavy enough to run down.
  // Hundreds of small things are slow on a canvas without the graphics card, so most are written into the pixels here. Where
  // two meet, the one that covers more wins, which looks the same for water and needs no blending.

  // How many streaks fall and how slanted, how many beads there are and how fast they run, and how many distant glows and bolts come in a minute.
  const skies = {
    'Calm rain': { rain: 26, slant: .04, wet: 170, run: .22, glow: 0, bolt: 0 },
    Storm: { rain: 80, slant: .3, wet: 260, run: .6, glow: 4, bolt: 0 },
    Thunderstorm: { rain: 125, slant: .2, wet: 320, run: 1, glow: 3, bolt: 4 },
  }
  const PATCH = 8 // pixels
  const streaks = Array.from({ length: 200 }, () => ({ x: chance(), y: chance(), fast: between(.8, 1.2), off: between(-1, 1) }))
  const drops = new Map(), TILE = 160
  let sky, goal, nextSky = 0, beads = [], runners = [], tile, mist, flash, rest = 3, tide = 1, fat = 1

  // ---- The air, for rain and snow: how far what falls goes aside for each pixel down. More than 0 is to the left.
  const air = { angle: '', lean: 0, blow: 0, slant: 0, spread: 0, swing: 0, speed: 0, side: 1, time: between(0, 500) }
  function moveAir({ angle, slant, spread, wind }) {
    Object.assign(air, { angle, slant: slant * -Math.PI / 180, spread: spread * Math.PI / 180, blow: felt[0] * .006 + felt[2] * .16 }) // blow: the window moves, or another song starts
    air.time += seconds * min(1, pace)
    if (angle === 'Moved by the music') { // a swing that each beat pushes to the other side
      if (ear.beat) {
        air.speed += air.side * (2.2 + ear.beat * 2.6)
        air.side *= -1
      }
      air.speed -= (9 * air.swing + 2.2 * air.speed) * seconds
      air.lean = air.swing = max(-1.3, min(1.3, air.swing + air.speed * seconds))
    } else if (angle === 'In the wind') {
      const t = air.time, gust = max(0, sin(t * .53 + 1) * sin(t * .31)) ** 2 * 1.4
      air.lean = -wind * 1.5 * (.45 + .3 * sin(t * .21) + .18 * sin(t * .67 + 2) + gust)
    } else air.lean = angle === 'Slanted' ? Math.tan(air.slant) : angle === 'Each its own way' ? 0 : sky.slant
  }
  /** The same for one drop or flake. `off` is its own number from -1 to 1, and `band` the part of the sound that it follows. */
  function leanOf(off, band) {
    const { angle } = air
    const lean = angle === 'Slanted' ? Math.tan(air.slant + off * air.spread) : angle === 'Each its own way' ? Math.tan(off * .7)
      : angle === 'Moved by the music' ? air.lean + off * ear.jumps[band % BANDS] * .7 : angle === 'In the wind' ? air.lean * (1 + off * .12) : air.lean
    return max(-3, min(3, lean + air.blow))
  }

  /** A picture of a drop that is `size` pixels from its middle to its edge: dark where it bends the light away, bright at the bottom and where a lamp is mirrored. */
  function drop(size, shape) {
    size = max(1, round(size * 2) / 2)
    const name = size * 8 + shape, known = drops.get(name)
    if (known) return known
    const half = Math.ceil(size * 1.7) + 1, sheet = new OffscreenCanvas(half * 2, half * 2), brush = sheet.getContext('2d'), picture = brush.createImageData(half * 2, half * 2)
    for (let i = 0; i < picture.data.length; i += 4) {
      let x = (i / 4 % (half * 2) - half + .5) / size, y = (floor(i / 8 / half) - half + .5) / size
      if (shape === 3) { // one that runs: narrow at the top
        if (y < 0) { x *= 1 - y * .35; y *= .66 }
      } else {
        const angle = Math.atan2(y, x), bulge = 1 + .07 * sin(angle * 2 + shape * 2) + .05 * sin(angle * 3 + shape * 4)
        x /= bulge
        y /= bulge
      }
      const far = hypot(x, y), rim = part((far - .35) / .65) ** 2, tiny = part((4 - size) / 3)
      const dark = part(rim * (.62 - y * .38) * .75 + .1 + tiny * .16)
      const light = part(part((far - .3) * 2) * part(y * 1.3 - .1) * part((1.02 - far) * 5) * .75 + 1.1 * exp(-((x + .36) ** 2 + (y + .42) ** 2) * 16))
      const cover = part((1 - far) * size + .5), alpha = light + dark * (1 - light)
      blend(tones.shade, tones.lit, light / alpha).forEach((value, n) => picture.data[i + n] = value)
      picture.data[i + 3] = alpha * cover * 255
    }
    brush.putImageData(picture, 0, 0)
    const made = { side: half * 2, dots: new Uint32Array(picture.data.buffer), sheet: shape === 3 && sheet.transferToImageBitmap() }
    drops.set(name, made)
    return made
  }

  const stronger = (at, dot) => { if (dot >>> 24 > pixels[at] >>> 24) pixels[at] = dot }
  function putBead({ x, y, size, shape, grown }) {
    const { side, dots } = drop(size * (.4 + grown * .6) * scale * fat, shape), sway = size * -.022, { width, height } = image
    const left = round((x + felt[0] * sway) * scale - side / 2), top = round((y + felt[1] * sway) * scale - side / 2)
    for (let row = max(0, -top); row < min(side, height - top); row++) {
      for (let column = max(0, -left); column < min(side, width - left); column++) stronger((top + row) * width + left + column, dots[row * side + column])
    }
  }
  /** Goes over the pixels of a thick line with round ends, with how much of each it covers. */
  function stroke(x, y, toX, toY, size, touch) {
    const { width, height } = image, reach = size * scale, across = (toX - x) * scale, down = (toY - y) * scale, square = across * across + down * down || 1
    x *= scale
    y *= scale
    const left = max(0, floor(min(x, x + across) - reach)), right = min(width, max(x, x + across) + reach + 1)
    for (let row = max(0, floor(min(y, y + down) - reach)); row < min(height, max(y, y + down) + reach + 1); row++) {
      for (let column = left; column < right; column++) {
        const dx = column + .5 - x, dy = row + .5 - y, share = max(0, min(1, (dx * across + dy * down) / square)), farX = dx - across * share, farY = dy - down * share
        const cover = reach + .5 - Math.sqrt(farX * farX + farY * farY)
        if (cover > 0) touch(row * width + column, min(1, cover))
      }
    }
  }
  const wipe = at => mist[at] = 0

  /** The fine condensation that covers the glass, and comes back bit by bit where a drop has wiped it off. */
  function fogUp() {
    if (mist?.length === pixels.length && mist.width === image.width) return
    const side = round(TILE * scale), brush = new OffscreenCanvas(side, side).getContext('2d')
    for (let i = 0; i < 620; i++) {
      brush.fillStyle = css(chance() < .5 ? tones.lit : tones.shade, between(.08, .28))
      brush.beginPath()
      brush.arc(between(1, TILE - 2) * scale, between(1, TILE - 2) * scale, (.35 + chance() ** 3 * .75) * scale, 0, 7)
      brush.fill()
    }
    tile = new Uint32Array(brush.getImageData(0, 0, side, side).data.buffer)
    tile.side = side
    mist = new Uint32Array(pixels.length)
    mist.width = image.width
    fogPatch(0, 0, mist.length, mist.length)
  }
  function fogPatch(x, y, across, down) {
    const { width, height } = image, { side } = tile
    for (let row = y; row < min(height, y + down); row++) for (let column = x; column < min(width, x + across); column++) mist[row * width + column] = tile[row % side * side + column % side]
  }

  const volume = (one, two) => Math.cbrt(one ** 3 + two ** 3)
  function addBead(x, y, size) {
    const hit = beads.find(bead => (bead.x - x) ** 2 + (bead.y - y) ** 2 < (bead.size + size) ** 2)
    if (hit) hit.size = volume(hit.size, size)
    else beads.push({ x, y, size, grown: 0, shape: floor(chance() * 3) })
  }
  function startRunner(bead) {
    beads.splice(beads.indexOf(bead), 1)
    runners.push({ x: bead.x, y: bead.y, size: max(2.8, bead.size), speed: 0, held: 0, goes: 1, bends: between(0, 6), path: [bead.x, bead.y], left: 1, next: between(8, 30) })
  }
  const beadSize = () => 1 + chance() ** 3.5 * 3.5

  function startRain(options, still) {
    goal = skies[options.weather] ?? skies['Calm rain']
    sky = { ...goal }
    moveAir(options)
    beads = []
    runners = []
    flash = undefined
    for (let i = room() * sky.wet; i > 0; i--) addBead(chance() * wide, chance() * high, beadSize())
    for (const bead of beads) bead.grown = 1
    if (still) for (let i = 0; i < 90; i++) moveRain(.05)
  }
  /** How much glass there is, compared with the big window. */
  const room = () => wide * high / 270000

  function moveRain(step) {
    const [right, down] = felt, gust = 1 + felt[2] * 2
    for (let i = 0; i < streaks.length; i++) {
      const streak = streaks[i], fall = step * streak.fast * 620
      streak.y += fall / high
      streak.x -= leanOf(streak.off, i) * fall / (wide + 60)
      streak.x -= floor(streak.x)
      if (streak.y > 1) Object.assign(streak, { x: chance(), y: -.06 - chance() * .1, fast: between(.8, 1.2) })
    }
    for (let count = pixels.length / PATCH ** 2 / 45 * step + chance(); count >= 1; count--) fogPatch(floor(chance() * image.width), floor(chance() * image.height), PATCH, PATCH) // all of it in about a minute
    const wet = sky.wet * room() * (.35 + .65 * tide)
    if (beads.length < wet && chance() < step * wet * .04) addBead(chance() * wide, chance() * high, beadSize())
    if (beads.length && chance() < step * sky.rain * tide * room() / 14) beads[floor(chance() * beads.length)].size += .25
    for (const bead of beads) {
      bead.grown = min(1, bead.grown + step * 5)
      if (bead.size < 1.6) bead.size -= step * .025 // the smallest ones dry up
    }
    beads = beads.filter(bead => bead.size > .6)
    const heavy = beads.find(bead => bead.size > 4.6) ?? (chance() < step * sky.run * tide * room() * gust ? beads.filter(bead => bead.size > 1.8 && bead.y < high * .6)[0] : undefined)
    if (heavy && runners.length < 26) startRunner(heavy)

    for (const drop of runners) {
      if (drop.y > high + 30 || drop.size < 1.6) { // it has left the glass, or used itself up
        drop.left -= step / 6
        continue
      }
      // Water sticks, lets go and sticks again.
      if ((drop.held -= step) < -drop.goes) Object.assign(drop, { held: between(.1, .9), goes: between(1, 4) })
      const wanted = drop.held > 0 ? 5 : (8 + drop.size ** 2 * 2.6) * (.7 + sky.run * .6)
      drop.speed += (wanted - drop.speed) * (1 - exp(-step * 3))
      const fall = step * max(drop.speed * .2, drop.speed * gust - down * 1.6), aside = step * (wave(drop.y * .035 + drop.bends) * drop.speed * .16 - right * .8 - air.lean * drop.speed * .25), { x, y, path } = drop
      drop.x += aside
      drop.y += fall
      const at = path.length - 2
      if (hypot(drop.x - path[at], drop.y - path[at + 1]) > 5) path.push(drop.x, drop.y)
      if (path.length > 90) path.splice(0, 2)
      stroke(x, y, drop.x, drop.y, drop.size * .85 * fat, wipe)
      const before = beads.length
      beads = beads.filter(bead => {
        if ((bead.x - drop.x) ** 2 + (bead.y - drop.y) ** 2 > (bead.size + drop.size * .85) ** 2) return true
        drop.size = min(6, volume(drop.size, bead.size))
      })
      if (beads.length < before) drop.held = min(drop.held, 0)
      if ((drop.next -= fall) < 0) { // what it leaves behind
        drop.next = between(7, 34)
        const size = between(.7, 1.5)
        beads.push({ x: drop.x + between(-.6, .6), y: drop.y - drop.size * 2 - 2, size, grown: .3, shape: 0 })
        drop.size = Math.cbrt(max(1, drop.size ** 3 - size ** 3 * 1.6))
      }
    }
    runners = runners.filter(drop => drop.left > 0)
  }

  /** From cloud to ground in ever smaller jumps to the side, with branches that end in the air. */
  function newBolt() {
    const trunk = new Path2D(), twigs = new Path2D(), x = between(.2, .8) * wide, toX = max(.15, min(.85, x / wide + between(-.35, .35))) * wide
    const crack = (path, x, y, toX, toY, depth) => {
      if (!depth) return path.lineTo(toX, toY)
      const long = hypot(toX - x, toY - y), off = between(-.17, .17) * long, middleX = (x + toX) / 2 + off * (toY - y) / long, middleY = (y + toY) / 2 - off * (toX - x) / long
      crack(path, x, y, middleX, middleY, depth - 1)
      if (depth > 1 && chance() < (path === trunk ? .42 : .2)) {
        const turn = between(.35, .8) * (chance() < .5 ? -1 : 1), reach = between(.5, .95) * (toY - y)
        twigs.moveTo(middleX, middleY)
        crack(twigs, middleX, middleY, middleX + sin(turn) * reach, middleY + cos(turn) * reach, depth - 1)
      }
      crack(path, middleX, middleY, toX, toY, depth - 1)
    }
    trunk.moveTo(x, -10)
    crack(trunk, x, -10, toX, high * between(.6, 1.02), 6)
    return { trunk, twigs, x: (x + toX) / 2 }
  }
  /** One flash at a time, and not at once another one, however the music goes. */
  function strike(isBolt, rate, tell) {
    const bolt = isBolt ? newBolt() : undefined
    flash = { age: 0, bolt, x: bolt?.x ?? between(0, 1) * wide, y: bolt ? high * .25 : between(-.05, .3) * high }
    rest = max(1.8, between(5, 10) / rate)
    tell?.('lightning', bolt ? between(.65, 1) : between(.2, .5))
  }
  /** Whether the music sets off lightning now. `sparks` holds from 0 to 1 how easily each kind does. */
  function isHit({ bass, loud, treble, sudden, peak }) {
    if (!ear.heard) return false
    const over = (value, usual, least, more, easy) => value > least * (1.5 - easy) && value > usual + more * (2.1 - 2 * easy)
    return bass && over(ear.low, ear.usualLow, .6, .09, bass) || treble && over(ear.high, ear.usualHigh, .06, (.004 + .05 * ear.usualHigh) / treble, treble)
      || sudden && over(ear.sudden, ear.usualSudden, .07, .05, sudden) || loud && ear.part > .2 && ear.part > ear.song * (1.01 + .05 * (1 - loud)) // the levels are in decibels: a chorus is only a few percent over the rest
      || peak && ear.loud > .25 && ear.loud > ear.peak * (1.02 - .16 * peak)
  }
  function moveSky(all, weather) {
    if (weather !== 'Random') goal = all[weather] ?? Object.values(all)[0]
    else if ((nextSky -= seconds) < 0) {
      nextSky = between(25, 60)
      const others = Object.values(all).filter(other => other !== goal)
      goal = others[floor(chance() * others.length)]
    }
    for (const name in sky) sky[name] += (goal[name] - sky[name]) * toward(.35)
  }
  function moveFlashes({ flashes, flashRate, sparks, tell }) {
    rest -= seconds
    if (flash && (flash.age += seconds) > 1.6 || !flashes) flash = undefined
    if (!flashes || rest > 0 || pace < .5) return
    const all = sky.glow + sky.bolt
    if (all > 2 && isHit(sparks) || sparks.itself && chance() < seconds * all * flashRate * tide / 60) strike(chance() * all < sky.bolt, flashRate, tell)
  }

  let halo
  function drawFlash() {
    const { age, bolt, x, y } = flash, rise = min(1, age / (bolt ? .05 : .22)), glow = rise * exp(-age * (bolt ? 4.5 : 3.2))
    if (!halo || halo.key !== key) { // a soft round light, small, because it is drawn much larger
      halo = new OffscreenCanvas(48, 48)
      halo.key = key
      const brush = halo.getContext('2d'), fill = brush.createRadialGradient(24, 24, 0, 24, 24, 24)
      for (let i = 0; i <= 8; i++) fill.addColorStop(i / 8, css(tones.spark, cos(i / 16 * Math.PI) ** 2))
      brush.fillStyle = fill
      brush.fillRect(0, 0, 48, 48)
    }
    pen.globalAlpha = glow * .07
    pen.fillStyle = css(tones.spark)
    pen.fillRect(0, 0, wide, high)
    pen.globalAlpha = glow * .3
    const reach = max(wide, 320) * (bolt ? .75 : .65)
    pen.drawImage(halo, x - reach, y - reach * .8, reach * 2, reach * 1.6)
    if (!bolt) return
    const bright = rise * exp(-age * 7)
    pen.strokeStyle = css(tones.spark)
    pen.lineJoin = 'round'
    for (const [line, width, alpha] of [[bolt.trunk, 9, .08], [bolt.trunk, 4, .2], [bolt.trunk, 1.4, .85], [bolt.twigs, 3, .1], [bolt.twigs, .8, .5]]) {
      pen.globalAlpha = bright * alpha
      pen.lineWidth = width
      pen.stroke(line)
    }
  }

  function drawRain() {
    const { width, height } = image, mark = number(tones.mark, 0)
    pixels.set(mist)
    // The rain behind the glass, in three distances, each streak fading to its tail. It stops when the music does.
    const falling = part((pace - .2) / .8), count = falling && min(streaks.length, sky.rain * tide * room() ** .7)
    rainNow = falling * part(sky.rain * tide / 125)
    for (let i = 0; i < count; i++) {
      const { x, y, off } = streaks[i], layer = i % 3, slant = leanOf(off, i), slope = Math.sqrt(1 + slant * slant), long = (13 + layer * 9) * scale / slope, top = y * (high + 60) * scale
      const left = (x * (wide + 60) - 30) * scale, thick = (fat > 1 ? 1 + (fat - 1) * (1 + layer * .5) * scale : fat) * slope, span = max(thick, Math.abs(slant)) // without gaps, also when it is thin and nearly lies down
      const strong = falling * (50 + layer * 22) * thick / span
      for (let step = max(0, Math.ceil(top - height + 1)); step < min(long, top); step++) {
        const from = left + slant * step, to = from + span, alpha = strong * (1 - step / long), row = floor(top - step) * width
        for (let column = max(0, floor(from)); column < min(width, to); column++) stronger(row + column, mark | alpha * (min(to, column + 1) - max(from, column)) << 24)
      }
    }
    for (const { path, x, y, size, left } of runners) { // the wet path behind each, narrower and fainter to the top
      const length = path.length / 2
      for (let i = 0; i < length; i++) {
        const share = (i + 1) / length, alpha = share * left * 50
        stroke(path[i * 2], path[i * 2 + 1], path[i * 2 + 2] ?? x, path[i * 2 + 3] ?? y, size * .66 * fat * share ** .5, (at, cover) => stronger(at, mark | alpha * cover << 24))
      }
    }
    beads.forEach(putBead)
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.globalAlpha = 1
    pen.putImageData(image, 0, 0)

    for (const { x, y, size, path } of runners) {
      if (size < 1.6) continue
      const { sheet, side } = drop(size * scale * fat, 3), back = max(0, path.length - 8), turn = Math.atan2(path[back] - x - felt[0] * .2, max(3, y - path[back + 1])) * .8
      pen.setTransform(cos(turn), sin(turn), -sin(turn), cos(turn), x * scale, y * scale)
      pen.drawImage(sheet, -side / 2, -side / 2)
    }
    if (!flash) return
    pen.setTransform(scale, 0, 0, scale, 0, 0)
    pen.globalCompositeOperation = 'destination-over' // behind the drops
    drawFlash()
    pen.globalCompositeOperation = 'source-over'
  }

  // ---- Snow: made like the rain behind the glass, with flakes that are slower, hang in the air and are carried along.

  // How many flakes there are, how fast they fall and how slanted, and how much they swirl.
  const snows = {
    'Light flurries': { flakes: 70, fall: .8, slant: .06, wild: .5 },
    Snowfall: { flakes: 190, fall: 1.05, slant: .12, wild: .6 },
    Blizzard: { flakes: 430, fall: 3.3, slant: 1, wild: 1.5 },
  }
  let flakes = []
  function startSnow(options) {
    goal = snows[options.snow] ?? snows['Light flurries']
    sky = { ...goal }
    flash = undefined
    moveAir(options)
  }
  const newFlake = () => ({ x: chance(), y: chance(), deep: chance(), big: between(.72, 1.28), fast: between(.8, 1.2), off: between(-1, 1), turn: between(0, 6.28), color: chance(), goX: 0, goY: 0 })
  function drawSnow(step, { flakeSize, flakeAlpha, layers, snowColors }, still) {
    const { width, height } = image, [right, down] = felt, t = air.time, count = min(900, sky.flakes * tide * room() ** .75), spanX = wide + 60, spanY = high + 60
    const shades = (snowColors ?? [tones.snow]).map(packColor)
    while (flakes.length < count) flakes.push(newFlake())
    pixels.fill(0)
    for (let i = 0; i < count; i++) {
      const flake = flakes[i], near = layers > 1 ? floor(flake.deep ** 1.5 * layers) / (layers - 1) : .6 // the far ones are more
      const size = (.85 + near * 2.1) * flakeSize * flake.big, fall = (20 + near * 52) * sky.fall * flake.fast
      if (!still) {
        // What hangs in the air stays behind when the window is pulled away, the near ones most, and then the air carries it along again.
        const drag = (2.2 + near * 3.6) * flake.fast
        flake.goX = -leanOf(flake.off, i) * fall + sin(t * (.9 + flake.big) + flake.turn) * sky.wild * (7 + near * 11)
        flake.goY = fall * (1 + .25 * sin(t * 1.7 + flake.turn * 2) * min(1, sky.wild))
        flake.x += (flake.goX * step - right * drag * seconds) / spanX
        flake.y += (flake.goY * step - down * drag * seconds) / spanY
        flake.x -= floor(flake.x)
        if (flake.y > 1 || flake.y < 0) {
          flake.y -= floor(flake.y)
          flake.x = chance()
        }
      }
      const blurred = .012 * scale * min(1, pace), isLast = min(1, count - i) // the last one comes and goes softly when there are fewer
      putSpot(pixels, width, height, (flake.x * spanX - 30) * scale, (flake.y * spanY - 30) * scale, max(1.2, size * 1.45 * scale), shades[floor(flake.color * shades.length)], 255 * flakeAlpha * (.4 + .6 * near) * isLast, (flake.goX - right * 3) * -blurred, (flake.goY - down * 3) * -blurred)
    }
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.globalAlpha = 1
    pen.putImageData(image, 0, 0)
  }

  /** As many pixels as the screen has, up to what can be drawn quickly. */
  function resizeFine() {
    scale = min(window.devicePixelRatio || 1, Math.sqrt(650000 / (wide * high)))
    resize(scale)
  }
  function clear() {
    shown = 'Off'
    fade = 0
    canvas.width = canvas.height = 1 // empty, and without the memory
    image = pixels = slopes = mist = undefined
    leave()
  }
  /** Lets go of what only the last effect needed. */
  function leave() {
    rainNow = 0
    sky = flash = undefined
    beads = []
    runners = []
    flakes = []
    nightSky?.rest()
    fractal?.rest()
  }

  let stillOf, own
  function draw(options) {
    const { effect = 'Off', intensity = .5, speed = 1, colors, dark, playing = true, sound, moved = { x: 0, y: 0 }, calm, force = 1 } = options
    seconds = max(.001, min(.1, options.seconds || 0))
    const sizeBefore = `${wide},${high}`
    wide = canvas.clientWidth
    high = canvas.clientHeight
    if (!wide || !high) return effect !== 'Off' && !calm

    // One goes before the other comes, and until then moves as it did.
    const isOther = effect !== shown
    if (!isOther || !own) own = options
    let begins = sizeBefore !== `${wide},${high}` || calm && stillOf !== options.still
    fade = part(fade + (isOther ? -3 : 1.3) * seconds)
    if (isOther && (!fade || calm)) {
      leave()
      own = options
      shown = effect
      fade = 0
      begins = true
    }
    if (calm) fade = 1
    if (shown === 'Off') {
      clear()
      return false
    }
    if (colors) learnColors(colors, dark, shown === 'Rain on glass' ? own.rainColor : undefined)
    const wanted = (fade * fade * (3 - 2 * fade) * part(.1 + intensity * .9)).toFixed(3)
    if (wanted !== strength) canvas.style.opacity = strength = wanted

    pace += ((playing ? 1 : .12) - pace) * toward(1.6)
    for (let n = 0; n < 3; n++) {
      const pulled = calm || n === 2 ? 0 : n ? moved.y : moved.x
      pushed[n] = max(-70, min(70, (pushed[n] + pulled * .6) * (1 - toward(n === 2 ? 1.3 : 3.2))))
      felt[n] = calm ? 0 : felt[n] + (pushed[n] - felt[n]) * toward(n === 2 ? 4 : 11)
    }
    tide = calm ? 1 : begins && isOther ? force : tide + (force - tide) * toward(.6)
    if (own.hears) ear.hear(sound, seconds)
    const step = calm ? 0 : seconds * speed * pace
    time += step * (shown === 'Fluid' ? 1 + felt[2] * 6 : 1)
    stillOf = calm ? options.still : undefined

    if (shown === 'Fluid') drawFluid()
    if (shown === 'River ripples') {
      if (begins) startRipples()
      if (!calm) moveRipples(step, { moved })
      drawRipples()
    }
    if (shown === 'Rain on glass') {
      resizeFine()
      fogUp()
      fat = own.thick ?? 1
      if (begins || !sky) startRain(own, calm)
      if (!calm) {
        moveSky(skies, own.weather)
        moveAir(own)
        moveFlashes(own)
        moveRain(step)
      }
      drawRain()
    }
    if (shown === 'Snow') {
      resizeFine()
      if (begins || !sky) startSnow(own)
      if (!calm) {
        moveSky(snows, own.snow)
        moveAir(own)
      }
      drawSnow(step, own, calm)
    }
    if (shown === 'Night sky') {
      resizeFine()
      nightSky ??= newNightSky()
      nightSky.draw(seen(step), own.night, calm)
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.globalAlpha = 1
      pen.putImageData(image, 0, 0)
    }
    if (shown === 'Fractal') {
      fractal ??= newFractal(canvas, pen)
      return fractal.draw(seen(step), own.fractals, ear, calm)
    }
    return !calm
  }
  /** What the effects in sky.js need to know for a picture. */
  const view = { felt }
  const seen = step => Object.assign(view, { pixels, width: image?.width, height: image?.height, scale, wide, high, seconds, step })

  return {
    draw,
    clear,
    /** Another song starts: the clouds turn a little, a gust goes through the rain, or a ring runs out from the middle. */
    kick() {
      pushed[2] = 1
      if (shown === 'River ripples') splash(wide / 2, high / 2, 1.1)
    },
  }
}

// ---- What can be set about it.

MORE.settings.Background = {
  trayScene: ['Effect', 0, SCENES],
  // Rain
  trayWeather: ['Weather', 0, WEATHERS],
  trayRainColor: ['Color of the drops', 0, FEW_COLORS],
  trayRainOwn: ['My color'],
  trayRainThick: ['Thickness of the drops (%)', 100, 50, 300],
  // Snow
  traySnow: ['Weather', 0, SNOWS],
  traySnowColor: ['Color of the flakes', 0, MUCH_COLOR],
  traySnowOwn: ['My color'],
  traySnowSize: ['Size of the flakes (%)', 100, 40, 400],
  traySnowAlpha: ['Opacity of the flakes (%)', 85, 10, 100],
  traySnowLayers: ['Depth (layers)', 3, 1, 8],
  // Both
  trayFallAngle: ['How they fall', 0, ANGLES],
  trayFallSlant: ['Angle (degrees)', 0, -60, 60],
  trayFallSpread: ['Differs by up to (degrees)', 4, 0, 40],
  trayWind: ['Strength of the wind (%)', 50, 0, 100],
  trayFlashes: ['Lightning', 1],
  trayFlashRate: ['How often (%)', 100, 10, 400],
  trayFlashBy: ['What sets it off', 1],
  trayFlashBass: ['Sensitivity to bass (%)', 50, 1, 100],
  trayFlashLoud: ['Sensitivity to loud parts (%)', 50, 1, 100],
  trayFlashTreble: ['Sensitivity to treble (%)', 50, 1, 100],
  trayFlashSudden: ['Sensitivity to sudden beats (%)', 50, 1, 100],
  trayFlashPeak: ['Sensitivity to peaks (%)', 50, 1, 100],
  // Night sky
  trayStarAmount: ['Number of stars (%)', 100, 10, 400],
  trayStarSize: ['Size of the stars (%)', 100, 50, 300],
  trayStarColor: ['Color of the stars', 0, MUCH_COLOR],
  trayStarOwn: ['My color'],
  trayTwinkle: ['Twinkling (%)', 50, 0, 100],
  trayVanish: ['Fading away (%)', 20, 0, 100],
  trayStarsOnly: ['Stars only', 0],
  trayNebulas: ['Nebulas', 1],
  trayNebulaAmount: ['Density of the nebulas (%)', 50, 5, 100],
  trayNebulaColor: ['Color of the nebulas', 0, MUCH_COLOR],
  trayNebulaOwn: ['My color'],
  trayClusters: ['Star clusters', 1],
  trayClusterAmount: ['Number of clusters (%)', 40, 5, 100],
  trayClusterColor: ['Color of the clusters', 0, MUCH_COLOR],
  trayClusterOwn: ['My color'],
  trayMeteors: ['Shooting stars', 1],
  trayMeteorRate: ['Shooting stars in a minute', 4, 1, 60],
  trayMeteorWay: ['Where they fly', 0, METEOR_WAYS],
  traySkyMouse: ['Follow the mouse', 1],
  // Fractal
  trayFractal: ['Shape', 1, FRACTALS],
  trayFractalCycle: ['Go through all shapes', 0],
  trayFractalTime: ['Time for each shape (seconds)', 40, 5, 600],
  trayFractalColors: ['Which colors', 3, Object.keys(PALETTES)],
  trayFractalOwn: ['My colors'],
  trayFractalChange: ['What the colors do', 0, CHANGES],
  trayFractalZoom: ['Strength of the zoom (%)', 40, 0, 200],
  trayFractalWay: ['Direction of the zoom', 0, ZOOM_WAYS],
  trayFractalFps: ['New pictures per second', 12, 1, 30],
  trayFractalFine: ['Quality', 1, ['Low', 'Medium', 'High']],
  // All of them
  traySceneStrength: ['Strength (%)', 50, 10, 100],
  traySceneSpeed: ['Speed (%)', 100, 25, 300],
  traySceneLength: ['Follow the length of the song', 0],
  trayScenePaused: ['Keep going while the music is paused', 1],
  traySceneMove: ['React to moving the window', 1],
  traySceneFront: ['In front of the cover', 0],
  trayCoverClear: ['Transparency of the cover (%)', 0, 0, 90],
}
Object.assign(MORE.hints, {
  trayWeather: 'Storm and Thunderstorm also bring lightning, which has settings of its own',
  trayFallSlant: '0 is straight down. Below 0 they fall to the left',
  trayFallSpread: '0: all of them fall the same way',
  trayFlashes: 'Soft and far away. Never with Reduce motion',
  trayFlashRate: 'There is always a moment between two of them',
  trayFlashBy: 'Choose as many as you like',
  traySnowLayers: 'The near flakes are larger and faster',
  trayTwinkle: 'How often a star shimmers. 0: never',
  trayVanish: 'How often a star goes out and another one comes. 0: never',
  trayStarsOnly: 'Without nebulas, clusters and shooting stars',
  traySkyMouse: 'The near stars move a little more than the far ones',
  trayFractalChange: 'Whether the colors above stay as they are, move, or follow the music',
  trayFractalFps: 'Fewer need less power',
  trayFractalFine: 'How fine the pictures are. Higher needs more power',
  traySceneLength: 'Strong at the start and in the middle, weaker to the end. Not with radio',
  traySceneMove: 'Clouds lag behind, drops tilt, flakes and stars stay back, and waves come from the edge',
  traySceneFront: 'Drops, flakes and the rest pass over the cover',
})

/** A setting of the background, never outside its range or list, whatever was saved. */
function sceneOption(name) {
  const [, usual, least, most] = MORE.settings.Background[name], value = Number(localStorage[name] ?? usual)
  if (least?.map) return least[value] === undefined ? usual : value
  if (!Number.isFinite(value)) return usual
  return most === undefined ? value : limitTo(value, least, most)
}
const sceneNeeds = (effects, more) => () => effects.includes(SCENES[sceneOption('trayScene')]) && (!more || more())
const sceneMoves = () => localStorage.trayCalm !== '1', sceneChose = (name, choice) => () => MORE.settings.Background[name][2][sceneOption(name)] === choice
const sceneHas = name => () => sceneOption(name) > 0, sceneSpark = bit => () => sceneMoves() && sceneOption('trayWeather') > 0 && sceneHas('trayFlashes')() && Boolean(sceneOption('trayFlashBy') & bit)
const starsAnd = (name, more) => sceneNeeds(['Night sky'], () => !sceneHas('trayStarsOnly')() && (!name || sceneHas(name)()) && (!more || more()))
{
  const RAIN = ['Rain on glass'], FALL = ['Rain on glass', 'Snow'], STARS = ['Night sky'], SHAPES = ['Fractal'], ALL = SCENES.slice(1)
  const thunder = () => sceneMoves() && sceneOption('trayWeather') > 0 && sceneHas('trayFlashes')()
  Object.assign(MORE.needs, {
    trayWeather: sceneNeeds(RAIN), trayRainColor: sceneNeeds(RAIN), trayRainThick: sceneNeeds(RAIN),
    trayRainOwn: sceneNeeds(RAIN, sceneChose('trayRainColor', 'My color')),
    traySnow: sceneNeeds(['Snow']), traySnowColor: sceneNeeds(['Snow']), traySnowSize: sceneNeeds(['Snow']), traySnowAlpha: sceneNeeds(['Snow']), traySnowLayers: sceneNeeds(['Snow']),
    traySnowOwn: sceneNeeds(['Snow'], sceneChose('traySnowColor', 'My color')),
    trayFallAngle: sceneNeeds(FALL),
    trayFallSlant: sceneNeeds(FALL, sceneChose('trayFallAngle', 'Slanted')), trayFallSpread: sceneNeeds(FALL, sceneChose('trayFallAngle', 'Slanted')),
    trayWind: sceneNeeds(FALL, sceneChose('trayFallAngle', 'In the wind')),
    trayFlashes: sceneNeeds(RAIN, () => sceneMoves() && sceneOption('trayWeather') > 0),
    trayFlashRate: sceneNeeds(RAIN, thunder), trayFlashBy: sceneNeeds(RAIN, thunder),
    trayFlashBass: sceneNeeds(RAIN, sceneSpark(SPARKS.bass[1])), trayFlashLoud: sceneNeeds(RAIN, sceneSpark(SPARKS.loud[1])), trayFlashTreble: sceneNeeds(RAIN, sceneSpark(SPARKS.treble[1])),
    trayFlashSudden: sceneNeeds(RAIN, sceneSpark(SPARKS.sudden[1])), trayFlashPeak: sceneNeeds(RAIN, sceneSpark(SPARKS.peak[1])),
    trayStarAmount: sceneNeeds(STARS), trayStarSize: sceneNeeds(STARS), trayStarColor: sceneNeeds(STARS), trayStarsOnly: sceneNeeds(STARS),
    trayStarOwn: sceneNeeds(STARS, sceneChose('trayStarColor', 'My color')),
    trayTwinkle: sceneNeeds(STARS, sceneMoves), trayVanish: sceneNeeds(STARS, sceneMoves), traySkyMouse: sceneNeeds(STARS, sceneMoves),
    trayNebulas: starsAnd(), trayNebulaAmount: starsAnd('trayNebulas'), trayNebulaColor: starsAnd('trayNebulas'), trayNebulaOwn: starsAnd('trayNebulas', sceneChose('trayNebulaColor', 'My color')),
    trayClusters: starsAnd(), trayClusterAmount: starsAnd('trayClusters'), trayClusterColor: starsAnd('trayClusters'), trayClusterOwn: starsAnd('trayClusters', sceneChose('trayClusterColor', 'My color')),
    trayMeteors: starsAnd(undefined, sceneMoves), trayMeteorRate: starsAnd('trayMeteors', sceneMoves), trayMeteorWay: starsAnd('trayMeteors', sceneMoves),
    trayFractal: sceneNeeds(SHAPES, () => !sceneMoves() || !sceneHas('trayFractalCycle')()), trayFractalCycle: sceneNeeds(SHAPES, sceneMoves), trayFractalTime: sceneNeeds(SHAPES, () => sceneMoves() && sceneHas('trayFractalCycle')()),
    trayFractalColors: sceneNeeds(SHAPES), trayFractalChange: sceneNeeds(SHAPES), trayFractalFine: sceneNeeds(SHAPES),
    trayFractalOwn: sceneNeeds(SHAPES, sceneChose('trayFractalColors', 'My colors')),
    trayFractalZoom: sceneNeeds(SHAPES, sceneMoves), trayFractalWay: sceneNeeds(SHAPES, () => sceneMoves() && sceneHas('trayFractalZoom')()), trayFractalFps: sceneNeeds(SHAPES, sceneMoves),
    traySceneStrength: sceneNeeds(ALL), traySceneSpeed: sceneNeeds(ALL, sceneMoves), traySceneFront: sceneNeeds(ALL), trayCoverClear: sceneNeeds(ALL, sceneHas('traySceneFront')),
    traySceneMove: sceneNeeds(ALL.filter(name => name !== 'Fractal'), sceneMoves),
    traySceneLength: sceneNeeds(FALL, sceneMoves), trayScenePaused: sceneNeeds([...FALL, ...STARS, ...SHAPES], sceneMoves),
  })

  const ownColor = name => app => {
    const label = MORE.settings.Background[name][0], field = app.colorField(label, color => { localStorage[name] = color })
    field.value = ownSceneColor(name)
    return field
  }
  Object.assign(MORE.fields, {
    trayRainOwn: ownColor('trayRainOwn'), traySnowOwn: ownColor('traySnowOwn'), trayStarOwn: ownColor('trayStarOwn'),
    trayNebulaOwn: ownColor('trayNebulaOwn'), trayClusterOwn: ownColor('trayClusterOwn'),
    trayFractalOwn(app) {
      const saved = ownFractal(), all = ['Background', 'Low', 'Middle', 'High'].map((label, i) => {
        const field = app.colorField(label, () => { localStorage.trayFractalOwn = all.map(({ value }) => value) })
        field.value = saved[i]
        return field
      })
      return app.fields(...all)
    },
    trayFlashBy(app) {
      const all = Object.values(SPARKS).map(([label, bit]) => {
        const button = app.textButton(label, () => {
          app.setOption('trayFlashBy', sceneOption('trayFlashBy') ^ bit)
          draw()
        })
        button.title = label
        return [button, bit]
      })
      const draw = () => { for (const [button, bit] of all) button.ariaPressed = Boolean(sceneOption('trayFlashBy') & bit) }
      draw()
      const field = app.fields(...all.map(([button]) => button))
      field.classList.add('sparks')
      field.role = 'group'
      return field
    },
  })
}
/** The colors at first of those that are called My color. */
const SCENE_OWN = { trayRainOwn: '#59a6ff', traySnowOwn: '#bfe3ff', trayStarOwn: '#ffd27a', trayNebulaOwn: '#b04dff', trayClusterOwn: '#8fd3ff' }
const ownSceneColor = name => isColor(localStorage[name]) ? localStorage[name] : SCENE_OWN[name]
function ownFractal() {
  const saved = localStorage.trayFractalOwn?.split(',') ?? []
  return PALETTES.Sunset.map((usual, i) => isColor(saved[i]) ? saved[i] : usual)
}

MORE.styles.push(`
  .option:has(> .sparks) { flex-wrap: wrap; height: auto } .option > .sparks { flex-wrap: wrap; justify-content: start; width: 100%; gap: 6px; padding-bottom: 8px }
  .group .sparks button { height: 30px; padding: 0 12px; font-size: 12.5px } .group .sparks [aria-pressed=true] { background: var(--ink); color: var(--bg) }
  /* The cover goes behind the background's picture, so nothing has to be drawn twice. What it is in then lets the mouse through to it. */
  .cover-behind:not(.ad, .isbar) #cover { z-index: -2 } .cover-behind:not(.ad, .isbar) :is(#pictures, #visual, #match) { opacity: var(--solid) }
  .cover-behind:not(.ad, .compact) :is(#player, #disc) { pointer-events: none; animation: none } :where(.cover-behind:not(.ad, .compact) :is(#player, #disc) > *) { pointer-events: auto }
  .cover-behind.chess:not(.ad, .compact) #ring { z-index: -3 } .cover-behind.chess:not(.compact) body::before { z-index: -4 }
  /* On the whole screen only the picture goes there, because a visualizer fills the screen behind the cover. */
  .cover-behind.isfull:not(.ad) #cover:has(#visual[hidden]) { background: none } .cover-behind.isfull:not(.ad) #cover:has(#visual[hidden]) > :is(#pictures, #match) { z-index: -2 } .cover-behind.isfull #visual { opacity: 1 }
`)

/** All settings of the background, as newScene() wants them. Only made again when something about them changes. */
function sceneLook(theme, cover, dark, isCalm) {
  const number = sceneOption, choice = name => MORE.settings.Background[name][2][number(name)], share = name => number(name) / 100, is = name => number(name) === 1
  const [back, accent, ink] = theme, around = { accent, cover, dark }, effect = SCENES[number('trayScene')], all = { effect, colors: { back, ink, accent }, dark, intensity: share('traySceneStrength'), speed: share('traySceneSpeed') }
  const pick = (name, natural) => pickColors(choice(`${name}Color`), ownSceneColor(`${name}Own`), natural, around)
  if (effect === 'Rain on glass' || effect === 'Snow') {
    Object.assign(all, { angle: choice('trayFallAngle'), slant: number('trayFallSlant'), spread: number('trayFallSpread'), wind: share('trayWind'), follows: is('traySceneLength') })
    all.hears = all.angle === 'Moved by the music'
  }
  if (effect === 'Rain on glass') {
    const by = number('trayFlashBy'), drops = choice('trayRainColor')
    Object.assign(all, {
      weather: choice('trayWeather'), thick: share('trayRainThick'), flashes: is('trayFlashes'), flashRate: share('trayFlashRate'),
      rainColor: drops === 'Natural' ? undefined : pick('trayRain').at(drops === 'Cover of the song' && dark ? -2 : 0) ?? readColor(accent),
      sparks: {
        itself: by & SPARKS.itself[1], bass: by & SPARKS.bass[1] && share('trayFlashBass'), loud: by & SPARKS.loud[1] && share('trayFlashLoud'), treble: by & SPARKS.treble[1] && share('trayFlashTreble'),
        sudden: by & SPARKS.sudden[1] && share('trayFlashSudden'), peak: by & SPARKS.peak[1] && share('trayFlashPeak'),
      },
    })
    all.hears ||= all.flashes && all.weather !== WEATHERS[0] && by > SPARKS.itself[1]
  }
  if (effect === 'Snow') Object.assign(all, {
    snow: choice('traySnow'), flakeSize: share('traySnowSize'), flakeAlpha: share('traySnowAlpha'), layers: number('traySnowLayers'), snowColors: choice('traySnowColor') === 'Natural' ? undefined : pick('traySnow'),
  })
  if (effect === 'Night sky') {
    const isOnly = is('trayStarsOnly')
    all.night = {
      dark, amount: share('trayStarAmount'), size: share('trayStarSize'), twinkle: share('trayTwinkle'), vanish: share('trayVanish'), useMouse: is('traySkyMouse'),
      colors: pick('trayStar', dark ? [[255, 255, 255], [205, 220, 255], [255, 240, 214], [255, 214, 178], [255, 255, 255]] : [[64, 72, 130], [96, 88, 150], [70, 110, 150], [150, 104, 70]]),
      nebulas: !isOnly && is('trayNebulas') && share('trayNebulaAmount'), nebulaColors: pick('trayNebula', dark ? [[70, 92, 220], [190, 70, 190], [255, 170, 160]] : [[140, 160, 245], [225, 150, 225], [255, 190, 170]]),
      clusters: !isOnly && is('trayClusters') && share('trayClusterAmount'), clusterColors: pick('trayCluster', dark ? [[255, 226, 178], [255, 255, 255], [180, 210, 255]] : [[150, 110, 60], [80, 80, 150], [70, 110, 160]]),
      meteors: !isOnly && is('trayMeteors') && number('trayMeteorRate'), way: number('trayMeteorWay'),
    }
  }
  if (effect === 'Fractal') {
    const name = choice('trayFractalColors'), change = choice('trayFractalChange')
    all.fractals = {
      fractal: choice('trayFractal'), cycle: is('trayFractalCycle'), cycleTime: number('trayFractalTime'), change, zoomSpeed: share('trayFractalZoom'), zoomWay: choice('trayFractalWay'), pictures: number('trayFractalFps'), fine: number('trayFractalFine'),
      palette: name === 'Cover of the song' ? cover ?? theme : name === 'My colors' ? ownFractal() : PALETTES[name]?.length ? PALETTES[name] : theme,
    }
    all.hears = ['Sound', 'Spectrum', 'Random', 'Contrast'].includes(change)
  }
  all.hears = Boolean(all.hears) && !isCalm
  all.keeps = !['Off', 'Fluid', 'River ripples'].includes(effect) && is('trayScenePaused') && !isCalm
  all.still = JSON.stringify(all) // what a picture that stands still was made of
  return all
}
/** How strong the rain or snow is at this part of the song, from 0 to 1: strong at the start and in the middle, weaker to the end. */
function songTide(part) {
  const points = [[0, 1.15], [.1, 1.1], [.27, .7], [.45, 1.1], [.58, 1.15], [.8, .5], [1, .12]], at = points.findIndex(([place]) => place >= part)
  if (at < 1) return points[at ? points.length - 1 : 0][1]
  const [from, before] = points[at - 1], [to, after] = points[at], share = (part - from) / (to - from)
  return before + (after - before) * share * share * (3 - 2 * share)
}

MORE.parts.push(app => {
  let before = sceneOption('trayScene')
  const looks = document.documentElement
  const apply = () => {
    const effect = sceneOption('trayScene')
    looks.classList.toggle('cover-behind', effect > 0 && sceneOption('traySceneFront') === 1)
    looks.style.setProperty('--solid', 1 - sceneOption('trayCoverClear') / 100)
    if (effect && effect !== before) app.count(`scene.${SCENES[effect].toLowerCase().replace(/ .*/, '')}`)
    before = effect
  }
  app.on('options', apply)
  app.on('lightning', () => app.count('scene.lightning'))
  app.on('meteor', () => app.count('scene.meteor'))
  apply()
})

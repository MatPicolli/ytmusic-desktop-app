// What moves behind the whole window: clouds of color, rain on a pane of glass, or rings on a river. Where nothing is
// drawn the canvas stays empty, so that the window's own background, whatever the style, shows through.

const SCENES = ['Off', 'Fluid', 'Rain on glass', 'River ripples'] // both are saved by their place, so new ones go to the end
const WEATHERS = ['Calm rain', 'Storm', 'Thunderstorm', 'Random']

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
  let wide = 0, high = 0, scale = 1, image, pixels, slopes, key, tones
  // How far the window was pulled to the right and down lately, and whether the song has just changed. What is felt follows
  // that a little later, so nothing ever jumps.
  const pushed = [0, 0, 0], felt = [0, 0, 0]

  /** Another lightness and hue for a color. What is gray stays gray. */
  function tint(color, turn, light) {
    const top = max(...color), low = min(...color), gray = (top + low) / 510, strong = top - low
    const [red, green, blue] = color, hue = !strong ? 0 : top === red ? (green - blue) / strong : top === green ? 2 + (blue - red) / strong : 4 + (red - green) / strong
    const rich = strong / 255 / (1 - Math.abs(2 * gray - 1) || 1) * min(light, 1 - light)
    return [0, 8, 4].map(n => {
      const at = (((n + (hue * 60 + turn) / 30) % 12) + 12) % 12
      return 255 * (light - rich * max(-1, min(at - 3, 9 - at, 1)))
    })
  }
  function learnColors({ back, ink, accent }, dark) {
    const now = `${back}|${ink}|${accent}|${dark}`
    if (now === key) return
    key = now
    const read = color => color.map ? color : color.startsWith('#') ? color.match(/\w\w/g).slice(0, 3).map(pair => parseInt(pair, 16)) : color.match(/[\d.]+/g).slice(0, 3).map(Number)
    back = read(back); ink = read(ink); accent = read(accent)
    tones = {
      deep: dark ? .42 : .34, thick: dark ? .8 : 1, // bright text suffers sooner
      clouds: dark ? [tint(accent, 0, .5), tint(accent, -42, .46), tint(accent, 12, .68)] : [tint(accent, 0, .64), tint(accent, -42, .7), tint(accent, 26, .66)],
      mark: blend(ink, accent, .3), // stands out from the background
      lit: dark ? blend([255, 255, 255], accent, .15) : [255, 255, 255],
      crest: dark ? blend([255, 255, 255], accent, .35) : blend([255, 255, 255], tint(accent, 0, .6), .6),
      shade: dark ? blend(back, [0, 0, 0], .7) : blend(ink, accent, .3),
      spark: dark ? blend([255, 255, 255], accent, .25) : tint(accent, 0, .5),
    }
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
  const streaks = Array.from({ length: 200 }, () => ({ x: chance(), y: chance(), fast: between(.8, 1.2) }))
  const drops = new Map(), TILE = 160
  let sky, goal, nextSky = 0, beads = [], runners = [], tile, mist, flash, rest = 3, usualBass = 1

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
    const { side, dots } = drop(size * (.4 + grown * .6) * scale, shape), sway = size * -.022, { width, height } = image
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
    const hit = beads.find(bead => hypot(bead.x - x, bead.y - y) < bead.size + size)
    if (hit) hit.size = volume(hit.size, size)
    else beads.push({ x, y, size, grown: 0, shape: floor(chance() * 3) })
  }
  function startRunner(bead) {
    beads.splice(beads.indexOf(bead), 1)
    runners.push({ x: bead.x, y: bead.y, size: max(2.8, bead.size), speed: 0, held: 0, goes: 1, bends: between(0, 6), path: [bead.x, bead.y], left: 1, next: between(8, 30) })
  }
  const beadSize = () => 1 + chance() ** 3.5 * 3.5

  function startRain(weather, still) {
    goal = skies[weather] ?? skies['Calm rain']
    sky = { ...goal }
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
    for (const streak of streaks) {
      streak.y += step * streak.fast * 620 / high
      if (streak.y > 1) Object.assign(streak, { x: chance(), y: -.06 - chance() * .1, fast: between(.8, 1.2) })
    }
    for (let count = pixels.length / PATCH ** 2 / 45 * step + chance(); count >= 1; count--) fogPatch(floor(chance() * image.width), floor(chance() * image.height), PATCH, PATCH) // all of it in about a minute
    if (beads.length < sky.wet * room() && chance() < step * sky.wet * room() * .04) addBead(chance() * wide, chance() * high, beadSize())
    if (beads.length && chance() < step * sky.rain * room() / 14) beads[floor(chance() * beads.length)].size += .25
    for (const bead of beads) {
      bead.grown = min(1, bead.grown + step * 5)
      if (bead.size < 1.6) bead.size -= step * .025 // the smallest ones dry up
    }
    beads = beads.filter(bead => bead.size > .6)
    const heavy = beads.find(bead => bead.size > 4.6) ?? (chance() < step * sky.run * room() * gust ? beads.filter(bead => bead.size > 1.8 && bead.y < high * .6)[0] : undefined)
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
      const fall = step * max(drop.speed * .2, drop.speed * gust - down * 1.6), aside = step * (wave(drop.y * .035 + drop.bends) * drop.speed * .16 - right * .8 - sky.slant * drop.speed * .25), { x, y, path } = drop
      drop.x += aside
      drop.y += fall
      const at = path.length - 2
      if (hypot(drop.x - path[at], drop.y - path[at + 1]) > 5) path.push(drop.x, drop.y)
      if (path.length > 90) path.splice(0, 2)
      stroke(x, y, drop.x, drop.y, drop.size * .85, wipe)
      const before = beads.length
      beads = beads.filter(bead => {
        if (hypot(bead.x - drop.x, bead.y - drop.y) > bead.size + drop.size * .85) return true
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
  /** One flash at a time, and never another one within five seconds, however the music goes. */
  function strike(isBolt) {
    const bolt = isBolt ? newBolt() : undefined
    flash = { age: 0, bolt, x: bolt?.x ?? between(0, 1) * wide, y: bolt ? high * .25 : between(-.05, .3) * high }
    rest = between(5, 10)
  }
  function moveSky(weather, flashes, bassFlashes, sound) {
    if (weather !== 'Random') goal = skies[weather] ?? skies['Calm rain']
    else if ((nextSky -= seconds) < 0) {
      nextSky = between(25, 60)
      const others = Object.values(skies).filter(other => other !== goal)
      goal = others[floor(chance() * others.length)]
    }
    for (const name in sky) sky[name] += (goal[name] - sky[name]) * toward(.35)
    rest -= seconds
    if (flash && (flash.age += seconds) > 1.6 || !flashes) flash = undefined
    const bass = sound ? (sound.bands[0] + sound.bands[1] + sound.bands[2] + sound.bands[3]) / 1020 : 0
    const hit = bassFlashes && bass > .6 && bass > usualBass + .1
    usualBass += (bass - usualBass) * toward(bass > usualBass ? 5 : 1.2)
    if (!flashes || rest > 0 || pace < .5) return
    const all = sky.glow + sky.bolt
    if (hit && all > 2 || chance() < seconds * all / 60) strike(chance() * all < sky.bolt)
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
    const falling = part((pace - .2) / .8), slant = sky.slant + felt[0] * .006 + felt[2] * .16, count = falling && min(streaks.length, sky.rain * room() ** .7)
    for (let i = 0; i < count; i++) {
      const { x, y } = streaks[i], layer = i % 3, long = (13 + layer * 9) * scale, top = y * (high + 60) * scale, span = width + 60
      const left = (((x * span - top * slant) % span) + span) % span - 30, strong = falling * (50 + layer * 22)
      for (let step = max(0, Math.ceil(top - height + 1)); step < min(long, top); step++) {
        const at = left + slant * step, column = floor(at), share = at - column, alpha = strong * (1 - step / long), row = floor(top - step) * width
        if (column < 0 || column > width - 2) continue
        stronger(row + column, mark | alpha * (1 - share) << 24)
        stronger(row + column + 1, mark | alpha * share << 24)
      }
    }
    for (const { path, x, y, size, left } of runners) { // the wet path behind each, narrower and fainter to the top
      const length = path.length / 2
      for (let i = 0; i < length; i++) {
        const share = (i + 1) / length, alpha = share * left * 50
        stroke(path[i * 2], path[i * 2 + 1], path[i * 2 + 2] ?? x, path[i * 2 + 3] ?? y, size * .66 * share ** .5, (at, cover) => stronger(at, mark | alpha * cover << 24))
      }
    }
    beads.forEach(putBead)
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.globalAlpha = 1
    pen.putImageData(image, 0, 0)

    for (const { x, y, size, path } of runners) {
      if (size < 1.6) continue
      const { sheet, side } = drop(size * scale, 3), back = max(0, path.length - 8), turn = Math.atan2(path[back] - x - felt[0] * .2, max(3, y - path[back + 1])) * .8
      pen.setTransform(cos(turn), sin(turn), -sin(turn), cos(turn), x * scale, y * scale)
      pen.drawImage(sheet, -side / 2, -side / 2)
    }
    if (!flash) return
    pen.setTransform(scale, 0, 0, scale, 0, 0)
    pen.globalCompositeOperation = 'destination-over' // behind the drops
    drawFlash()
    pen.globalCompositeOperation = 'source-over'
  }

  function clear() {
    shown = 'Off'
    fade = 0
    canvas.width = canvas.height = 1 // empty, and without the memory
  }

  let stillOf
  function draw(options) {
    const { effect = 'Off', weather = WEATHERS[0], intensity = .5, speed = 1, colors, dark, playing = true, flashes, bassFlashes, sound, moved = { x: 0, y: 0 }, calm } = options
    seconds = max(.001, min(.1, options.seconds || 0))
    const sizeBefore = `${wide},${high}`
    wide = canvas.clientWidth
    high = canvas.clientHeight
    if (!wide || !high) return effect !== 'Off' && !calm
    if (colors) learnColors(colors, dark)

    // One goes before the other comes.
    const isOther = effect !== shown
    let begins = sizeBefore !== `${wide},${high}` || calm && stillOf !== weather
    fade = part(fade + (isOther ? -3 : 1.3) * seconds)
    if (isOther && (!fade || calm)) {
      shown = effect
      fade = 0
      begins = true
    }
    if (calm) fade = 1
    if (shown === 'Off') {
      clear()
      return false
    }
    const wanted = (fade * fade * (3 - 2 * fade) * part(.1 + intensity * .9)).toFixed(3)
    if (wanted !== strength) canvas.style.opacity = strength = wanted

    pace += ((playing ? 1 : .12) - pace) * toward(1.6)
    const pulled = [moved.x, moved.y, 0].map(value => calm ? 0 : value)
    for (let n = 0; n < 3; n++) {
      pushed[n] = max(-70, min(70, (pushed[n] + pulled[n] * .6) * (1 - toward(n === 2 ? 1.3 : 3.2))))
      felt[n] = calm ? 0 : felt[n] + (pushed[n] - felt[n]) * toward(n === 2 ? 4 : 11)
    }
    const step = calm ? 0 : seconds * speed * pace
    time += step * (shown === 'Fluid' ? 1 + felt[2] * 6 : 1)
    stillOf = calm ? weather : undefined

    if (shown === 'Fluid') drawFluid()
    if (shown === 'River ripples') {
      if (begins) startRipples()
      if (!calm) moveRipples(step, { moved })
      drawRipples()
    }
    if (shown === 'Rain on glass') {
      scale = min(window.devicePixelRatio || 1, Math.sqrt(650000 / (wide * high)))
      resize(scale)
      fogUp()
      if (begins || !sky) startRain(weather, calm)
      if (!calm) {
        moveSky(weather, flashes, bassFlashes, sound)
        moveRain(step)
      }
      drawRain()
    }
    return !calm
  }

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

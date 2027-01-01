// The globe of the radio: turns under the mouse, shows where the stations are, and which of them are closest to its middle.

/** Land and water, 1080 x 540, one bit each: a row is what differs from the row above it. Made from Natural Earth (public domain). */
const EARTH_MAP = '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'

/**
 * Draws a globe on a square canvas, which the user can turn. Nothing runs while it is still or can't be seen.
 * `earth.calm` is for reduced motion, `earth.spin` lets it turn slowly until it is touched.
 */
function newEarth(canvas, { onPick, onHover, onTurn } = {}) {
  const COLUMNS = 1080, ROWS = 540, WIDE = COLUMNS + 2, FARTHEST = 86, CLOSEST = 40, DEGREE = Math.PI / 180, KM = 6371
  const PULSE = 1.8 // seconds
  const pen = canvas.getContext('2d')
  const limit = (value, least, most) => Math.max(least, Math.min(most, value)), mix = (from, to, part) => from.map((value, n) => value + (to[n] - value) * part)
  const turned = lng => lng - 360 * Math.round(lng / 360)
  let lat = 25, lng = 10, zoom = 1, sine, cosine, lngSine, lngCosine // the middle
  let size = 0, side = 0, scale = 1, radius = 1, image, pixels, light, shapes = [] // size: in CSS pixels, the others in those of the canvas
  let land // for each place on the map how many of the 9 around it are land, and 16 more if it is land itself
  let places = [], points = new Float32Array(0), dots = [], pins = [], hovered = -1
  let paints = {}, frame = 0, last = 0, movedAt = 0, drawnAt = 0, isStale = true, isOver = false, isRough = false, isTouched = false, wasDrag = false, cost = 2e-5, resting
  let grip, flight, slide // held by the mouse, on the way to somewhere, still turning after it was let go

  async function unpack() {
    const packed = new Blob([Uint8Array.from(atob(EARTH_MAP), letter => letter.charCodeAt())]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    const bytes = new Uint8Array(await new Response(packed).arrayBuffer()), line = COLUMNS / 8, map = new Uint8Array(WIDE * (ROWS + 2))
    for (let i = line; i < bytes.length; i++) bytes[i] ^= bytes[i - line]
    // One more place on each side, so that what is next to a place is there at the edges of the map too.
    const isLand = (row, column) => { const at = (column + COLUMNS) % COLUMNS; return bytes[limit(row, 0, ROWS - 1) * line + (at >> 3)] >> (7 - at % 8) & 1 }
    for (let i = 0; i < map.length; i++) {
      const row = Math.floor(i / WIDE) - 1, column = i % WIDE - 1
      map[i] = isLand(row, column) << 4
      for (let n = 0; n < 9; n++) map[i] += isLand(row + Math.floor(n / 3) - 1, column + n % 3 - 1)
    }
    land = map
    refresh()
  }

  const read = color => color.map ? color : color.startsWith('#') ? color.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3').match(/\w\w/g).map(pair => parseInt(pair, 16)) : color.match(/[\d.]+/g).slice(0, 3).map(Number)
  /** From the colors of the panel, { back, ink, accent, dark }. Each color of the globe can be given too. */
  function colors({ back = '#1c1c1e', ink = '#f2f2f7', accent = '#f59e42', dark = true, ...others }) {
    [back, ink, accent] = [back, ink, accent].map(read)
    const sea = dark ? mix(mix(back, [14, 26, 56], .62), [0, 0, 0], .18) : mix(back, [142, 178, 214], .5), pink = dark ? [255, 66, 128] : [222, 24, 92]
    paints = {
      sea, land: dark ? mix(sea, mix(ink, [150, 175, 220], .5), .25) : mix(back, [255, 255, 255], .5), rim: dark ? [104, 158, 255] : [120, 168, 226], dot: dark ? accent : accent.map(value => value * Math.max(1, 222 / Math.max(...accent, 1))), ink, back, now: ink, dark,
      favorite: Math.hypot(...pink.map((value, n) => value - accent[n])) > 75 ? pink : dark ? [70, 226, 255] : [0, 132, 170],
      ...Object.fromEntries(Object.entries(others).map(([name, color]) => [name, read(color)])),
    }
    refresh()
  }

  function put(list) {
    places = list
    points = new Float32Array(list.length * 3)
    pins = []
    const spots = new Map() // many stations are at the very same place, mostly the middle of a city
    list.forEach((place, i) => {
      const up = place.lat * DEGREE, around = place.lng * DEGREE
      points.set([Math.cos(up) * Math.cos(around), Math.cos(up) * Math.sin(around), Math.sin(up)], i * 3)
      if (place.kind) return pins.push(i)
      const key = Math.round(place.lat * 50) * 1e5 + Math.round(place.lng * 50), spot = spots.get(key)
      spot ? spot.count++ : spots.set(key, { i, count: 1 })
    })
    dots = [...spots.values()].map(({ i, count }) => ({ i, weight: 1 + Math.log2(count) * .35 }))
    pins.sort((a, b) => list[a].kind - list[b].kind)
    hover(-1)
    refresh()
  }

  /** What has to be done for each view before places can be found in it. */
  function aim() {
    sine = Math.sin(lat * DEGREE)
    cosine = Math.cos(lat * DEGREE)
    lngSine = Math.sin(lng * DEGREE)
    lngCosine = Math.cos(lng * DEGREE)
  }
  /** Where a place is seen: right, up and towards the eye, as parts of the radius. */
  const seen = { x: 0, y: 0, z: 0 }
  function see(i) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2], ahead = x * lngCosine + y * lngSine
    seen.x = y * lngCosine - x * lngSine
    seen.y = z * cosine - ahead * sine
    seen.z = z * sine + ahead * cosine
    return seen
  }
  const reach = () => zoom * .9 // the radius, where 1 is half of the canvas
  const length = () => size / 2 * reach()
  const visible = () => 1 / reach() >= 1 ? 90 * DEGREE : Math.asin(1 / reach())
  const view = () => ({ lat, lng, zoom, radius: visible() * KM })

  function near(count) {
    aim()
    const least = Math.cos(Math.min(visible(), 2000 / KM)), found = []
    for (let i = 0; i < places.length; i++) { const { z } = see(i); if (z >= least) found.push({ i, z }) }
    return found.sort((a, b) => b.z - a.z).slice(0, count).map(({ i }) => i)
  }
  /** The place that is shown closest to a point of the canvas, if there is one within a few pixels. Favorites are easier to hit. */
  function placeAt(x, y) {
    aim()
    let best = -1, least = 9
    const half = size / 2, long = length()
    for (let i = 0; i < places.length; i++) {
      const { x: right, y: up, z } = see(i), far = z > .05 ? Math.hypot(half + right * long - x, half - up * long - y) - (places[i].kind ? 3 : 0) : 9
      if (far < least) [least, best] = [far, i]
    }
    return best
  }

  /** The point of the globe under a point of the canvas, both as parts of the radius. */
  function pointAt(x, y) {
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), ahead = z * cosine - y * sine
    return { up: Math.asin(limit(z * sine + y * cosine, -1, 1)), around: lng * DEGREE + Math.atan2(x, ahead) }
  }
  /** Turns the globe so that one of its points gets to this point of the canvas. With less than 1 for `part` it mostly turns around its axis, and up and down only as far as `y` changes. */
  function turnTo({ up, around }, x, y, part = 1, straight = 0) {
    const level = Math.cos(up), near = Math.asin(limit(x / level, -1, 1)), aside = Math.cos(around - lng * DEGREE) < 0 ? Math.PI - near : near // it can be behind the pole
    lng = turned((around - aside) / DEGREE)
    const exact = (Math.atan2(Math.sin(up), level * Math.cos(aside)) - Math.atan2(y, Math.sqrt(Math.max(0, 1 - x * x - y * y)))) / DEGREE
    lat = limit(straight + (exact - straight) * part, -FARTHEST, FARTHEST)
  }
  /** A point of the canvas as parts of the radius. */
  const spotOf = event => ({ x: (event.offsetX - size / 2) / length(), y: (size / 2 - event.offsetY) / length() })

  /** Goes there. `hold` is a point of the globe that stays where it is on the canvas meanwhile. */
  function fly(goal, seconds, hold) {
    slide = undefined
    goal = { lat, lng, zoom, ...goal }
    goal.zoom = limit(goal.zoom, 1, CLOSEST)
    goal.lat = limit(goal.lat, -FARTHEST, FARTHEST)
    const across = turned(goal.lng - lng), far = Math.hypot(across * Math.cos((lat + goal.lat) / 2 * DEGREE), goal.lat - lat) * DEGREE
    if (earth.calm || seconds === 0) {
      flight = undefined
      ;({ lat, zoom } = goal)
      lng = turned(goal.lng)
      return changed()
    }
    // A long way goes up first, so that one sees where it leads.
    flight = { from: { lat, lng, zoom }, goal, across, hold, seconds: seconds ?? Math.min(1.8, .6 + far * .8), isLong: !seconds, done: 0, dip: seconds ? 0 : Math.max(0, Math.log(Math.min(zoom, goal.zoom) / Math.max(1, 1.5 / far))) }
    wake()
  }
  function go(seconds) {
    flight.done = Math.min(1, flight.done + seconds / flight.seconds)
    const { from, goal, across, hold, done, dip, isLong } = flight, part = isLong ? done * done * (3 - 2 * done) : 1 - (1 - done) ** 3
    zoom = from.zoom * (goal.zoom / from.zoom) ** part * Math.exp(-dip * Math.sin(part * Math.PI))
    if (hold) turnTo(hold, hold.x / reach(), hold.y / reach())
    else [lat, lng] = [from.lat + (goal.lat - from.lat) * part, turned(from.lng + across * part)]
    if (done === 1) flight = undefined
  }
  const look = (goal, smooth) => fly(goal, smooth ? undefined : 0)
  /** Where the view is going to be, which the next key or turn of the wheel goes on from. */
  const aimed = () => flight && !flight.hold ? flight.goal : { lat, lng, zoom: flight?.goal.zoom ?? zoom }
  function zoomBy(factor, event) {
    const goal = { ...aimed(), zoom: aimed().zoom * factor }
    if (!event) return fly(goal, .25)
    aim()
    const { x, y } = spotOf(event)
    fly(goal, .22, Math.hypot(x, y) < .9 ? { ...pointAt(x, y), x: x * reach(), y: y * reach() } : undefined)
  }

  /** Moves the view on by some time. Returns whether it changed. */
  function move(seconds) {
    if (flight) go(seconds)
    else if (slide) {
      lng = turned(lng + slide.lng * seconds)
      lat = limit(lat + slide.lat * seconds, -FARTHEST, FARTHEST)
      const less = Math.exp(-seconds / .32)
      slide.lng *= less
      slide.lat *= less
      if (Math.hypot(slide.lng, slide.lat) * zoom < 1.5) slide = undefined
    } else if (earth.spin && !isTouched && !earth.calm) lng = turned(lng + 4 * seconds)
    else return false
    return true
  }
  /** Draws if something changed, and comes back while something still moves. */
  function tick(now) {
    frame = 0
    if (!size || !canvas.checkVisibility()) return
    if (now - drawnAt < 11) return wake() // screens with 144 pictures a second don't need them all
    const seconds = limit((now - last) / 1000, 0, .1)
    last = now
    if (move(seconds)) changed(now)
    const isMoving = now - movedAt < 120, pulses = !earth.calm && pins.some(i => places[i].kind === 2 && isShown(i))
    if (isStale || isRough && !isMoving) {
      paint(isMoving)
      isStale = false
      drawnAt = now
      drawOver(now)
    } else if (isOver || pulses && now - drawnAt > 30) {
      isOver = false
      drawnAt = now
      drawOver(now)
    }
    if (isMoving || isRough || pulses || flight || slide || earth.spin && !isTouched && !earth.calm) wake()
    else last = 0
  }
  function wake() {
    if (!frame && !last) last = performance.now()
    frame ||= requestAnimationFrame(tick)
  }
  function refresh() {
    isStale = true
    wake()
  }
  function changed(now = performance.now()) {
    hover(-1)
    movedAt = now
    clearTimeout(resting)
    resting = setTimeout(() => onTurn?.(view()), 250)
    refresh()
  }
  function isShown(i) {
    const { x, y, z } = see(i), most = 1.1 / reach()
    return z > .05 && Math.abs(x) < most && Math.abs(y) < most
  }

  /** Adds a soft dot to `light` for each place. Its shape is there 16 times, in steps of a quarter of a pixel, so that it glides. */
  function lightDots() {
    const core = (.75 + Math.log2(zoom) * .5) * scale, glow = core * 2.6 + scale, wide = Math.ceil(glow) * 2 + 2, half = wide / 2, strength = Math.min(1, .62 + Math.log2(zoom) * .16)
    if (shapes.core !== core) shapes = Object.assign(Array.from({ length: 16 }, (_, n) => Float32Array.from({ length: wide * wide }, (_, i) => {
      const far = Math.hypot(i % wide - half + .375 - n % 4 / 4, Math.floor(i / wide) - half + .375 - (n >> 2) / 4)
      return strength * (limit(core - far + .5, 0, 1) + .2 * Math.max(0, 1 - (far / glow) ** 2) ** 2)
    })), { core })
    light.fill(0)
    for (const { i, weight } of dots) {
      const { x, y, z } = see(i)
      if (!(z > .03)) continue
      const atX = side / 2 + x * radius, atY = side / 2 - y * radius, left = Math.floor(atX) - half, top = Math.floor(atY) - half
      if (left <= -wide || top <= -wide || left >= side || top >= side) continue
      const shape = shapes[(atY - Math.floor(atY)) * 4 << 2 | (atX - Math.floor(atX)) * 4], much = weight * Math.min(1, z * 3)
      for (let row = Math.max(0, -top); row < wide && top + row < side; row++) {
        const line = (top + row) * side + left
        for (let column = Math.max(0, -left), end = Math.min(wide, side - left); column < end; column++) light[line + column] += shape[row * wide + column] * much
      }
    }
  }

  /** The angle of a point, like Math.atan2, only much faster. It is off by a hundredth of a pixel of the map at most. */
  function angleOf(y, x) {
    const across = Math.abs(x), down = Math.abs(y), part = across > down ? down / across : across / down, square = part * part
    let angle = part * (.99997726 + square * (-.33262347 + square * (.19354346 + square * (-.11643287 + square * (.05265332 - square * .0117212)))))
    if (down >= across) angle = Math.PI / 2 - angle
    if (x < 0) angle = Math.PI - angle
    return y < 0 ? -angle : angle
  }

  /** The globe with its dots. Every pixel finds its own place on the map, which keeps the coast smooth at any size. */
  function paint(isMoving) {
    const sharp = Math.min(1000, Math.round(size * devicePixelRatio)), affordable = Math.sqrt(9 / cost)
    const wanted = !isMoving ? sharp : isRough ? side : affordable < sharp * .85 ? Math.round(Math.max(size * .8, affordable)) : sharp // coarser while it moves, if this computer needs that
    isRough = wanted < sharp
    if (side !== wanted) {
      canvas.width = canvas.height = side = wanted
      image = pen.createImageData(side, side)
      pixels = new Uint32Array(image.data.buffer)
      light = new Float32Array(side * side)
    }
    const start = performance.now()
    scale = side / size
    radius = side / 2 * reach()
    aim()
    lightDots()
    const { dark } = paints, map = land, dotLight = light, out = pixels, wide = side, half = side / 2, tilt = sine, flat = cosine, [seaRed, seaGreen, seaBlue] = paints.sea, [landRed, landGreen, landBlue] = paints.land.map((value, n) => value - paints.sea[n]), [rimRed, rimGreen, rimBlue] = paints.rim
    const [dotRed, dotGreen, dotBlue] = paints.dot, [hotRed, hotGreen, hotBlue] = mix(paints.dot, dark ? [255, 255, 255] : paints.ink, dark ? .6 : .25).map((value, n) => value - paints.dot[n])
    const halo = Math.min(radius * .11, scale * 18), outer = 1 + halo / radius, step = 1 / radius, perPlace = radius * 2 * Math.PI / COLUMNS, contrast = Math.max(1.5, perPlace * 1.3), shelf = dark ? .28 : .3, depth = dark ? .6 : .2
    const grid = zoom < 3 ? 15 : zoom < 9 ? 5 : zoom < 22 ? 2 : 1, perLine = radius * DEGREE * grid / scale, lines = 360 / COLUMNS / grid, toColumn = COLUMNS / 2 / Math.PI, toRow = ROWS / Math.PI, middle = (lng + 180) * COLUMNS / 360
    // Where a pixel is on the map, its height towards the eye, and how long the circle around the axis is there.
    const found = new Float64Array(4), find = (column, y) => {
      const x = (column + .5 - half) * step, z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), up = z * tilt + y * flat, level = Math.sqrt(Math.max(0, 1 - up * up)), u = angleOf(x, z * flat - y * tilt) * toColumn + middle
      found[0] = u < 0 ? u + COLUMNS : u >= COLUMNS ? u - COLUMNS : u
      found[1] = ROWS / 2 - angleOf(up, level) * toRow
      found[2] = z
      found[3] = level
    }
    out.fill(0)
    for (let row = 0; row < wide; row++) {
      const y = (half - row - .5) * step, inside = outer * outer - y * y
      if (inside <= 0) continue
      const reached = Math.sqrt(inside) / step, first = Math.max(0, Math.ceil(half - reached)), end = Math.min(wide, Math.floor(half + reached))
      for (let column = first, at = row * wide + first; column < end;) {
        const x = (column + .5 - half) * step, square = x * x + y * y, far = square > .98 ? (Math.sqrt(square) - 1) / step : -1, fade = 1 - far / halo, haze = far > -1 ? fade * fade * (dark ? .5 : .55) : 0
        if (far >= .5) {
          out[at++] = haze * 255 << 24 | rimBlue << 16 | rimGreen << 8 | rimRed
          column++
          continue
        }
        const cover = far > -.5 ? haze + (1 - haze) * (.5 - far) : 1
        find(column, y)
        let u = found[0], v = found[1], z = found[2], level = found[3], count = 1, uStep = 0, vStep = 0, zStep = 0, levelStep = 0
        // In steps of 8 pixels, with the ones in between spread evenly, which is a lot faster. Only near the edge and the poles one could see it.
        if (z > .45 && level > .3 && column + 8 < end) {
          find(column + 8, y)
          if (found[2] > .45 && found[3] > .3) {
            count = 8
            uStep = (found[0] - u) / 8
            if (uStep < -COLUMNS / 16) uStep += COLUMNS / 8
            vStep = (found[1] - v) / 8
            zStep = (found[2] - z) / 8
            levelStep = (found[3] - level) / 8
          }
        }
        for (const stop = column + count; column < stop; column++, at++) {
          let much = 0
          if (map) {
            const left = u | 0, top = Math.min(ROWS - 1, v | 0), place = (top + 1) * WIDE + left + 1, around = map[place] & 15
            if (around === 9) much = 1
            else if (around) {
              const right = u - left, down = v - top, a = .5 * (1 - right) * (1 - right), c = .5 * right * right, b = 1 - a - c, over = .5 * (1 - down) * (1 - down), under = .5 * down * down, above = place - WIDE, below = place + WIDE
              much = (a * (map[above - 1] >> 4) + b * (map[above] >> 4) + c * (map[above + 1] >> 4)) * over + (a * (map[place - 1] >> 4) + b * (map[place] >> 4) + c * (map[place + 1] >> 4)) * (1 - over - under) + (a * (map[below - 1] >> 4) + b * (map[below] >> 4) + c * (map[below + 1] >> 4)) * under
            }
          }
          const edge = (much - .45) * contrast + .5, part = edge < 0 ? 0 : edge > 1 ? 1 : edge, shallow = (1 - part) * Math.min(1, much * 2) * shelf
          const lit = 1 + ((column + .5 - half) * step * -.44 + y * .56 + z * .7 - .7) * depth, rim = (1 - z) * (1 - z) * (1 - z) * .8
          // The lines of the map, a pixel wide.
          const north = v * lines + .5, east = u * lines + .5, offNorth = Math.abs(north - (north | 0) - .5), offEast = level < .2 ? 1 : Math.abs(east - (east | 0) - .5) * level, off = (offNorth < offEast ? offNorth : offEast) * perLine
          const ground = part + shallow + (off < 1 ? (1 - off) * .14 * (1 - 2 * part) : 0)
          let red = (seaRed + landRed * ground) * lit, green = (seaGreen + landGreen * ground) * lit, blue = (seaBlue + landBlue * ground) * lit
          red += (rimRed - red) * rim
          green += (rimGreen - green) * rim
          blue += (rimBlue - blue) * rim
          const glow = dotLight[at]
          if (glow > 0) {
            const over = glow > 1 ? 1 : glow, hot = glow > 1 ? Math.min(1, (glow - 1) * .2) : 0
            red += (dotRed + hotRed * hot - red) * over
            green += (dotGreen + hotGreen * hot - green) * over
            blue += (dotBlue + hotBlue * hot - blue) * over
          }
          out[at] = cover * 255 << 24 | Math.min(255, blue) << 16 | Math.min(255, green) << 8 | Math.min(255, red)
          u += uStep
          if (u >= COLUMNS) u -= COLUMNS
          v += vStep
          z += zStep
          level += levelStep
        }
      }
    }
    const spent = (performance.now() - start) / side / side - cost
    cost += spent * (spent < 0 ? .4 : .08) // a single slow picture says little
  }

  /** What is drawn above the finished picture: favorites, the station that plays, and the ring in the middle. */
  function drawOver(now) {
    pen.putImageData(image, 0, 0)
    const { ink, back, favorite, now: playing } = paints, half = side / 2, whole = 2 * Math.PI, big = (2.4 + Math.log2(zoom) * .6) * scale
    const paintIn = ([red, green, blue], strength) => `rgb(${red} ${green} ${blue} / ${strength})`
    const spot = i => { const { x, y } = see(i); return [half + x * radius, half - y * radius] }
    const ring = (x, y, far, color, strength, wide) => {
      pen.beginPath()
      pen.arc(x, y, far, 0, whole)
      pen.strokeStyle = paintIn(color, strength)
      pen.lineWidth = wide * scale
      pen.stroke()
    }
    const disc = (x, y, far, color, strength) => {
      pen.beginPath()
      pen.arc(x, y, far, 0, whole)
      pen.fillStyle = paintIn(color, strength)
      pen.fill()
    }
    for (const i of pins) {
      if (!isShown(i)) continue
      const isPlaying = places[i].kind === 2, color = isPlaying ? playing : favorite, far = isPlaying ? big * 1.25 : big, [x, y] = spot(i)
      if (isPlaying) {
        const part = earth.calm ? .45 : now / 1000 / PULSE % 1
        ring(x, y, far * (1 + part * 2.5), playing, (1 - part) ** 1.5, 1.5)
      } else disc(x, y, far * 2, color, .22)
      disc(x, y, far + scale, back, .8)
      disc(x, y, far, color, 1)
    }
    if (hovered >= 0 && isShown(hovered)) ring(...spot(hovered), big + 3.5 * scale, ink, .9, 1.5)
    ring(half, half, 13 * scale, back, .45, 3.5)
    ring(half, half, 13 * scale, ink, .9, 1.4)
  }

  function hover(index) {
    if (index < 0 && hovered < 0) return
    const isNew = index !== hovered
    hovered = index
    canvas.style.cursor = grip ? 'grabbing' : index < 0 ? 'grab' : 'pointer'
    if (index < 0) onHover?.()
    else {
      aim()
      const { x, y } = see(index)
      onHover?.(index, size / 2 + x * length(), size / 2 - y * length())
    }
    if (isNew) {
      isOver = true
      wake()
    }
  }

  canvas.onpointerdown = event => {
    if (event.button) return
    isTouched = true
    flight = slide = undefined
    canvas.setPointerCapture(event.pointerId)
    grip = { startX: event.offsetX, startY: event.offsetY, speed: [0, 0] }
  }
  canvas.onpointermove = event => {
    isTouched = true
    if (!grip) return hover(placeAt(event.offsetX, event.offsetY))
    const { offsetX, offsetY, timeStamp } = event, { x, y } = spotOf(event), isInside = Math.hypot(x, y) < .95
    if (!grip.isDrag) {
      if (Math.hypot(offsetX - grip.startX, offsetY - grip.startY) < 4) return
      hover(-1)
      canvas.style.cursor = 'grabbing'
      Object.assign(grip, { isDrag: true, x, y, time: timeStamp })
      return
    }
    aim()
    const before = [lng, lat], point = pointAt(grip.x, grip.y), straight = lat - (y - grip.y) / DEGREE
    // What is under the mouse stays there, unless it can't: beside the globe, or too close to a pole. The whole globe keeps its tilt when it is turned
    // sideways, like one on a desk: with Europe pinned to the mouse it would end at the north pole.
    if (isInside && Math.hypot(grip.x, grip.y) < .95 && Math.abs(x) < Math.cos(point.up) * .97) turnTo(point, x, y, limit((zoom - 1) / 2, 0, 1), straight)
    else {
      lng = turned(lng - (x - grip.x) / DEGREE)
      lat = limit(straight, -FARTHEST, FARTHEST)
    }
    const seconds = Math.max(.004, (timeStamp - grip.time) / 1000), most = 400 / zoom
    grip.speed = mix(grip.speed, [turned(lng - before[0]) / seconds, (lat - before[1]) / seconds].map(speed => limit(speed, -most, most)), .4)
    Object.assign(grip, { x, y, time: timeStamp })
    changed()
  }
  canvas.onpointerup = canvas.onpointercancel = event => {
    if (!grip) return
    const { isDrag, speed, time } = grip
    grip = undefined
    canvas.style.cursor = 'grab'
    if (isDrag && !earth.calm && event.timeStamp - time < 60) slide = { lng: speed[0], lat: speed[1] }
    wasDrag = isDrag
    wake()
  }
  canvas.onpointerleave = () => grip || hover(-1)
  canvas.onclick = event => {
    const index = wasDrag || event.detail > 1 ? -1 : placeAt(event.offsetX, event.offsetY)
    if (index >= 0) onPick?.(index)
  }
  canvas.ondblclick = event => {
    aim()
    const { x, y } = spotOf(event)
    if (Math.hypot(x, y) > 1) return
    const { up, around } = pointAt(x, y)
    fly({ lat: up / DEGREE, lng: around / DEGREE, zoom: zoom * 2.5 }, .5)
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    isTouched = true
    zoomBy(Math.exp(-event.deltaY * (event.ctrlKey ? .01 : .0025)), event) // two fingers on a touchpad come as small steps with ctrl
  }, { passive: false })
  canvas.onkeydown = event => {
    const { key } = event, goal = aimed(), far = visible() / DEGREE * .35
    const turn = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[key], factor = { '+': 1.5, '=': 1.5, '-': 1 / 1.5 }[key]
    if (event.ctrlKey || event.altKey || !turn && !factor && key !== 'Enter') return
    event.preventDefault()
    event.stopPropagation()
    isTouched = true
    if (turn) fly({ ...goal, lat: goal.lat + turn[0] * far, lng: goal.lng + turn[1] * far / Math.max(.2, Math.cos(goal.lat * DEGREE)) }, .3)
    else if (factor) zoomBy(factor)
    else if (near(1).length) onPick?.(near(1)[0])
  }

  function resize() {
    size = Math.min(canvas.clientWidth, canvas.clientHeight)
    refresh()
  }
  const earth = { put, look, view, near, colors, resize, draw: refresh, calm: false, spin: false }
  Object.assign(canvas.style, { touchAction: 'none', cursor: 'grab' })
  canvas.tabIndex = 0
  colors({})
  new ResizeObserver(resize).observe(canvas) // also tells when it comes back after it was hidden
  unpack()
  return earth
}

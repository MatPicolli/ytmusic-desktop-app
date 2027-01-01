// The visualizers in space: Galaxy 3D, Collision, Chladni plate and Timbre space. Each is made by a function that gets the
// `stage`: the sound and the brushes of newVisual() in visual.js. What changes with the size is read anew for each picture.

/** Directions that are spread evenly around a middle. */
const evenWays = count => Array.from({ length: count }, (_, i) => {
  const y = 1 - (i + .5) * 2 / count, wide = Math.sqrt(1 - y * y), turn = i * 2.39996
  return [wide * Math.cos(turn), y, wide * Math.sin(turn)]
})

/**
 * A galaxy that tumbles through space. Each star belongs to a part of the sound, the higher the farther out. Beats push
 * it into another turn, send a wave through the disc that throws its stars up and down, and make the core shoot out jets.
 */
function newGalaxy3d(stage) {
  const { levels, jumps, ear, mesh, MESH, WIDE, chance, between, ease, dot, fade, spread, developSoft, galaxyPlace } = stage
  const COUNT = 6400, RINGS = 64, SKY = 260, JET = 130, FLARES = 10
  const numbers = size => new Float32Array(size)
  const ownX = numbers(COUNT), ownY = numbers(COUNT), ownZ = numbers(COUNT), size = numbers(COUNT), ring = new Uint8Array(COUNT), isLoose = new Uint8Array(COUNT)
  const cos = numbers(RINGS), sin = numbers(RINGS), wide = numbers(RINGS), lift = numbers(RINGS), thick = numbers(RINGS), glow = numbers(RINGS), tone = numbers(RINGS)
  const blur = numbers(WIDE * WIDE * 2), sky = evenWays(SKY), spare = i => chance(i) + chance(i + .31) + chance(i + .62) - 1.5
  for (let i = 0; i < COUNT; i++) {
    let far, turn, high
    const part = i % 20
    if (part < 4) { // the core, a flat ball
      const [x, y, z] = [spare(i + .1), spare(i + .2), spare(i + .3)], reach = .2
      ownX[i] = x * reach
      ownY[i] = y * reach
      ownZ[i] = z * reach * .75
      far = Math.hypot(ownX[i], ownY[i])
    } else if (part === 4) { // old stars all around
      const [x, y, z] = sky[i % SKY], reach = .35 + .75 * chance(i + .4) ** .7
      ownX[i] = x * reach
      ownY[i] = z * reach
      ownZ[i] = y * reach * .8
      far = reach
      isLoose[i] = 1
    } else {
      far = .07 + .99 * chance(i) ** .85
      const arm = [0, 2, 0, 2, 0, 2, 1, 3][i % 8] * Math.PI / 2 - Math.log(far + .03) * 2.5
      turn = part < 17 ? arm + spare(i + .1) * (.3 + .35 * chance(i + .4) ** 2) : chance(i + .3) * 2 * Math.PI
      // Some are born in clouds along the arms.
      if (part === 5) turn = [0, 2][i % 2] * Math.PI / 2 - Math.log((far = .2 + .75 * chance((i / 320 | 0) + .77) + spare(i + .8) * .03) + .03) * 2.5 + spare(i + .6) * .07
      high = spare(i + .5) * (.03 + .1 * Math.max(0, .4 - far))
      ownX[i] = Math.cos(turn) * far
      ownY[i] = Math.sin(turn) * far
      ownZ[i] = high
    }
    ring[i] = Math.min(RINGS - 1, far / 1.1 * RINGS)
    size[i] = (.3 + .7 * chance(i + .9) ** 3) * (part < 4 ? .4 : 1) + (i % 29 ? 0 : 1.5) + (part === 5 ? .35 : 0)
  }
  for (let i = 0; i < RINGS; i++) tone[i] = Math.min(27, 1 + i / RINGS * 27)
  const angle = [-.95, .25, .3], speed = [0, 0, 0], middle = { x: 0, y: 0 }, flares = Array.from({ length: FLARES }, () => ({ star: 0, left: 0 }))
  let spin = 0, twist = 0, twistSpeed = 0, shock = 9, force = 0, jet = 0, flight = 0, near = 0, nextFlare = 0
  return () => {
    const { seconds, width, height, light, tint, loud, bass, pulse, round, looks } = stage, pace = looks.galaxySpeed ?? 1
    // It turns on all three axes, each at its own pace, and every beat gives it another push.
    const calm = [.17, .11, .07]
    if (ear.beat) {
      shock = 0
      force = ear.beat
      twistSpeed += 2.6 * ear.beat
      speed[0] += (Math.random() * 1.5 + .2) * ear.beat * (speed[0] < 0 && Math.random() < .5 ? -1 : 1)
      speed[1] += (Math.random() * 2 - 1) * 1.5 * ear.beat
      speed[2] += (Math.random() * 2 - 1) * 1.1 * ear.beat
    }
    if (ear.drop) near = 1
    near *= Math.exp(-1.1 * seconds)
    for (let n = 0; n < 3; n++) {
      speed[n] += (calm[n] * (.5 + loud * 2.2) - speed[n]) * ease(1.5)
      angle[n] = (angle[n] + speed[n] * seconds * pace) % (2 * Math.PI)
    }
    spin = (spin + seconds * (.22 + loud * .75 + pulse * .9) * pace) % (2 * Math.PI)
    // The arms swing after the core like on a spring.
    twistSpeed += (-26 * twist - 3.4 * twistSpeed) * seconds
    twist += twistSpeed * seconds
    shock += seconds * 1.5
    jet += ((ear.beat ? ear.beat * 1.3 : 0) - jet) * ease(ear.beat ? 60 : 2.2)
    flight += seconds * (.7 + loud)
    for (let i = 0; i < RINGS; i++) {
      const radius = i / RINGS * 1.1, band = tone[i] | 0, level = levels[band], jump = jumps[band], turn = spin + twist * (1 - radius) * .9, close = Math.exp(-(((radius - shock) * 7) ** 2)) * force * Math.max(0, 1 - shock * .55)
      cos[i] = Math.cos(turn)
      sin[i] = Math.sin(turn)
      wide[i] = 1 + close * .22 + pulse * .05
      lift[i] = close * .3 + Math.sin(radius * 9 - flight * 2.4) * .05 * (.4 + loud)
      thick[i] = 1 + jump * level * 4 + close * 3
      glow[i] = (.1 + .3 * level + 1 * jump * level + close * .8) * Math.min(1, .5 + radius)
    }
    const [[cosA, sinA], [cosB, sinB], [cosC, sinC]] = angle.map(turn => [Math.cos(turn), Math.sin(turn)])
    // The three turns as one: what of each own direction goes across, down, and towards the eye.
    const a = cosC * cosB, b = cosC * sinB * sinA - sinC * cosA, c = cosC * sinB * cosA + sinC * sinA
    const d = sinC * cosB, e = sinC * sinB * sinA + cosC * cosA, f = sinC * sinB * cosA - cosC * sinA
    const g = -sinB, h = cosB * sinA, k = cosB * cosA
    galaxyPlace(middle)
    const unit = Math.min(width, height) / 2 * (round ? .98 : 1.2), midX = width / 2 * (1 + middle.x), midY = height / 2 * (1 + middle.y), eye = 2.9 - bass * .25 - pulse * .3 - near * .8, lens = 2.75
    const keep = .5, part = 1 - keep ** (seconds * 30)
    fade(keep)
    // The stars far behind turn with it: that is what makes it feel like flying around it.
    for (let i = 0; i < SKY; i++) {
      const [x, y, z] = sky[i], toEye = g * x + h * y + k * z
      if (toEye > -.25) continue
      const far = unit * 1.5 / -toEye, band = 18 + i % 13
      dot(width / 2 + (a * x + b * y + c * z) * far, height / 2 + (d * x + e * y + f * z) * far, part * (.14 + .5 * chance(i + .2) ** 3 + jumps[band] * levels[band] * .9), band)
    }
    mesh.fill(0)
    const toColumn = MESH / width, toRow = MESH / height
    const limit = Math.min(width, height) / 190
    for (let i = 0; i < COUNT; i++) {
      const at = ring[i], x0 = ownX[i] * wide[at], y0 = ownY[i] * wide[at], x = x0 * cos[at] - y0 * sin[at], y = x0 * sin[at] + y0 * cos[at], z = isLoose[i] ? ownZ[i] * wide[at] : ownZ[i] * thick[at] + (i & 1 ? lift[at] : -lift[at])
      const toEye = eye - (g * x + h * y + k * z), zoom = lens / toEye
      if (toEye < .3) continue
      const atX = midX + (a * x + b * y + c * z) * zoom * unit, atY = midY + (d * x + e * y + f * z) * zoom * unit
      const strength = size[i] * glow[at] * zoom * zoom * part * 1.5, band = tone[at]
      if (strength > .3 * part && zoom * size[i] * limit > 1.5) { // large ones are round
        dot(atX, atY, strength * .5, band)
        dot(atX - .8, atY, strength * .25, band)
        dot(atX + .8, atY, strength * .25, band)
        dot(atX, atY - .8, strength * .25, band)
        dot(atX, atY + .8, strength * .25, band)
      } else dot(atX, atY, strength, band)
      const column = atX * toColumn | 0, row = atY * toRow | 0
      if (column > 0 && row > 0 && column < MESH && row < MESH) {
        const cell = (row * WIDE + column) * 2
        mesh[cell] += strength
        mesh[cell + 1] += strength * band
      }
    }
    // The mist between them is their own light, blurred, with the core on top.
    for (let turn = 0; turn < 3; turn++) {
      for (let at = WIDE * 2 + 2; at < (WIDE * MESH - 1) * 2; at++) blur[at] = mesh[at] * .28 + (mesh[at - 2] + mesh[at + 2] + mesh[at - WIDE * 2] + mesh[at + WIDE * 2]) * .18
      mesh.set(blur)
    }
    const core = (.25 + bass * .28 + pulse * .65) * part, spreads = .006 + pulse * .008
    for (let i = 0; i < WIDE * WIDE; i++) {
      const x = (i % WIDE / MESH * width - midX) / unit, y = (Math.floor(i / WIDE) / MESH * height - midY) / unit, bright = core * (spreads / (spreads + x * x + y * y)) - .012 * part
      mesh[i * 2] = mesh[i * 2] * .035 + (bright > 0 ? bright : 0)
      mesh[i * 2 + 1] = mesh[i * 2 + 1] * .035 + (bright > 0 ? bright * 3 : 0)
    }
    spread()
    // Two jets out of the core, along the axis.
    if (jet > .04) for (let i = 0; i < JET * 2; i++) {
      const way = i & 1 ? 1 : -1, along = (chance(i + .1) + flight * (.9 + chance(i + .6) * .5)) % 1, curl = along * 16 - flight * 9 + (i & 2 ? Math.PI : 0), off = .012 + along * .07
      const x = Math.cos(curl) * off, y = Math.sin(curl) * off, z = way * (.08 + along * (.55 + jet * .75)), zoom = lens / (eye - (g * x + h * y + k * z))
      dot(midX + (a * x + b * y + c * z) * zoom * unit, midY + (d * x + e * y + f * z) * zoom * unit, jet * (1 - along) ** 1.4 * zoom * part * 1.9, 27 - along * 9)
    }
    // Sharp tones light up single stars.
    if (ear.snap) for (let n = 0; n < 3; n++) Object.assign(flares[nextFlare++ % FLARES], { star: 29 * (1 + Math.random() * (COUNT / 29 - 2) | 0), left: .6 + ear.snap * .4 })
    for (const flare of flares) {
      if (flare.left < .03) continue
      const i = flare.star, at = ring[i], x = ownX[i] * cos[at] - ownY[i] * sin[at], y = ownX[i] * sin[at] + ownY[i] * cos[at], z = ownZ[i], zoom = lens / (eye - (g * x + h * y + k * z))
      const atX = midX + (a * x + b * y + c * z) * zoom * unit, atY = midY + (d * x + e * y + f * z) * zoom * unit, reach = unit * .11 * flare.left * zoom
      for (let step = -reach; step <= reach; step += .7) {
        const strength = flare.left * (1 - Math.abs(step) / reach) ** 2 * part * 1.4
        dot(atX + step, atY, strength, 29)
        dot(atX, atY + step, strength, 29)
      }
      flare.left *= Math.exp(-5 * seconds)
    }
    developSoft(.85)
  }
}

/**
 * Two beams that speed up towards each other, and meet with the beat: it waits about as long as between the last beats.
 * What flies out is the sound of that moment, one direction for each tone. The towers around it show it all the time.
 */
function newCollision(stage) {
  const { levels, jumps, ear, mesh, MESH, WIDE, between, ease, dot, line, flow, spread, developSoft } = stage
  const COUNT = 1100, RINGS = 10, TOWERS = 64
  const numbers = size => new Float32Array(size)
  const x = numbers(COUNT), y = numbers(COUNT), goX = numbers(COUNT), goY = numbers(COUNT), left = numbers(COUNT), whole = numbers(COUNT), tone = numbers(COUNT), curl = numbers(COUNT), heavy = numbers(COUNT)
  const waves = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, far: 9, fast: 0, strength: 0, tone: 0 })), flashes = Array.from({ length: 6 }, () => ({ x: 0, y: 0, left: 0, tone: 0, size: 1 })), shown = numbers(TOWERS)
  const beams = Array.from({ length: 6 }, (_, i) => ({ x: 9, y: 9, tone: [1, 4, 9, 13, 18, 24][i], isIn: false }))
  const rest = numbers(8).fill(1) // how long ago each of the middle and high parts had its own small hit
  let next = 0, nextWave = 0, nextFlash = 0, since = 0, pace = .6, lean = Math.random() * 6, charge = 0, turn = 0, shake = 0
  function shoot(fromX, fromY, angle, fast, life, band, bend = 0, weight = 0) {
    const i = next = (next + 1) % COUNT
    x[i] = fromX
    y[i] = fromY
    goX[i] = Math.cos(angle) * fast
    goY[i] = Math.sin(angle) * fast
    left[i] = whole[i] = life
    tone[i] = band
    curl[i] = bend
    heavy[i] = weight
  }
  const shock = (atX, atY, fast, strength, band) => Object.assign(waves[nextWave = (nextWave + 1) % RINGS], { x: atX, y: atY, far: 0, fast, strength, tone: band })
  const flash = (atX, atY, strength, band, size) => Object.assign(flashes[nextFlash = (nextFlash + 1) % flashes.length], { x: atX, y: atY, left: strength, tone: band, size })
  /** Everything flies apart. The louder a tone is, the more goes its way and the faster. */
  function explode(atX, atY, force) {
    for (let band = 0; band < BANDS; band++) {
      const level = levels[band], jump = jumps[band], many = (level * 2.2 + jump * 4.5) * force
      for (let n = Math.random(); n < many; n++) {
        const side = n % 2 < 1 ? 1 : -1, angle = lean + side * (band + Math.random() * 1.6) / BANDS * Math.PI
        shoot(atX, atY, angle, (.25 + 2.8 * level * jump + Math.random() ** 2 * 2.4) * (.5 + force * .6), .35 + Math.random() * .8, band)
      }
    }
    for (let n = 0; n < 14 * force; n++) shoot(atX, atY, Math.random() * 7, .25 + Math.random() * .8 * force, .9 + Math.random() * .9, 1 + Math.random() * 7, 0, .5 + Math.random()) // debris
    for (let n = 0; n < 9 * force; n++) shoot(atX, atY, Math.random() * 7, .7 + Math.random() * .8, 1 + Math.random() * .7, 9 + Math.random() * 22, (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 7)) // charged ones, that curl up
    shock(atX, atY, 1.9 + force * .9, force, 2)
    shock(atX, atY, 1.1 + force * .5, force * .6, 14)
    flash(atX, atY, .8 + force * .6, 2, 1)
  }
  return () => {
    const { seconds, width, height, loud, bass, pulse, round } = stage, unit = Math.min(width, height) / 2 * (round ? .97 : .95), midX = width / 2, midY = height / 2
    const scale = Math.max(1, unit / 95), reachX = midX / unit, reachY = midY / unit
    turn += seconds * (.05 + loud * .12)
    since += seconds
    shake *= Math.exp(-9 * seconds)
    // ---- what happens
    const progress = since / pace
    if (ear.beat) {
      if (since > .25 && since < 1.6) pace += (between(since, .33, 1.3) - pace) * .45
      const force = between(ear.beat * (.55 + bass * .75), .25, 1.35), atX = (Math.random() - .5) * .1, atY = (Math.random() - .5) * .1
      explode(atX, atY, force)
      if (ear.drop) { // the music sets in
        explode(atX, atY, 1.3)
        shock(atX, atY, 3.6, 1.2, 24)
      }
      shake = force
      since = 0
      lean += .9 + Math.random() * .8
      charge = 0
    }
    charge = Math.min(1, charge + seconds * (.3 + loud) * 1.2)
    rest.forEach((ago, i) => { // high and middle tones have their own, smaller ones, each on its own side
      const from = 8 + i * 3, jump = Math.max(jumps[from], jumps[from + 1], jumps[from + 2]), level = Math.max(levels[from], levels[from + 1], levels[from + 2])
      rest[i] = ago + seconds
      if (jump < .55 || level < .2 || ago < .28 + i * .02 || Math.random() > .5) return
      rest[i] = 0
      const side = Math.random() < .5 ? 1 : -1, angle = lean * .3 + turn + side * (i + 1) / 9 * Math.PI, far = .45 + Math.random() * .32, atX = Math.cos(angle) * far * Math.min(1.5, reachX), atY = Math.sin(angle) * far
      const way = Math.random() * 3.14, many = 7 + jump * level * 22
      for (let n = 0; n < many; n++) shoot(atX, atY, Math.random() * 7, .2 + Math.random() * (.7 + level * .7), .2 + Math.random() * .4, from + Math.random() * 3)
      for (const end of [0, Math.PI]) for (let n = 0; n < 4; n++) shoot(atX + Math.cos(way + end) * (.1 + n * .03), atY + Math.sin(way + end) * (.1 + n * .03), way + end + Math.PI, 1.6, .09, from)
      shock(atX, atY, .9, .3 * level, from)
      flash(atX, atY, .35 * level + .1, from, .3)
    })

    // ---- the smoke of the last ones, which the shock waves push along
    for (let steps = seconds * 30; steps > 0; steps -= 1) {
      const part = Math.min(1, steps), grow = 1 - .012 * part
      for (let i = 0; i < WIDE * WIDE; i++) {
        const atX = (i % WIDE / MESH * width - midX) / unit, atY = (Math.floor(i / WIDE) / MESH * height - midY) / unit
        let fromX = atX * grow + Math.sin(atY * 7 + turn * 9) * .0035 * part, fromY = atY * grow + Math.sin(atX * 6 - turn * 8) * .0035 * part
        for (const wave of waves) {
          if (wave.strength < .03) continue
          const offX = atX - wave.x, offY = atY - wave.y, far = Math.sqrt(offX * offX + offY * offY) + .001, off = (far - wave.far) * 7
          if (off > 2 || off < -2) continue
          const push = (1 - off * off / 4) ** 2 * wave.strength * .085 * part / far
          fromX -= offX * push
          fromY -= offY * push
        }
        mesh[i * 2] = fromX * unit + midX
        mesh[i * 2 + 1] = fromY * unit + midY
      }
      flow(.77 ** part)
    }
    const shakeX = Math.sin(since * 90) * shake * unit * .012, shakeY = Math.cos(since * 77) * shake * unit * .012, toX = at => midX + at * unit + shakeX, toY = at => midY + at * unit + shakeY
    /** Adds the light of something that moved from here to there. */
    function streak(fromX, fromY, atX, atY, strength, band, thick) {
      const long = Math.hypot(atX - fromX, atY - fromY), steps = Math.min(400, Math.ceil(long / .9) || 1)
      for (let step = 1; step <= steps; step++) {
        const part = step / steps, px = fromX + (atX - fromX) * part, py = fromY + (atY - fromY) * part, bright = strength * (.45 + .55 * part)
        dot(px, py, bright, band)
        if (thick > 1.4) {
          dot(px + thick * .5, py, bright * .6, band)
          dot(px - thick * .5, py, bright * .6, band)
          dot(px, py + thick * .5, bright * .6, band)
          dot(px, py - thick * .5, bright * .6, band)
        }
      }
    }

    // ---- the towers around it
    const inner = .8, isWide = !round
    for (let i = 0; i < TOWERS; i++) {
      const band = i < BANDS ? i : TOWERS - 1 - i, angle = (i + .5) / TOWERS * 2 * Math.PI + Math.PI / 2, goal = levels[band] * (.35 + .65 * jumps[band])
      shown[i] += (goal - shown[i]) * ease(goal > shown[i] ? 30 : 7)
      const across = Math.cos(angle) * (isWide ? reachX * .97 : 1), down = Math.sin(angle) * (isWide ? reachY * .97 : 1), end = inner + .02 + shown[i] * .17
      line(toX(across * inner), toY(down * inner), toX(across * (inner + .012)), toY(down * (inner + .012)), scale, .16, band)
      if (shown[i] > .03) line(toX(across * (inner + .025)), toY(down * (inner + .025)), toX(across * end), toY(down * end), scale * 1.6, .2 + shown[i] * .7, band)
    }

    // ---- the beams
    const many = loud > .03 ? 2 + Math.min(4, loud * 9 | 0) : 0
    /** Where a beam is then, into its x and y. They come in on a spiral, faster and faster, and circle closely until the beat is there. */
    function steer(beam, i, since) {
      const progress = since / pace, come = between(progress) ** 1.8, pair = i >> 1, far = (1 - come) * (1.25 + pair * .22) + .1 + .03 * Math.sin(since * 20 + i), angle = lean + (i & 1) * Math.PI + pair * 1.05 + come * 3.4 + Math.max(0, progress - 1) * 7
      beam.x = Math.cos(angle) * far * (1 + (reachX - 1) * (1 - come))
      beam.y = Math.sin(angle) * far
      return come
    }
    beams.forEach((beam, i) => {
      if (i >= many) return void (beam.isIn = false)
      const { x: fromX, y: fromY, isIn, tone: band } = beam, bright = .45 + levels[band] * .8
      if (ear.beat) { // into the middle, and then from the outside again
        if (isIn) streak(toX(fromX), toY(fromY), toX(0), toY(0), .8 * bright, band, scale * 2.3)
        steer(beam, i, 0)
        beam.isIn = true
        return
      }
      for (let step = 1, x = fromX, y = fromY; step <= 5; step++) {
        const come = steer(beam, i, Math.max(0, since - seconds * (1 - step / 5)))
        if (isIn && Math.abs(beam.x - x) + Math.abs(beam.y - y) < 1) streak(toX(x), toY(y), toX(beam.x), toY(beam.y), (.25 + .55 * come) * bright, band, scale * (1 + come * 1.3))
        x = beam.x
        y = beam.y
      }
      beam.isIn = true
      if (progress > .7 && Math.random() < .5) shoot(beam.x, beam.y, Math.atan2(fromY - beam.y, fromX - beam.x) + (Math.random() - .5), .3, .25, band + 4)
    })

    // ---- all that flies
    for (let i = 0; i < COUNT; i++) {
      if (left[i] <= 0) continue
      const fromX = x[i], fromY = y[i], age = left[i] / whole[i], slow = Math.exp(-(heavy[i] ? 1.1 : curl[i] ? .9 : 2.3) * seconds)
      left[i] -= seconds
      if (curl[i]) {
        const bend = curl[i] * seconds * (1 + 2.2 * (1 - age)), c = Math.cos(bend), s = Math.sin(bend), go = goX[i]
        goX[i] = go * c - goY[i] * s
        goY[i] = go * s + goY[i] * c
      }
      goX[i] *= slow
      goY[i] *= slow
      x[i] += goX[i] * seconds
      y[i] += goY[i] * seconds
      if (Math.abs(x[i]) > reachX + .2 || Math.abs(y[i]) > reachY + .2) { left[i] = 0; continue }
      if (heavy[i]) { // a piece that tumbles and cools down
        const size = heavy[i] * .03 * unit * (.5 + .5 * age), spin = left[i] * 9 + i, atX = toX(x[i]), atY = toY(y[i]), bright = age ** .7 * .95
        line(atX + Math.cos(spin) * size, atY + Math.sin(spin) * size, atX + Math.cos(spin + 2.3) * size, atY + Math.sin(spin + 2.3) * size, scale, bright, tone[i])
        line(atX + Math.cos(spin + 2.3) * size, atY + Math.sin(spin + 2.3) * size, atX + Math.cos(spin + 4) * size * .7, atY + Math.sin(spin + 4) * size * .7, scale, bright, tone[i])
      } else streak(toX(fromX), toY(fromY), toX(x[i]), toY(y[i]), curl[i] ? .26 * age + .06 : Math.min(age * .5, (1 - age) * 2.4 + .05), tone[i], scale)
    }

    // ---- shock waves and light
    for (const wave of waves) {
      if (wave.strength < .03) continue
      const steps = Math.min(1100, wave.far * unit * 6.4 | 0) + 8, edge = wave.strength * .27, size = wave.far * unit
      for (let step = 0; step < steps; step++) {
        const angle = step / steps * 2 * Math.PI, c = Math.cos(angle), s = Math.sin(angle), atX = toX(wave.x), atY = toY(wave.y)
        dot(atX + c * size, atY + s * size, edge, wave.tone)
        dot(atX + c * (size - 1.3 * scale), atY + s * (size - 1.3 * scale), edge * .5, wave.tone)
      }
      wave.far += wave.fast * seconds
      wave.fast *= Math.exp(-.9 * seconds)
      wave.strength *= Math.exp(-3.1 * seconds)
    }
    for (let i = 0; i < WIDE * WIDE; i++) {
      const atX = (i % WIDE / MESH * width - midX) / unit, atY = (Math.floor(i / WIDE) / MESH * height - midY) / unit
      const core = (.006 + charge * .014 + pulse * .014) * (loud > .02 ? .012 / (.012 + atX * atX + atY * atY) : 0)
      let sum = core, tinted = core * 5
      for (const one of flashes) {
        if (one.left < .03) continue
        const offX = atX - one.x, offY = atY - one.y, size = .03 * one.size, bright = Math.max(0, one.left * size / (size + offX * offX + offY * offY) - .025 * one.left) * .05
        sum += bright
        tinted += bright * one.tone
      }
      mesh[i * 2] = sum
      mesh[i * 2 + 1] = tinted
    }
    for (const one of flashes) one.left *= Math.exp(-8 * seconds)
    spread()
    developSoft(1.1)
  }
}

/** How wide a violin is at this height, from -1 at the top to 1, in half heights. */
const violinAt = y => {
  const bow = (middle, high, wide) => wide * Math.sqrt(Math.max(0, 1 - Math.abs((y - middle) / high) ** 2.3)) // the round parts above and below
  const waist = y > -.42 && y < .3 ? .355 + .55 * Math.abs(y + .04) ** 2.2 : 0
  return Math.max(bow(-.52, .46, .48), bow(.46, .52, .6), waist)
}
/**
 * The plates: `inside` is how far a place is from the edge, and `ways` are the figures in which the plate can swing,
 * from deep to high tones. Each is a function of the place, from -1 to 1 each way.
 */
const PLATE_KINDS = {
  Square: {
    inside: (x, y) => 1 - Math.max(Math.abs(x), Math.abs(y)),
    ways: () => [[1, 3, 1], [0, 4, 1], [1, 3, -1], [2, 4, -1], [1, 5, 1], [3, 5, -1], [2, 4, 1], [0, 6, -1], [1, 5, -1], [2, 6, 1], [3, 5, 1], [4, 6, -1], [1, 7, 1], [3, 7, -1], [2, 6, -1], [5, 7, 1], [2, 8, -1], [3, 7, 1], [4, 8, 1], [5, 9, -1], [4, 8, -1]].map(([n, m, sign]) => (x, y) => {
      const right = (x + 1) / 2 * Math.PI, down = (y + 1) / 2 * Math.PI
      return (Math.cos(n * right) * Math.cos(m * down) + sign * Math.cos(m * right) * Math.cos(n * down)) * .6
    }),
  },
  Round: {
    inside: (x, y) => 1 - Math.hypot(x, y),
    // How many lines go through the middle, and how close the rings are: where a round plate with a free edge can swing.
    ways: () => [[4, 5.32], [2, 6.71], [5, 6.42], [3, 8.02], [0, 7.02], [6, 7.5], [4, 9.28], [8, 9.65], [2, 9.97], [5, 10.52], [3, 11.35], [6, 11.73], [0, 10.17], [4, 12.68], [8, 14.12], [12, 13.88], [3, 14.59], [5, 13.99], [6, 15.27], [4, 15.96], [8, 18], [12, 18.74]].map(([lines, close]) => {
      let rings, most
      return (x, y) => {
        rings ??= Float32Array.from({ length: 66 }, (_, i) => { // Bessel's function
          let sum = 0
          for (let step = 0; step < 40; step++) sum += Math.cos(lines * (step + .5) / 40 * Math.PI - close * i / 64 * Math.sin((step + .5) / 40 * Math.PI))
          return sum / 40
        })
        most ??= Math.max(...rings.map(Math.abs))
        const far = Math.min(1, Math.hypot(x, y)) * 64, at = far | 0, value = (rings[at] + (rings[at + 1] - rings[at]) * (far - at)) / most * Math.cos(lines * (Math.atan2(y, x) + Math.PI / 2))
        // With many lines the middle rests, and the sand would lie there as it fell. A little of a swing with a ring moves it.
        const near = lines > 4 ? far / 64 * close / (lines - 1) : 1
        return near < 1 ? value + .55 * Math.cos(near * Math.PI * 1.5) * (1 - near * near) : value
      }
    }),
  },
  Hexagon: {
    inside: (x, y) => .87 - Math.max(Math.abs(y), Math.abs(x) * .866 + Math.abs(y) * .5),
    ways: () => Array.from({ length: 20 }, (_, i) => { const close = 3.6 + i * .72, lean = i % 3 === 1 ? Math.PI / 6 : 0, more = i % 3 === 2 ? .75 : 0; return (x, y) => sixWaves(x, y, close, lean, 0) * (1 - more * .5) + more * sixWaves(x, y, close * .58, Math.PI / 6, 0) }),
  },
  Triangle: {
    inside: (x, y) => .52 - Math.max(y - .22, Math.abs(x) * .866 - (y - .22) * .5),
    ways: () => Array.from({ length: 20 }, (_, i) => { const close = 4.2 + i * .8; return (x, y) => sixWaves(x, y - .22, close, Math.PI / 2, i % 2 ? .9 : 0) }),
  },
  Violin: {
    inside(x, y) {
      // Its two holes are shaped like an f.
      const s = (y - .1) / .24, far = Math.abs(Math.abs(x) - .255 - .035 * Math.sin(s * 2.6) - .03 * s)
      return Math.min(violinAt(y) - Math.abs(x), .99 - Math.abs(y), Math.abs(s) < 1 ? far - .017 : 1, Math.hypot(Math.abs(x) - .2, y + .15) - .03, Math.hypot(Math.abs(x) - .315, y - .35) - .034)
    },
    ways: () => [[0, 2, 0], [2, 1, .5], [2, 2, .3], [0, 3, .6], [2, 3, -.5], [0, 4, .7], [2, 4, .6], [4, 2, .5], [2, 5, -.7], [4, 3, .6], [0, 6, .8], [4, 5, -.6], [2, 7, .7], [4, 6, .6], [6, 4, -.6], [4, 8, .7], [6, 7, .6], [6, 9, -.7]].map(([across, down, bend]) => (x, y) => {
      const beside = x / (violinAt(Math.max(-.93, Math.min(.93, y))) + .02), along = (y + 1) / 2 * Math.PI
      return Math.cos(across * (beside + 1) / 2 * Math.PI) * Math.cos(down * along) * .75 + bend * .6 * Math.cos((across + 2) * (beside + 1) / 2 * Math.PI) * Math.cos(Math.max(0, down - 2) * along)
    }),
  },
}
/** Three waves that cross each other at equal angles. */
function sixWaves(x, y, close, lean, shift) {
  let sum = 0
  for (let n = 0; n < 3; n++) sum += Math.cos(close * (x * Math.cos(lean + n * 2 / 3 * Math.PI) + y * Math.sin(lean + n * 2 / 3 * Math.PI)) + shift)
  return sum / 2.2
}

/**
 * Sand on a metal plate that the music makes swing. The grains jump away from where it swings and stay where it rests, so
 * they draw its figure. Deep tones make large figures, high ones fine ones, and two at once blend. A beat throws the sand up.
 */
function newPlate(stage) {
  const { levels, jumps, ear, numbers, shades, between, ease, chance } = stage
  const GRID = 72, LINE = GRID + 1, MOST = 18000, TRIES = 97, CELLS = 256
  const gx = new Float32Array(MOST), gy = new Float32Array(MOST), hop = new Float32Array(MOST), field = new Float32Array(LINE * LINE), slopeX = new Float32Array(LINE * LINE), slopeY = new Float32Array(LINE * LINE)
  const sands = new Float32Array(64 * 3) // the color of the sand, from the shadow to the light
  const luck = Float32Array.from({ length: 4096 }, () => Math.random() * 2 - 1) // quicker than asking for each grain
  const isPlate = new Uint8Array(CELLS * CELLS) // where sand can lie: working it out for each grain would take longer than all the rest
  let kind, plate, figures, maps, weights, tired, main = 7, second = 11, since = 0, drive = 0, thump = 0, swing = 0, lucky = 0, placed = 0
  const place = i => { // somewhere on the plate
    let x, y
    do {
      x = Math.random() * 2 - 1
      y = Math.random() * 2 - 1
    } while (plate.inside(x, y) < .01)
    gx[i] = x
    gy[i] = y
  }
  function start(name) {
    kind = name
    plate = PLATE_KINDS[name]
    for (let i = 0; i < isPlate.length; i++) isPlate[i] = plate.inside((i % CELLS + .5) / CELLS * 2 - 1, (Math.floor(i / CELLS) + .5) / CELLS * 2 - 1) < .012 ? 0 : 1
    maps = []
    figures = plate.ways()
    weights = new Float32Array(figures.length)
    tired = new Float32Array(figures.length)
    main = 7
    second = 11
    since = 0
    weights[main] = 1
    placed = 0
  }
  const mapOf = way => maps[way] ??= Float32Array.from({ length: LINE * LINE }, (_, i) => figures[way](i % LINE / GRID * 2 - 1, Math.floor(i / LINE) / GRID * 2 - 1))
  return () => {
    const { sheet, seconds, width, height, pixels, light, loud, bass, pulse, round, looks } = stage
    const wanted = looks.plate && looks.plate !== 'Like the picture' ? looks.plate : round ? 'Round' : 'Square'
    if (wanted !== kind) start(wanted)
    // ---- which figure: that of the part of the sound that stands out, for a while
    const ways = figures.length
    since += seconds
    let best = main, most = -1, other = second, next = -1
    for (let way = 0; way < ways; way++) {
      const at = way / (ways - 1) * 19, band = at | 0, strong = jumps[band] * .9 + jumps[band + 1] * .5 + levels[band] * .5
      tired[way] += ((way === main ? 1 : way === second ? .35 : 0) - tired[way]) * ease(way === main ? .16 : .1)
      const score = strong * (1.15 - .25 * way / ways) - tired[way] * 1.5
      if (score > most) [next, other, most, best] = [most, best, score, way]
      else if (score > next) [next, other] = [score, way]
    }
    if (loud > .03 && (since > 4.5 || since > 1.7 && (ear.beat || ear.drop) && best !== main)) {
      if (best === main) best = other
      second = main
      main = best
      since = 0
    }
    const own = second / (ways - 1) * 19 | 0
    for (let way = 0; way < ways; way++) {
      const goal = way === main ? 1 : way === second ? .05 + .3 * levels[own] * jumps[own] : 0
      weights[way] += (goal - weights[way]) * ease(2.6)
    }
    drive += (Math.min(1, loud * 1.5 + pulse * .5) - drive) * ease(6)
    thump = Math.max(thump * Math.exp(-6.5 * seconds), ear.beat)
    swing += seconds * (16 + 10 * loud)
    field.fill(0)
    for (let way = 0; way < ways; way++) {
      const weight = weights[way]
      if (weight < .02) continue
      const map = mapOf(way)
      for (let i = 0; i < field.length; i++) field[i] += map[i] * weight
    }
    for (let row = 1, at; row < GRID; row++) for (let column = 1; column < GRID; column++) {
      at = row * LINE + column
      slopeX[at] = (field[at + 1] - field[at - 1]) * field[at]
      slopeY[at] = (field[at + LINE] - field[at - LINE]) * field[at]
    }

    // ---- the sand
    // The plate fills the picture. A square one may be wider than high.
    const size = Math.min(width, height) / 2, free = kind === 'Square' ? (round ? .7 : .93) : kind === 'Round' ? .93 : kind === 'Violin' ? .95 : 1.02
    const unitX = kind === 'Square' && !round ? Math.min(width / 2 * .95, size * 2.2) * 1 : size * free, unitY = size * free, midX = width / 2, midY = height / 2 + (kind === 'Triangle' ? -size * .05 : 0)
    const density = looks.grains ?? 1, grains = Math.min(MOST, Math.round(9000 * density)), pull = 190 * drive * seconds, throws = (.55 * drive + thump * 1.5) * Math.sqrt(seconds) * .36
    for (const all = Math.min(grains, placed + 90000 * seconds); placed < all;) place(placed++) // it is poured on
    light.fill(0)
    sift(light, width, height, Math.min(grains, placed), pull / 60, throws, .62 * Math.sqrt(width * height) / 190 * Math.max(.5, Math.min(1, 1 / Math.sqrt(density))), unitX, unitY, midX, midY)

    // ---- the picture
    if (sheet.plate !== `${kind} ${round}`) { // what never changes: where the plate is, and how the light falls on its brushed metal
      sheet.plate = `${kind} ${round}`
      sheet.metal = new Float32Array(width * height)
      for (let row = 0, at = 0; row < height; row++) for (let column = 0; column < width; column++, at++) {
        const x = (column + .5 - midX) / unitX, y = (row + .5 - midY) / unitY, deep = Math.min(plate.inside(x, y) * unitY, kind === 'Square' ? (1 - Math.abs(x)) * unitX : 1e9)
        if (deep < 0) { sheet.metal[at] = -Math.exp(deep / size * 14); continue } // its shadow
        const brushed = kind === 'Round' ? chance((Math.hypot(x, y) * unitY * 1.3 | 0) + 5e3) : chance(row + 5e3)
        const turned = kind === 'Round' ? .5 + .5 * Math.cos(2 * (Math.atan2(y, x) + .8)) : .5 - .5 * Math.sin((x * .8 + y) * 1.7)
        const screw = Math.hypot(x * unitX, y * unitY) / size, hole = kind === 'Violin' ? 1 : between((screw - .028) * 60)
        sheet.metal[at] = Math.max(.001, (.36 + .3 * turned ** 2 + .09 * brushed) * (deep < size * .016 ? 1.9 - deep / size * 20 : 1) * (.25 + .75 * hole) + (screw < .02 ? .5 : 0))
      }
    }
    const tone = Math.round(main / (ways - 1) * 27), isDark = shades[0] * .3 + shades[1] * .6 + shades[2] * .1 < 128, tintAt = (tone << 8 | 120) * 3
    const steel = isDark ? [84, 90, 101] : [214, 218, 224], metalColor = steel.map((value, n) => (value * .82 + shades[tintAt + n] * .18) * (isDark ? 1.15 : 1.06))
    const sand = looks.grainColor // or from the colors of the picture, by how the light falls on it
    for (let i = 0; i < 64; i++) for (let n = 0; n < 3; n++) sands[i * 3 + n] = sand ? sand[n] * (.42 + .58 * i / 63) : shades[(tone << 8 | 160 + i * 1.11) * 3 + n]
    polish(pixels, light, sheet.metal, width, height, metalColor, Math.sin(swing) * (.16 * drive + thump * .5) * 2.2, unitX, unitY, midX, midY)
  }

  /** Moves the grains, and puts them into the light. */
  function sift(light, width, height, grains, pull, throws, each, unitX, unitY, midX, midY) {
    const soft = ease(28), moves = throws > .0005
    lucky = Math.random() * 4096 | 0
    for (let i = 0; i < grains; i++) {
      let x = gx[i], y = gy[i]
      const at = ((y + 1) / 2 * GRID | 0) * LINE + ((x + 1) / 2 * GRID | 0), strong = Math.abs(field[at])
      if (moves) {
        const wild = throws * Math.min(1.2, strong + .035), pullX = slopeX[at] * pull, pullY = slopeY[at] * pull
        lucky = lucky + TRIES & 4095
        x += luck[lucky] * wild - (pullX > .03 ? .03 : pullX < -.03 ? -.03 : pullX)
        lucky = lucky + TRIES & 4095
        y += luck[lucky] * wild - (pullY > .03 ? .03 : pullY < -.03 ? -.03 : pullY)
        if (x < -.999 || y < -.999 || x > .999 || y > .999 || !isPlate[((y + 1) / 2 * CELLS | 0) * CELLS + ((x + 1) / 2 * CELLS | 0)]) { // stays on it, and a few fall off
          if (luck[lucky] > .97) place(i)
          x = gx[i]
          y = gy[i]
        }
        gx[i] = x
        gy[i] = y
      }
      hop[i] += ((strong + .3) * thump * (1 + luck[i & 4095]) * .09 - hop[i]) * soft
      const px = midX + x * unitX - .5, py = midY + (y - hop[i]) * unitY - .5
      if (px < 0 || py < 0 || px >= width - 1 || py >= height - 1) continue
      const left = px | 0, top = py | 0, right = px - left, under = py - top, spot = top * width + left, grain = each * (.7 + .3 * luck[i * 7 & 4095])
      light[spot] += grain * (1 - right) * (1 - under)
      light[spot + 1] += grain * right * (1 - under)
      light[spot + width] += grain * (1 - right) * under
      light[spot + width + 1] += grain * right * under
    }
  }

  /** The metal, on whose slopes the light plays while it swings, with the sand on it. */
  function polish(pixels, light, metal, width, height, [red, green, blue], sheen, unitX, unitY, midX, midY) {
    const toX = GRID / 2 / unitX, toY = GRID / 2 / unitY, most = GRID - .01, back = numbers[0], backR = back & 255, backG = back >> 8 & 255, backB = back >> 16 & 255
    for (let row = 0, at = 0; row < height; row++) {
      const highY = (row + .5 - midY) * toY + GRID / 2, gridY = highY < 0 ? 0 : highY > most ? most : highY, up = gridY | 0, under = gridY - up, lineAt = up * LINE
      for (let column = 0; column < width; column++, at++) {
        const ground = metal[at]
        if (ground < 0) {
          const dim = 1 + ground * .5
          pixels[at] = 255 << 24 | (backB * dim | 0) << 16 | (backG * dim | 0) << 8 | (backR * dim | 0)
          continue
        }
        const wideX = (column + .5 - midX) * toX + GRID / 2, gridX = wideX < 0 ? 0 : wideX > most ? most : wideX, beside = gridX | 0, over = gridX - beside, spot = lineAt + beside
        const a = field[spot], b = field[spot + 1], c = field[spot + LINE], d = field[spot + LINE + 1], slopeDown = c + (d - c) * over - a - (b - a) * over, slopeRight = (b - a) * (1 - under) + (d - c) * under
        const here = light[at], beside1 = at > width ? light[at - width - 1] : 0, shadow = (beside1 - here) * .45
        const value = (ground + (slopeDown + slopeRight * .7) * sheen) * (shadow > .5 ? .5 : shadow > 0 ? 1 - shadow : 1)
        let r = red * value, g = green * value, b1 = blue * value
        if (here > .02) {
          const cover = here > .87 ? 1 : here * 1.15, relief = .52 + (here - beside1) * .78 + here * .1, shade = (relief < 0 ? 0 : relief > 1 ? 63 : relief * 63 | 0) * 3
          r += (sands[shade] - r) * cover
          g += (sands[shade + 1] - g) * cover
          b1 += (sands[shade + 2] - b1) * cover
        }
        pixels[at] = 255 << 24 | (b1 > 255 ? 255 : b1 < 0 ? 0 : b1 | 0) << 16 | (g > 255 ? 255 : g < 0 ? 0 : g | 0) << 8 | (r > 255 ? 255 : r < 0 ? 0 : r | 0)
      }
    }
  }
}

/** The middle of each part of the sound in Hz, and how many Hz wide it is. */
const TONES = Array.from({ length: BANDS }, (_, i) => 40 * 400 ** ((i + .5) / BANDS)), WIDTHS = Array.from({ length: BANDS }, (_, i) => 40 * (400 ** ((i + 1) / BANDS) - 400 ** (i / BANDS)))
/** The middle of all that is heard, by how loud it is: the spectral centroid, in Hz. Nothing in silence. `bands` are those of hear(), from -85 to -18 dB. */
function centroidOf(bands) {
  let sum = 0, all = 0
  for (let i = 0; i < BANDS; i++) {
    if (!(bands?.[i] > 6)) continue
    const strong = 10 ** (bands[i] / 255 * 67 / 20) * WIDTHS[i]
    sum += strong * TONES[i]
    all += strong
  }
  return all ? sum / all : undefined
}
const inHertz = value => value < 995 ? `${Math.round(value / 5) * 5} Hz` : `${(value / 1000).toFixed(2)} kHz`

/**
 * The timbre of the music as a place in space: how bright it sounds goes across, how loud it is up, and how much it changes
 * into the depth. Where it has been stays for a while as a path and a cloud. Around it is a crystal with a corner for each
 * part of the sound.
 */
function newTimbre(stage) {
  const { levels, jumps, ear, mesh, MESH, WIDE, between, ease, dot, line, spread, developSoft, shades } = stage
  const PATH = 220, CLOUD = 1500, numbers = size => new Float32Array(size)
  const path = numbers(PATH * 3), cloud = numbers(CLOUD * 3), cloudTone = numbers(CLOUD), born = numbers(CLOUD).fill(-99), nodes = evenWays(BANDS).map(([x, y, z]) => [x, -y, z]), edges = []
  // The crystal: each side is a triangle of corners that has no other corner in front of it.
  const isSide = (a, b, c) => {
    const [ax, ay, az] = nodes[a], [bx, by, bz] = nodes[b], [cx, cy, cz] = nodes[c], ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    let front = false, behind = false
    for (let i = 0; i < BANDS && !(front && behind); i++) {
      const off = (nodes[i][0] - ax) * x + (nodes[i][1] - ay) * y + (nodes[i][2] - az) * z
      if (off > 1e-9) front = true
      if (off < -1e-9) behind = true
    }
    return !(front && behind)
  }
  const isEdge = new Uint8Array(BANDS * BANDS)
  for (let a = 0; a < BANDS; a++) for (let b = a + 1; b < BANDS; b++) for (let c = b + 1; c < BANDS; c++) if (isSide(a, b, c)) isEdge[a * BANDS + b] = isEdge[b * BANDS + c] = isEdge[a * BANDS + c] = 1
  isEdge.forEach((is, i) => { if (is) edges.push([i / BANDS | 0, i % BANDS]) })
  const reach = numbers(BANDS).fill(.3), glow = numbers(BANDS), px = numbers(BANDS), py = numbers(BANDS), pz = numbers(BANDS), vector = numbers(BANDS)
  const usual = [.5, .3, .2], swings = [.12, .12, .1], now = [0, 0, 0], middle = [0, 0, 0], order = Array.from({ length: BANDS }, (_, i) => i)
  let clock = 0, written = 0, yaw = .6, nextPoint = 0, filled = 0, centroid, shownAt = 9, readout = '', spot = [0, 0]
  const at = [0, 0, 0], haze = numbers(mesh.length)
  const show = () => {
    const { seconds, width, height, light, tint, loud, bass, pulse, heard, round } = stage
    clock += seconds
    yaw += seconds * (.1 + loud * .16) + pulse * seconds * .25
    // ---- what it sounds like now
    const bright = centroidOf(heard?.bands), isHeard = bright !== undefined && loud > .01
    if (isHeard) centroid = centroid === undefined ? bright : centroid * (bright / centroid) ** ease(9)
    const raw = [isHeard ? Math.log2(centroid / 40) / 8.6 : usual[0], loud, isHeard ? (ear.kick + ear.hiss * 1.4) / 2 : usual[2]]
    for (let n = 0; n < 3; n++) { // compared with what is usual in this song, or a quiet one would stay in a corner
      usual[n] += (raw[n] - usual[n]) * ease(.25)
      swings[n] += (Math.abs(raw[n] - usual[n]) * 1.6 - swings[n]) * ease(.3)
      const goal = Math.tanh((raw[n] - usual[n]) / Math.max(.045, swings[n]) * .8) * .82
      now[n] += (goal - now[n]) * ease(9)
      middle[n] += (now[n] * .35 - middle[n]) * ease(1.2)
    }
    const many = isHeard ? 1 : 0
    for (; written < clock; written += 1 / 30) {
      path.copyWithin(3, 0, (PATH - 1) * 3)
      path.set(now)
      filled = Math.min(PATH, filled + 1)
      for (let n = 0; n < many * (5 + 14 * loud); n++) {
        const band = Math.random() * BANDS | 0, strong = levels[band]
        if (Math.random() > strong * 1.5) continue
        const way = nodes[band * 7 % BANDS], far = .08 + strong * .42 + jumps[band] * .25
        for (let axis = 0; axis < 3; axis++) cloud[nextPoint * 3 + axis] = now[axis] + way[axis] * far + (Math.random() - .5) * .16
        cloudTone[nextPoint] = band
        born[nextPoint] = clock
        nextPoint = (nextPoint + 1) % CLOUD
      }
    }
    if (written < clock - 1) written = clock

    // ---- the camera
    const pitch = -.36 + Math.sin(clock * .13) * .12, [cosY, sinY, cosP, sinP] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
    const unit = Math.min(width, height) / 2 * (round ? .66 : .74), midX = width / 2, midY = height * (round ? .46 : .48), fine = Math.max(1, Math.min(width, height) / 260)
    /** Where a place in space is in the picture, into `at`: across, down, and how large things are there. */
    function see(x, y, z) {
      const side = x * cosY + z * sinY, back = z * cosY - x * sinY, toEye = back * cosP - y * sinP, zoom = 3.4 / (3.4 - toEye)
      at[0] = midX + side * zoom * unit
      at[1] = midY - (y * cosP + back * sinP) * zoom * unit
      at[2] = zoom
    }
    function wire(x, y, z, toX, toY, toZ, strength, band, thick = fine) {
      see(x, y, z)
      const fromX = at[0], fromY = at[1]
      see(toX, toY, toZ)
      line(fromX, fromY, at[0], at[1], thick, strength, band)
    }
    light.fill(0)
    tint.fill(0)

    // ---- the space: a floor and the two walls behind
    const wallX = sinY > 0 ? 1 : -1, wallZ = cosY > 0 ? -1 : 1
    for (let i = 0; i <= 8; i++) {
      const part = i / 4 - 1, strength = i % 4 ? .055 : .11
      wire(part, -1, -1, part, -1, 1, strength, 7)
      wire(-1, -1, part, 1, -1, part, strength, 7)
      if (i % 2) continue
      wire(part, -1, wallZ, part, 1, wallZ, strength * .7, 7)
      wire(-1, part, wallZ, 1, part, wallZ, strength * .7, 7)
      wire(wallX, -1, part, wallX, 1, part, strength * .7, 7)
      wire(wallX, part, -1, wallX, part, 1, strength * .7, 7)
    }

    // ---- the crystal
    const [headX, headY, headZ] = now
    for (let i = 0; i < BANDS; i++) {
      const goal = .2 + levels[i] * .34 + jumps[i] * levels[i] * .34
      reach[i] += (goal - reach[i]) * ease(goal > reach[i] ? 30 : 7)
      glow[i] += (levels[i] * (.25 + .75 * jumps[i]) - glow[i]) * ease(jumps[i] > glow[i] ? 40 : 6)
      vector[i] += ((jumps[i] > .5 ? jumps[i] * levels[i] : 0) - vector[i]) * ease(jumps[i] > .5 ? 25 : 4)
      const [x, y, z] = nodes[i], far = reach[i] * (1 + pulse * .12) * 1.1
      see(middle[0] + x * far, middle[1] + y * far, middle[2] + z * far)
      px[i] = at[0]
      py[i] = at[1]
      pz[i] = at[2]
    }
    for (const [from, to] of edges) {
      const near = between(((pz[from] + pz[to]) / 2 - .86) * 3.2)
      line(px[from], py[from], px[to], py[to], fine, .13 + .3 * near + .38 * Math.min(1, glow[from] + glow[to]), (from + to) / 2)
    }

    // ---- the cloud and the path
    for (let i = 0; i < CLOUD; i++) {
      const age = (clock - born[i]) / 7
      if (age >= 1) continue
      const band = cloudTone[i]
      see(cloud[i * 3], cloud[i * 3 + 1], cloud[i * 3 + 2])
      const strength = (1 - age) ** 1.3 * (.4 + .9 * jumps[band | 0]) * at[2] * fine
      dot(at[0], at[1], strength, band)
      if (strength > .5) {
        dot(at[0] + 1, at[1], strength * .35, band)
        dot(at[0], at[1] + 1, strength * .35, band)
      }
    }
    const smoothAt = (i, axis) => (path[Math.max(0, i - 1) * 3 + axis] + 2 * path[i * 3 + axis] + path[Math.min(filled - 1, i + 1) * 3 + axis]) / 4
    for (let i = filled - 1, fromX, fromY; i >= 0; i--) {
      see(smoothAt(i, 0), smoothAt(i, 1), smoothAt(i, 2))
      const fresh = 1 - i / PATH
      if (fromX !== undefined) {
        line(fromX, fromY, at[0], at[1], fine * (1 + fresh ** 4 * 1.6), .1 + .9 * fresh ** 2, 12 + 14 * fresh)
        if (i % 2 === 0) for (const off of [-2, 2]) dot(at[0] + off * fine, at[1] + off * fine, .16 * fresh ** 2, 12 + 14 * fresh)
      }
      fromX = at[0]
      fromY = at[1]
    }

    // ---- where it is: down to the floor and to both walls
    for (const [x, y, z] of [[headX, -1, headZ], [wallX, headY, headZ], [headX, headY, wallZ]]) {
      wire(headX, headY, headZ, x, y, z, .22, 9)
      const size = .05
      if (y === -1) wire(x - size, y, z, x + size, y, z, .7, 20), wire(x, y, z - size, x, y, z + size, .7, 20)
      else if (x === wallX) wire(x, y - size, z, x, y + size, z, .7, 20), wire(x, y, z - size, x, y, z + size, .7, 20)
      else wire(x - size, y, z, x + size, y, z, .7, 20), wire(x, y - size, z, x, y + size, z, .7, 20)
    }
    see(headX, headY, headZ)
    spot = [at[0], at[1]]

    // ---- the corners, and the threads between those that sound together
    order.sort((a, b) => glow[b] - glow[a])
    for (let n = 0; n < 7; n++) {
      const i = order[n]
      if (glow[i] < .16) break
      line(spot[0], spot[1], px[i], py[i], fine * .8, .16 + glow[i] * .5, i)
      for (let other = n + 1; other < 7; other++) if (glow[order[other]] > .16) line(px[i], py[i], px[order[other]], py[order[other]], fine * .7, .06 + glow[i] * glow[order[other]] * .6, (i + order[other]) / 2)
    }
    for (let i = 0; i < BANDS; i++) {
      const size = fine * (.9 + glow[i] * 2.6) * pz[i], strength = .35 + glow[i] * .9
      for (let row = -Math.ceil(size); row <= size; row++) for (let column = -Math.ceil(size); column <= size; column++) {
        const far = Math.hypot(row, column) / size
        if (far < 1) dot(px[i] + column, py[i] + row, strength * (1 - far * far), i)
      }
      if (vector[i] < .12) continue
      // How strongly it sets in, as a thin line that sticks out.
      const [x, y, z] = nodes[i], far = reach[i] * 1.1 * (1 + pulse * .12), tip = far + .08 + vector[i] * .55
      see(middle[0] + x * tip, middle[1] + y * tip, middle[2] + z * tip)
      const [tipX, tipY] = at, long = Math.hypot(tipX - px[i], tipY - py[i]) || 1, acrossX = (tipY - py[i]) / long * 3 * fine, acrossY = -(tipX - px[i]) / long * 3 * fine
      line(px[i], py[i], tipX, tipY, fine * .8, .5 + vector[i] * .5, i)
      line(tipX - acrossX, tipY - acrossY, tipX + acrossX, tipY + acrossY, fine * .8, .9, i)
    }
    // A little haze around what glows.
    mesh.fill(0)
    for (let i = 0; i <= BANDS; i++) {
      const column = Math.round((i < BANDS ? px[i] : spot[0]) / width * MESH), row = Math.round((i < BANDS ? py[i] : spot[1]) / height * MESH), strength = i < BANDS ? glow[i] * .8 : 1
      if (column < 2 || row < 2 || column > MESH - 2 || row > MESH - 2) continue
      mesh[(row * WIDE + column) * 2] += strength
      mesh[(row * WIDE + column) * 2 + 1] += strength * Math.min(i, 24)
    }
    for (let turn = 0; turn < 5; turn++) for (let n = 0; n < 2; n++) {
      haze.set(mesh)
      for (let i = WIDE * 2 + 2; i < (WIDE * MESH - 1) * 2; i++) mesh[i] = haze[i] * .28 + (haze[i - 2] + haze[i + 2] + haze[i - WIDE * 2] + haze[i + WIDE * 2]) * .18
    }
    spread()
    const big = fine * (2.6 + pulse * 2 + bass)
    for (let row = -Math.ceil(big * 2); row <= big * 2; row++) for (let column = -Math.ceil(big * 2); column <= big * 2; column++) dot(spot[0] + column, spot[1] + row, Math.exp(-(row * row + column * column) / (big * big * .7)) * 1.1, 24)
    developSoft(1.6)
    shownAt += seconds
    if (shownAt > .12) { // slow enough to read
      shownAt = 0
      readout = isHeard ? inHertz(centroid) : '\u2013'
    }
  }
  /** The readout: the number is for the eye, so it is written and not made of light. */
  show.words = (pen, part) => {
    const { width, height, round } = stage, size = between(Math.min(width, height) / 21, 9, 20), color = (band, shade) => `rgb(${[0, 1, 2].map(n => shades[(band << 8 | shade) * 3 + n] | 0)})`
    pen.globalAlpha = part
    pen.font = `600 ${size * 1.35}px "Segoe UI Variable Text", "Segoe UI", sans-serif`
    pen.textBaseline = 'alphabetic'
    pen.textAlign = round ? 'center' : 'left'
    const x = round ? width / 2 : size * 1.4, y = height - (round ? height * .085 : size * 1.5)
    pen.fillStyle = color(20, 235)
    pen.fillText(readout, x, y)
    pen.globalAlpha = part * .75
    pen.font = `500 ${size * .85}px "Segoe UI Variable Text", "Segoe UI", sans-serif`
    pen.fillStyle = color(10, 200)
    pen.fillText('Spectral centroid', x, y - size * 1.5)
    pen.globalAlpha = 1
  }
  return show
}

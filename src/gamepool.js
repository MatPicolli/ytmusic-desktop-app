// Pool: the table and how balls move on it, the rules of the four games, and the picture.
// The one who plays a shot works out where the balls end up. The move carries the shot and that result, so both sides
// have the same table even if their versions of the app differ. The other side rolls the same shot only to show it.

MORE.games.pool = (() => {
  // ---------- the table, in meters: x from the head to the foot, y across ----------

  const L = 2, H = .9524, R = .0286, SIZE = 2 * R, RAIL = .09, CUSHION = .04
  const LINE_X = L / 4, FOOT = [L * .75, H / 2], HEAD = [LINE_X, H / 2], MIDDLE = [L / 2, H / 2]
  const MOUTH = .088, SIDE_MOUTH = .066 // from the corner, or from the middle, to where the cushion ends
  /** Where a ball falls: middle and radius of each hole. 0 to 2 are at y = 0, 3 to 5 opposite. */
  const HOLES = [0, H].flatMap(y => [0, L / 2, L].map(x => {
    const out = y ? 1 : -1
    return x === L / 2 ? [x, y + out * .051, .047] : [x + (x ? .021 : -.021), y + out * .021, .062]
  }))
  const HOLE_NAMES = ['near left', 'left middle', 'far left', 'near right', 'right middle', 'far right'] // seen from the head of the table

  /** The cushions: straight parts [x, y, tx, ty, nx, ny, length] with the way along them and the way into the table, and their corners. */
  const WALLS = [], TIPS = []
  {
    const wall = (x, y, tx, ty, nx, ny, length) => WALLS.push([x, y, tx, ty, nx, ny, length])
    for (const y of [0, H]) {
      const up = y ? -1 : 1
      for (const x of [MOUTH, L / 2 + SIDE_MOUTH]) wall(x, y, 1, 0, 0, up, L / 2 - MOUTH - SIDE_MOUTH)
      for (const way of [-1, 1]) { // the jaws, a little narrower further in
        const end = L / 2 + way * SIDE_MOUTH, corner = way < 0 ? MOUTH : L - MOUTH
        wall(end, y, -way * .2419, -up * .9703, -way * .9703, up * .2419, .05)
        wall(corner, y, way * .788, -up * .6157, way * .6157, up * .788, .06)
        TIPS.push([end, y], [corner, y])
      }
    }
    for (const x of [0, L]) {
      const into = x ? -1 : 1
      wall(x, MOUTH, 0, 1, into, 0, H - 2 * MOUTH)
      for (const y of [MOUTH, H - MOUTH]) {
        const way = y === MOUTH ? -1 : 1
        wall(x, y, -into * .6157, way * .788, into * .788, way * .6157, .06)
        TIPS.push([x, y])
      }
    }
  }

  // ---------- how balls move ----------

  const G = 9.81, SLIDES = .2, ROLLS = .0115, TWIST = 11 // friction of the cloth while a ball slides and rolls, and how fast side spin gets lost
  const RUB = .035, CUSHION_RUB = .18 // between two balls, and between ball and cushion
  const SIN = .27, COS = .9629 // a cushion touches a ball above its middle
  const X = 0, Y = 1, VX = 2, VY = 3, WX = 4, WY = 5, WZ = 6, EACH = 7
  const round = (number, digits = 1e4) => Math.round(number * digits) / digits
  const speedOf = power => .12 + 9.4 * Math.pow(power, 1.9)

  /** Moves ball i on for t seconds as if it met nothing. Only + - * / and roots, which are the same on every PC. */
  function roll(from, to, i, t) {
    let x = from[i], y = from[i + Y], vx = from[i + VX], vy = from[i + VY], wx = from[i + WX], wy = from[i + WY]
    const wz = from[i + WZ], lost = TWIST * t
    to[i + WZ] = wz > lost ? wz - lost : wz < -lost ? wz + lost : 0
    const ux = vx - R * wy, uy = vy + R * wx, u = Math.sqrt(ux * ux + uy * uy) // how fast it slides over the cloth
    if (u > 1e-4) {
      const until = 2 * u / (7 * SLIDES * G), part = until < t ? until : t
      const ax = -SLIDES * G * ux / u, ay = -SLIDES * G * uy / u
      x += (vx + ax * part / 2) * part
      y += (vy + ay * part / 2) * part
      vx += ax * part
      vy += ay * part
      wx += 2.5 / R * ay * part
      wy -= 2.5 / R * ax * part
      t -= part
    }
    if (t > 0) {
      const v = Math.sqrt(vx * vx + vy * vy), part = Math.min(t, v / (ROLLS * G)), left = v > 1e-4 ? 1 - ROLLS * G * part / v : 0
      x += vx * (1 + left) / 2 * part
      y += vy * (1 + left) / 2 * part
      vx *= left
      vy *= left
      if (left < 1e-6) vx = vy = to[i + WZ] = 0
      wx = -vy / R
      wy = vx / R
    }
    to[i] = x
    to[i + Y] = y
    to[i + VX] = vx
    to[i + VY] = vy
    to[i + WX] = wx
    to[i + WY] = wy
  }

  /** Two balls that touch. */
  function knock(a, i, j) {
    let nx = a[j] - a[i], ny = a[j + Y] - a[i + Y]
    const d = Math.sqrt(nx * nx + ny * ny)
    nx /= d
    ny /= d
    const apart = (SIZE - d) / 2
    if (apart > 0) {
      a[i] -= nx * apart
      a[i + Y] -= ny * apart
      a[j] += nx * apart
      a[j + Y] += ny * apart
    }
    const dx = a[i + VX] - a[j + VX], dy = a[i + VY] - a[j + VY], v = dx * nx + dy * ny
    const push = v * (v < .01 ? .5 : .975)
    const slipT = dy * nx - dx * ny + R * (a[i + WZ] + a[j + WZ])
    const slipZ = R * ((a[i + WX] + a[j + WX]) * ny - (a[i + WY] + a[j + WY]) * nx)
    const slip = Math.sqrt(slipT * slipT + slipZ * slipZ), rub = slip > 1e-9 ? Math.min(RUB * push, slip / 7) / slip : 0
    const ft = rub * slipT, fz = rub * slipZ, turn = 2.5 / R
    a[i + VX] -= push * nx - ft * ny
    a[i + VY] -= push * ny + ft * nx
    a[j + VX] += push * nx - ft * ny
    a[j + VY] += push * ny + ft * nx
    for (const k of [i, j]) {
      a[k + WX] -= turn * fz * ny
      a[k + WY] += turn * fz * nx
      a[k + WZ] -= turn * ft
    }
  }

  const TICK = 4e-6, HARD = 6e9, DAMP = .02 // how stiff balls are, for one that runs into a pack
  /**
   * Balls that lie together take a blow at the same time, not one after the other: then the last one would get it all.
   * So here they are springs, for the thousandth of a second that it takes. Returns how long that was.
   */
  function crush(a, isOn) {
    const pairs = [], push = new Float64Array(32)
    for (let n = 0, i = 0; n < 16; n++, i += EACH) for (let m = n + 1, j = i + EACH; m < 16; m++, j += EACH) {
      if (isOn[n] && isOn[m] && (a[i] - a[j]) ** 2 + (a[i + Y] - a[j + Y]) ** 2 < (SIZE + .012) ** 2) pairs.push([n, m])
    }
    let tick = 0
    for (let quiet = 0; tick < 1500 && quiet < 25; tick++) {
      push.fill(0)
      quiet++
      for (const [n, m] of pairs) {
        const i = n * EACH, j = m * EACH, x = a[j] - a[i], y = a[j + Y] - a[i + Y], square = x * x + y * y
        if (square >= SIZE * SIZE) continue
        const d = Math.sqrt(square), deep = SIZE - d, nx = x / d, ny = y / d
        const closing = (a[i + VX] - a[j + VX]) * nx + (a[i + VY] - a[j + VY]) * ny
        const force = Math.max(0, HARD * deep * Math.sqrt(deep) * (1 + DAMP * closing)) * TICK
        if (force > 1e-5) quiet = 0
        push[2 * n] -= force * nx
        push[2 * n + 1] -= force * ny
        push[2 * m] += force * nx
        push[2 * m + 1] += force * ny
      }
      for (let n = 0, i = 0; n < 16; n++, i += EACH) {
        a[i + VX] += push[2 * n]
        a[i + VY] += push[2 * n + 1]
        a[i] += a[i + VX] * TICK
        a[i + Y] += a[i + VY] * TICK
      }
    }
    return tick * TICK
  }
  /** Whether one of these two, which are about to meet, touches a third one. */
  function isPacked(a, isOn, n, m) {
    for (let k = 0, i = 0; k < 16; k++, i += EACH) {
      if (!isOn[k] || k === n || k === m) continue
      for (const j of [n * EACH, m * EACH]) if ((a[i] - a[j]) ** 2 + (a[i + Y] - a[j + Y]) ** 2 < (SIZE + 6e-4) ** 2) return true
    }
    return false
  }

  /** A ball that touches a cushion, whose way into the table is (nx, ny). Returns how hard. */
  function bounce(a, i, nx, ny) {
    const dx = -nx, dy = -ny, tx = ny, ty = -nx // d is into the cushion, t along it
    const v = a[i + VX] * dx + a[i + VY] * dy, along = a[i + VX] * tx + a[i + VY] * ty
    const wd = a[i + WX] * dx + a[i + WY] * dy, wt = a[i + WX] * tx + a[i + WY] * ty
    const back = v < .02 ? 1 : 1 + Math.max(.55, .87 - .045 * v)
    const slipT = along + R * (COS * a[i + WZ] - SIN * wd), slipS = -SIN * v - R * wt
    const slip = Math.sqrt(slipT * slipT + slipS * slipS), rub = slip > 1e-9 ? Math.min(CUSHION_RUB * back * v / COS, slip * 2 / 7) / slip : 0
    const ft = -rub * slipT, fs = -rub * slipS, turn = 2.5 / R, pushed = -back * v - SIN * fs
    a[i + VX] += pushed * dx + ft * tx
    a[i + VY] += pushed * dy + ft * ty
    a[i + WX] += turn * (-ft * SIN * dx - fs * tx)
    a[i + WY] += turn * (-ft * SIN * dy - fs * ty)
    a[i + WZ] += turn * ft * COS
    return v
  }

  /**
   * Plays a shot: { a: angle, p: power 0 to 1, s: [right, up] where the cue hits the white ball, -1 to 1 }.
   * `balls` are the places of all 16, the white one first, with null for those that are gone.
   * Returns what came out of it. `film` gets all places on the way, `way` only what the aiming line needs, and ends early.
   */
  function play(balls, { a: angle, p, s: [right, up] }, film, way) {
    let a = new Float64Array(16 * EACH), b = new Float64Array(16 * EACH)
    const mean = new Float64Array(32), isOn = new Uint8Array(16), isMoving = new Uint8Array(16), hasRailed = new Uint8Array(16)
    balls.forEach((at, n) => {
      if (!at) return
      isOn[n] = 1
      a[n * EACH] = at[0]
      a[n * EACH + Y] = at[1]
    })
    const dx = round(Math.cos(angle), 1e9), dy = round(Math.sin(angle), 1e9), v0 = round(speedOf(p), 1e6), spin = 1.25 * v0 / R
    a[VX] = v0 * dx
    a[VY] = v0 * dy
    a[WX] = -dy * spin * up
    a[WY] = dx * spin * up
    a[WZ] = -spin * right
    const out = { at: [], fell: [], first: null, cushion: false, rails: 0, over: balls[0][0] >= LINE_X }
    let time = 0, filmed = -1, bounces = 0, whiteIsDone = false, otherIsDone = false
    const record = () => {
      filmed = time
      const all = new Float32Array(80)
      for (let n = 0; n < 16; n++) for (let k = 0; k < 5; k++) all[n * 5 + k] = isOn[n] ? a[n * EACH + (k < 2 ? k : k + 2)] : NaN
      film.at.push(time, all)
    }
    const heard = (what, loud, ball, hole) => { if (film && loud > .02) film.heard.push({ at: time, what, loud, ball, hole }) }
    if (film) record()
    if (way) way.white.push([a[0], a[Y]])
    for (let step = 0; step < 60000; step++) {
      let fastest = 0, count = 0
      for (let n = 0, i = 0; n < 16; n++, i += EACH) {
        isMoving[n] = 0
        if (!isOn[n]) continue
        const vx = a[i + VX], vy = a[i + VY], ux = vx - R * a[i + WY], uy = vy + R * a[i + WX], v = vx * vx + vy * vy
        if (v === 0 && ux * ux + uy * uy < 1e-8) continue
        isMoving[n] = 1
        count++
        if (v > fastest) fastest = v
      }
      if (!count) break
      let dt = Math.min(.01, .7 * R / Math.sqrt(fastest + .01)), hit = -1, other = -1, nx = 0, ny = 0
      const all = dt
      for (let n = 0, i = 0; n < 16; n++, i += EACH) {
        if (isMoving[n]) roll(a, b, i, all)
        mean[2 * n] = isMoving[n] ? (b[i] - a[i]) / all : 0
        mean[2 * n + 1] = isMoving[n] ? (b[i + Y] - a[i + Y]) / all : 0
      }
      // What happens first: two balls that meet, or one at a cushion.
      for (let n = 0, i = 0; n < 16; n++, i += EACH) {
        if (!isOn[n]) continue
        for (let m = n + 1, j = i + EACH; m < 16; m++, j += EACH) {
          if (!isOn[m] || !isMoving[n] && !isMoving[m]) continue
          const x = a[j] - a[i], y = a[j + Y] - a[i + Y], mx = mean[2 * m] - mean[2 * n], my = mean[2 * m + 1] - mean[2 * n + 1]
          const closing = x * mx + y * my
          if (closing > -1e-6) continue
          const gap = x * x + y * y - SIZE * SIZE
          if (gap <= 1e-9) {
            if (x * (a[j + VX] - a[i + VX]) + y * (a[j + VY] - a[i + VY]) > -1e-6) continue
            dt = 0
          } else {
            const speed = mx * mx + my * my, root = closing * closing - speed * gap
            if (root < 0) continue
            const t = (-closing - Math.sqrt(root)) / speed
            if (t >= dt) continue
            dt = t
          }
          hit = i
          other = j
        }
        if (!isMoving[n]) continue
        const x = a[i], y = a[i + Y], mx = mean[2 * n], my = mean[2 * n + 1]
        if (x > .045 && x < L - .045 && y > .045 && y < H - .045) continue
        for (const wall of WALLS) {
          const away = (x - wall[0]) * wall[4] + (y - wall[1]) * wall[5] - R, toward = -(mx * wall[4] + my * wall[5])
          if (toward <= 1e-5 || away < -.02) continue
          let t = 0
          if (away > 1e-8) t = away / toward
          else if (-(a[i + VX] * wall[4] + a[i + VY] * wall[5]) < 1e-5) continue
          if (t >= dt) continue
          const along = (x + mx * t - wall[0]) * wall[2] + (y + my * t - wall[1]) * wall[3]
          if (along < 0 || along > wall[6]) continue
          dt = t
          hit = i
          other = -1
          nx = wall[4]
          ny = wall[5]
        }
        for (const tip of TIPS) {
          const tx = tip[0] - x, ty = tip[1] - y, closing = -(tx * mx + ty * my), gap = tx * tx + ty * ty - R * R
          if (closing > -1e-6 || gap > .01) continue
          let t = 0
          if (gap > 1e-9) {
            const speed = mx * mx + my * my, root = closing * closing - speed * gap
            if (root < 0) continue
            t = (-closing - Math.sqrt(root)) / speed
          } else if (tx * a[i + VX] + ty * a[i + VY] < 1e-6) continue
          if (t >= dt) continue
          dt = t
          hit = i
          other = -1
          nx = -(tx - mx * t) / R
          ny = -(ty - my * t) / R
        }
      }
      for (let n = 0, i = 0; n < 16; n++, i += EACH) {
        if (!isMoving[n]) continue
        if (dt < all) roll(a, b, i, dt)
        for (let k = 0; k < EACH; k++) a[i + k] = b[i + k]
      }
      time += dt
      if (out.first === null && a[0] >= LINE_X) out.over = true
      if (hit >= 0) {
        const n = hit / EACH, m = other / EACH
        if (other >= 0) {
          if (n === 0 && out.first === null) {
            out.first = m
            if (way) Object.assign(way, { ball: m, count: way.white.length, hit: [a[0], a[Y]], from: [a[other], a[other + Y]] })
          }
          const d = Math.sqrt((a[other] - a[hit]) ** 2 + (a[other + Y] - a[hit + Y]) ** 2)
          const speed = ((a[hit + VX] - a[other + VX]) * (a[other] - a[hit]) + (a[hit + VY] - a[other + VY]) * (a[other + Y] - a[hit + Y])) / d
          heard('hit', speed, m)
          if (speed > .25 && isPacked(a, isOn, n, m)) {
            time += crush(a, isOn)
            if (way) way.isDone = otherIsDone = true // where a ball goes from a pack is anybody's guess
          } else knock(a, hit, other)
          if (way && n !== 0 && (n === way.ball || m === way.ball)) otherIsDone = true
        } else {
          const size = Math.sqrt(nx * nx + ny * ny) // of a tip it is only nearly 1
          heard('cushion', bounce(a, hit, nx / size, ny / size), n)
          if (n) hasRailed[n] = 1
          if (out.first !== null) out.cushion = true
          if (way && n === 0) {
            way.white.push([a[0], a[Y]])
            if (out.first === null ? ++bounces > 1 : true) whiteIsDone = true
          } else if (n === way?.ball) otherIsDone = true
        }
      }
      for (let n = 0, i = 0; n < 16; n++, i += EACH) {
        const x = a[i], y = a[i + Y]
        if (!isMoving[n] || x > .03 && x < L - .03 && y > .03 && y < H - .03) continue
        for (let hole = 0; hole < 6; hole++) {
          const [hx, hy, radius] = HOLES[hole]
          if ((x - hx) * (x - hx) + (y - hy) * (y - hy) > radius * radius) continue
          if (film) film.falls.push({ at: time, ball: n, hole, x, y })
          heard('pocket', .3 + Math.min(.7, Math.sqrt(a[i + VX] * a[i + VX] + a[i + VY] * a[i + VY]) / 4), n, hole)
          isOn[n] = 0
          out.fell.push([n, hole])
          if (n === 0) {
            whiteIsDone = true
            way?.white.push([x, y])
          }
          if (way && n === way.ball) {
            otherIsDone = true
            way.hole = hole
          }
          break
        }
      }
      if (film && (hit >= 0 && time > filmed || time - filmed > .011)) record()
      if (way) {
        const last = way.white.at(-1)
        if (!whiteIsDone && out.first !== null && (a[0] - last[0]) ** 2 + (a[Y] - last[1]) ** 2 > 4e-4) way.white.push([a[0], a[Y]])
        if (way.ball && !way.isDone) way.to = [a[way.ball * EACH], a[way.ball * EACH + Y]]
        way.isDone = otherIsDone
        if (whiteIsDone && (otherIsDone || out.first === null) || time > 6) break
      }
    }
    if (way) {
      if (!whiteIsDone) way.white.push([a[0], a[Y]])
      return out
    }
    if (film) record()
    for (let n = 0; n < 16; n++) {
      if (isOn[n]) out.at.push([n, round(a[n * EACH]), round(a[n * EACH + Y])])
      out.rails += hasRailed[n]
    }
    return out
  }

  // ---------- the rules ----------

  const EIGHT = 0, NINE = 1, TEN = 2, STRAIGHT = 3
  const KINDS = ['8-ball', '9-ball', '10-ball', 'Straight pool'], GOALS = [25, 50, 100], RACES = [1, 2, 3, 5]
  const groupOf = n => n < 8 ? 0 : n > 8 ? 1 : undefined // solids, stripes
  const isOnTable = (state, n) => Boolean(state.balls[n])
  const ballsLeft = state => state.balls.flatMap((at, n) => at && n ? [n] : [])
  const isApart = ([x, y], [ox, oy], least = SIZE) => (x - ox) ** 2 + (y - oy) ** 2 >= least * least
  const isInside = ([x, y], spare = 0) => x >= R - spare && x <= L - R + spare && y >= R - spare && y <= H - R + spare

  /** Where the balls of a rack go, row by row from its tip. They are not quite tight, so that no break is like another. */
  function places(rows, random) {
    const step = SIZE + 2e-4
    return rows.flatMap((count, row) => Array.from({ length: count }, (_, k) =>
      [round(FOOT[0] + row * step * .86603 + random() * 2e-4), round(FOOT[1] + (k - (count - 1) / 2) * (step + 1e-4) + random() * 1e-4)]))
  }
  const ROWS = { [EIGHT]: [1, 2, 3, 4, 5], [NINE]: [1, 2, 3, 2, 1], [TEN]: [1, 2, 3, 4], [STRAIGHT]: [1, 2, 3, 4, 5] }

  /** All 16 places for a new rack, with the white ball on the head spot. */
  function racked(kind, random) {
    const at = places(ROWS[kind], random), balls = Array(16).fill(null), order = Array(at.length).fill(0)
    const rest = at.map((_, i) => i + 1)
    for (let i = rest.length - 1; i > 0; i--) {
      const other = Math.floor(random() * (i + 1));
      [rest[i], rest[other]] = [rest[other], rest[i]]
    }
    const put = (slot, n) => {
      order[slot] = n
      rest.splice(rest.indexOf(n), 1)
    }
    if (kind === EIGHT) {
      put(4, 8)
      put(10, rest.find(n => n < 8)) // one of each in the corners
      put(14, rest.find(n => n > 8))
    } else if (kind === NINE || kind === TEN) {
      put(0, 1)
      put(4, kind === NINE ? 9 : 10)
    }
    at.forEach((place, slot) => { balls[order[slot] || rest.pop()] = place })
    balls[0] = [...HEAD]
    return balls
  }

  /** Puts balls back: on the foot spot, or as close behind it as there is room, or else in front of it. */
  function spot(balls, numbers, from = FOOT) {
    const isFree = place => balls.every(at => !at || isApart(at, place))
    for (const n of [...numbers].sort((a, b) => a - b)) {
      let x = from[0]
      while (x < L - R && !isFree([x, from[1]])) x += .002
      if (x >= L - R) for (x = from[0]; x > R && !isFree([x, from[1]]);) x -= .002
      balls[n] = [round(x), round(from[1])]
    }
  }

  function start({ mode, options = {}, seats = 1, random }) {
    const kind = options.kind in KINDS ? options.kind : EIGHT, opener = seats === 2 && random() < .5 ? 1 : 0
    return {
      kind, seats, free: mode === 'solo' && options.free === 1, call: kind === EIGHT ? options.call ?? 0 : kind === NINE ? 2 : 1, strict: options.fouls === 1 && kind !== STRAIGHT,
      goal: GOALS[options.goal] ?? 25, race: seats === 2 && kind !== STRAIGHT ? RACES[options.race] ?? 1 : 1,
      balls: racked(kind, random), turn: opener, opener, hand: 1, isBreak: true, groups: null,
      fouls: [0, 0], points: [0, 0], racks: [0, 0], run: 0, best: [0, 0], shots: [0, 0], fell: [0, 0], isClean: true, clean: [0, 0],
    }
  }

  /** Whether this seat has only the 8 left. */
  const isOnEight = (state, seat) => state.kind === EIGHT && Boolean(state.groups) && !ballsLeft(state).some(n => groupOf(n) === state.groups[seat])
  /** Which ball has to be named with its pocket: a number, 'any' or undefined for none. */
  function toName(state, seat) {
    if (state.free || state.isBreak) return
    if (state.kind === EIGHT && state.call < 2 && isOnEight(state, seat)) return 8
    if (state.call === 1) return 'any'
  }
  /** Whether the white ball may touch this one first. */
  function mayHit(state, seat, n) {
    if (state.free || state.isBreak && state.kind === EIGHT || state.kind === STRAIGHT) return true
    if (state.kind !== EIGHT) return n === Math.min(...ballsLeft(state))
    if (!state.groups) return n !== 8
    return isOnEight(state, seat) ? n === 8 : groupOf(n) === state.groups[seat]
  }
  function mayPlace({ balls, hand, free }, place, n = 0) {
    return isInside(place, 1e-6) && (free || hand === 2 || place[0] <= LINE_X + 1e-6) && balls.every((at, other) => !at || other === n || isApart(at, place, SIZE - 1e-5))
  }

  // ---------- is this a shot that can have happened? ----------

  const isNumber = (value, least, most) => typeof value === 'number' && value >= least && value <= most
  const isWhole = (value, least, most) => Number.isInteger(value) && value >= least && value <= most
  const isPlace = at => Array.isArray(at) && at.length === 2 && at.every(value => isNumber(value, -.1, L + .1))

  /** What the white ball meets on its straight way: the number of a ball, or undefined if a cushion or nearly another ball is first. */
  function straightTo(balls, [x, y], angle) {
    if (!isInside([x, y], 1e-3)) return // between the jaws of a pocket
    const dx = Math.cos(angle), dy = Math.sin(angle), far = [], margin = .0015
    balls.forEach((at, n) => {
      if (!at || !n) return
      const along = (at[0] - x) * dx + (at[1] - y) * dy, beside = Math.abs((at[1] - y) * dx - (at[0] - x) * dy)
      if (along > 0 && beside < SIZE + margin) far.push([along - Math.sqrt(Math.max(0, SIZE * SIZE - beside * beside)), n, beside > SIZE - margin])
    })
    if (!far.length) return
    far.sort((a, b) => a[0] - b[0])
    const [[distance, n, isClose], next] = far, end = [x + dx * distance, y + dy * distance]
    if (!isClose && isInside(end, -.002) && !(next && next[0] - distance < .004)) return n
  }

  function isShot(state, seat, { a, p, s, cue, call, out }) {
    if (!isNumber(a, -10, 10) || !isNumber(p, .005, 1) || !Array.isArray(s) || s.length !== 2 || !s.every(value => isNumber(value, -1, 1)) || s[0] ** 2 + s[1] ** 2 > 1.03) return false
    if (cue !== undefined && !(state.hand && isPlace(cue) && mayPlace(state, cue))) return false
    const white = cue ?? state.balls[0], named = toName(state, seat)
    if (!white || !cue && state.hand && !mayPlace(state, white)) return false
    if (named && !(Array.isArray(call) && call.length === 2 && isWhole(call[1], 0, 5) && (named === 'any' ? isWhole(call[0], 1, 15) && isOnTable(state, call[0]) : call[0] === named))) return false
    if (typeof out !== 'object' || !out || !Array.isArray(out.at) || !Array.isArray(out.fell) || out.at.length + out.fell.length > 16) return false
    const { at, fell, first, rails } = out, seen = new Set()
    if (![out.cushion, out.over].every(value => typeof value === 'boolean') || !isWhole(rails, 0, 15)) return false
    for (const ball of at) {
      if (!Array.isArray(ball) || !isPlace(ball.slice(1)) || !isWhole(ball[0], 0, 15)) return false
      const place = ball.slice(1)
      if (!isInside(place, .002) && HOLES.every(([x, y]) => isApart(place, [x, y], .16))) return false
      if (at.some(other => other !== ball && !isApart(place, other.slice(1), SIZE - 8e-4))) return false
      seen.add(ball[0])
    }
    for (const ball of fell) {
      if (!Array.isArray(ball) || ball.length !== 2 || !isWhole(ball[0], 0, 15) || !isWhole(ball[1], 0, 5)) return false
      seen.add(ball[0])
    }
    if (seen.size !== at.length + fell.length || seen.size !== ballsLeft(state).length + 1 || [...seen].some(n => n && !isOnTable(state, n))) return false
    const expected = straightTo(state.balls, white, a)
    if (first === null) return !(expected && p > .3) && fell.every(([n]) => !n) && !out.cushion && !rails && at.every(([n, x, y]) => !n || !isApart([x, y], state.balls[n], 2e-3) )
    return isWhole(first, 1, 15) && isOnTable(state, first) && !(expected && expected !== first)
  }

  // ---------- what follows from a shot ----------

  const copy = value => JSON.parse(JSON.stringify(value))

  function move(before, move, seat, match) {
    if (!move || typeof move !== 'object' || before.end) return
    if (before.free) return moveFree(before, move, match)
    if (seat !== before.turn) return
    if (before.choose) return move.type === 'choose' ? choose(before, move.what, seat, match) : undefined
    if (move.type !== 'shot' || !isShot(before, seat, move)) return
    const state = copy(before), { out } = move
    const fell = out.fell.map(([n]) => n), down = fell.filter(Boolean)
    const wasNamed = move.call && out.fell.some(([n, hole]) => n === move.call[0] && hole === move.call[1])
    state.balls = Array(16).fill(null)
    for (const [n, x, y] of out.at) state.balls[n] = [x, y]
    state.shots[seat]++
    state.hand = 0
    state.isBreak = false
    const foul = fell.includes(0) ? 'white' : out.first === null ? 'none'
      : !mayHit(before, seat, out.first) ? 'wrong'
      : before.hand === 1 && !before.isBreak && !out.over && before.balls[out.first][0] < LINE_X ? 'line'
      : !down.length && !out.cushion && !before.isBreak ? 'rail' : undefined
    const shot = { before, state, seat, other: state.seats === 2 ? 1 - seat : seat, foul, down, fell: out.fell, out, call: move.call, wasNamed, match }
    state.said = { foul, seat, fell }
    return (before.kind === STRAIGHT ? afterStraight : before.isBreak ? afterBreak : before.kind === EIGHT ? afterEight : afterNumbers)(shot)
  }

  function countFoul({ state, seat, other, foul, match }, hand) {
    state.fouls[seat] = foul ? state.fouls[seat] + 1 : 0
    if (!foul) return
    state.hand = state.balls[0] ? hand : Math.max(hand, 1)
    if (state.strict && state.fouls[seat] >= 3) return endRack(state, state.seats === 2 ? other : false, 'Three fouls in a row', match)
    pass(state, other)
  }
  function pass(state, other) {
    if (other !== state.turn || state.seats === 1) {
      state.run = 0
      state.isClean = false // who broke is no longer the only one who played
    }
    state.turn = other
  }
  /** The balls that fell on a good shot, for the numbers of the match. */
  function potted(state, seat, count) {
    state.fell[seat] += count
    state.run += count
    state.best[seat] = Math.max(state.best[seat], state.run)
  }

  function afterBreak(shot) {
    const { before, state, seat, other, foul, down, out, match } = shot, isGood = down.length > 0 || out.rails >= 4
    const top = { [EIGHT]: 8, [TEN]: 10 }[state.kind]
    if (down.includes(top)) spot(state.balls, [top])
    if (!foul && state.kind === NINE && down.includes(9)) {
      potted(state, seat, down.length)
      state.golden = [...state.golden ?? [], seat]
      return endRack(state, state.seats === 2 ? seat : true, 'The 9 fell on the break', match)
    }
    if (foul === 'white' || foul === 'wrong' || foul === 'none' && state.seats === 1) {
      if (state.kind === NINE && down.includes(9)) spot(state.balls, [9])
      countFoul(shot, state.kind === EIGHT ? 1 : 2)
      return state
    }
    if (foul || !isGood && state.seats === 2) { // a weak break: the other one says how it goes on
      state.hand = foul ? 1 : 0
      state.choose = true
      state.said.foul = 'weak'
      pass(state, other)
      return state
    }
    state.fouls[seat] = 0
    if (down.length) potted(state, seat, down.filter(n => isOnTable(before, n) && !isOnTable(state, n)).length)
    else pass(state, other)
    return state
  }

  function afterEight(shot) {
    const { before, state, seat, other, foul, down, call, wasNamed, match } = shot, two = state.seats === 2
    if (down.includes(8)) {
      const isRight = state.call === 2 || wasNamed
      if (!foul && isOnEight(before, seat) && isRight) {
        potted(state, seat, 1)
        return endRack(state, two ? seat : true, 'The 8 is down', match)
      }
      return endRack(state, two ? other : false, foul ? 'The 8 fell on a foul' : isOnEight(before, seat) ? 'The 8 fell into another pocket' : 'The 8 fell too early', match)
    }
    if (!foul && !state.groups && (state.call === 1 ? wasNamed : down.length)) { // now it is clear who has which
      const group = groupOf(state.call === 1 ? call[0] : down[0])
      if (group !== undefined) {
        state.groups = seat ? [1 - group, group] : [group, 1 - group]
        state.said.group = group
      }
    }
    const mine = state.groups ? down.filter(n => groupOf(n) === state.groups[seat]) : []
    if (!foul) potted(state, seat, mine.length)
    countFoul(shot, 2)
    if (!foul && !(state.call === 1 ? wasNamed && groupOf(call[0]) === state.groups?.[seat] : mine.length)) pass(state, other)
    return state
  }

  function afterNumbers(shot) {
    const { state, seat, other, foul, down, call, wasNamed, match } = shot, top = state.kind === NINE ? 9 : 10
    const isMade = !foul && (state.kind === NINE ? down.length > 0 : wasNamed)
    if (down.includes(top)) {
      if (isMade && (state.kind === NINE || call[0] === 10)) {
        potted(state, seat, down.length)
        return endRack(state, state.seats === 2 ? seat : true, `The ${top} is down`, match)
      }
      spot(state.balls, [top])
    }
    if (!foul) potted(state, seat, isMade ? down.filter(n => n !== top).length : 0)
    countFoul(shot, 2)
    if (!foul && !isMade) pass(state, other)
    return state
  }

  function afterStraight(shot) {
    const { before, state, seat, other, down, wasNamed, out, match } = shot
    let { foul } = shot
    if (before.isBreak && !foul && !wasNamed && out.rails < 2) foul = state.said.foul = 'weak'
    if (foul || !wasNamed) spot(state.balls, down)
    if (foul) {
      state.points[seat] -= foul === 'weak' ? 2 : 1
      state.fouls[seat] += foul === 'weak' ? 0 : 1
      if (foul === 'white') state.hand = 1
      if (state.fouls[seat] >= 3) { // costs 15 more, and the same player breaks again
        state.points[seat] -= 15
        state.fouls[seat] = 0
        state.said.foul = 'three'
        newRack(state, seat, match)
        return state
      }
      if (foul === 'weak' && state.seats === 2) state.choose = true
      pass(state, other)
      return state
    }
    state.fouls[seat] = 0
    if (!wasNamed) {
      pass(state, other)
      return state
    }
    state.points[seat] += down.length
    potted(state, seat, down.length)
    if (state.points[seat] >= state.goal) {
      state.end = { winner: state.seats === 2 ? seat : true, why: `${state.goal} points` }
      return state
    }
    if (ballsLeft(state).length < 2) rackAround(state, match)
    return state
  }

  /** Straight pool goes on with 14 new balls around the last one, which stays where it is. */
  function rackAround(state, { random }) {
    const rack = places(ROWS[STRAIGHT], random), [last] = ballsLeft(state), isInTheWay = at => rack.some(place => !isApart(at, place, SIZE + .004))
    const white = state.balls[0], isLastIn = last && isInTheWay(state.balls[last]), isWhiteIn = isInTheWay(white)
    const isFull = !last || isLastIn && isWhiteIn
    if (isLastIn && !isFull) state.balls[last] = isApart(white, HEAD) ? [...HEAD] : [...MIDDLE]
    const numbers = Array.from({ length: 15 }, (_, i) => i + 1).filter(n => isFull || n !== last)
    for (const place of isFull ? rack : rack.slice(1)) state.balls[numbers.splice(Math.floor(random() * numbers.length), 1)[0]] = place
    if (isWhiteIn) {
      state.balls[0] = null
      state.hand = 1
    }
    state.said.isRacked = true
  }

  /** Whether something that was saved or sent can be a state. */
  function isState(state) {
    const isPair = (pair, least, most) => Array.isArray(pair) && pair.length === 2 && pair.every(value => isWhole(value, least, most))
    return Boolean(state) && typeof state === 'object' && isWhole(state.kind, 0, 3) && [1, 2].includes(state.seats) && isWhole(state.call, 0, 2) && isWhole(state.turn, 0, state.seats - 1) && isWhole(state.hand, 0, 2)
      && Array.isArray(state.balls) && state.balls.length === 16 && state.balls.every(at => at === null || isPlace(at)) && (state.balls[0] !== null || state.hand > 0 || Boolean(state.end))
      && GOALS.includes(state.goal) && RACES.includes(state.race) && isPair(state.fouls, 0, 1e5) && isPair(state.points, -1e5, 200) && isPair(state.racks, 0, 5) && isPair(state.best, 0, 200) && isPair(state.shots, 0, 1e5) && isPair(state.fell, 0, 1e5) && isPair(state.clean, 0, 9)
      && isWhole(state.run, 0, 200) && isWhole(state.opener, 0, 1) && (state.groups === null || isPair(state.groups, 0, 1) && state.groups[0] !== state.groups[1])
      && (state.said === undefined || state.said !== null && typeof state.said === 'object' && (state.said.fell === undefined || Array.isArray(state.said.fell) && state.said.fell.every(n => isWhole(n, 0, 15))))
      && (!state.end || typeof state.end === 'object' && typeof state.end.why === 'string' && [0, 1, true, false].includes(state.end.winner))
  }

  /** For going on alone when the other one is gone. */
  function alone(before, seat) {
    if (before.end) return
    const state = copy(before)
    for (const name of ['fouls', 'points', 'racks', 'best', 'shots', 'fell', 'clean']) state[name] = [state[name][seat], 0]
    if (state.groups) state.groups = [state.groups[seat], state.groups[1 - seat]]
    if (state.turn !== seat) state.run = 0
    delete state.choose
    return Object.assign(state, { seats: 1, turn: 0, opener: 0, race: 1, isClean: false, said: undefined })
  }

  function newRack(state, breaker, match) {
    Object.assign(state, { balls: racked(state.kind, match.random), turn: breaker, hand: 1, isBreak: true, groups: null, fouls: [0, 0], run: 0, isClean: true })
    delete state.choose
  }
  function endRack(state, winner, why, match) {
    if (winner === true || winner === state.turn) state.clean[state.turn] += Number(state.isClean)
    if (typeof winner === 'number') state.racks[winner]++
    if (typeof winner !== 'number' || state.racks[winner] >= state.race) {
      state.end = { winner, why }
      return state
    }
    state.said.won = winner
    state.said.why = why
    newRack(state, (state.racks[0] + state.racks[1] + state.opener) % 2, match)
    return state
  }

  function choose(before, what, seat, match) {
    if (!['play', 'mine', 'theirs'].includes(what)) return
    const state = copy(before)
    state.said = undefined
    if (what === 'play') delete state.choose
    else newRack(state, what === 'mine' ? seat : 1 - seat, match)
    return state
  }

  // ---------- the free table: no rules, every ball goes where you put it ----------

  function moveFree(before, move, match) {
    const { type, ball, at, out } = move
    const state = copy(before)
    state.said = undefined
    if (type === 'rack') {
      state.balls = racked(state.kind, match.random)
    } else if (type === 'clear') {
      state.balls = state.balls.map((place, n) => n ? null : place)
    } else if (type === 'put') {
      if (!isWhole(ball, 0, 15) || at === null && !(ball && isOnTable(before, ball)) || at !== null && !(isPlace(at) && mayPlace(before, at, ball))) return
      state.balls[ball] = at && at.map(value => round(value))
    } else if (type === 'shot') {
      if (!before.balls[0] || !isShot({ ...before, hand: 0 }, 0, move)) return
      state.balls = Array(16).fill(null)
      for (const [n, x, y] of out.at) state.balls[n] = [x, y]
      if (!state.balls[0]) state.balls[0] = freeSpot(state)
      state.shots[0]++
      state.said = { seat: 0, fell: out.fell.map(([n]) => n) }
    } else return
    state.hand = 2
    return state
  }

  /** Where the white ball waits when it is in hand. */
  function freeSpot(state) {
    for (let i = 0; i < 200; i++) {
      const away = (i + 1 >> 1) * (i % 2 ? .02 : -.02)
      for (const x of [LINE_X, LINE_X - .1, LINE_X - .2, LINE_X - .3, .06]) {
        const place = [round(x), round(H / 2 + away)]
        if (isInside(place) && state.balls.every((at, n) => !at || !n || isApart(at, place, SIZE + .001))) return place
      }
    }
    return [...HEAD]
  }

  // ---------- the picture ----------

  const CLOTHS = [[24, 122, 76], [30, 100, 160], [126, 28, 48], [66, 72, 82], [88, 58, 142]]
  const TABLES = [ // wood, its dark side, the sights, the metal at the pockets
    { wood: '#6d3f20', dark: '#3d2010', sight: '#f2e6cc', metal: '#2a1a10' },
    { wood: '#2e2a2b', dark: '#121011', sight: '#d8d3cb', metal: '#4b4649' },
    { wood: '#c99a5b', dark: '#8d6230', sight: '#4a2c12', metal: '#6b4a28' },
    { wood: '#b9bec6', dark: '#7b828d', sight: '#23272e', metal: '#5c636e' },
    { wood: '#4b1430', dark: '#210817', sight: '#f4cf6b', metal: '#d9a83a', isRoyal: true },
  ]
  const BALLS = [
    { white: [250, 246, 234], colors: ['#f2b705', '#1746a2', '#cf2027', '#4b2a84', '#ef6c12', '#12693c', '#7d1a2a', '#17171a'] },
    { white: [255, 255, 255], colors: ['#ffd60a', '#0a6cff', '#ff2d3d', '#ff6fb5', '#ff8a1f', '#16b364', '#a9713f', '#101014'] },
    { white: [255, 251, 245], colors: ['#f6d77a', '#8fb8e8', '#ef9a9a', '#b9a3dc', '#f7bc8a', '#9ed3ae', '#c99a9a', '#5a5a66'] },
    { white: [44, 48, 60], colors: ['#ffe14d', '#4da3ff', '#ff5a6e', '#c07bff', '#ff9a3d', '#3ddc97', '#ff7ac8', '#f4f6fb'], ink: 255 },
  ]
  const toRgb = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
  const shaded = (color, amount, to = amount < 0 ? 0 : 255) => `rgb(${color.map(value => Math.round(value + (to - value) * Math.abs(amount))).join(' ')})`
  const newCanvas = (width, height) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(width)), height: Math.max(1, Math.ceil(height)) })

  /** The table, in meters. What lies still is drawn once and then only copied. */
  function paintTable(ctx, cloth, look) {
    const random = newDice(7), edge = RAIL - .004
    // the wood
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(-edge, -edge, L + 2 * edge, H + 2 * edge, .06)
    ctx.shadowColor = '#0008'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 2
    ctx.fillStyle = look.wood
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.clip()
    for (let i = 0; i < 90; i++) { // its grain, along each rail
      const isLong = i % 3 > 0, side = random() < .5, across = (side ? 1 : 0) * (isLong ? H : L) + (side ? 1 : -1) * (CUSHION + random() * (RAIL - CUSHION))
      const from = random() * (isLong ? L : H) - .1, length = .2 + random() * .9, bend = (random() - .5) * .006
      ctx.beginPath()
      if (isLong) {
        ctx.moveTo(from, across)
        ctx.quadraticCurveTo(from + length / 2, across + bend, from + length, across)
      } else {
        ctx.moveTo(across, from)
        ctx.quadraticCurveTo(across + bend, from + length / 2, across, from + length)
      }
      ctx.globalAlpha = .1 + random() * .2
      ctx.lineWidth = .001 + random() * .002
      ctx.strokeStyle = random() < .6 ? look.dark : '#fff8'
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.restore()
    ctx.lineWidth = .004
    ctx.strokeStyle = look.isRoyal ? look.metal : '#fff3'
    ctx.beginPath()
    ctx.roundRect(-edge + .003, -edge + .003, L + 2 * edge - .006, H + 2 * edge - .006, .057)
    ctx.stroke()
    ctx.fillStyle = look.dark
    ctx.beginPath()
    ctx.roundRect(-CUSHION - .007, -CUSHION - .007, L + 2 * CUSHION + .014, H + 2 * CUSHION + .014, .02)
    ctx.fill()
    if (look.isRoyal) {
      ctx.lineWidth = .003
      ctx.stroke()
    }
    // the cloth, brighter below the lamp
    const light = ctx.createRadialGradient(L / 2, H / 2, .1, L / 2, H / 2, 1.15)
    light.addColorStop(0, shaded(cloth, .13))
    light.addColorStop(.55, shaded(cloth, 0))
    light.addColorStop(1, shaded(cloth, -.38))
    ctx.fillStyle = light
    ctx.fillRect(-CUSHION, -CUSHION, L + 2 * CUSHION, H + 2 * CUSHION)
    ctx.fillStyle = '#fff'
    for (let i = 0; i < 2600; i++) {
      ctx.globalAlpha = random() * .05
      ctx.fillStyle = random() < .5 ? '#fff' : '#000'
      ctx.fillRect(random() * L, random() * H, .003 + random() * .006, .002)
    }
    ctx.globalAlpha = 1
    // the line, the foot spot and the head spot
    ctx.strokeStyle = '#ffffff38'
    ctx.lineWidth = .0035
    ctx.beginPath()
    ctx.moveTo(LINE_X, 0)
    ctx.lineTo(LINE_X, H)
    ctx.stroke()
    ctx.fillStyle = '#ffffff66'
    for (const [x, y] of [FOOT, HEAD]) {
      ctx.beginPath()
      ctx.arc(x, y, .0065, 0, 7)
      ctx.fill()
    }
    // the cushions
    const pieces = WALLS.filter(([,,,,,, length]) => length > .1).map(([x, y, tx, ty, nx, ny, length]) => {
      const ends = [[x, y], [x + tx * length, y + ty * length]].map(([px, py], i) => {
        const jaw = WALLS.find(wall => wall[6] <= .1 && Math.abs(wall[0] - px) < 1e-6 && Math.abs(wall[1] - py) < 1e-6)
        const far = CUSHION / -(jaw[2] * nx + jaw[3] * ny)
        return [[px, py], [px + jaw[2] * far, py + jaw[3] * far]]
      })
      return { ends, x, y, nx, ny }
    })
    for (const isShadow of [true, false]) {
      for (const { ends: [[a, aFar], [b, bFar]], x, y, nx, ny } of pieces) {
        ctx.beginPath()
        for (const [px, py] of [aFar, a, b, bFar]) ctx.lineTo(px, py)
        ctx.closePath()
        if (isShadow) {
          ctx.save()
          ctx.shadowColor = '#0009'
          ctx.shadowBlur = 6
          ctx.fillStyle = shaded(cloth, -.4)
          ctx.fill()
          ctx.restore()
          continue
        }
        const slope = ctx.createLinearGradient(x, y, x - nx * CUSHION, y - ny * CUSHION)
        slope.addColorStop(0, shaded(cloth, .2))
        slope.addColorStop(.3, shaded(cloth, -.04))
        slope.addColorStop(1, shaded(cloth, -.34))
        ctx.fillStyle = slope
        ctx.fill()
        ctx.strokeStyle = shaded(cloth, .34)
        ctx.lineWidth = .0025
        ctx.beginPath()
        ctx.moveTo(...a)
        ctx.lineTo(...b)
        ctx.stroke()
      }
    }
    // the pockets
    for (const [x, y, radius] of HOLES) {
      const isSide = x === L / 2, rim = radius + .012
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(-edge, -edge, L + 2 * edge, H + 2 * edge, .06)
      ctx.clip()
      ctx.beginPath()
      if (isSide) ctx.arc(x, y, rim, y < 0 ? Math.PI : 0, y < 0 ? 0 : Math.PI)
      else ctx.arc(x, y, rim, 0, 7)
      ctx.fillStyle = look.metal
      if (isSide) ctx.fill()
      else { // only behind the cloth
        ctx.save()
        ctx.beginPath()
        ctx.rect(-RAIL, -RAIL, L + 2 * RAIL, RAIL)
        ctx.rect(-RAIL, H, L + 2 * RAIL, RAIL)
        ctx.rect(-RAIL, 0, RAIL, H)
        ctx.rect(L, 0, RAIL, H)
        ctx.clip()
        ctx.beginPath()
        ctx.arc(x, y, rim, 0, 7)
        ctx.fill()
        ctx.restore()
      }
      const hole = ctx.createRadialGradient(x, y, radius * .2, x, y, radius)
      hole.addColorStop(0, '#000')
      hole.addColorStop(.8, '#0b0b0c')
      hole.addColorStop(1, '#232325')
      ctx.fillStyle = hole
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, 7)
      ctx.fill()
      ctx.restore()
    }
    // the sights
    ctx.fillStyle = look.sight
    const sight = (x, y, isLong) => {
      const long = look.isRoyal ? .014 : .01, [w, h] = isLong ? [long, .0055] : [.0055, long]
      ctx.beginPath()
      ctx.moveTo(x - w, y)
      ctx.lineTo(x, y - h)
      ctx.lineTo(x + w, y)
      ctx.lineTo(x, y + h)
      ctx.fill()
    }
    const middle = (RAIL + CUSHION + .004) / 2
    for (const y of [-middle, H + middle]) for (const n of [1, 2, 3, 5, 6, 7]) sight(L * n / 8, y, true)
    for (const x of [-middle, L + middle]) for (const n of [1, 2, 3]) sight(x, H * n / 4, false)
  }

  const CUE_LONG = 1.42, CUE_WIDE = .034
  /** A cue that points to the left, in meters: its tip at 0, its middle at y = 0. */
  const halfOf = x => .0062 + .0078 * x / CUE_LONG
  function paintCue(ctx, kind) {
    const part = (from, to, fill) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.moveTo(from, -halfOf(from))
      ctx.lineTo(to, -halfOf(to))
      ctx.lineTo(to, halfOf(to))
      ctx.lineTo(from, halfOf(from))
      ctx.fill()
    }
    const along = (from, to, ...colors) => {
      const fill = ctx.createLinearGradient(from, 0, to, 0)
      colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color))
      return fill
    }
    const points = (from, to, color, count = 3) => { // the long tips inlaid in a cue
      ctx.fillStyle = color
      for (let i = 0; i < count; i++) {
        const y = (i - (count - 1) / 2) * halfOf(to) * 2 / count, half = halfOf(to) * .8 / count
        ctx.beginPath()
        ctx.moveTo(from + Math.abs(i - (count - 1) / 2) * .05, y)
        ctx.lineTo(to, y - half)
        ctx.lineTo(to, y + half)
        ctx.fill()
      }
    }
    const end = CUE_LONG
    if (kind === 3) {
      part(0, end, along(0, end, '#fff0b8', '#e8b93c', '#fff3c4', '#c48a1a', '#f6d873', '#a86f10'))
      for (let x = .78; x < 1.3; x += .05) part(x, x + .006, '#7a4d07')
      points(.5, .78, '#fff8dc')
      part(1.33, end, along(1.33, end, '#fff6cf', '#b57b12'))
    } else if (kind === 4) {
      part(0, end, along(0, end, '#2a2f45', '#12141f', '#0b0c14'))
      for (const [x, color] of [[.1, '#31e7ff'], [.45, '#31e7ff'], [.7, '#ff3df2'], [.95, '#ff3df2'], [1.2, '#7dff5a'], [1.36, '#7dff5a']]) {
        ctx.save()
        ctx.shadowColor = color
        ctx.shadowBlur = 8
        part(x, x + .03, color)
        ctx.restore()
      }
      ctx.save()
      ctx.shadowColor = '#31e7ff'
      ctx.shadowBlur = 6
      part(.16, .42, along(.16, .42, '#31e7ff00', '#31e7ff', '#31e7ff00'))
      ctx.shadowColor = '#ff3df2'
      part(.74, .93, along(.74, .93, '#ff3df200', '#ff3df2', '#ff3df200'))
      ctx.restore()
    } else if (kind === 5) {
      part(0, .68, along(0, .68, '#f3dcb0', '#dcb376', '#6e1414'))
      part(.68, end, along(.68, end, '#8c1616', '#c42a1d', '#5b0c0c'))
      ctx.save()
      ctx.strokeStyle = '#ffb63d'
      ctx.lineWidth = .0012
      for (let x = .7, row = 0; x < end; x += .008, row++) for (let y = -.016 + row % 2 * .004; y < .016; y += .008) { // scales
        if (Math.abs(y) + .003 > halfOf(x)) continue
        ctx.beginPath()
        ctx.arc(x, y, .004, 1.6, 4.7)
        ctx.globalAlpha = .55
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.strokeStyle = '#ffd873' // the dragon winds around it
      ctx.lineWidth = .0036
      ctx.beginPath()
      for (let x = .56; x < 1.3; x += .01) ctx.lineTo(x, Math.sin(x * 42) * halfOf(x) * .72)
      ctx.stroke()
      ctx.fillStyle = '#ffd873'
      ctx.beginPath()
      ctx.ellipse(.553, -.004, .016, .0065, .2, 0, 7)
      ctx.fill()
      ctx.restore()
      part(1.33, end, along(1.33, end, '#ffcf5e', '#9a5a10'))
    } else {
      const [light, dark, butt, inlay, wrap] = [
        ['#f0d9ab', '#d9b677', '#8a4b20', '#f0d9ab', '#2b2b30'], ['#ead2a4', '#cfaa6e', '#1d1a1c', '#e9e1d2', '#5b2230'], ['#eee3cf', '#cdb996', '#15407e', '#9fd0ff', '#dfe6f0'],
      ][kind] ?? []
      part(0, .72, along(0, .72, light, dark))
      part(.72, end, butt)
      points(.78, 1, inlay)
      part(1.02, 1.24, wrap)
      part(1.3, end, along(1.3, end, butt, '#0006'))
    }
    part(.68, .695, kind === 4 ? '#31e7ff' : '#d9dce2') // the joint
    part(.012, .03, kind === 3 ? '#fff' : '#f4f1e8')
    part(0, .012, '#3d79c8') // the chalk
    const round = ctx.createLinearGradient(0, -CUE_WIDE / 2, 0, CUE_WIDE / 2)
    for (const [at, color] of [[0, '#0009'], [.3, '#fff0'], [.4, '#fff7'], [.5, '#fff0'], [1, '#0009']]) round.addColorStop(at, color)
    part(0, end, round)
  }

  /** The numbers of the balls as how dark each of 48 x 48 points is. */
  let digits
  function numberOf(n) {
    digits ??= []
    if (digits[n]) return digits[n]
    const canvas = newCanvas(48, 48), ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.font = `700 ${n > 9 ? 32 : 38}px "Segoe UI", sans-serif`
    Object.assign(ctx, { textAlign: 'center', textBaseline: 'alphabetic' })
    const size = ctx.measureText(n)
    ctx.fillText(n, 24, 24 + (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2, 42)
    if (n === 6 || n === 9) ctx.fillRect(13, 42, 22, 3)
    const { data } = ctx.getImageData(0, 0, 48, 48)
    return digits[n] = Uint8Array.from({ length: 2304 }, (_, i) => data[i * 4 + 3])
  }

  /** Draws the balls of one size: each has its own small canvas, drawn again only after it has turned. */
  function newBallPainter(diameter, set, axes) {
    const side = Math.ceil(diameter) + 2, count = side * side, radius = diameter / 2
    const normal = new Float32Array(count * 3), shade = new Float32Array(count), shine = new Float32Array(count), edge = new Float32Array(count)
    for (let y = 0, i = 0; y < side; y++) for (let x = 0; x < side; x++, i++) {
      let nx = (x + .5 - side / 2) / radius, ny = (y + .5 - side / 2) / radius
      const d = Math.hypot(nx, ny)
      edge[i] = Math.min(1, Math.max(0, (1 - d) * radius + .5))
      if (d > .999) {
        nx *= .999 / d
        ny *= .999 / d
      }
      const nz = Math.sqrt(1 - nx * nx - ny * ny), facing = Math.max(0, -nx * .38 - ny * .5 + nz * .78)
      normal.set([nx, ny, nz], i * 3)
      shade[i] = .42 + .66 * facing
      shine[i] = 235 * facing ** 60 + 30 * (1 - nz) ** 3
    }
    const image = new ImageData(side, side), canvases = [], colors = set.colors.map(toRgb), blur = radius
    function paint(n, m) {
      const canvas = canvases[n] ??= newCanvas(side, side), ctx = canvas.getContext('2d', { willReadFrequently: true }), { data } = image
      const [ax, ay, bx, by] = axes // where the two ways of the table point on the screen
      const color = colors[(n + 7) % 8], isStripe = n > 8, digit = n ? numberOf(n) : undefined
      const [wr, wg, wb] = set.white, ink = set.ink ?? 20
      const a0 = ax * m[0] + bx * m[3], a1 = ay * m[0] + by * m[3], a2 = m[6], b0 = ax * m[1] + bx * m[4], b1 = ay * m[1] + by * m[4], b2 = m[7], c0 = ax * m[2] + bx * m[5], c1 = ay * m[2] + by * m[5], c2 = m[8]
      for (let i = 0, j = 0, k = 0; i < count; i++, j += 3, k += 4) {
        if (!edge[i]) {
          data[k + 3] = 0
          continue
        }
        const x = normal[j], y = normal[j + 1], z = normal[j + 2], q1 = x * a0 + y * a1 + z * a2, q2 = x * b0 + y * b1 + z * b2, q3 = x * c0 + y * c1 + z * c2
        let r = wr, g = wg, b = wb
        if (n) {
          const part = isStripe ? Math.min(1, Math.max(0, (.58 - Math.abs(q2)) * blur + .5)) : 1
          r += (color[0] - r) * part
          g += (color[1] - g) * part
          b += (color[2] - b) * part
          const near = Math.sqrt(q1 * q1 + q2 * q2), disc = Math.min(1, Math.max(0, (.5 - near) * blur + .5))
          if (disc) {
            r += (wr - r) * disc
            g += (wg - g) * disc
            b += (wb - b) * disc
            const u = (q3 > 0 ? q1 : -q1) * 52 + 24 | 0, v = 24 - q2 * 52 | 0
            if (u >= 0 && u < 48 && v >= 0 && v < 48) {
              const dark = digit[v * 48 + u] / 255 * disc
              r += (ink - r) * dark
              g += (ink - g) * dark
              b += (ink - b) * dark
            }
          }
        } else { // six dots on the white ball, so that its spin can be seen
          const most = Math.max(Math.abs(q1), Math.abs(q2), Math.abs(q3)), dot = Math.min(1, Math.max(0, (most - .978) * blur * 5 + .5))
          r += (205 - r) * dot
          g += (40 - g) * dot
          b += (48 - b) * dot
        }
        data[k] = r * shade[i] + shine[i]
        data[k + 1] = g * shade[i] + shine[i]
        data[k + 2] = b * shade[i] + shine[i]
        data[k + 3] = 255 * edge[i]
      }
      ctx.putImageData(image, 0, 0)
      return canvas
    }
    const last = [] // how each was turned when it was drawn
    return (n, m) => {
      const old = last[n]
      if (old && m.every((value, i) => Math.abs(value - old[i]) < 1e-3)) return canvases[n]
      if (old) old.set(m)
      else last[n] = Float32Array.from(m)
      return paint(n, m)
    }
  }

  /** Turns a ball a step towards showing its number, upright. Returns whether there is more to do. */
  function showNumber(m, [ax, ay, bx, by], part) {
    const side = m[8] < 0 ? -1 : 1, x = m[2] * side, y = m[5] * side, tilt = Math.acos(Math.min(1, Math.abs(m[8])))
    if (tilt > .42) {
      turnBall(m, y, -x, 0, tilt * part / (Math.hypot(x, y) || 1))
      return true
    }
    const turn = Math.atan2(ax * m[1] + bx * m[4], -ay * m[1] - by * m[4])
    if (Math.abs(turn) < .5) return false
    turnBall(m, 0, 0, -Math.sign(turn), Math.abs(turn) * part)
    return true
  }

  /** Turns a ball by what it rolled in t seconds. `m` has its three ways as columns. */
  function turnBall(m, wx, wy, wz, t) {
    const w = Math.sqrt(wx * wx + wy * wy + wz * wz), angle = w * t
    if (angle < 1e-5) return
    const x = wx / w, y = wy / w, z = wz / w, s = Math.sin(angle), c = Math.cos(angle)
    for (let i = 0; i < 3; i++) {
      const a = m[i], b = m[3 + i], d = m[6 + i], dot = (x * a + y * b + z * d) * (1 - c)
      m[i] = a * c + (y * d - z * b) * s + x * dot
      m[3 + i] = b * c + (z * a - x * d) * s + y * dot
      m[6 + i] = d * c + (x * b - y * a) * s + z * dot
    }
  }

  // ---------- playing it ----------

  const FOULS = {
    white: 'The white ball fell', none: 'No ball was hit', wrong: 'Wrong ball first', rail: 'No ball fell or reached a cushion', line: 'The ball was behind the line', weak: 'The break was too weak', three: 'Three fouls: 15 points less',
  }

  function open(view) {
    const { app, match, box } = view, { make } = app, line = match.options.line ?? 2
    const root = make('div', '', 'pool'), top = make('div', '', 'pool-top'), left = make('div', '', 'pool-side'), middle = make('div', '', 'pool-side'), right = make('div', '', 'pool-side'), words = make('p', '', 'pool-words')
    const table = make('div', '', 'pool-table'), below = newCanvas(1, 1), above = newCanvas(1, 1), pick = make('div', '', 'pool-pick')
    const tools = make('div', '', 'pool-tools'), spin = make('button', '', 'pool-spin'), slider = make('div', '', 'pool-power'), level = make('i'), percent = make('small'), shoot = make('button', '', 'pool-shoot strong')
    const big = make('div', '', 'pool-big'), dot = make('i'), bigBall = make('div'), smallDot = make('i')
    let state, aim, white // where the white ball is: in hand it can be moved before the shot
    let S = 0, ox = 0, oy = 0, turned = false, flipped = false, scale = 1, axes = [1, 0, 0, 1], painter, cueImage, tableKey = '', size = [0, 0]
    let show, isSettling = false, frame = 0, called = {}, held, isPlacing = false, sight, ready, theirs, glide
    const turns = Array.from({ length: 16 }, () => new Float32Array(9)) // how each ball is turned

    // ---- where things are ----

    const toScreen = (x, y) => {
      if (flipped) [x, y] = [L - x, H - y]
      return turned ? [ox + y * S, oy + (L - x) * S] : [ox + x * S, oy + y * S]
    }
    const toTable = (sx, sy) => {
      const [x, y] = turned ? [L - (sy - oy) / S, (sx - ox) / S] : [(sx - ox) / S, (sy - oy) / S]
      return flipped ? [L - x, H - y] : [x, y]
    }
    const placeOf = event => {
      const edge = above.getBoundingClientRect()
      return toTable((event.clientX - edge.left) * above.clientWidth / edge.width, (event.clientY - edge.top) * above.clientHeight / edge.height)
    }

    /** Lays the table along the longer way of the room there is, and draws what doesn't move. */
    function layOut(width = box.clientWidth, height = box.clientHeight) {
      if (!width || !height) return
      size = [width, height]
      root.classList.toggle('tight', height < 400)
      root.classList.toggle('wide', width > 700)
      const long = L + 2 * RAIL, short = H + 2 * RAIL, spare = 6
      const roomFor = isTall => { // upright, the balls beside the table stand below each other
        root.classList.toggle('tall', isTall)
        return [table.clientWidth, table.clientHeight]
      }
      let [w, h] = roomFor(true)
      const standing = Math.min((w - spare) / short, (h - spare) / long), upright = [w, h];
      [w, h] = roomFor(false)
      const lying = Math.min((w - spare) / long, (h - spare) / short)
      turned = standing > lying
      if (turned) {
        [w, h] = upright
        roomFor(true)
      }
      flipped = view.isFlipped() !== (match.mode === 'room' && view.mine() === 1) // both see the table from its head, until they turn it around
      S = Math.max(20, Math.max(lying, standing))
      const cw = Math.round(Math.min(w, turned ? short * S + S * .7 : w)), ch = Math.round(h)
      ox = cw / 2 - (turned ? H : L) * S / 2
      oy = ch / 2 - (turned ? L : H) * S / 2
      axes = (turned ? [0, -1, 1, 0] : [1, 0, 0, 1]).map(value => (flipped ? -value : value) || 0)
      scale = Math.max(.5, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3e6 / (cw * ch))))
      const choices = ['trayPoolCloth', 'trayPoolTable', 'trayPoolBalls', 'trayPoolCue'].map(name => view.option(name))
      const sample = root.appendChild(make('i', '', 'pool-tint')), tint = getComputedStyle(sample).color
      sample.remove()
      const key = [cw, ch, S, scale, turned, flipped, ...choices, choices[0] === 5 && tint].join()
      if (key === tableKey) return
      const isTurned = tableKey.split(',').slice(4, 6).join() !== `${turned},${flipped}`
      tableKey = key
      for (const canvas of [below, above]) {
        canvas.width = Math.round(cw * scale)
        canvas.height = Math.round(ch * scale)
        Object.assign(canvas.style, { width: cw + 'px', height: ch + 'px' })
      }
      const ctx = below.getContext('2d'), [x0, y0] = toScreen(0, 0), [ax, ay, bx, by] = axes, unit = S * scale
      ctx.setTransform(ax * unit, ay * unit, bx * unit, by * unit, x0 * scale, y0 * scale)
      paintTable(ctx, CLOTHS[choices[0]] ?? ownCloth(tint), TABLES[choices[1]] ?? TABLES[0])
      painter = newBallPainter(SIZE * unit, BALLS[choices[2]] ?? BALLS[0], axes)
      cueImage = newCanvas(CUE_LONG * unit, CUE_WIDE * unit)
      const cue = cueImage.getContext('2d')
      cue.setTransform(unit, 0, 0, unit, 0, CUE_WIDE * unit / 2)
      paintCue(cue, choices[3])
      shadow = undefined
      if (isTurned) turns.forEach(faceUp)
    }
    /** The color of the app as a cloth: not too bright, so that the balls stand out. */
    function ownCloth(color) {
      const ctx = newCanvas(1, 1).getContext('2d', { willReadFrequently: true })
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const own = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3), light = own[0] * .3 + own[1] * .59 + own[2] * .11
      return own.map(value => Math.round(value * Math.min(1, 88 / Math.max(1, light))))
    }

    /** Its number up and readable, but each a little different, as if someone had put them there. */
    function faceUp(m, n) {
      const [ax, ay, bx, by] = axes, random = newDice(n * 77 + 5)
      m.set([ax, -ay, 0, bx, -by, 0, 0, 0, 1])
      turnBall(m, random() - .5, random() - .5, (random() - .5) * 1.2, .55)
    }

    // ---- drawing ----

    let shadow
    function shadowOf() {
      if (shadow) return shadow
      const r = R * S * scale * 1.5
      shadow = newCanvas(2 * r, 2 * r)
      const ctx = shadow.getContext('2d'), fade = ctx.createRadialGradient(r, r, r * .25, r, r, r)
      fade.addColorStop(0, '#000a')
      fade.addColorStop(.55, '#0005')
      fade.addColorStop(1, '#0000')
      ctx.fillStyle = fade
      ctx.fillRect(0, 0, 2 * r, 2 * r)
      return shadow
    }

    function picture() {
      if (!painter || !state) return
      const ctx = above.getContext('2d'), balls = show ? show.balls : placed(), unit = S * scale
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, above.width, above.height)
      const isAiming = !show && !state.end && !state.choose && Boolean(balls[0])
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      if (isAiming) drawHelp(ctx)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      const dark = shadowOf(), half = dark.width / 2, side = Math.ceil(SIZE * unit) + 2
      for (let n = 0; n < 16; n++) if (balls[n]) { // the shadow falls away from the lamp above the middle
        const [x, y] = toScreen(balls[n][0] + (balls[n][0] - L / 2) * .011, balls[n][1] + (balls[n][1] - H / 2) * .016)
        ctx.drawImage(dark, x * scale - half, y * scale - half + unit * .004)
      }
      for (const fall of show?.falls ?? []) {
        const far = (show.time - fall.at) / .22
        if (far < 0 || far >= 1) continue
        const [hx, hy] = HOLES[fall.hole], [x, y] = toScreen(fall.x + (hx - fall.x) * far, fall.y + (hy - fall.y) * far), small = side * (1 - far * .35)
        ctx.globalAlpha = 1 - far * far
        ctx.drawImage(painter(fall.ball, turns[fall.ball]), x * scale - small / 2, y * scale - small / 2, small, small)
        ctx.globalAlpha = 1
      }
      for (let n = 0; n < 16; n++) if (balls[n]) {
        const [x, y] = toScreen(balls[n][0], balls[n][1]), image = painter(n, turns[n])
        ctx.drawImage(image, x * scale - image.width / 2, y * scale - image.height / 2)
      }
      if (SIZE * S < 16 && canAct() && hasGoals()) { // too small to read: a ring around those that may be hit
        ctx.strokeStyle = '#fffc'
        ctx.lineWidth = 1.2 * scale
        for (let n = 1; n < 16; n++) if (balls[n] && mayHit(state, state.turn, n)) {
          const [x, y] = toScreen(balls[n][0], balls[n][1])
          ctx.beginPath()
          ctx.arc(x * scale, y * scale, (R * S + 1.4) * scale, 0, 7)
          ctx.stroke()
        }
      }
      const cue = show ? show.cue : isAiming ? .012 + (held?.what === 'pull' ? aim.p * .3 : 0) : undefined
      if (cue === undefined) return
      const at = show ? show.from : balls[0], angle = show ? show.angle : aim.a, [x, y] = toScreen(at[0], at[1]), [ax, ay, bx, by] = axes
      const dx = Math.cos(angle), dy = Math.sin(angle), vx = dx * ax + dy * bx, vy = dx * ay + dy * by
      ctx.setTransform(-vx, -vy, vy, -vx, x * scale, y * scale)
      ctx.globalAlpha = show?.fade ?? 1
      const hit = (show ? show.spin : aim.s)[0] * R * .5 * unit // a hit beside the middle
      ctx.shadowColor = '#0007'
      ctx.shadowBlur = 4 * scale
      ctx.shadowOffsetY = 3 * scale
      ctx.drawImage(cueImage, (R + cue) * unit, -cueImage.height / 2 - hit)
      ctx.shadowColor = 'transparent'
      ctx.globalAlpha = 1
    }
    /** Whether only some balls may be hit now. */
    const hasGoals = () => state.kind === EIGHT ? Boolean(state.groups) : !state.free && state.kind !== STRAIGHT
    /** Draws at the next picture, however often it is asked for. */
    const later = () => { frame ||= requestAnimationFrame(now => {
      frame = 0
      if (show) go(now)
      else {
        if (glide) follow(now)
        if (isSettling) tidy()
      }
      picture()
    }) }

    /** The lines that show where the shot goes. */
    function drawHelp(ctx) {
      const balls = placed(), at = balls[0], isMine = canAct()
      ctx.lineCap = ctx.lineJoin = 'round'
      if (state.hand === 1 && !state.free && isMine) { // where the white ball may go
        const [x0, y0] = toScreen(0, 0), [x1, y1] = toScreen(LINE_X, H)
        ctx.fillStyle = '#ffffff12'
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
      }
      if (state.hand && isMine) {
        const [x, y] = toScreen(...at)
        ctx.strokeStyle = isPlacing ? '#fffd' : '#fff8'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(x, y, R * S * 1.55, 0, 7)
        ctx.stroke()
      }
      sight ??= lookAhead(balls)
      const trace = (points, color, width, dash = []) => {
        ctx.beginPath()
        for (const point of points) ctx.lineTo(...toScreen(...point))
        ctx.setLineDash(dash)
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.stroke()
        ctx.setLineDash([])
      }
      const thick = Math.max(1.2, S * .004), dx = Math.cos(aim.a), dy = Math.sin(aim.a)
      if (!line) return trace([[at[0] + dx * R, at[1] + dy * R], [at[0] + dx * .22, at[1] + dy * .22]], '#fffb', thick, [thick * 3, thick * 3])
      const { hit, before, after, ball, from, to, isWrong } = sight, color = isWrong ? '#ff9c8f' : '#ffffffd0'
      trace(before, color, thick)
      if (!hit) return
      const [hx, hy] = toScreen(...hit)
      ctx.beginPath()
      ctx.arc(hx, hy, R * S, 0, 7)
      ctx.lineWidth = thick
      ctx.strokeStyle = color
      ctx.stroke()
      if (isWrong) return trace([[hit[0] - R * .45, hit[1] - R * .45], [hit[0] + R * .45, hit[1] + R * .45]], color, thick)
      const far = Math.sqrt((to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2), most = line === 1 ? Math.min(far, .16) : far
      if (far > .002) trace([from, [from[0] + (to[0] - from[0]) * most / far, from[1] + (to[1] - from[1]) * most / far]], '#ffffffc0', thick)
      const end = after.slice(0, line === 1 ? 5 : undefined)
      if (end.length > 1) trace(end, '#ffffff70', thick, [thick * 2.5, thick * 2.5])
      const name = nowCalled()
      if (!name) return
      const [x, y] = toScreen(...HOLES[name[1]]), [bx, by] = toScreen(...balls[name[0]])
      ctx.strokeStyle = '#ffd34d'
      ctx.lineWidth = thick * 1.8
      ctx.beginPath()
      ctx.arc(x, y, HOLES[name[1]][2] * S, 0, 7)
      ctx.stroke()
      ctx.lineWidth = thick * 1.2
      ctx.beginPath()
      ctx.arc(bx, by, R * S + 2.5, 0, 7)
      ctx.stroke()
    }

    /** The same calculation as the shot, only until the two balls meet something else. */
    function lookAhead(balls) {
      const way = { white: [], ball: undefined }
      play(balls, { ...aim, p: Math.max(aim.p, .3) }, undefined, way)
      const { ball, hit, from, to = from, hole, count = way.white.length } = way, own = hit ? [hit] : []
      return { ball, hit, from, to, hole, before: [...way.white.slice(0, count), ...own], after: [...own, ...way.white.slice(count)], isWrong: Boolean(ball) && !mayHit(state, state.turn, ball) }
    }

    // ---- whose turn, and which ball is named ----

    const canAct = () => !show && !state.end && !state.choose && view.canMove() && turnOf(state) === view.mine()
    /** The balls with the white one where it would be played from. */
    function placed() {
      const balls = [...state.balls]
      balls[0] = white ?? balls[0]
      if (held?.ball && held.place !== undefined) balls[held.ball] = held.place // carried, on the free table
      return balls
    }
    /** What is said before the shot, as [ball, pocket]: the ball that is aimed at and the pocket nearest to its way, unless another one was clicked. */
    function nowCalled() {
      const named = toName(state, state.turn)
      if (!named) return
      const balls = placed()
      const ball = named === 8 ? 8 : called.ball && balls[called.ball] ? called.ball : sight?.ball ?? ballsLeft(state).find(n => mayHit(state, state.turn, n))
      if (!balls[ball]) return
      if (called.hole !== undefined) return [ball, called.hole]
      const [x, y] = balls[ball], isAimed = sight?.ball === ball && sight.to !== sight.from, angleTo = ([hx, hy]) => Math.atan2(hy - y, hx - x)
      const way = isAimed ? Math.atan2(sight.to[1] - y, sight.to[0] - x) : 0
      const cost = hole => isAimed ? Math.abs(between(angleTo(hole), way)) : (hole[0] - x) ** 2 + (hole[1] - y) ** 2
      return [ball, sight?.hole !== undefined && isAimed ? sight.hole : HOLES.reduce((best, hole, i) => cost(hole) < cost(HOLES[best]) ? i : best, 0)]
    }
    const between = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

    /** At the start of a turn: the white ball somewhere free, and the aim at the nearest ball that may be hit. */
    function takeTurn() {
      const isFirst = !aim
      aim ??= { a: 0, p: .4, s: [0, 0] }
      called = {}
      theirs = glide = white = undefined
      if (state.hand && !state.free && !(state.balls[0] && mayPlace(state, state.balls[0]))) white = freeSpot(state)
      const at = white ?? state.balls[0]
      if (!at || state.free && !isFirst) return // the same aim again, for another try
      const goals = ballsLeft(state).filter(n => mayHit(state, state.turn, n)).sort((a, b) => (state.balls[a][0] - at[0]) ** 2 + (state.balls[a][1] - at[1]) ** 2 - (state.balls[b][0] - at[0]) ** 2 - (state.balls[b][1] - at[1]) ** 2)
      const goal = state.balls[goals[0]] ?? FOOT
      aim = { a: Math.atan2(goal[1] - at[1], goal[0] - at[0]), p: state.isBreak ? .95 : view.notes.power >= .05 && view.notes.power <= 1 ? view.notes.power : .4, s: [0, 0] }
      if (!state.isBreak) return
      aim.a = Math.atan2(FOOT[1] - at[1], FOOT[0] - at[0])
      isPlacing = false
    }

    function changed(isSent = true) {
      sight = undefined
      drawTools()
      later()
      if (isSent && canAct() && match.mode === 'room') view.tell({ a: round(aim.a), p: round(aim.p, 100), s: aim.s, ...state.hand && white ? { c: white } : {} })
    }
    const turnTo = angle => {
      aim.a = between(angle, 0)
      changed()
    }
    const setPower = power => {
      aim.p = Math.min(1, Math.max(.02, power))
      if (!state.isBreak) view.notes.power = aim.p
      changed()
    }
    function setSpin(x, y) {
      const far = Math.hypot(x, y)
      aim.s = far > 1 ? [round(x / far, 100), round(y / far, 100)] : [round(x, 100), round(y, 100)]
      changed()
    }

    /** Moves the white ball, or any other on the free table, as near to this place as it can lie. */
    function putBall(n, [x, y]) {
      const balls = placed(), most = state.hand === 1 && !state.free ? LINE_X : L - R
      for (let i = 0; i < 8; i++) {
        x = Math.min(most, Math.max(R, x))
        y = Math.min(H - R, Math.max(R, y))
        const other = balls.find((at, m) => at && m !== n && !isApart(at, [x, y], SIZE + 1e-4))
        if (!other) break
        const d = Math.hypot(x - other[0], y - other[1]) || 1, dx = (x - other[0]) / d || 1, dy = (y - other[1]) / d
        x = other[0] + dx * (SIZE + 2e-4)
        y = other[1] + dy * (SIZE + 2e-4)
      }
      const place = [round(x), round(y)]
      return mayPlace({ ...state, balls }, place, n) ? place : undefined
    }

    function shootNow() {
      if (!canAct()) return
      const named = toName(state, state.turn), name = (sight ??= lookAhead(placed()), nowCalled())
      const shot = { type: 'shot', a: round(between(aim.a, 0), 1e5), p: round(aim.p, 1e3), s: [...aim.s], ...state.hand && !state.free ? { cue: white ?? state.balls[0] } : {}, ...named ? { call: name } : {} }
      const film = { at: [], heard: [], falls: [] }, pulled = held?.what === 'pull' ? aim.p * .3 : 0
      shot.out = play(placed(), shot, film)
      ready = { shot, film, pulled }
      const isTaken = view.move(shot)
      ready = undefined
      if (isTaken === false) {
        view.say('This shot could not be played. Try it again.')
        changed()
      }
    }

    // ---- showing a shot ----

    /** Plays a shot that just happened, from the table before it. Returns how long that takes. */
    function showShot(shot, next) {
      const from = [...state.balls]
      if (shot.cue) from[0] = shot.cue
      if (!from[0]) return 0
      const mine = ready?.shot.a === shot.a ? ready : undefined
      let film = mine?.film
      if (!film) play(from, shot, film = { at: [], heard: [], falls: [] })
      const windUp = mine?.pulled ? .07 : app.calm.matches ? .1 : .42
      show = { film, falls: film.falls, next, balls: from.map(at => at && [...at]), from: from[0], angle: shot.a, spin: shot.s, power: shot.p, pulled: mine?.pulled, windUp, time: -windUp, last: undefined, index: 0, heard: 0, speed: 1, end: film.at.at(-2), cue: .012 }
      view.sound('hit', 0) // wakes the sound, so that the first hit is on time
      theirs = glide = held = undefined
      later()
      const time = (windUp + duration(show.end)) * 1000, shown = show
      setTimeout(() => { if (show === shown) settle() }, time + 1500) // where nothing is drawn, as in a tab behind another one
      return time
    }
    /** Long slow rolls go a bit faster towards the end. */
    const paceAt = time => 1 + Math.min(1, Math.max(0, time - 3) / 4)
    const duration = end => end <= 3 ? end : 3 + (end <= 7 ? 4 * Math.log(1 + (end - 3) / 4) : 4 * Math.log(2) + (end - 7) / 2)

    function go(now) {
      const past = show.last === undefined ? 0 : Math.min(.05, (now - show.last) / 1000) * show.speed
      show.last = now
      const before = show.time
      show.time += past * paceAt(show.time)
      if (show.time < 0) { // the cue goes back, and then forward
        const at = 1 + show.time / show.windUp, back = show.power * .3
        show.cue = show.pulled ? .012 + show.pulled * (1 - at) ** 2 : .012 + back * (at < .7 ? Math.sin(at / .7 * Math.PI / 2) : (1 - at) / .3)
        return later()
      }
      if (before < 0) view.sound('hit', .15 + show.power * .4)
      show.cue = show.time < .3 ? 0 : undefined
      show.fade = Math.max(0, 1 - show.time / .3)
      const { at, heard } = show.film, loud = {}
      for (; show.heard < heard.length && heard[show.heard].at <= show.time; show.heard++) {
        const { what, loud: speed } = heard[show.heard]
        loud[what] = Math.max(loud[what] ?? 0, what === 'pocket' ? speed : Math.min(1, (speed / (what === 'hit' ? 4.5 : 5)) ** .8))
      }
      for (const what in loud) if (loud[what] > .02) view.sound(what, loud[what])
      if (show.time >= show.end && show.falls.every(fall => show.time > fall.at + .22)) return settle()
      while (show.index + 2 < at.length - 2 && at[show.index + 2] <= show.time) show.index += 2
      const t0 = at[show.index], t1 = at[show.index + 2] ?? t0, a = at[show.index + 1], b = at[show.index + 3] ?? a, part = t1 > t0 ? Math.min(1, (show.time - t0) / (t1 - t0)) : 1
      const rolled = Math.min(show.time, show.end) - Math.max(0, before)
      for (let n = 0, i = 0; n < 16; n++, i += 5) {
        if (Number.isNaN(a[i]) || Number.isNaN(b[i])) {
          show.balls[n] = null
          continue
        }
        const ball = show.balls[n] ??= [0, 0]
        ball[0] = a[i] + (b[i] - a[i]) * part
        ball[1] = a[i + 1] + (b[i + 1] - a[i + 1]) * part
        if (rolled > 0 && (a[i + 2] || a[i + 3] || a[i + 4])) turnBall(turns[n], a[i + 2], a[i + 3], a[i + 4], rolled)
      }
      later()
    }

    /** The end of a shot, or nothing to show: the table as the state says. */
    function settle(next = show.next) {
      const old = show?.balls ?? state?.balls ?? []
      show = undefined
      const isOther = !state || next !== state
      state = next
      if (state.isBreak) turns.forEach(faceUp)
      else state.balls.forEach((at, n) => { if (at && !old[n]) faceUp(turns[n], n) })
      isSettling = true
      if (isOther) takeTurn()
      changed(false)
      drawTop()
      view.refresh?.()
    }

    /** When all lies still, the balls turn a little until their numbers can be read. */
    function tidy() {
      isSettling = false
      for (let n = 1; n < 16; n++) if (state.balls[n]) while (showNumber(turns[n], axes, .22)) {
        isSettling = true
        if (!app.calm.matches) break
      }
      if (isSettling && !app.calm.matches) later()
    }

    /** The aim of the other one, smoothly. */
    function follow(now) {
      const t = Math.min(1, (now - (glide.start ??= now)) / 260)
      aim = { a: glide.from.a + between(theirs.a, glide.from.a) * t, p: theirs.p, s: theirs.s }
      if (theirs.c) white = glide.from.c && t < 1 ? glide.from.c.map((value, i) => value + (theirs.c[i] - value) * t) : theirs.c
      sight = undefined
      if (t < 1) later()
      else glide = undefined
      drawTools()
    }
    view.onTell(data => {
      if (!state || show || state.end || state.choose || match.mode !== 'room' || turnOf(state) === view.mine()) return
      if (!data || !isNumber(data.a, -10, 10) || !isNumber(data.p, 0, 1) || !Array.isArray(data.s) || data.s.length !== 2 || !data.s.every(value => isNumber(value, -1, 1))) return
      const place = state.hand && isPlace(data.c) && mayPlace(state, data.c) ? [...data.c] : undefined
      theirs = { a: data.a, p: data.p, s: [...data.s], c: place }
      glide = { from: { a: aim.a, c: white ?? state.balls[0] } }
      if (app.calm.matches) glide.start = -1e9
      later()
    })

    // ---- the words and balls around the table ----

    function ballMark(n, isGone) {
      const mark = make('i', String(n), 'pool-ball' + (n > 8 ? ' striped' : '') + (isGone ? ' gone' : ''))
      const { colors } = BALLS[view.option('trayPoolBalls')] ?? BALLS[0]
      mark.style.setProperty('--ball', colors[(n - 1) % 8])
      mark.title = `${n}${isGone ? ', down' : ''}`
      return mark
    }
    const nameOf = seat => match.mode === 'room' && seat === view.mine() ? 'You' : view.player(seat)?.name ?? `Player ${seat + 1}`
    const rowOf = (numbers, isGone = n => !state.balls[n]) => numbers.map(n => ballMark(n, isGone(n)))
    const GROUP = [[1, 2, 3, 4, 5, 6, 7], [9, 10, 11, 12, 13, 14, 15]]

    function drawTop() {
      const first = state.seats === 2 && view.isFlipped() ? 1 : 0, { kind, seats, groups, race, free } = state
      const score = seat => kind === STRAIGHT ? [make('b', state.points[seat])] : [...groups ? rowOf(isOnEight(state, seat) ? [8] : GROUP[groups[seat]]) : [], ...race > 1 ? [make('b', state.racks[seat])] : []]
      left.replaceChildren(...free ? [] : score(first))
      right.replaceChildren(...seats === 2 ? score(1 - first).reverse() : free ? [] : [make('b', state.shots[0]), make('small', state.shots[0] === 1 ? 'shot' : 'shots')])
      right.title = seats === 2 ? nameOf(1 - first) : ''
      left.title = seats === 2 ? nameOf(first) : ''
      if (free) {
        const down = Array.from({ length: 15 }, (_, i) => i + 1).filter(n => !state.balls[n])
        middle.replaceChildren(...down.map(n => {
          const button = make('button', '', 'pool-back')
          button.type = 'button'
          button.title = button.ariaLabel = `Put the ${n} back`
          button.append(ballMark(n))
          button.onclick = () => bringBack(n)
          return button
        }))
      } else if (kind === STRAIGHT) middle.replaceChildren(make('small', `to ${state.goal}`), ...state.run ? [make('small', `run ${state.run}`)] : [])
      else if (kind !== EIGHT) middle.replaceChildren(...rowOf(Array.from({ length: kind === NINE ? 9 : 10 }, (_, i) => i + 1)))
      else middle.replaceChildren()
      words.textContent = say()
      pick.hidden = !(state.choose && turnOf(state) === view.mine() && view.canMove())
    }
    function bringBack(n) {
      const balls = [...state.balls]
      spot(balls, [n])
      view.move({ type: 'put', ball: n, at: balls[n] })
    }

    /** One line about what has happened and what comes now. */
    function say() {
      const { said, turn, hand, kind } = state, isMe = turn === view.mine() || state.seats === 1, who = state.seats === 1 || match.mode === 'room' && isMe ? undefined : nameOf(turn)
      if (state.end) return `${state.end.why}.`
      if (state.free) return said?.fell?.length ? `${said.fell.map(n => n || 'White').join(', ')} down. Drag any ball to move it.` : 'Drag any ball to move it, or into a pocket to take it away.'
      const parts = []
      if (said?.won !== undefined) parts.push(`${said.why}. ${nameOf(said.won)} ${nameOf(said.won) === 'You' ? 'win' : 'wins'} the rack`)
      else if (said?.foul) parts.push(FOULS[said.foul])
      else if (said?.isRacked) parts.push('14 new balls')
      else if (said?.group !== undefined && said.seat !== turn) parts.push(`${nameOf(said.seat)}: ${said.group ? 'stripes' : 'solids'}`)
      if (state.choose) return [...parts, who ? `${who} decides how it goes on` : 'How does it go on?'].join('. ')
      const own = who ? `${who}: ` : '', low = Math.min(...ballsLeft(state))
      const goal = state.isBreak ? 'break' : kind === STRAIGHT ? 'any ball' : kind !== EIGHT ? `hit the ${low} first` : !state.groups ? 'no groups yet, any ball but the 8' : isOnEight(state, turn) ? 'the 8' : state.groups[turn] ? 'stripes' : 'solids'
      const sentence = own ? own + goal : goal[0].toUpperCase() + goal.slice(1)
      parts.push(sentence + (!hand ? '' : hand === 1 ? ', white ball behind the line' : ', white ball anywhere'))
      const call = canAct() && toName(state, turn)
      if (call) parts.push(call === 8 ? 'Click its pocket' : 'The yellow pocket counts')
      return parts.join('. ')
    }

    function drawTools() {
      const canPlay = canAct()
      root.classList.toggle('waits', !canPlay)
      for (const button of [spin, shoot]) button.disabled = !canPlay
      slider.ariaDisabled = String(!canPlay)
      const power = Math.round(aim.p * 100)
      level.style.height = power + '%'
      percent.textContent = power + '%'
      slider.ariaValueNow = power
      for (const mark of [dot, smallDot]) Object.assign(mark.style, { left: 50 + aim.s[0] * 34 + '%', top: 50 - aim.s[1] * 34 + '%' })
      table.tabIndex = state?.end ? -1 : 0
    }

    // ---- mouse and keys ----

    const near = (a, [x, y], far) => a && (a[0] - x) ** 2 + (a[1] - y) ** 2 <= far * far
    function grab(event) {
      if (event.button) return
      if (show) { // a click on a shot that rolls makes it faster
        if (show.time > 0) show.speed = 5
        return
      }
      if (!canAct()) return
      closeSpin()
      const at = placeOf(event), balls = placed(), reach = Math.max(R * 1.5, 11 / S), [x, y] = [at[0] - balls[0][0], at[1] - balls[0][1]]
      const dx = Math.cos(aim.a), dy = Math.sin(aim.a), behind = -(x * dx + y * dy), beside = Math.abs(x * dy - y * dx)
      const start = { at, x: event.clientX, y: event.clientY, hasMoved: false }
      const ball = state.free ? balls.findIndex(place => near(place, at, reach)) : state.hand && near(balls[0], at, reach) ? 0 : -1
      const hole = toName(state, state.turn) ? HOLES.findIndex(place => near(place, at, Math.max(.085, 16 / S))) : -1
      if (ball >= 0) held = { ...start, what: 'ball', ball }
      else if (hole >= 0) held = { ...start, what: 'hole', hole }
      else if (behind > R * 1.6 && behind < CUE_LONG && beside < Math.max(.03, 13 / S)) held = { ...start, what: 'pull', behind, old: aim.p }
      else {
        held = { ...start, what: 'aim', a: aim.a }
        const angle = Math.atan2(y, x)
        if (Math.abs(between(angle, aim.a)) > .12) { // far from the line: it goes there at once. Near to it, it only follows the mouse
          held.a = angle
          turnTo(angle)
        }
        held.start = angle
      }
      above.setPointerCapture(event.pointerId)
      table.classList.add('clicked') // no ring around it for the mouse
      table.focus({ preventScroll: true })
      table.classList.toggle('held', held.what !== 'aim')
      isPlacing = false
      later()
    }
    function drag(event) {
      if (!held) return hover(event)
      const at = placeOf(event), from = placed()[0]
      if (!held.hasMoved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 4) return
      held.hasMoved = true
      if (held.what === 'hole') {
        held.what = 'aim'
        held.a = aim.a
        held.start = Math.atan2(held.at[1] - from[1], held.at[0] - from[0])
      }
      if (held.what === 'aim') turnTo(held.a + between(Math.atan2(at[1] - from[1], at[0] - from[0]), held.start))
      else if (held.what === 'pull') {
        const behind = -((at[0] - from[0]) * Math.cos(aim.a) + (at[1] - from[1]) * Math.sin(aim.a)) - held.behind
        aim.p = Math.min(1, Math.max(0, behind / Math.max(.3, 110 / S)))
        changed()
      } else if (held.ball) { // only on the free table
        const isOut = HOLES.some(place => near(place, at, .07))
        const place = isOut ? at : putBall(held.ball, at)
        if (!place) return
        held.place = isOut ? null : place
        changed()
      } else {
        const place = putBall(0, at)
        if (!place) return
        white = place
        if (state.isBreak) aim.a = Math.atan2(FOOT[1] - place[1], FOOT[0] - place[0])
        changed()
      }
    }
    function drop(event) {
      if (!held) return
      const { what, hasMoved, hole, ball, old, place } = held, from = placed()[0]
      if (what === 'pull') {
        const power = aim.p
        if (event.type === 'pointerup' && hasMoved && power > .03) shootNow()
        held = undefined
        if (!show) aim.p = old
        changed()
      } else {
        if (what === 'hole' && !hasMoved) called.hole = called.hole === hole ? undefined : hole
        if (what === 'aim' && !hasMoved) { // a click: exactly there
          const at = placeOf(event)
          turnTo(Math.atan2(at[1] - from[1], at[0] - from[0]))
        }
        held = undefined
        if (ball && place !== undefined) view.move({ type: 'put', ball, at: place })
        else if (ball && !hasMoved) turnTo(Math.atan2(state.balls[ball][1] - from[1], state.balls[ball][0] - from[0]))
        else if (ball === 0 && hasMoved && state.free && white) view.move({ type: 'put', ball: 0, at: white })
        else changed()
      }
      table.classList.remove('held')
    }
    /** What the mouse would take here. */
    function hover(event) {
      if (!state || !canAct()) return void (above.style.cursor = show ? 'pointer' : '')
      const at = placeOf(event), balls = placed(), reach = Math.max(R * 1.5, 11 / S), x = at[0] - balls[0][0], y = at[1] - balls[0][1], dx = Math.cos(aim.a), dy = Math.sin(aim.a), behind = -(x * dx + y * dy)
      const isBall = state.free ? balls.some(place => near(place, at, reach)) : state.hand && near(balls[0], at, reach)
      const isCue = behind > R * 1.6 && behind < CUE_LONG && Math.abs(x * dy - y * dx) < Math.max(.03, 13 / S)
      above.style.cursor = isBall || isCue ? 'grab' : toName(state, state.turn) && HOLES.some(place => near(place, at, .085)) ? 'pointer' : 'crosshair'
    }
    /** Right click: this ball is the one that goes into the pocket. */
    function nameBall(event) {
      event.preventDefault()
      if (!canAct() || toName(state, state.turn) !== 'any') return
      const at = placeOf(event), ball = state.balls.findIndex((place, n) => n && near(place, at, Math.max(R * 1.5, 11 / S)))
      if (ball > 0) called.ball = called.ball === ball ? undefined : ball
      changed()
    }
    function wheel(event) {
      if (!canAct() || event.ctrlKey) return
      event.preventDefault()
      turnTo(aim.a + Math.sign(event.deltaY || event.deltaX) * (event.shiftKey ? .0005 : .003))
    }

    function press(event) {
      const { key, shiftKey, altKey, ctrlKey } = event
      table.classList.remove('clicked')
      if (ctrlKey || altKey || !state) return
      const step = shiftKey ? .0007 : event.repeat ? .012 : .005, arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      if (show && (key === 'Enter' || key === ' ')) show.speed = 5
      else if (!canAct()) return
      else if (isPlacing && arrows[key]) {
        const [sx, sy] = arrows[key], [ax, ay, bx, by] = axes, far = shiftKey ? .002 : .012, at = placed()[0]
        const place = putBall(0, [at[0] + (sx * ax + sy * ay) * far, at[1] + (sx * bx + sy * by) * far])
        if (place) white = place
        changed()
      } else if (key === 'ArrowLeft') turnTo(aim.a - step)
      else if (key === 'ArrowRight') turnTo(aim.a + step)
      else if (key === 'ArrowUp') setPower(aim.p + (shiftKey ? .01 : .04))
      else if (key === 'ArrowDown') setPower(aim.p - (shiftKey ? .01 : .04))
      else if (key === 'Enter' || key === ' ') {
        if (event.repeat) return event.preventDefault()
        if (isPlacing) {
          isPlacing = false
          if (state.free && white) view.move({ type: 'put', ball: 0, at: white })
          later()
          view.refresh?.()
        } else shootNow()
      } else if (/^[nN]$/.test(key)) { // the next ball that may be hit
        const from = placed()[0], goals = ballsLeft(state).filter(n => mayHit(state, state.turn, n)).map(n => Math.atan2(state.balls[n][1] - from[1], state.balls[n][0] - from[0])).sort((a, b) => a - b)
        if (goals.length) turnTo(goals.find(angle => angle > aim.a + .001) ?? goals[0])
      } else if (/^[pP]$/.test(key) && toName(state, state.turn)) {
        sight ??= lookAhead(placed())
        called.hole = ((nowCalled()?.[1] ?? -1) + 1) % 6
        view.say(`Pocket: ${HOLE_NAMES[called.hole]}`)
        changed()
      } else if (/^[bB]$/.test(key) && toName(state, state.turn) === 'any') {
        const all = ballsLeft(state)
        sight ??= lookAhead(placed())
        called.ball = all[(all.indexOf(nowCalled()?.[0]) + 1) % all.length]
        view.say(`Ball: ${called.ball}`)
        changed()
      } else return
      event.preventDefault()
      event.stopPropagation()
    }

    /** A strength from 0 at the top to 1 at the bottom, as if the cue was pulled down. */
    function slide(event) {
      if (!canAct() || event.type === 'pointerdown' && event.button) return
      const edge = slider.getBoundingClientRect()
      if (event.type === 'pointerdown') slider.setPointerCapture(event.pointerId)
      else if (!slider.hasPointerCapture(event.pointerId)) return
      setPower((event.clientY - edge.top - 6) / (edge.height - 12))
    }
    function slideKey(event) {
      const step = { ArrowUp: -.02, ArrowLeft: -.02, ArrowDown: .02, ArrowRight: .02, PageUp: -.1, PageDown: .1 }[event.key]
      if (!canAct()) return
      if (step) setPower(aim.p + step)
      else if (event.key === 'Home') setPower(.02)
      else if (event.key === 'End') setPower(1)
      else if (event.key === 'Enter') shootNow()
      else return
      event.preventDefault()
      event.stopPropagation()
    }

    function closeSpin() {
      if (big.hidden) return
      big.hidden = true
      spin.ariaExpanded = 'false'
    }
    function pickSpin(event) {
      if (event.type === 'pointerdown') bigBall.setPointerCapture(event.pointerId)
      else if (!bigBall.hasPointerCapture(event.pointerId)) return
      const edge = bigBall.getBoundingClientRect()
      setSpin(((event.clientX - edge.left) / edge.width - .5) / .34, -((event.clientY - edge.top) / edge.height - .5) / .34)
    }
    function spinKey(event) {
      const way = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[event.key]
      if (way) setSpin(aim.s[0] + way[0], aim.s[1] + way[1])
      else if (event.key === 'Home' || event.key === 'Delete') setSpin(0, 0)
      else if (event.key === 'Enter' || event.key === 'Escape' || event.key === ' ') {
        closeSpin()
        spin.focus()
      } else return
      event.preventDefault()
      event.stopPropagation()
    }

    // ---- putting it together ----

    for (const button of [spin, shoot]) button.type = 'button'
    spin.title = spin.ariaLabel = 'Where the cue hits the white ball'
    spin.ariaExpanded = 'false'
    spin.append(smallDot)
    spin.onclick = () => {
      big.hidden = !big.hidden
      spin.ariaExpanded = String(!big.hidden)
      if (!big.hidden) bigBall.focus({ preventScroll: true })
    }
    bigBall.tabIndex = 0
    bigBall.setAttribute('role', 'application')
    bigBall.ariaLabel = 'White ball. The arrow keys move the point, Delete goes back to the middle, Enter closes it'
    bigBall.append(dot)
    bigBall.onpointerdown = bigBall.onpointermove = pickSpin
    bigBall.ondblclick = () => setSpin(0, 0)
    bigBall.onkeydown = spinKey
    const center = app.textButton('Middle', () => setSpin(0, 0))
    big.append(bigBall, center)
    big.hidden = true

    slider.tabIndex = 0
    slider.setAttribute('role', 'slider')
    slider.title = slider.ariaLabel = 'Strength'
    Object.assign(slider, { ariaValueMin: 2, ariaValueMax: 100, ariaOrientation: 'vertical', onpointerdown: slide, onpointermove: slide, onkeydown: slideKey })
    slider.append(level)
    shoot.title = shoot.ariaLabel = 'Shoot'
    shoot.append(app.drawing('poolShoot'))
    shoot.onclick = shootNow
    tools.append(spin, slider, percent, shoot)

    for (const [what, label] of [['play', 'Play on'], ['mine', 'I break again'], ['theirs', 'The same player breaks again']]) pick.append(app.textButton(label, () => view.move({ type: 'choose', what })))
    pick.hidden = true
    words.setAttribute('aria-live', 'polite')
    table.setAttribute('role', 'application')
    table.ariaLabel = 'Pool table. Left and right aim, N goes to the next ball, up and down set the strength, Enter shoots. P chooses the pocket, B the ball'
    Object.assign(above, { onpointerdown: grab, onpointermove: drag, onpointerup: drop, onpointercancel: drop, onwheel: wheel, oncontextmenu: nameBall })
    table.onkeydown = press
    table.onblur = () => table.classList.remove('clicked')
    top.append(left, middle, right, words)
    table.append(below, above, pick, big)
    root.append(top, table, tools)
    box.append(root)
    const hidden = () => { // nobody sees how the shot goes on
      if (box.ownerDocument.hidden && show) settle()
    }
    const pages = new Set([document, box.ownerDocument])
    for (const page of pages) page.addEventListener('visibilitychange', hidden)

    return {
      draw(next, { last, isNew } = {}) {
        if (held) {
          table.classList.remove('held')
          held = undefined
        }
        if (show && !isNew && JSON.stringify(show.next) === JSON.stringify(next)) return layOut()
        if (show) settle()
        if (isNew && last?.type === 'shot' && state && !box.ownerDocument.hidden && !app.isAway()) {
          layOut()
          const time = showShot(last, next)
          if (time) {
            drawTools()
            return time
          }
        }
        layOut()
        if (state && JSON.stringify(state) === JSON.stringify(next)) { // only the looks have changed
          state = next
          changed(false)
          drawTop()
        } else settle(next)
      },
      resize(width, height) {
        layOut(width, height)
        if (state) changed(false)
      },
      buttons() {
        if (!state || state.end) return []
        const canPlay = canAct(), found = [], add = (label, icon, action, more) => found.push({ label, icon, action, ...more })
        if (state.hand && canPlay) add('Move the white ball with the arrow keys', 'poolMove', () => {
          isPlacing = !isPlacing
          table.focus({ preventScroll: true })
          later()
          view.refresh?.()
        }, { isOn: isPlacing })
        if (state.free) {
          add('Rack the balls', 'poolRack', () => view.move({ type: 'rack' }), { isOff: !canPlay })
          add('Take all balls away', 'poolClear', () => view.move({ type: 'clear' }), { isOff: !canPlay || !ballsLeft(state).length })
        }
        if (match.mode === 'solo') add(state.free ? 'Undo' : 'Take the shot back', 'poolUndo', () => view.undo(), { isOff: !canPlay || !view.moves() })
        return found
      },
      where(x, y) {
        const [a, b] = toTable(x - above.offsetLeft - table.offsetLeft, y - above.offsetTop - table.offsetTop).map((value, i) => (value + RAIL) / ((i ? H : L) + 2 * RAIL))
        if (a >= 0 && b >= 0 && a <= 1 && b <= 1) return [a, b]
      },
      spot(a, b) {
        const [x, y] = toScreen(a * (L + 2 * RAIL) - RAIL, b * (H + 2 * RAIL) - RAIL)
        return [x + above.offsetLeft + table.offsetLeft, y + above.offsetTop + table.offsetTop]
      },
      close() {
        cancelAnimationFrame(frame)
        for (const page of pages) page.removeEventListener('visibilitychange', hidden)
        root.remove()
      },
    }
  }

  const turnOf = state => state.end ? undefined : state.turn

  return {
    label: 'Pool', icon: 'pool', words: '8-ball, 9-ball, 10-ball and straight pool', order: 20,
    modes: ['solo', 'local', 'room'],
    options: {
      kind: ['Game', 0, KINDS],
      free: ['Table', 0, ['By the rules', 'Free, put balls anywhere']],
      call: ['Name the pocket', 0, ['For the 8', 'For every ball', 'Never']],
      goal: ['Points to win', 0, GOALS.map(String)],
      race: ['Racks to win', 0, RACES.map(String)],
      fouls: ['Three fouls in a row', 0, ['No penalty', 'Lose the rack']],
      line: ['Aiming line', 2, ['Off', 'Short', 'Long']],
    },
    needs(name, { kind, free }, mode) {
      if (name === 'free') return mode === 'solo'
      if (mode === 'solo' && free) return ['kind', 'line'].includes(name)
      return { call: kind === EIGHT, goal: kind === STRAIGHT, race: mode !== 'solo' && kind !== STRAIGHT, fouls: kind !== STRAIGHT }[name] ?? true
    },
    kind: ({ kind, free }, mode) => mode === 'solo' && free ? 'Free table' : KINDS[kind], bestOf: ({ kind }) => KINDS[kind],
    settings: {
      trayPoolCloth: ['Cloth', 0, ['Green', 'Blue', 'Burgundy', 'Graphite', 'Purple', 'Highlight color']],
      trayPoolTable: ['Table', 0, ['Walnut', 'Ebony', 'Maple', 'Silver', 'Royal']],
      trayPoolBalls: ['Balls', 0, ['Classic', 'Bright', 'Pastel', 'Night']],
      trayPoolCue: ['Cue', 0, ['Maple', 'Ebony', 'Blue', 'Gold', 'Neon', 'Dragon']],
    },
    locked: { trayPoolCue: { 3: 'pool.cue.gold', 4: 'pool.cue.neon', 5: 'pool.cue.dragon' }, trayPoolTable: { 4: 'pool.table.royal' } },
    sample(reward) {
      const canvas = newCanvas(240, 160), ctx = canvas.getContext('2d'), [kind] = Object.entries({ 3: 'pool.cue.gold', 4: 'pool.cue.neon', 5: 'pool.cue.dragon' }).find(([, name]) => name === reward) ?? []
      if (kind) { // its thick end, a bit thicker than it is
        ctx.translate(-42, 158)
        ctx.rotate(-.56)
        ctx.scale(262, 262 * 1.700)
        ctx.translate(-.18, 0)
        paintCue(ctx, Number(kind))
        const ends = ctx.createLinearGradient(0, 0, 240, 0)
        for (const [at, color] of [[0, '#0000'], [.25, '#000'], [.8, '#000'], [1, '#0000']]) ends.addColorStop(at, color)
        ctx.resetTransform()
        Object.assign(ctx, { globalCompositeOperation: 'destination-in', fillStyle: ends })
        ctx.fillRect(0, 0, 240, 160)
      } else {
        const scale = 240 / (L + 2 * RAIL)
        ctx.translate(120, 80)
        ctx.scale(scale, scale)
        ctx.translate(-L / 2, -H / 2)
        paintTable(ctx, CLOTHS[2], TABLES[4])
      }
      return canvas
    },
    rules: [
      'Drag on the table to aim, then pull the cue back and let go. Or set the strength beside the table and press Shoot. The wheel and the arrow keys aim finely.',
      'The small white ball is where the cue hits: above the middle the ball rolls on, below it comes back, at the side it leaves the cushions differently.',
      '8-ball: the first ball that falls after the break decides who has the solids and who the stripes. Play all of yours, then the 8. Who sinks it too early loses.',
      '9-ball and 10-ball: always hit the lowest number first. Who sinks the 9 or the 10 on a good shot wins.',
      'Straight pool: any ball in the yellow pocket is a point, a foul costs one. Click another pocket to change it, and a ball with the right button to name that one.',
      'After a foul the other player puts the white ball down.',
    ],
    scoreIs: { label: 'Shots', isLow: true },
    start, move, isState, alone,
    turn: turnOf,
    over: ({ end, seats, shots }) => end && { ...end, ...seats === 1 && end.winner === true ? { score: shots[0] } : {} },
    count(app, state, { winner }, mySeat, { mode }) {
      if (state.free || mode === 'local') return
      const me = mode === 'room' ? mySeat : 0, hasWon = winner === true || mode === 'room' && winner === me
      app.count('game.pool.balls', state.fell[me])
      if (state.clean[me]) app.count('game.pool.clean', state.clean[me])
      if (state.golden?.includes(me)) app.count('game.pool.golden')
      if (state.best[me] >= 5) app.count('game.pool.run5')
      if (state.best[me] >= 10) app.count('game.pool.run10')
      if (hasWon) app.count(`game.pool.win.${['eight', 'nine', 'ten', 'straight'][state.kind]}`)
    },
    open,
  }
})()

Object.assign(MORE.icons, {
  pool: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7.500a2 2 0 1 0 0 4a2 2 0 0 0 0-4zM12 11.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5z',
  poolShoot: 'M4 20L15 9M17.500 4.500a2 2 0 1 0 0 4a2 2 0 0 0 0-4z',
  poolRack: 'M12 4L4 19h16zM12 9.500v.1M9.500 15v.1M14.500 15v.1',
  poolClear: 'M5 7h14M10 4h4M7 7l1 13h8l1-13',
  poolMove: 'M12 3v18M3 12h18M9.500 5.500L12 3l2.500 2.500M9.500 18.500L12 21l2.500-2.500M5.500 9.500L3 12l2.500 2.500M18.500 9.500L21 12l-2.500 2.500',
  poolUndo: 'M9 7L4.500 11.500L9 16M5 11.500h9a5 5 0 0 1 0 10h-2',
})
MORE.styles.push(`
  .pool { position: absolute; inset: 0; display: grid; grid-template: auto 1fr / 1fr 46px; overflow: hidden }
  .pool-top { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 2px 8px; padding: 2px 6px 4px }
  .pool-side { display: flex; align-items: center; gap: 1.500px; min-width: 0; height: 18px } .pool-side:nth-child(3) { justify-content: flex-end } .pool-side b { margin: 0 4px; font-size: 15px } .pool-side small { margin-right: 4px; font-size: 12px; opacity: .7; white-space: nowrap }
  .pool-words { grid-column: 1 / -1; font-size: 12.500px; line-height: 15px; height: 30px; text-align: center; text-wrap: balance }
  /* Upright: what belongs to the one at the far end is above, the own below, as their names are around the table. */
  .pool.tall { grid-template: auto 1fr / 28px 1fr 46px } .tall > .pool-top { display: contents } .tall .pool-words { grid-area: 1 / 1 / 2 / -1 } .tall .pool-side { grid-area: 2 / 1; flex-direction: column; justify-content: center; height: auto; margin: 8px 0 } .tall .pool-side b { margin: 0 } .tall .pool-side small { margin: 0; font-size: 10px }
  .tall .pool-side:nth-child(1) { align-self: end } .tall .pool-side:nth-child(2) { align-self: center } .tall .pool-side:nth-child(3) { align-self: start } .tall > .pool-table { grid-area: 2 / 2 } .tall > .pool-tools { grid-area: 2 / 3 }
  .pool-ball { display: grid; place-items: center; flex: none; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff6, #fff0 45%), radial-gradient(circle, #fffdf6 38%, #fff0 42%), var(--ball); color: #17171a; font: 700 7px/1 "Segoe UI", sans-serif; box-shadow: 0 0 0 .5px #0004 }
  .pool-ball.striped { background: radial-gradient(circle at 35% 30%, #fff6, #fff0 45%), radial-gradient(circle, #fffdf6 38%, #fff0 42%), linear-gradient(#fffdf6 22%, var(--ball) 24% 76%, #fffdf6 78%) } .pool-ball.gone { opacity: .22 }
  .pool-back { min-width: 0; width: 17px; height: 18px; border-radius: 9px }
  .wide:not(.tall) > .pool-top { padding-bottom: 8px } .wide .pool-ball { width: 20px; height: 20px; font-size: 10px } .wide .pool-side { gap: 3px } .wide:not(.tall) .pool-side { height: 24px } .wide .pool-back { width: 24px; height: 24px } .wide .pool-words { font-size: 14px; line-height: 20px; height: 20px }
  .pool-table { position: relative; display: grid; place-items: center; min-width: 0; min-height: 0; outline: none } .pool-table canvas { grid-area: 1 / 1; display: block; touch-action: none; border-radius: 10px } .pool-table:focus-visible:not(.clicked) canvas:nth-child(2) { outline: 2px solid var(--accent); outline-offset: -2px }
  .pool-table.held canvas { cursor: grabbing !important }
  .pool-tools { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 4px 3px 6px } .waits > .pool-tools { opacity: .4 }
  .pool-spin { position: relative; flex: none; width: 38px; height: 38px; min-width: 0; border-radius: 50% !important; background: radial-gradient(circle at 36% 30%, #fff, #ece7d8 55%, #b9b2a0) !important; box-shadow: 0 1px 4px #0005 }
  .pool-spin i, .pool-big i { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: #d1283a; translate: -50% -50%; pointer-events: none }
  .pool-power { position: relative; flex: 1; width: 22px; min-height: 40px; max-height: 360px; margin: auto 0; border-radius: 11px; background: var(--tint); box-shadow: inset 0 0 0 1px var(--line); cursor: ns-resize; touch-action: none; overflow: hidden } .pool-power i { position: absolute; inset: 0 0 auto; background: linear-gradient(#3fb36b, #f2c230 180px, #e0402f 340px) no-repeat; border-radius: 11px }
  .pool-tools small { font-size: 11px; opacity: .75; font-variant-numeric: tabular-nums } .waits :is(.pool-power, .pool-tools button) { cursor: default }
  .pool-shoot { flex: none; width: 40px; height: 40px; border-radius: 50% }
  .pool-big { position: absolute; top: 6px; right: 6px; z-index: 2; display: grid; justify-items: center; gap: 8px; padding: 12px; border-radius: 18px; background: var(--bg); box-shadow: 0 4px 18px #0006; border: 1px solid var(--line) } .pool-big[hidden], .pool-pick[hidden] { display: none } .pool-big button { height: 30px; padding: 0 14px; background: var(--tint) }
  .pool-big div { position: relative; width: 116px; height: 116px; border-radius: 50%; background: radial-gradient(circle, #0000 0 68%, #0002 69% 70%, #0000 71%), radial-gradient(circle at 36% 30%, #fff, #efe9da 55%, #b9b2a0); cursor: crosshair; touch-action: none } .pool-big i { width: 16px; height: 16px; box-shadow: 0 0 0 2px #fff8 }
  .pool-pick { position: absolute; z-index: 2; display: grid; gap: 8px; padding: 14px; border-radius: 18px; background: var(--bg); box-shadow: 0 4px 18px #0006 } .pool-pick button { padding: 0 16px; background: var(--tint) }
  .pool-tint { position: absolute; color: var(--accent) }
  .tight > .pool-top { padding: 0 6px 2px } .tight .pool-words { font-size: 11px; line-height: 13px; height: 26px } .tight > .pool-tools { gap: 4px } .tight .pool-spin { width: 30px; height: 30px } .tight .pool-shoot { width: 34px; height: 34px; min-width: 0 }
`)

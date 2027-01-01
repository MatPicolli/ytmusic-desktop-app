// General, the South American game with five dice that is called Generala there, and the coin. Both are drawn on a small
// canvas that only works while something moves.

/** A canvas as sharp as the screen. `draw(context, width, height)` is called by paint(), and by run() until it returns false. */
function newGameCanvas(app, draw) {
  const canvas = app.make('canvas'), context = canvas.getContext('2d')
  let width = 0, height = 0, scale = 1, frame
  const page = () => canvas.ownerDocument.defaultView ?? window // it may be in another window than the player
  canvas.ariaHidden = true
  const paint = () => {
    context.setTransform(scale, 0, 0, scale, 0, 0)
    context.clearRect(0, 0, width, height)
    return draw(context, width, height, scale)
  }
  const go = () => { frame = paint() === false ? undefined : page().requestAnimationFrame(go) }
  return {
    canvas, paint,
    run() { if (!frame) go() },
    stop() { frame = void page().cancelAnimationFrame(frame) },
    size(wide, high) {
      scale = Math.min(2, devicePixelRatio || 1)
      width = wide
      height = high
      canvas.width = Math.round(wide * scale)
      canvas.height = Math.round(high * scale)
      Object.assign(canvas.style, { width: `${wide}px`, height: `${high}px` })
    },
  }
}

// ---------- General: the rules ----------

const GENERAL_ROWS = [
  ['Ones', 'All ones, added up'], ['Twos', 'All twos, added up'], ['Threes', 'All threes, added up'], ['Fours', 'All fours, added up'], ['Fives', 'All fives, added up'], ['Sixes', 'All sixes, added up'],
  ['Straight', 'Escalera: five in a row, like 1 to 5 or 2 to 6. A one may also follow the six. 20 points'],
  ['Full house', 'Full: three of one and two of another. 30 points'],
  ['Four of a kind', 'Poker: four of one. 40 points'],
  ['General', 'Generala: all five the same. 50 points'],
  ['Double General', 'Doble Generala: a second General, when the first one counted. 100 points'],
]
const GENERAL_NUMBERS = 6, STRAIGHT = 6, FULL = 7, FOUR = 8, GENERAL = 9, DOUBLE = 10, GENERAL_GOALS = [0, 150, 200, 250]
const rowsOfGeneral = options => options.double ? 11 : 10
/** What the dice are worth in a row, for someone with these `scores`. `isServed`: after one throw. */
function generalWorth(dice, row, scores, options, isServed) {
  const counts = [0, 0, 0, 0, 0, 0]
  for (const die of dice) counts[die - 1]++
  if (row < GENERAL_NUMBERS) return counts[row] * (row + 1)
  const extra = isServed && options.served ? 5 : 0, most = Math.max(...counts)
  if (row === STRAIGHT) return most === 1 && [0, 1, 5].includes(counts.indexOf(0)) ? 20 + extra : 0 // without a six, a one or a two. Others have a gap
  if (row === FULL) return most === 3 && counts.includes(2) ? 30 + extra : 0
  if (row === FOUR) return most >= 4 ? 40 + extra : 0
  if (most < 5) return 0
  if (row === GENERAL) return 50 + extra
  return scores[GENERAL] > 0 ? 100 + extra : 0
}
const generalTotal = scores => scores.reduce((sum, points) => sum + (points ?? 0), 0)

MORE.icons.dice = 'M5 9l7-5 7 5v7l-7 5-7-5zM5 9l7 5 7-5M12 14v7M12 8.800h.01M8 14.500h.01M16 14.500h.01'
MORE.icons.coin = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM10.800 10.500L12.300 9.500v5'
MORE.games.general = {
  label: 'General', icon: 'dice', words: 'Five dice, three throws, and a sheet to fill', order: 60, modes: ['solo', 'local', 'room'], small: true, flips: false,
  options: {
    double: ['Double General', 1],
    served: ['Hands in one throw', 2, ['Nothing more', '5 points more', '5 more or a win']],
    goal: ['Goal', 0, ['None', '150 points', '200 points', '250 points']],
  },
  optionHints: { double: 'A second one counts 100', served: 'With a win, a General in one throw ends the match', goal: 'To win alone' },
  needs: (name, options, mode) => name !== 'goal' || mode === 'solo',
  kind: (options, mode) => mode === 'solo' && options.goal ? `${GENERAL_GOALS[options.goal]} points` : '',
  scoreIs: { label: 'points' },
  rules: [
    'You have up to three throws. Click the dice you want to keep, and throw the others again.',
    'Then write the result in one row of the sheet. Each row can be used once.',
    'Ones to sixes count what these dice show. A straight counts 20, a full house 30, four of a kind 40, a General 50 and a second one 100.',
    'If nothing fits, cross out a row: it counts 0.',
    'Whoever has more points when the sheet is full wins.',
    'The game is known as Generala in South America, where a hand in the first throw is called served.',
  ],
  settings: {
    trayGeneralDice: ['Dice', 0, ['Ivory', 'Ruby', 'Ocean', 'Jade', 'Onyx', 'Highlight color', 'Gold', 'Night sky']],
    trayGeneralCup: ['Cup', 0, ['Leather', 'Oak', 'Tin', 'Midnight']],
    trayGeneralMat: ['Mat', 0, ['Green felt', 'Wine felt', 'Blue felt', 'Wood', 'Like the window']],
  },
  locked: { trayGeneralDice: { 6: 'dice.gold', 7: 'dice.night' } },
  sample(reward) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 240, height: 160 }), look = reward === 'dice.gold' ? 6 : 7, [color, mark] = DICE_LOOKS[look], shades = shadesOf(color)
    for (const [x, y, side, turn] of [[62, 92, 5, -.3], [178, 96, 3, .5], [120, 62, 6, .12]]) drawDie(canvas.getContext('2d'), 1, x, y, 33, lyingDie(side, turn), undefined, 0, shades, mark, look === 7)
    return canvas
  },
  start: ({ seats, options }) => ({ sheets: Array.from({ length: seats }, () => Array(rowsOfGeneral(options)).fill(null)), dice: [1, 2, 3, 4, 5], throws: 0, seat: 0, served: null, goal: seats === 1 ? GENERAL_GOALS[options.goal] : 0 }),
  move(state, move, seat, { random, options }) {
    if (seat !== state.seat || state.served !== null || !move) return
    const { dice, throws, sheets } = state
    if (move.type === 'roll') {
      const keep = move.keep ?? []
      if (throws > 2 || !Array.isArray(keep) || keep.length > 5 || throws && dice.every((_, i) => keep[i] === true)) return
      return { ...state, dice: dice.map((die, i) => { const side = 1 + Math.floor(random() * 6); return throws && keep[i] === true ? die : side }), throws: throws + 1 }
    }
    const { row } = move
    if (move.type !== 'write' || !throws || !Number.isInteger(row) || sheets[seat][row] !== null) return
    const points = generalWorth(dice, row, sheets[seat], options, throws === 1), isServed = row === GENERAL && points > 0 && throws === 1 && options.served === 2
    return { ...state, sheets: sheets.map((sheet, i) => i === seat ? sheet.map((old, at) => at === row ? points : old) : sheet), throws: 0, seat: (seat + 1) % sheets.length, served: isServed ? seat : null }
  },
  turn: state => state.seat,
  over(state) {
    const totals = state.sheets.map(generalTotal), { served } = state, isAlone = totals.length === 1
    if (served !== null) return { winner: isAlone ? true : served, why: 'A General in one throw', score: totals[served] }
    if (state.sheets.some(sheet => sheet.includes(null))) return
    if (isAlone) return { winner: state.goal ? totals[0] >= state.goal : 'done', why: !state.goal ? 'The sheet is full' : totals[0] < state.goal ? `The goal was ${state.goal}` : 'Goal reached', score: totals[0] }
    return { winner: totals[0] === totals[1] ? null : Number(totals[1] > totals[0]), why: `${Math.max(...totals)} to ${Math.min(...totals)}`, score: Math.max(...totals) }
  },
  isState(state, { seats, options }) {
    const isWhole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high
    return Array.isArray(state.sheets) && state.sheets.length === seats && state.sheets.every(sheet => Array.isArray(sheet) && sheet.length === rowsOfGeneral(options) && sheet.every(points => points === null || isWhole(points, 0, 105))) &&
      Array.isArray(state.dice) && state.dice.length === 5 && state.dice.every(die => isWhole(die, 1, 6)) && isWhole(state.throws, 0, 3) && isWhole(state.seat, 0, seats - 1) && GENERAL_GOALS.includes(state.goal) && (state.served === null || isWhole(state.served, 0, seats - 1))
  },
  alone: (state, seat) => ({ ...state, sheets: [state.sheets[seat]], seat: 0, throws: state.seat === seat ? state.throws : 0, served: null }),
  count(app, state, { winner }, seat, { mode }) {
    if (mode === 'local') return
    const sheet = state.sheets[seat] ?? state.sheets[0]
    if (sheet[GENERAL] > 0) app.count('game.general.five')
    if (sheet[DOUBLE] > 0) app.count('game.general.double')
    if (state.served !== null && (winner === true || winner === seat)) app.count('game.general.served')
    if (generalTotal(sheet) >= 200) app.count('game.general.200')
  },
  open: openGeneral,
}

// ---------- General: how it looks ----------

const DICE_LOOKS = [ // the color of a side, and of what is on it
  [[246, 238, 220], '#2c2119'], [[196, 34, 48], '#fff1e6'], [[38, 112, 196], '#eef7ff'], [[34, 140, 98], '#effff6'], [[40, 42, 48], '#f1f1f4'], [undefined, '#fff'], [[230, 178, 60], '#5b3606'], [[30, 34, 84], '#ffe9a8'],
]
const CUP_LOOKS = [['#8a4b25', '#5a2c12', '#d9a066'], ['#b98a50', '#7d5527', '#f0d6a4'], ['#a9b1ba', '#666e78', '#eef2f6'], ['#2b3160', '#14172f', '#8ea0ff']] // the light side, the dark side and the bands
const MAT_LOOKS = [['#1f6b47', '#154c33'], ['#7a2334', '#541624'], ['#234f86', '#17355c'], ['#8b5a33', '#5f3a1e'], undefined]
// The sides of a die: where they face, and the two directions along them. Opposite ones add up to 7.
const DIE_SIDES = [[0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 1, 0, 0, 0, 1], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, -1, 1, 0, 0, 0, 1, 0]]
const DIE_PIPS = [[0, 0], [-.48, -.48, .48, .48], [-.5, -.5, 0, 0, .5, .5], [-.46, -.46, .46, -.46, -.46, .46, .46, .46], [-.5, -.5, .5, -.5, 0, 0, -.5, .5, .5, .5], [-.46, -.52, -.46, 0, -.46, .52, .46, -.52, .46, 0, .46, .52]]
const DIE_TILT = .5 // how far from above they are seen

function spinMatrix(x, y, z, angle, into) {
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c
  into[0] = t * x * x + c; into[1] = t * x * y - s * z; into[2] = t * x * z + s * y
  into[3] = t * x * y + s * z; into[4] = t * y * y + c; into[5] = t * y * z - s * x
  into[6] = t * x * z - s * y; into[7] = t * y * z + s * x; into[8] = t * z * z + c
  return into
}
function joinMatrix(a, b, into) {
  for (let row = 0; row < 3; row++) for (let column = 0; column < 3; column++) into[row * 3 + column] = a[row * 3] * b[column] + a[row * 3 + 1] * b[3 + column] + a[row * 3 + 2] * b[6 + column]
  return into
}
/** How a die lies that shows `side`, turned a bit to the left or right. */
function lyingDie(side, turn) {
  const [x, y, z] = DIE_SIDES[side - 1], up = z === 1 ? [1, 0, 0, 0] : z === -1 ? [1, 0, 0, Math.PI] : [y, -x, 0, Math.PI / 2]
  return joinMatrix(spinMatrix(0, 0, 1, turn, []), spinMatrix(...up, []), [])
}
const dieTilt = spinMatrix(1, 0, 0, DIE_TILT, []), dieSpin = [], dieNow = [], dieSeen = []
const shadesOf = ([r, g, b]) => Array.from({ length: 17 }, (_, i) => `rgb(${[r, g, b].map(value => Math.round(Math.min(255, value * (.5 + i / 16 * .58)))).join()})`)

/** Draws a die around x and y, `half` of its size from there to a side. `lies` is its end, and `angle` how far it still has to turn around `axis`. */
function drawDie(context, scale, x, y, half, lies, axis, angle, shades, mark, isNight) {
  let turned = lies
  if (angle) turned = joinMatrix(spinMatrix(axis[0], axis[1], axis[2], angle, dieSpin), lies, dieNow)
  const m = joinMatrix(dieTilt, turned, dieSeen)
  for (let side = 0; side < 6; side++) {
    const [nx, ny, nz, ux, uy, uz, vx, vy, vz] = DIE_SIDES[side], depth = m[6] * nx + m[7] * ny + m[8] * nz
    if (depth < .02) continue
    const right = m[0] * nx + m[1] * ny + m[2] * nz, down = m[3] * nx + m[4] * ny + m[5] * nz
    const light = Math.max(0, Math.min(16, Math.round((.42 + .5 * depth - .3 * down - .2 * right) * 16)))
    const along = (a, b, c, row) => (m[row] * a + m[row + 1] * b + m[row + 2] * c) * half * scale
    context.setTransform(along(ux, uy, uz, 0), along(ux, uy, uz, 3), along(vx, vy, vz, 0), along(vx, vy, vz, 3), (x + right * half) * scale, (y + down * half) * scale)
    context.fillStyle = shades[Math.max(0, light - 4)]
    context.beginPath()
    context.roundRect(-1, -1, 2, 2, .2)
    context.fill()
    context.fillStyle = shades[light]
    context.beginPath()
    context.roundRect(-.93, -.93, 1.86, 1.86, .34)
    context.fill()
    context.fillStyle = mark
    context.beginPath()
    const pips = DIE_PIPS[side], size = side === 0 ? .27 : .19
    for (let i = 0; i < pips.length; i += 2) {
      if (isNight) for (let corner = 0; corner <= 8; corner++) { // stars
        const far = size * (corner % 2 ? .5 : 1.35), at = corner * Math.PI / 4
        context[corner ? 'lineTo' : 'moveTo'](pips[i] + Math.cos(at) * far, pips[i + 1] + Math.sin(at) * far)
      } else {
        context.moveTo(pips[i] + size, pips[i + 1])
        context.arc(pips[i], pips[i + 1], size, 0, Math.PI * 2)
      }
    }
    context.fill()
  }
  context.setTransform(scale, 0, 0, scale, 0, 0)
}
function drawCup(context, x, y, size, angle, [light, dark, band]) {
  context.save()
  context.translate(x, y)
  context.rotate(angle)
  const side = context.createLinearGradient(-size * .5, 0, size * .5, 0)
  side.addColorStop(0, dark)
  side.addColorStop(.35, light)
  side.addColorStop(1, dark)
  context.fillStyle = side
  context.beginPath()
  context.moveTo(-size * .5, -size * .55)
  context.lineTo(-size * .38, size * .5)
  context.quadraticCurveTo(0, size * .68, size * .38, size * .5)
  context.lineTo(size * .5, -size * .55)
  context.fill()
  context.strokeStyle = band
  context.lineWidth = size * .035
  for (const [high, wide] of [[-.3, .472], [.34, .4]]) {
    context.beginPath()
    context.ellipse(0, size * high, size * wide, size * .11, 0, .02, Math.PI - .02)
    context.stroke()
  }
  context.fillStyle = band
  context.beginPath()
  context.ellipse(0, -size * .55, size * .5, size * .15, 0, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#120a06'
  context.beginPath()
  context.ellipse(0, -size * .55, size * .44, size * .115, 0, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

const ROLL_TIME = 820, ROLL_LATE = 30 // milliseconds, and how much later each of the dice comes
function openGeneral(view) {
  const { app, box, match } = view, { make, textButton } = app, { options } = match, count = rowsOfGeneral(options)
  const root = make('div', '', 'general'), mat = make('div', '', 'mat'), sheet = make('div', '', 'sheet'), strip = make('small', 'Kept', 'strip')
  const order = match.mode === 'room' && view.mine() === 1 ? [1, 0] : match.seats === 1 ? [0] : [0, 1] // the own points come first
  let state, width = 0, high = 0, half = 20, rolling, asked, shades, mark, cup, isNight, drag
  const dice = Array.from({ length: 5 }, (_, i) => ({ i, side: i + 1, kept: false, x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, turn: 0, lies: lyingDie(i + 1, 0), axis: [1, 0, 0], spin: 0, rolls: false }))
  const isMine = () => state && view.canMove() && view.mine() === state.seat && (match.mode !== 'room' || view.app.games.match()?.seat === state.seat)

  // ---------- the dice ----------

  const canvas = newGameCanvas(app, (context, wide, tall, scale) => {
    const at = rolling ? performance.now() - rolling.since : Infinity, isOver = at > rolling?.time
    context.fillStyle = '#0000002e'
    context.beginPath()
    context.roundRect(wide * .03, tall * .62, wide * .94, tall * .34, 12)
    context.fill()
    const showsCup = state.throws === 0 && !rolling, isPouring = rolling?.isRoll && at < 420
    for (const die of dice) {
      if (showsCup) break
      const part = Math.min(1, Math.max(0, (at - (rolling?.isRoll ? die.i * ROLL_LATE : 0)) / (rolling?.isRoll ? ROLL_TIME : 160)))
      const isRolling = rolling?.isRoll && die.rolls
      if (isRolling && at < die.i * ROLL_LATE) continue
      const eased = 1 - (1 - part) ** 3, rise = isRolling ? Math.abs(Math.cos(part * Math.PI * 2.5)) * (1 - part) * half * 1.5 : 0
      const isHeld = drag?.die === die && drag.moved
      die.x = isHeld ? drag.x : die.fromX + (die.toX - die.fromX) * (isRolling || rolling ? eased : 1)
      die.y = isHeld ? drag.y : die.fromY + (die.toY - die.fromY) * (isRolling || rolling ? eased : 1)
      const lift = rise + (isHeld ? half * .5 : 0)
      context.fillStyle = '#0005'
      context.beginPath()
      context.ellipse(die.x + half * .18 + lift * .2, die.y + half * .85 + lift * .12, half * 1.12, half * .62, 0, 0, Math.PI * 2)
      context.fill()
      if (die.kept) {
        context.strokeStyle = '#ffffffd9'
        context.lineWidth = 2
        context.beginPath()
        context.roundRect(die.x - half * 1.42, die.y - half * 1.42, half * 2.84, half * 2.9, half * .5)
        context.stroke()
      }
      drawDie(context, scale, die.x, die.y - lift, half, die.lies, die.axis, isRolling ? die.spin * (1 - eased) : 0, shades, mark, isNight)
    }
    if (showsCup) drawCup(context, wide / 2, tall * .34, Math.min(tall * .46, 110), 0, cup)
    else if (isPouring) {
      const part = at / 420, size = Math.min(tall * .46, 110)
      drawCup(context, wide + size * (.15 + Math.max(0, part - .55) * 2.4), tall * .3, size, -1.15 - Math.min(1, part * 3) * .75, cup)
    }
    if (isOver || !rolling) {
      const wasRoll = rolling?.isRoll
      rolling = undefined
      if (wasRoll) settled()
      return false
    }
  })
  canvas.canvas.className = 'dicecanvas'

  const keys = dice.map(die => {
    const key = make('button', '', 'diekey')
    key.type = 'button'
    key.onclick = () => { if (!drag?.moved) toggle(die) }
    key.onpointerdown = event => {
      if (event.button || !canKeep()) return
      drag = { die, startX: event.clientX, startY: event.clientY, baseX: die.toX, baseY: die.toY, moved: false }
      key.setPointerCapture(event.pointerId)
    }
    key.onpointermove = event => {
      if (drag?.die !== die) return
      const right = event.clientX - drag.startX, down = event.clientY - drag.startY
      if (!drag.moved && Math.hypot(right, down) < 6) return
      Object.assign(drag, { moved: true, x: drag.baseX + right, y: drag.baseY + down })
      canvas.paint()
    }
    key.onpointerup = key.onpointercancel = event => {
      const mine = drag
      if (mine?.die !== die) return
      if (mine.moved) {
        die.x = mine.x
        die.y = mine.y
        if (event.type === 'pointerup' && mine.y > high * .55 !== die.kept) toggle(die)
        else place(true)
      }
      setTimeout(() => { if (drag === mine) drag = undefined }) // after the click that follows
      if (!mine.moved) drag = undefined
    }
    return key
  })
  const canKeep = () => isMine() && !rolling?.isRoll && state.throws > 0 && state.throws < 3
  function toggle(die) {
    if (!canKeep()) return
    die.kept = !die.kept
    view.sound('move', .5)
    view.tell({ kept: dice.map(({ kept }) => kept) })
    place(true)
    drawSheet()
  }
  view.onTell(data => {
    if (!Array.isArray(data?.kept) || data.kept.length !== 5 || isMine() || rolling?.isRoll || !state?.throws) return
    dice.forEach((die, i) => { die.kept = data.kept[i] === true })
    place(true)
  })

  /** Gives each die its place, and lets it glide there if `isGliding`. */
  function place(isGliding) {
    const wasRoll = rolling?.isRoll
    dice.forEach((die, i) => {
      die.fromX = die.x
      die.fromY = die.y
      die.toX = width * (.13 + i * .185) + (die.kept ? 0 : die.offX * half)
      die.toY = high * (die.kept ? .79 : .32) + (die.kept ? 0 : die.offY * half)
      Object.assign(keys[i].style, { left: `${die.toX - half * 1.3}px`, top: `${die.toY - half * 1.3}px`, width: `${half * 2.6}px`, height: `${half * 2.6}px` })
    })
    if (wasRoll) return
    if (isGliding && !app.calm.matches && !app.option('trayCalm') && !box.ownerDocument.hidden) {
      rolling = { since: performance.now(), time: 160 }
      canvas.run()
    } else {
      for (const die of dice) Object.assign(die, { x: die.toX, y: die.toY, fromX: die.toX, fromY: die.toY })
      rolling = undefined
      canvas.paint()
    }
  }
  function roll(last) {
    const kept = last.keep ?? []
    for (const die of dice) {
      die.rolls = state.throws === 1 || kept[die.i] !== true
      die.kept = !die.rolls
      die.side = state.dice[die.i]
      if (!die.rolls) continue
      // Only for the looks, so each PC may have its own.
      const way = Math.random() * 2 * Math.PI
      Object.assign(die, { offX: Math.random() * .5 - .25, offY: Math.random() * 1.1 - .55, turn: Math.random() * .9 - .45, axis: [Math.cos(way), Math.sin(way), 0], spin: 7 + Math.random() * 6 })
      die.lies = lyingDie(die.side, die.turn)
    }
    rolling = undefined
    const isStill = app.calm.matches || app.option('trayCalm') || box.ownerDocument.hidden
    place(false)
    view.sound('dice')
    if (isStill) return settled()
    for (const die of dice) if (die.rolls) Object.assign(die, { fromX: width * 1.02, fromY: high * (.34 + die.i * .05) })
    rolling = { since: performance.now(), time: ROLL_TIME + 4 * ROLL_LATE, isRoll: true }
    canvas.run()
  }
  function settled() {
    drawSheet()
    const side = state.dice[0]
    if (state.dice.every(die => die === side)) {
      view.sound('check')
      view.say(state.throws === 1 ? 'A General in one throw' : 'A General')
    }
  }

  // ---------- the sheet ----------

  const throwKey = textButton('Throw', () => view.move({ type: 'roll', keep: dice.map(({ kept }) => kept) }), 'strong throw')
  const rows = GENERAL_ROWS.slice(0, count).map(([label, hint], row) => {
    const element = make('button', '', 'line'), cells = order.map(() => make('b'))
    element.type = 'button'
    element.title = hint
    element.append(make('span', label), ...cells)
    element.onclick = () => write(row)
    return { element, cells, label, hint }
  })
  const totals = { element: make('div', '', 'line total'), cells: order.map(() => make('b')) }
  totals.element.append(make('span', 'Total'), ...totals.cells)
  const halves = [make('div'), make('div')], heads = [0, 1].map(() => {
    const head = make('div', '', 'line head')
    head.append(make('span'), ...order.map(seat => Object.assign(make('i'), { seat })))
    return head
  })
  halves.forEach((part, i) => part.append(...order.length > 1 ? [heads[i]] : [], ...rows.slice(i * GENERAL_NUMBERS, i ? count : GENERAL_NUMBERS).map(({ element }) => element)))
  halves[1].append(totals.element)
  sheet.append(...halves)
  function write(row) {
    if (!isMine() || rolling?.isRoll || !state.throws || state.sheets[state.seat][row] !== null) return
    const points = generalWorth(state.dice, row, state.sheets[state.seat], options, state.throws === 1)
    if (!points && asked !== row) { // one click too many would be a pity
      asked = row
      drawSheet()
      return view.say(`Click again to cross out ${GENERAL_ROWS[row][0]}`)
    }
    view.sound(points ? 'open' : 'flag')
    view.move({ type: 'write', row })
  }
  function drawSheet() {
    if (!state) return
    const mine = isMine(), isReady = mine && state.throws > 0 && !rolling?.isRoll
    rows.forEach(({ element, cells, label, hint }, row) => {
      let words = ''
      order.forEach((seat, at) => {
        const points = state.sheets[seat][row], cell = cells[at], isOpen = isReady && seat === state.seat && points === null
        const worth = isOpen ? generalWorth(state.dice, row, state.sheets[seat], options, state.throws === 1) : undefined
        cell.textContent = points ?? (isOpen ? asked === row ? '\u00d7' : worth || '\u2013' : '')
        cell.className = points === 0 ? 'crossed' : points !== null ? 'written' : isOpen ? asked === row ? 'asked' : worth ? 'worth' : 'none' : ''
        if (points === 0) cell.textContent = '\u00d7'
        words += `, ${view.player(seat).name}: ${points ?? 'open'}${isOpen ? worth ? `, would count ${worth}` : ', would be crossed out' : ''}`
      })
      element.disabled = !isReady || state.sheets[state.seat][row] !== null
      element.ariaLabel = `${label}${words}. ${hint}`
    })
    order.forEach((seat, at) => { totals.cells[at].textContent = generalTotal(state.sheets[seat]) })
    for (const head of heads) for (const face of head.querySelectorAll('i')) {
      const { color, letter, name } = view.player(face.seat)
      face.textContent = letter
      face.title = name
      face.style.background = color
    }
    const left = 3 - state.throws, isAll = state.throws > 0 && dice.every(({ kept }) => kept)
    throwKey.style.visibility = mine && left ? '' : 'hidden' // it keeps its place, or the mat would change its size
    throwKey.disabled = Boolean(rolling?.isRoll) || isAll
    throwKey.textContent = !state.throws ? 'Throw the dice' : isAll ? 'All are kept' : left === 1 ? 'Throw again, 1 left' : `Throw again, ${left} left`
    dice.forEach((die, i) => {
      keys[i].hidden = !state.throws
      keys[i].disabled = !canKeep()
      keys[i].ariaLabel = `Die ${i + 1} shows ${state.dice[i]}`
      keys[i].title = canKeep() ? die.kept ? 'Throw it again' : 'Keep it' : ''
      keys[i].ariaPressed = die.kept
    })
    strip.hidden = !state.throws || Boolean(rolling?.isRoll) || state.throws > 2 || dice.some(({ kept }) => kept)
    strip.textContent = mine ? 'Click the dice to keep' : ''
  }

  // ---------- all of it ----------

  function dress() {
    const [color, own] = DICE_LOOKS[view.option('trayGeneralDice')] ?? DICE_LOOKS[0]
    isNight = view.option('trayGeneralDice') === 7
    shades = shadesOf(color ?? accentParts())
    mark = own
    cup = CUP_LOOKS[view.option('trayGeneralCup')] ?? CUP_LOOKS[0]
    const look = MAT_LOOKS[view.option('trayGeneralMat')]
    mat.style.background = look ? `radial-gradient(ellipse at 50% 35%, ${look[0]}, ${look[1]})` : ''
    mat.classList.toggle('plain', !look)
  }
  /** The highlight color as red, green and blue: a pixel of a canvas tells it for every way of writing a color. */
  function accentParts() {
    const context = new OffscreenCanvas(1, 1).getContext('2d')
    context.fillStyle = getComputedStyle(box).getPropertyValue('--accent').trim() || '#f59e42'
    const probe = make('i')
    probe.style.color = 'var(--accent)'
    box.append(probe)
    context.fillStyle = getComputedStyle(probe).color
    probe.remove()
    context.fillRect(0, 0, 1, 1)
    return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
  }
  function resize(wide, tall) {
    const isWide = wide > tall * 1.15 && wide > 640, line = Math.max(18, Math.min(isWide ? 46 : 30, (isWide ? tall * .8 : tall * .46) / (GENERAL_NUMBERS + (order.length > 1 ? 1 : 0))))
    root.classList.toggle('beside', isWide)
    root.style.setProperty('--line-high', `${line}px`)
    root.style.setProperty('--letters', `${Math.max(11, Math.min(17, line * .47))}px`)
    width = mat.clientWidth
    high = mat.clientHeight
    half = Math.max(9, Math.min(width / 13.5, high / 7.4, 46))
    canvas.size(width, high)
    if (state) place(false)
  }
  const onKey = event => {
    const i = Number(event.key) - 1
    if (!(i >= 0 && i < 5) || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('input, textarea, select')) return
    toggle(dice[i])
  }
  addEventListener('keydown', onKey)
  for (const die of dice) Object.assign(die, { offX: 0, offY: 0 })
  mat.append(canvas.canvas, strip, ...keys)
  root.append(mat, throwKey, sheet)
  box.append(root)
  dress()
  resize(box.clientWidth, box.clientHeight)

  return {
    draw(next, { last, isNew }) {
      const isSame = state && !isNew && JSON.stringify(state) === JSON.stringify(next)
      state = next
      asked = undefined
      dress()
      if (isNew && last?.type === 'roll') {
        roll(last)
        app.count('general.throw')
      } else if (!isSame || !rolling) {
        dice.forEach((die, i) => {
          if (die.side !== state.dice[i]) die.kept = false
          die.side = state.dice[i]
          die.lies = lyingDie(die.side, die.turn)
          if (!state.throws) die.kept = false
        })
        rolling = undefined
        place(false)
      }
      drawSheet()
      return last?.type === 'roll' ? ROLL_TIME + 150 : 350
    },
    resize,
    close() {
      canvas.stop()
      removeEventListener('keydown', onKey)
    },
  }
}

// ---------- the coin ----------

const COIN_SERIES = [1, 3, 5, 0], COIN_KEPT = 30 // how many of the last flips are kept
MORE.games.coin = {
  label: 'Coin', icon: 'coin', words: 'Heads or tails, once or in a series', order: 70, modes: ['solo', 'local', 'room'], small: true, flips: false,
  options: {
    series: ['Best of', 1, ['1', '3', '5', 'No end, just flip']],
    calls: ['Who calls', 0, ['In turns', 'Always who begins']],
  },
  needs: (name, options, mode) => name !== 'calls' || mode !== 'solo' && options.series < 3,
  kind: options => options.series < 3 ? `Best of ${COIN_SERIES[options.series]}` : 'Just flip',
  rules: ['One side calls heads or tails, and the coin decides.', 'In a series, whoever is right more often wins.', 'Just flip has no winner. It counts what came.'],
  settings: { trayCoinLook: ['Coin', 0, ['Silver', 'Gold', 'Copper', 'Record', 'Chess', 'Highlight color', 'Rainbow']] },
  locked: { trayCoinLook: { 6: 'coin.rare' } },
  sample() {
    const canvas = Object.assign(document.createElement('canvas'), { width: 240, height: 160 }), [front, back] = coinSides(6, 116)
    canvas.getContext('2d').drawImage(back, 112, 32)
    canvas.getContext('2d').drawImage(front, 12, 12)
    return canvas
  },
  start: ({ options }) => ({ wins: [0, 0], seen: [0, 0], flips: [], caller: 0, goal: Math.ceil(COIN_SERIES[options.series] / 2) }),
  move(state, move, seat, { random, options, seats }) {
    const isFree = !state.goal, side = random() < .5 ? 0 : 1
    if (!move || (isFree ? move.type !== 'flip' : move.type !== 'call' || move.side !== 0 && move.side !== 1 || seat !== state.caller)) return
    const winner = isFree ? null : side === move.side ? seat : 1 - seat
    return {
      ...state, seen: state.seen.map((seen, i) => seen + Number(i === side)), wins: state.wins.map((wins, i) => wins + Number(i === winner)),
      flips: [...state.flips, [side, winner]].slice(-COIN_KEPT), caller: seats === 2 && !options.calls && !isFree ? 1 - state.caller : state.caller,
    }
  },
  turn: state => state.goal ? state.caller : undefined,
  over(state) {
    const winner = state.goal ? state.wins.indexOf(state.goal) : -1
    return winner < 0 ? undefined : { winner, why: state.goal === 1 ? state.flips.at(-1)[0] ? 'Tails' : 'Heads' : `${state.goal} to ${state.wins[1 - winner]}` }
  },
  isState(state, { options }) {
    const isCount = value => Number.isInteger(value) && value >= 0 && value < 1e6, isSide = value => value === 0 || value === 1
    return [state.wins, state.seen].every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(isCount)) && isSide(state.caller) && state.goal === Math.ceil(COIN_SERIES[options.series] / 2) &&
      Array.isArray(state.flips) && state.flips.length <= COIN_KEPT && state.flips.every(flip => Array.isArray(flip) && isSide(flip[0]) && (flip[1] === null || isSide(flip[1])))
  },
  alone: (state, seat) => ({ ...state, wins: seat ? [state.wins[1], state.wins[0]] : state.wins, flips: seat ? state.flips.map(([side, winner]) => [side, winner === null ? null : 1 - winner]) : state.flips, caller: 0 }),
  open: openCoin,
}

const COIN_LOOKS = [['#eef1f5', '#a3abb6', '#5c6470'], ['#ffe9a6', '#dca534', '#7c5310'], ['#f6c39d', '#bd6d3c', '#642f12'], ['#4a4a52', '#1b1b1f', '#e8a33d'], ['#f0d9ae', '#a9713f', '#3b2112'], undefined, ['#ffffff', '#b9a3ff', '#3a2a78']] // light, dark, and what is on it
const COIN_ART = { // drawn in a field of 24 by 24
  crown: 'M5 17.500h14M5 15l-1.500-8 5 3.500L12 5l3.500 5.500 5-3.500L19 15z', one: 'M9.500 8.500L12.500 6.500v11M9.500 17.500h6', note: 'M9.500 17V7l7-1.500v10M9.500 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM16.500 15.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  sun: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600L18 18M18 6l-1.400 1.400M7.400 16.600L6 18', moon: 'M15.500 5a7.500 7.500 0 1 0 3.500 10.500A7 7 0 0 1 15.500 5z', star: 'M12 4l2.500 5.300 5.800.7-4.300 4 1.100 5.700L12 16.900l-5.100 2.800L8 14l-4.300-4 5.800-.7z',
}
/** Both sides of a coin as pictures of `size` pixels. */
function coinSides(look, size, accent) {
  const [light, dark, ink] = COIN_LOOKS[look] ?? [`color-mix(in srgb, ${accent} 55%, #fff)`, accent, `color-mix(in srgb, ${accent} 30%, #000)`], isRecord = look === 3, isChessy = look === 4, isRainbow = look === 6
  return [0, 1].map(side => {
    const canvas = new OffscreenCanvas(size, size), context = canvas.getContext('2d'), middle = size / 2, scale = size / 24
    const circle = far => {
      context.beginPath()
      context.arc(middle, middle, middle * far, 0, Math.PI * 2)
    }
    let metal = context.createLinearGradient(size * .1, 0, size * .9, size)
    for (const [at, color] of [[0, light], [.45, dark], [.6, light], [1, dark]]) metal.addColorStop(at, color)
    if (isRainbow) {
      metal = context.createConicGradient(.4 + side, middle, middle)
      ;['#ff9ad5', '#fff29a', '#8dffd6', '#8cb8ff', '#d7a6ff', '#ff9ad5'].forEach((color, i) => metal.addColorStop(i / 5, color))
    }
    context.fillStyle = metal
    circle(1)
    context.fill()
    if (isRecord) {
      context.strokeStyle = '#ffffff1c'
      context.lineWidth = size / 150
      for (let far = .5; far < .95; far += .06) {
        circle(far)
        context.stroke()
      }
      context.fillStyle = side ? '#c9503f' : '#e8a33d'
      circle(.42)
      context.fill()
    } else {
      context.strokeStyle = ink
      context.globalAlpha = .35
      context.lineWidth = size / 60
      circle(.97)
      context.stroke()
      context.globalAlpha = .55
      context.lineWidth = size / 90
      for (let i = 0; i < 60; i++) { // the rim
        const at = i / 60 * Math.PI * 2
        context.beginPath()
        context.moveTo(middle + Math.cos(at) * middle * .88, middle + Math.sin(at) * middle * .88)
        context.lineTo(middle + Math.cos(at) * middle * .95, middle + Math.sin(at) * middle * .95)
        context.stroke()
      }
      circle(.84)
      context.stroke()
      context.globalAlpha = 1
    }
    const art = isRecord ? side ? 0 : 'note' : isChessy ? side ? PIECES.knight : PIECES.king : COIN_ART[look === 2 ? side ? 'moon' : 'sun' : isRainbow ? side ? 'note' : 'star' : side ? 'one' : 'crown']
    context.lineCap = context.lineJoin = 'round'
    const draw = (color, shift) => {
      const large = isRecord ? .38 : .62
      context.setTransform(scale * large, 0, 0, scale * large, middle * (1 - large) + shift, middle * (1 - large) + shift)
      const path = new Path2D(COIN_ART[art] ?? art)
      context.strokeStyle = context.fillStyle = color
      context.lineWidth = 1.9
      if (isChessy) context.fill(path)
      else context.stroke(path)
      context.resetTransform()
    }
    if (art) {
      if (!isRecord) draw('#ffffffa0', size / 120)
      draw(isRecord ? '#2a1a08' : ink, 0)
    }
    if (isRecord) {
      context.fillStyle = '#0c0c0e'
      circle(art ? 0 : .06)
      context.fill()
    }
    return canvas
  })
}

const FLIP_TIME = 1050
function openCoin(view) {
  const { app, box, match } = view, { make } = app, names = ['Heads', 'Tails'], isFree = COIN_SERIES[match.options.series] === 0
  const root = make('div', '', 'cointoss'), words = make('p', '', 'coinwords'), marks = make('div', '', 'coinmarks'), calls = make('div', '', 'coincalls'), stage = make('div', '', 'coinstage')
  let state, flying, sides, edge, drawn, shown = 0
  words.setAttribute('role', 'status')

  const canvas = newGameCanvas(app, (context, width, height) => {
    const at = flying ? Math.min(1, (performance.now() - flying.since) / FLIP_TIME) : 1, size = Math.min(width, height * .8) * .78, up = flying ? 4 * at * (1 - at) : 0
    // Goes up and comes down while it turns, and lands on the right side.
    const turn = flying ? flying.from * Math.PI + (flying.turns * Math.PI) * (1 - (1 - at) ** 1.6) : shown * Math.PI
    const y = height * .56 - up * height * .2, grown = size * (1 + up * .22), flat = Math.cos(turn), thick = grown * .055 * Math.abs(Math.sin(turn)), isTails = flat < 0
    context.fillStyle = '#0000003d'
    context.beginPath()
    context.ellipse(width / 2, height * .56 + size * .53, size * (.46 - up * .16), size * (.06 - up * .02), 0, 0, Math.PI * 2)
    context.fill()
    const high = Math.max(.012, Math.abs(flat)) * grown
    context.fillStyle = edge
    if (thick > .4) {
      context.beginPath()
      context.ellipse(width / 2, y + thick, grown / 2, high / 2, 0, 0, Math.PI * 2)
      context.ellipse(width / 2, y - thick, grown / 2, high / 2, 0, 0, Math.PI * 2)
      context.rect(width / 2 - grown / 2, y - thick, grown, thick * 2)
      context.fill()
    }
    context.drawImage(sides[Number(isTails)], width / 2 - grown / 2, y - thick - high / 2, grown, high)
    if (flying && at < 1) return
    const wasFlying = flying
    flying = undefined
    if (wasFlying) landed()
    return false
  })
  const keys = (isFree ? ['Flip the coin'] : names).map((name, side) => {
    const key = app.textButton(name, () => view.move(isFree ? { type: 'flip' } : { type: 'call', side }), isFree ? 'strong' : '')
    if (!isFree) {
      key.prepend(make('canvas'))
      key.title = `Call ${name.toLowerCase()}`
    }
    return key
  })
  calls.append(...keys)

  function dress() {
    const look = view.option('trayCoinLook'), probe = make('i')
    probe.style.color = 'var(--accent)'
    box.append(probe)
    const accent = getComputedStyle(probe).color, size = Math.round(Math.min(400, Math.max(120, Math.min(stage.clientWidth, stage.clientHeight) * Math.min(2, devicePixelRatio)))), now = `${look} ${accent} ${size}`
    probe.remove()
    if (drawn === now) return
    drawn = now
    sides = coinSides(look, size, accent)
    edge = COIN_LOOKS[look]?.[look === 3 ? 0 : 1] ?? accent
    if (!isFree) keys.forEach((key, side) => {
      const [small] = key.children
      small.width = small.height = 56
      small.getContext('2d').drawImage(sides[side], 0, 0, 56, 56)
    })
  }
  const nameOf = seat => view.player(seat).name, isMine = () => view.canMove() && (isFree || match.mode !== 'room' || app.games.match()?.seat === state.caller)
  function drawWords() {
    const last = state.flips.at(-1), goal = state.goal
    const turn = isFree ? '' : match.mode === 'solo' ? 'Heads or tails?' : isMine() ? match.mode === 'room' ? 'You call: heads or tails?' : `${nameOf(state.caller)} calls: heads or tails?` : `${nameOf(state.caller)} calls`
    const right = seat => match.mode === 'solo' ? seat ? 'Wrong guess' : 'You guessed it' : nameOf(seat) === 'You' ? 'The point is yours' : `The point goes to ${nameOf(seat)}`
    words.replaceChildren(make('b', flying ? '\u00a0' : last ? names[last[0]] : turn), make('small', flying ? '\u00a0' : last ? isFree ? '' : right(last[1]) + (view.canMove() && !(goal && state.wins.includes(goal)) ? `. ${turn}` : '') : ''))
    for (const key of keys) key.disabled = Boolean(flying) || !isMine()
    marks.replaceChildren()
    if (isFree) {
      const all = state.seen[0] + state.seen[1] - Number(Boolean(flying))
      const before = flying ? state.seen.map((seen, i) => seen - Number(i === last[0])) : state.seen
      if (all) marks.append(make('span', `Heads ${before[0]}`), make('span', `Tails ${before[1]}`))
    } else if (goal > 1) for (const seat of [0, 1]) {
      const part = make('span'), wins = state.wins[seat] - Number(Boolean(flying) && last[1] === seat)
      part.append(make('small', match.mode === 'solo' ? seat ? 'The coin' : 'You' : nameOf(seat)), ...Array.from({ length: goal }, (_, i) => make('i', '', i < wins ? 'won' : '')))
      part.style.setProperty('--who', match.mode === 'solo' && seat ? 'var(--ink)' : view.player(seat).color)
      part.ariaLabel = `${match.mode === 'solo' ? seat ? 'The coin' : 'You' : nameOf(seat)}: ${wins} of ${goal}`
      marks.append(part)
    }
  }
  function landed() {
    view.sound('move', .7)
    drawWords()
  }
  function resize() {
    canvas.size(stage.clientWidth, stage.clientHeight)
    dress()
    canvas.paint()
  }
  stage.append(canvas.canvas)
  root.append(marks, stage, words, calls)
  box.append(root)
  return {
    draw(next, { last, isNew }) {
      state = next
      const side = state.flips.at(-1)?.[0] ?? 0, hadFocus = keys.find(key => key === document.activeElement)
      if (!drawn) canvas.size(stage.clientWidth, stage.clientHeight)
      dress()
      const isStill = app.calm.matches || app.option('trayCalm') || box.ownerDocument.hidden
      if (isNew && state.flips.length) {
        view.sound('coin')
        app.count('coin.flip')
        flying = isStill ? undefined : { since: performance.now(), from: shown, turns: 8 + Number(side !== shown) }
      } else flying = undefined
      shown = side
      drawWords()
      if (flying) canvas.run()
      else canvas.paint()
      hadFocus?.focus()
      return isStill ? 300 : FLIP_TIME + 450
    },
    resize, close: canvas.stop,
  }
}

MORE.styles.push(`
  .general { display: flex; flex-direction: column; gap: 7px; width: 100%; height: 100% } .mat { position: relative; flex: 1; min-height: 0; border-radius: 16px; box-shadow: inset 0 0 0 1px #0004, inset 0 2px 10px #0006 } .mat.plain { background: var(--tint); box-shadow: inset 0 0 0 1px var(--line) } .dicecanvas { position: absolute; inset: 0; border-radius: 16px }
  .strip { position: absolute; left: 0; right: 0; bottom: 15%; font-size: 12px; text-align: center; pointer-events: none; color: #fffc } .plain .strip { color: inherit; opacity: .7 } .diekey { position: absolute; min-width: 0; border-radius: 10px; touch-action: none } .diekey:hover { background: #ffffff1f } .diekey:disabled { pointer-events: none } .diekey:focus-visible { outline-color: #fff } .plain .diekey:focus-visible { outline-color: var(--accent) }
  .throw { align-self: center; flex: none; height: 34px; padding: 0 22px; font-weight: 600 } .throw:disabled { opacity: .5; pointer-events: none }
  .sheet { flex: none; display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1fr); gap: 8px; font-size: var(--letters, 13px) } .sheet > div { min-width: 0; padding: 2px; border-radius: 10px; background: var(--tint) } .sheet .line { display: grid; grid-auto-flow: column; grid-auto-columns: 2.3em; grid-template-columns: minmax(0, 1fr); place-items: center stretch; gap: 1px; width: 100%; min-width: 0; height: var(--line-high, 28px); padding: 0 2px 0 7px; border-radius: 8px; outline-offset: -2px }
  .sheet .line:not(:last-child) { box-shadow: 0 1px var(--line) } .sheet button:disabled { cursor: default } .sheet button:disabled:hover { background: none } .sheet span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left } .sheet :is(b, i) { font-weight: 600; font-style: normal; text-align: center; font-variant-numeric: tabular-nums } .sheet i { justify-self: center; display: grid; place-items: center; width: 1.5em; height: 1.5em; border-radius: 50%; font-size: .85em; color: #fff; text-shadow: 0 1px 2px #0006 }
  .sheet .worth { border-radius: 6px; color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent) } .sheet :is(.none, .crossed) { opacity: .45 } .sheet .asked { border-radius: 6px; color: #fff; background: #d92638 } .sheet .total { font-weight: 700 } .sheet .total b { font-weight: 700 }
  .general.beside { display: grid; grid-template: 1fr auto 1fr / minmax(0, 1.25fr) minmax(300px, 1fr); gap: 12px 18px } .beside .mat { grid-row: 1 / 3 } .beside .throw { grid-area: 3 / 1; align-self: start; justify-self: center; height: 44px; padding: 0 32px; font-size: 16px } .beside .sheet { grid-area: 1 / 2 / -1; align-self: center }
  .general.beside { grid-template-rows: 1fr 60px } .beside .mat { grid-row: 1 } .beside .throw { grid-row: 2 } .beside .sheet { grid-row: 1 / 3 }
  .cointoss { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; height: 100% } .coinstage { flex: 1; align-self: stretch; min-height: 0 } .coinwords { min-height: 46px; text-align: center } .coinwords :is(b, small) { display: block; min-height: 18px } .coinwords b { font-size: 20px; font-weight: 600 } .coinwords small { font-size: 13px; opacity: .8 } .coincalls { display: flex; gap: 10px; padding: 6px 0 8px } .coincalls button { display: flex; align-items: center; gap: 9px; height: 46px; padding: 0 20px 0 9px; border-radius: 23px; font-weight: 600; background: var(--tint) } .coincalls button:hover { background: var(--line) } .coincalls .strong { padding: 0 26px } .coincalls canvas { width: 28px; height: 28px } .coincalls :disabled { opacity: .45; pointer-events: none }
  .coinmarks { display: flex; justify-content: center; gap: 24px; min-height: 24px; padding-top: 4px } .coinmarks span { display: flex; align-items: center; gap: 6px; font-weight: 600 } .coinmarks small { font-size: 13px; font-weight: 400; opacity: .8 } .coinmarks i { width: 13px; height: 13px; border: 2px solid var(--who); border-radius: 50% } .coinmarks .won { background: var(--who) } .match.small .coinwords { min-height: 40px } .match.small .coinwords b { font-size: 16px } .match.small .coincalls button { height: 36px } .match.small .coincalls canvas { width: 24px; height: 24px }
`)

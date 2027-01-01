// Minesweeper. minesEngine() lays the mines and knows whether a board can be solved without a guess. It also runs in
// a Worker, so it uses nothing from outside. MINES_RULES makes a game for games.js of it, and openMines() is the board.

function minesEngine() {
  const CLOSED = 9, MINE = 10 // what the solver knows of a cell, if it isn't a number from 0 to 8
  function newRandom(seed) { // as newDice() in kit.js
    let a = seed >>> 0
    return () => {
      a = a + 0x6D2B79F5 | 0
      let t = Math.imul(a ^ a >>> 15, 1 | a)
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
      return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
  }
  const grids = new Map()
  /** The neighbors of each cell of a board of this size. */
  function around(w, h) {
    const name = w * 1000 + h
    if (!grids.has(name)) {
      if (grids.size > 3) grids.clear()
      grids.set(name, Array.from({ length: w * h }, (_, cell) => {
        const x = cell % w, y = (cell - x) / w, near = []
        for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) if (u !== x || v !== y) near.push(v * w + u)
        return near
      }))
    }
    return grids.get(name)
  }
  const numberAt = (mines, near, cell) => near[cell].reduce((sum, other) => sum + mines[other], 0)

  // ---------- the solver ----------

  /**
   * Opens what can be known, from the first cell on, with three rules: one number alone, two numbers that share cells,
   * and the count of all the mines. Returns what is known of each cell. `onStuck(known, unknown)` may change the mines
   * and return true to go on, and is for the making of a board.
   */
  function solve({ w, h, mines }, start, onStuck) {
    const near = around(w, h), known = new Int8Array(w * h).fill(CLOSED), stamp = new Int32Array(w * h), total = mines.reduce((sum, mine) => sum + mine, 0)
    let stamps = 0, closed = w * h, found = 0, queue = [], isQueued = new Uint8Array(w * h)
    const touch = cell => {
      for (const other of [cell, ...near[cell]]) if (known[other] < CLOSED && !isQueued[other]) {
        isQueued[other] = 1
        queue.push(other)
      }
    }
    function open(cell) {
      const open = [cell]
      while (open.length) {
        const next = open.pop()
        if (known[next] !== CLOSED) continue
        known[next] = numberAt(mines, near, next)
        closed--
        if (!known[next]) open.push(...near[next])
        touch(next)
      }
    }
    function flag(cell) {
      if (known[cell] !== CLOSED) return
      known[cell] = MINE
      closed--
      found++
      touch(cell)
    }
    /** The closed cells around a number, and how many mines are in them. */
    const look = cell => {
      const cells = near[cell].filter(other => known[other] === CLOSED)
      return { cells, mines: known[cell] - near[cell].reduce((sum, other) => sum + (known[other] === MINE), 0) }
    }
    function alone(cell) {
      const { cells, mines } = look(cell)
      if (!cells.length || mines && mines !== cells.length) return false
      cells.forEach(mines ? flag : open)
      return true
    }
    function pair(cell) {
      const one = look(cell)
      if (!one.cells.length) return false
      const mine = ++stamps, x = cell % w, y = (cell - x) / w
      for (const other of one.cells) stamp[other] = mine
      for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) {
        const second = v * w + u
        if (second === cell || known[second] >= CLOSED || !known[second]) continue
        const two = look(second), onlyTwo = two.cells.filter(other => stamp[other] !== mine), both = two.cells.length - onlyTwo.length
        if (!both) continue
        const onlyOne = one.cells.length - both
        if (one.mines - two.mines !== onlyOne || !onlyOne && !onlyTwo.length) continue
        // The first has so many more that all its own cells are mines. Then what both share is all that the second has.
        const shared = new Set(two.cells), own = one.cells.filter(other => !shared.has(other))
        own.forEach(flag)
        onlyTwo.forEach(open)
        return true
      }
      return false
    }
    function count() {
      const left = total - found, rest = []
      for (let cell = 0; cell < known.length; cell++) if (known[cell] === CLOSED) rest.push(cell)
      if (!left || left === rest.length) {
        rest.forEach(left ? flag : open)
        return true
      }
      const sets = []
      for (let cell = 0; cell < known.length && sets.length < 15; cell++) if (known[cell] < CLOSED) {
        const set = look(cell)
        if (set.cells.length && !sets.some(({ cells }) => cells.length === set.cells.length && cells.every(other => set.cells.includes(other)))) sets.push(set)
      }
      if (sets.length > 14) return false // nobody counts this far
      const used = new Uint8Array(known.length)
      /** Numbers that share nothing: what is beside all of them has the mines that they don't. */
      const choose = (i, mines, cells) => {
        if (cells < rest.length && (mines === left || left - mines === rest.length - cells)) {
          rest.filter(cell => !used[cell]).forEach(mines === left ? open : flag)
          return true
        }
        for (; i < sets.length; i++) {
          const set = sets[i]
          if (mines + set.mines > left || set.cells.some(cell => used[cell])) continue
          for (const cell of set.cells) used[cell] = 1
          if (choose(i + 1, mines + set.mines, cells + set.cells.length)) return true
          for (const cell of set.cells) used[cell] = 0
        }
        return false
      }
      return choose(0, 0, 0)
    }
    open(start)
    while (closed) {
      let cell, isDone = false
      const waiting = []
      while (queue.length) {
        cell = queue.pop()
        isQueued[cell] = 0
        if (!alone(cell)) waiting.push(cell)
      }
      // Only when no number alone helps any more.
      for (const cell of waiting) if (!isDone && known[cell] < CLOSED && pair(cell)) isDone = true
      if (isDone) {
        for (const cell of waiting) if (!isQueued[cell]) { isQueued[cell] = 1; queue.push(cell) }
        continue
      }
      for (let cell = 0; cell < known.length && !isDone; cell++) if (known[cell] && known[cell] < CLOSED && pair(cell)) isDone = true
      if (isDone || count()) continue
      const changed = onStuck?.(known)
      if (!changed) break
      if (changed.removed) return { known, isSolved: false }
      for (let cell = 0; cell < known.length; cell++) if (known[cell] < CLOSED) { // the numbers may be other ones now
        known[cell] = numberAt(mines, near, cell)
        if (!known[cell]) near[cell].forEach(open)
        if (!isQueued[cell]) { isQueued[cell] = 1; queue.push(cell) }
      }
    }
    return { known, isSolved: !closed }
  }

  // ---------- making a board ----------

  /** Mines anywhere, but not around the first cell if there is room. */
  function scatter(w, h, count, start, random) {
    const near = new Set([start, ...around(w, h)[start]]), mines = new Uint8Array(w * h), hasRoom = count <= w * h - near.size
    const free = Array.from(mines, (_, cell) => cell).filter(cell => hasRoom ? !near.has(cell) : cell !== start)
    for (let i = 0; i < Math.min(count, free.length); i++) {
      const j = i + Math.floor(random() * (free.length - i));
      [free[i], free[j]] = [free[j], free[i]]
      mines[free[i]] = 1
    }
    return mines
  }
  /**
   * Makes a board that never needs a guess. Where the solver is stuck, mines move away from there or to there, and
   * then it has to solve the whole board again. Yields now and then, so that it can be done in small steps. The same
   * numbers always give the same board: what ends the search is the number of tries, not the time. If nothing helps,
   * mines that are in the way are left out, which must end well.
   */
  function* lay(w, h, count, start, seed) {
    const random = newRandom(seed), near = around(w, h), safe = new Set([start, ...near[start]])
    const MOST = 260
    let mines, passes = 0
    for (let tries = 0; ; tries++) {
      if (!mines || tries % 40 === 0 && passes < MOST) mines = scatter(w, h, count, start, random)
      passes++
      let changes = 0
      const field = { w, h, mines }
      const { isSolved } = solve(field, start, known => {
        if (changes++ > 200) return
        const isOpen = cell => known[cell] < CLOSED, edge = [], far = [], closed = []
        for (let cell = 0; cell < known.length; cell++) {
          if (isOpen(cell)) { if (near[cell].some(other => known[other] === CLOSED)) edge.push(cell) }
          else if (known[cell] === CLOSED) {
            closed.push(cell)
            if (!near[cell].some(isOpen) && !safe.has(cell)) far.push(cell)
          }
        }
        if (!edge.length) { // walled in by mines: one of them goes
          const wall = Array.from(mines, (mine, cell) => cell).filter(cell => mines[cell] && near[cell].some(isOpen) && near[cell].some(other => known[other] === CLOSED))
          const from = wall[Math.floor(random() * wall.length)], to = far.filter(cell => !mines[cell])[0]
          if (from === undefined) return
          mines[from] = 0
          if (to !== undefined && passes < MOST) mines[to] = 1
          return { removed: true } // what was known is wrong now
        }
        const middle = edge[Math.floor(random() * edge.length)], set = near[middle].filter(cell => known[cell] === CLOSED)
        const inside = set.filter(cell => mines[cell]), empty = set.filter(cell => !mines[cell] && !safe.has(cell))
        if (passes >= MOST) {
          for (const cell of inside) mines[cell] = 0
          return inside.length ? {} : undefined
        }
        const others = far.length > 2 ? far : closed.filter(cell => !set.includes(cell) && !safe.has(cell)), taken = others.filter(cell => mines[cell]), room = others.filter(cell => !mines[cell])
        const swap = (from, to) => { // as many from one list as the other one needs, by lot
          for (const cell of from) {
            const other = to.splice(Math.floor(random() * to.length), 1)[0]
            mines[cell] ^= 1
            mines[other] ^= 1
          }
          return {}
        }
        const canEmpty = inside.length && inside.length <= room.length, canFill = empty.length && empty.length <= taken.length
        if (canEmpty && (!canFill || inside.length <= empty.length)) return swap(inside, room)
        return canFill ? swap(empty, taken) : undefined
      })
      if (isSolved && !changes) return { mines, count: mines.reduce((sum, mine) => sum + mine, 0), passes }
      yield passes
    }
  }
  /** All of it at once. */
  function layNow(...all) {
    const work = lay(...all)
    for (;;) {
      const { done, value } = work.next()
      if (done) return value
    }
  }
  return { around, numberAt, solve, scatter, lay, layNow, newRandom }
}

const MINE_SIZES = [['Easy', 9, 9, 10], ['Medium', 16, 16, 40], ['Hard', 30, 16, 99], ['Evil', 30, 20, 130], ['My own']]
const COOP = 0, RACE = 1, SPLIT = 2 // ways to play together
let mineEngine
const theMines = () => mineEngine ??= minesEngine()
const packMines = mines => Array.from({ length: Math.ceil(mines.length / 4) }, (_, i) => [0, 1, 2, 3].reduce((sum, j) => sum + ((mines[i * 4 + j] ?? 0) << j), 0).toString(16)).join('')
const unpackMines = (text, length) => Uint8Array.from({ length }, (_, cell) => parseInt(text[cell >> 2], 16) >> (cell & 3) & 1)

/** How wide and high each field is and how many mines it has. Of a split board each side has its own one. */
function mineSize({ size, width, height, mines, together }, mode) {
  let [, w, h, count] = size === 4 ? [, width, height, mines] : MINE_SIZES[size] ?? MINE_SIZES[0]
  if (mode === 'room' && together === SPLIT) [w, count] = [Math.ceil(w / 2), Math.round(count / 2)]
  return { w, h, count: Math.max(1, Math.min(count, Math.floor(w * h * (size === 4 ? .6 : 1)) - 1)) }
}
/** A field with these mines, or undefined if they can't be right. */
function layField(field, start, layout, noGuess) {
  const { w, h, count } = field
  if (!Number.isInteger(start) || start < 0 || start >= w * h || typeof layout !== 'string' || layout.length !== Math.ceil(w * h / 4) || !/^[0-9a-f]+$/.test(layout)) return
  const mines = unpackMines(layout, w * h), number = mines.reduce((sum, mine) => sum + mine, 0), near = theMines().around(w, h)[start]
  if (number < count / 2 || number > count || mines[start] || count <= w * h - 9 && near.some(cell => mines[cell])) return
  if (noGuess && !theMines().solve({ w, h, mines }, start).isSolved) return
  return { ...field, count: number, layout }
}
// The cells of a field are letters: . closed, f and g a flag of the first and the second player, q a question mark, 0 to 8 open
const isFlag = letter => letter === 'f' || letter === 'g'
const isClosed = letter => letter > '8' || letter === '.'
/** Opens these cells, and everything around a 0. */
function openCells(field, cells, seat) {
  const near = theMines().around(field.w, field.h), mines = unpackMines(field.layout, field.w * field.h), letters = [...field.cells]
  let { left } = field, boom = field.boom, opened = 0
  for (const first of cells) if (mines[first]) boom = first
  if (boom < 0) for (const waiting = [...cells]; waiting.length;) {
    const cell = waiting.pop()
    if (!isClosed(letters[cell]) || isFlag(letters[cell])) continue
    const number = theMines().numberAt(mines, near, cell)
    letters[cell] = String(number)
    left--
    opened++
    if (!number) waiting.push(...near[cell])
  }
  if (!left) for (let cell = 0; cell < letters.length; cell++) if (mines[cell] && !isFlag(letters[cell])) letters[cell] = seat ? 'g' : 'f'
  const by = [...field.by]
  by[seat] += opened
  return { ...field, cells: letters.join(''), left, boom, by, ...boom < 0 ? {} : { boomBy: seat } }
}

const MINES_RULES = {
  start({ mode, options, random, seed }) {
    const { w, h, count } = mineSize(options, mode), way = mode === 'room' ? options.together : COOP
    const field = { w, h, count, cells: '.'.repeat(w * h), left: w * h - count, boom: -1, by: [0, 0] }, state = { way, time: 0, noGuess: options.kind === 1, fields: way ? [field, field] : [field] }
    if (way !== RACE) return state
    // Both start with the same piece of the same board, somewhere not at the edge.
    state.at = (1 + Math.floor(random() * (h - 2))) * w + 1 + Math.floor(random() * (w - 2))
    if (state.noGuess) return state // the mines come as a move: to look for them takes too long here
    return MINES_RULES.move(state, { type: 'board', layout: packMines(theMines().scatter(w, h, count, state.at, theMines().newRandom(seed))) }, 0, { seed })
  },
  move(state, move, seat, match) {
    if (!move || MINES_RULES.over(state)) return
    const mine = state.way ? seat : 0, field = state.fields[mine], { w, h } = field, { at } = move
    // The seconds so far, for the best ones. They begin with the first cell that somebody opens. A board from before that was kept counts from its start.
    const since = state.since ?? (state.time ? 0 : Number.isFinite(move.time) ? Math.max(0, move.time) : undefined), time = Number.isFinite(move.time) ? Math.max(state.time, Math.min(86400, Math.floor(move.time - since))) : state.time
    const change = next => ({ ...state, time, since, fields: state.fields.map((old, i) => i === mine ? next : old) })
    if (move.type === 'board') {
      if (state.way !== RACE || state.fields[0].layout) return
      const ready = layField(field, state.at, move.layout, state.noGuess)
      return ready && { ...state, fields: [0, 1].map(seat => ({ ...openCells({ ...ready, left: w * h - ready.count }, [state.at], seat), by: [0, 0] })) }
    }
    if (!Number.isInteger(at) || at < 0 || at >= w * h || field.boom >= 0 || state.way === RACE && !field.layout) return
    const letter = field.cells[at]
    if (move.type === 'mark') {
      if (!isClosed(letter) || ![0, 1, 2].includes(move.as)) return
      const next = ['.', seat ? 'g' : 'f', 'q'][move.as]
      if (next === letter || move.as === 1 && isFlag(letter)) return
      return change({ ...field, cells: field.cells.slice(0, at) + next + field.cells.slice(at + 1) })
    }
    if (move.type === 'open') {
      if (!isClosed(letter) || isFlag(letter)) return
      if (field.layout) return move.layout === undefined ? change(openCells(field, [at], seat)) : undefined // it was meant as the first one, which must be safe
      const layout = state.noGuess ? move.layout : packMines(theMines().scatter(w, h, field.count, at, theMines().newRandom(match.seed + mine)))
      const ready = layField(field, at, layout, state.noGuess)
      return ready && change(openCells({ ...ready, left: w * h - ready.count, cells: field.cells.slice(0, at) + '.' + field.cells.slice(at + 1) }, [at], seat))
    }
    if (move.type === 'chord') {
      if (isClosed(letter) || letter === '0') return
      const near = theMines().around(w, h)[at], rest = near.filter(cell => isClosed(field.cells[cell]) && !isFlag(field.cells[cell]))
      if (!rest.length || near.filter(cell => isFlag(field.cells[cell])).length !== Number(letter)) return
      return change(openCells(field, rest, seat))
    }
  },
  turn: () => undefined, // everybody at any time
  over({ way, time, fields: [one, two] }) {
    if (way === COOP) return one.boom >= 0 ? { winner: false, why: 'A mine went off' } : one.left ? undefined : { winner: true, why: 'All mines found', score: time }
    const winner = [one, two].findIndex(({ left, boom }) => !left && boom < 0)
    if (winner >= 0) return { winner, why: 'All mines found first' }
    if (way === RACE) return one.boom >= 0 ? { winner: 1, why: 'A mine went off' } : two.boom >= 0 ? { winner: 0, why: 'A mine went off' } : undefined
    if (one.boom < 0 && two.boom < 0) return
    // Whoever hit a mine is out. The other one only has to clear more.
    const [a, b] = [one.by[0], two.by[1]], ahead = a > b ? 0 : b > a ? 1 : null
    if (one.boom >= 0 && two.boom >= 0) return { winner: ahead, why: ahead === null ? 'Both hit a mine and cleared as much' : 'Cleared more' }
    if (ahead !== null && [one, two][ahead].boom < 0) return { winner: ahead, why: 'One side hit a mine and had cleared less' }
  },
}

// ---------- how it looks ----------

const MINE_LOOKS = [ // closed cells (two that take turns), open ones, and how the closed ones are drawn
  ['Highlight color', 'color-mix(in oklab, var(--accent) 30%, color-mix(in oklab, var(--ink) 24%, var(--bg)))', 'color-mix(in oklab, var(--accent) 36%, color-mix(in oklab, var(--ink) 24%, var(--bg)))', 'color-mix(in oklab, var(--ink) 4%, var(--bg))', 'color-mix(in oklab, var(--ink) 7%, var(--bg))', 'soft'],
  ['Classic', '#c3c3c6', '#c3c3c6', '#dadadc', '#d4d4d7', 'raised'], ['Meadow', '#86bd4d', '#92c859', '#ecd9b3', '#e5cfa4'], ['Ocean', '#3a7fb4', '#468dc2', '#e4f1f8', '#d7e9f3'],
  ['Paper', '#d8cfba', '#e1d9c6', '#fbf8f0', '#f6f1e4'], ['Night', '#26305c', '#2c376a', '#0e1226', '#12172f', 'stars'],
]
const MINE_NUMBERS = [['#1d68cf', '#25803a', '#cf3129', '#6a3cb4', '#a0461a', '#0f7880', '#2b2b2b', '#707070'], ['#74b6ff', '#82da86', '#ff8a82', '#c9a0ff', '#ffb47c', '#66dae0', '#f2f2f2', '#b0b0b0']] // on light and on dark cells
const GAP = .5 // cells between the two halves of a split board
const MINE_FLAG = '#e5372c'

MORE.icons.mines = 'M12 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 6V3M5 13H2.500M21.500 13H19M7 8L5.200 6.200M17 8l1.800-1.800M9 12.500a3 3 0 0 1 3-3'
MORE.icons.minesFlag = 'M7 21V4l10 4.500L7 13'
MORE.icons.minesIn = 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21M7.500 10.500h6M10.500 7.500v6'
MORE.icons.minesOut = 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21M7.500 10.500h6'
MORE.icons.minesFit = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
MORE.icons.minesMouse = 'M6 3l12 9.500-5.500.8L9.500 19z'

MORE.styles.push(`
  .mgame { position: absolute; inset: 0; display: flex; flex-direction: column } .mg-top { flex: none; display: flex; align-items: center; gap: 10px; height: 30px; padding: 0 4px; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums }
  .mg-top svg { width: 17px; height: 17px } .mg-top > span { flex: none; display: flex; align-items: center; gap: 4px; min-width: 44px } .mg-top > span:nth-of-type(2) { justify-content: end }
  .mg-bars { flex: 1; display: grid; gap: 3px } .mg-bars i { display: flex; height: 5px; border-radius: 3px; background: var(--tint); overflow: hidden } .mg-bars b { width: 0; background: var(--accent); transition: width .25s }
  .mg-keys { flex: none; display: flex } .mg-keys button { min-width: 28px; height: 28px } .mg-keys .on { background: var(--tint) }
  .mg-view { position: relative; flex: 1; min-height: 0; overflow: hidden; touch-action: none } .mg-view canvas { position: absolute; inset: 0; outline: none } .mg-view canvas.grabbing { cursor: grabbing }
  .mg-mouse { position: absolute; left: 0; top: 0; width: 20px; height: 20px; margin: -2px 0 0 -4px; pointer-events: none; transition: transform .45s linear, opacity .3s; filter: drop-shadow(0 1px 2px #0008) } .mg-mouse path { stroke: #fff; stroke-width: 1.6; stroke-linejoin: round } .mg-mouse.gone { opacity: 0 }
  .mg-wait { position: absolute; left: 50%; top: 50%; translate: -50% -50%; padding: 8px 14px; border-radius: 16px; background: var(--bg); box-shadow: 0 2px 12px #0005; font-size: 13px; animation: mg-late .2s .25s backwards } @keyframes mg-late { from { opacity: 0 } }
  .mg-heard { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
`)

// ---------- the game for games.js ----------

MORE.hints.trayMinesQuestion = 'A second right-click turns the flag into a question mark'
MORE.hints.trayMinesMouse = 'When you clear one board together, your friend sees where your mouse is'
let newMineBest // the size that was just solved faster than ever before
MORE.games.mines = {
  label: 'Minesweeper', icon: 'mines', words: 'Alone, together or against each other', order: 30, small: true, flips: false,
  modes: ['solo', 'room'],
  options: {
    size: ['Size', 0, MINE_SIZES.map(([name]) => name)],
    width: ['Cells across', 20, 5, 40], height: ['Cells down', 16, 5, 30], mines: ['Mines', 50, 1, 400],
    kind: ['Board', 0, ['Normal', 'No guessing']],
    together: ['Together', 0, ['One board for both', 'Race on the same board', 'Each has a half']],
  },
  needs: (name, { size }, mode) => ({ width: size === 4, height: size === 4, mines: size === 4, together: mode === 'room' })[name] ?? true,
  kind: ({ size, width, height, kind, together }, mode) => [size === 4 ? `${width}\u00d7${height}` : MINE_SIZES[size][0], ...kind ? ['no guessing'] : [], ...mode === 'room' ? [['one board', 'race', 'halves'][together]] : []].join(', '),
  settings: { trayMinesLook: ['Board', 0, MINE_LOOKS.map(([name]) => name)], trayMinesQuestion: ['Question marks', 0], trayMinesMouse: ['Show my mouse to my friend', 1] },
  locked: { trayMinesLook: { 5: 'mines.night' } },
  sample() { // a corner of a board in this look
    const canvas = Object.assign(document.createElement('canvas'), { width: 240, height: 160 }), pen = canvas.getContext('2d'), [, closed, closed2, open, open2] = MINE_LOOKS[5], size = 40
    Object.assign(pen, { font: `700 ${size * .66}px "Segoe UI", sans-serif`, textAlign: 'center', textBaseline: 'middle' })
    ;[...'001..f012f..12f3.f.f....'].forEach((letter, at) => {
      const x = at % 6, y = (at - x) / 6, odd = x + y & 1, isOpen = letter >= '0' && letter <= '8'
      pen.fillStyle = isOpen ? odd ? open2 : open : odd ? closed2 : closed
      pen.fillRect(x * size, y * size, size, size)
      if (isOpen && letter !== '0') {
        pen.fillStyle = MINE_NUMBERS[1][letter - 1]
        pen.fillText(letter, (x + .5) * size, (y + .54) * size)
      } else if (letter === 'f') {
        pen.fillStyle = '#f4f4f4'
        pen.fillRect((x + .34) * size, (y + .2) * size, 3, size * .6)
        pen.fillStyle = MINE_FLAG
        pen.fill(new Path2D(`M${(x + .4) * size} ${(y + .17) * size}l16 7-16 8z`))
      } else if (!isOpen) {
        pen.fillStyle = at % 3 ? '#ffffff8c' : '#ffe9a8c0'
        pen.fillRect((x + .2 + at * 31 % 60 / 100) * size, (y + .2 + at * 57 % 60 / 100) * size, 3, 3)
      }
    })
    return canvas
  },
  rules: [
    'A number tells how many mines touch its cell. Open all cells without a mine. The first one is always safe.',
    'Click to open, right-click for a flag. A click on a number with all its flags opens the cells around it.',
    'No guessing: every board can be solved by thinking alone.',
    'Together: clear one board as a team, race on two copies of the same board, or clear a half each. Who hits a mine loses the race. With halves the other one then only has to clear more.',
    'Ctrl and the mouse wheel zoom, and a large board can be dragged. Keys: arrows, Enter, F for a flag, + and -.',
  ],
  scoreIs: { label: 'Time', isLow: true, isTime: true }, bestOf: ({ size, kind }) => size === 4 ? undefined : `${MINE_SIZES[size][0]}${kind ? ', no guessing' : ''}`,
  ...MINES_RULES,
  isState(state, { mode, options }) {
    const { w, h, count } = mineSize(options, mode), way = mode === 'room' ? options.together : COOP, isWhole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high
    return (state.way === way || mode === 'solo') && isWhole(state.time, 0, 86400) && (state.since === undefined || Number.isFinite(state.since) && state.since >= 0) && typeof state.noGuess === 'boolean' && Array.isArray(state.fields) && state.fields.length === (state.way ? 2 : 1) && (state.at === undefined || isWhole(state.at, 0, w * h - 1)) &&
      state.fields.every(field => (field.w === w || mode === 'solo' && isWhole(field.w, 3, 40)) && field.h === h && isWhole(field.count, 1, Math.max(count, mode === 'solo' ? 1199 : 0)) && typeof field.cells === 'string' && field.cells.length === field.w * h && /^[.fgq0-8]+$/.test(field.cells) &&
        (field.layout === undefined || typeof field.layout === 'string' && field.layout.length === Math.ceil(field.w * h / 4) && /^[0-9a-f]+$/.test(field.layout)) && isWhole(field.left, 0, field.w * h) && isWhole(field.boom, -1, field.w * h - 1) && Array.isArray(field.by) && field.by.length === 2 && field.by.every(Number.isInteger))
  },
  alone: (state, seat) => ({ ...state, way: COOP, at: undefined, fields: [state.fields[state.way ? seat : 0]] }),
  count(app, { way, time, noGuess, fields: [field] }, { winner }, mySeat, { mode, options }) {
    newMineBest = undefined
    const hasWon = winner === true || mode === 'room' && way && winner === mySeat, size = ['easy', 'medium', 'hard', 'evil', 'own'][options.size]
    if (!way && field.boom >= 0) app.count('game.mines.boom')
    if (!hasWon) return
    app.count(`game.mines.${size}`)
    if (noGuess) app.count('game.mines.noguess')
    if (mode === 'room') app.count(`game.mines.${['coop', 'race', 'split'][way]}`)
    if (mode !== 'solo' || size === 'own' || field.w !== MINE_SIZES[options.size][1]) return // not for half a board, left over from a match with a friend
    const name = size + (noGuess ? '-noguess' : ''), all = { ...readSaved('trayMinesBest', {}) }
    if (all[name] <= time) return
    if (Number.isFinite(all[name])) newMineBest = MINE_SIZES[options.size][0]
    save('trayMinesBest', { ...all, [name]: time })
  },
  open: openMines,
}

// ---------- the board ----------

function openMines(view) {
  const { app, match, box } = view, { make } = app, isSmall = Boolean(box.closest('.small')), isRoom = match.mode === 'room', me = isRoom ? view.mine() : 0
  const root = make('div', '', 'mgame'), top = make('div', '', 'mg-top'), left = make('span'), bars = make('div', '', 'mg-bars'), clock = make('span'), keys = make('div', '', 'mg-keys')
  const area = make('div', '', 'mg-view'), canvas = make('canvas'), heard = make('div', '', 'mg-heard'), pen = canvas.getContext('2d')
  let state, before, colors, isOver = false
  let width = 0, height = 0, W = 1, H = 1, isTurned = false, fit = 1, cell = 1, x0 = 0, y0 = 0 // the board in cells, and where it is in pixels
  let down, pressed = [], cursor, isKeyed = false, marks = false // marks: a click puts a flag
  let effect, frame, waiting, friend, friendGone, isClosed = false

  const own = () => state.way ? me : 0
  /** The fields on screen, and how far to the right each is. */
  const plates = () => state.way === SPLIT ? state.fields.map((field, i) => ({ field, i, x: i * (field.w + GAP) })) : [{ field: state.fields[own()], i: own(), x: 0 }]

  // ----- drawing -----

  function takeColors() {
    const probe = root.appendChild(make('i')), dot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
    const [, ...wanted] = MINE_LOOKS[view.option('trayMinesLook')] ?? MINE_LOOKS[0]
    const plain = wanted.slice(0, 4).map(color => {
      probe.style.color = color
      dot.fillStyle = getComputedStyle(probe).color
      dot.fillRect(0, 0, 1, 1)
      return [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3)
    })
    probe.style.color = 'var(--accent)'
    const accent = getComputedStyle(probe).color
    probe.remove()
    const isDark = plain[2][0] * .3 + plain[2][1] * .6 + plain[2][2] * .1 < 120
    colors = { closed: [rgb(plain[0]), rgb(plain[1])], open: [rgb(plain[2]), rgb(plain[3])], look: wanted[4], numbers: MINE_NUMBERS[Number(isDark)], mine: isDark ? '#f0f0f0' : '#26262a', accent, isDark }
  }
  const rgb = ([r, g, b]) => `rgb(${r} ${g} ${b})`
  /** From the board, in cells, to the canvas, in pixels. */
  const spotOf = (x, y) => isTurned ? [x0 + y * cell, y0 + x * cell] : [x0 + x * cell, y0 + y * cell]
  const placeOf = (px, py) => isTurned ? [(py - y0) / cell, (px - x0) / cell] : [(px - x0) / cell, (py - y0) / cell]
  /** The cell at this place of the board: { i: of which field, at }. */
  function cellAt(x, y) {
    for (const { field, i, x: start } of plates()) {
      const u = Math.floor(x - start), v = Math.floor(y)
      if (u >= 0 && v >= 0 && u < field.w && v < field.h) return { i, at: v * field.w + u }
    }
  }
  const under = event => {
    const at = canvas.getBoundingClientRect()
    return cellAt(...placeOf(event.clientX - at.x, event.clientY - at.y))
  }
  const redraw = () => { frame ??= requestAnimationFrame(paint) }
  function drawFlag(x, y, size, color) {
    pen.fillStyle = colors.isDark || colors.look === 'stars' ? '#f4f4f4' : '#2a2a2e'
    pen.fillRect(x + size * .34, y + size * .2, Math.max(1, size * .08), size * .62)
    pen.fillRect(x + size * .24, y + size * .76, size * .3, Math.max(1, size * .08))
    pen.fillStyle = color
    pen.beginPath()
    pen.moveTo(x + size * .4, y + size * .17)
    pen.lineTo(x + size * .8, y + size * .35)
    pen.lineTo(x + size * .4, y + size * .54)
    pen.fill()
  }
  function drawMine(x, y, size) {
    const u = x + size / 2, v = y + size / 2, r = size * .25
    pen.strokeStyle = pen.fillStyle = colors.mine
    pen.lineWidth = Math.max(1, size * .08)
    pen.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = Math.cos(i * Math.PI / 4) * size * .37, b = Math.sin(i * Math.PI / 4) * size * .37
      pen.moveTo(u - a, v - b)
      pen.lineTo(u + a, v + b)
    }
    pen.stroke()
    pen.beginPath()
    pen.arc(u, v, r, 0, 7)
    pen.fill()
    pen.fillStyle = colors.isDark ? '#555' : '#fff'
    pen.beginPath()
    pen.arc(u - r * .35, v - r * .35, r * .26, 0, 7)
    pen.fill()
  }
  function drawClosed(x, y, size, odd, at) {
    pen.fillStyle = colors.closed[odd]
    if (colors.look === 'soft') { // rounded, with a bit of room between them
      const gap = Math.max(.5, size * .035)
      pen.beginPath()
      pen.roundRect(x + gap, y + gap, size - 2 * gap, size - 2 * gap, size * .2)
      return pen.fill()
    }
    pen.fillRect(x, y, size, size)
    const edge = Math.max(1, Math.round(size * (colors.look === 'raised' ? .1 : .05)))
    pen.fillStyle = colors.look === 'raised' ? '#ffffffd0' : '#ffffff30'
    pen.fillRect(x, y, size, edge)
    if (colors.look === 'raised') pen.fillRect(x, y, edge, size)
    pen.fillStyle = colors.look === 'raised' ? '#00000058' : '#00000026'
    pen.fillRect(x, y + size - edge, size, edge)
    if (colors.look === 'raised') pen.fillRect(x + size - edge, y, edge, size)
    if (colors.look !== 'stars' || at * 7919 % 5) return
    pen.fillStyle = at % 3 ? '#ffffff8c' : '#ffe9a8c0'
    pen.fillRect(x + size * (.2 + at * 31 % 60 / 100), y + size * (.2 + at * 57 % 60 / 100), Math.max(1, size * .07), Math.max(1, size * .07))
  }
  function paint(time) {
    frame = undefined
    if (isClosed || !state || !colors) return
    const dots = devicePixelRatio
    if (canvas.width !== Math.round(width * dots) || canvas.height !== Math.round(height * dots)) Object.assign(canvas, { width: Math.round(width * dots), height: Math.round(height * dots) })
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, canvas.width, canvas.height)
    if (effect && !effect.from) effect.from = time
    const age = effect ? time - effect.from : Infinity
    let isMoving = false
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    const edges = n => [Math.round(n * dots), Math.round((n + cell) * dots)]
    for (const { field, i, x: start } of plates()) {
      const shows = field.boom >= 0 || isOver && field.layout, mines = shows ? unpackMines(field.layout, field.w * field.h) : undefined, isMine = i === own()
      pen.globalAlpha = state.way === SPLIT && !isMine ? .72 : 1
      const size = cell * dots
      pen.font = `700 ${Math.round(size * .66)}px "Segoe UI", sans-serif`
      for (let at = 0; at < field.cells.length; at++) {
        const u = at % field.w, v = (at - u) / field.w, [px, py] = spotOf(start + u, v)
        if (px > width || py > height || px + cell < 0 || py + cell < 0) continue
        const [x, right] = edges(px), [y, low] = edges(py), wide = Math.max(right - x, low - y), odd = u + v & 1, letter = field.cells[at], isOpen = !/[.fgq]/.test(letter), one = effect?.cells.get(i * 2000 + at)
        const part = one === undefined ? 1 : Math.max(0, Math.min(1, (age - one) / effect.each)), isPressed = pressed.includes(at) && isMine
        if (part < 1) isMoving = true
        if (isOpen || isPressed || shows && mines[at] && !isFlag(letter) && part > 0) {
          pen.fillStyle = at === field.boom ? '#d8382c' : colors.open[odd]
          pen.fillRect(x, y, wide, wide)
          if (isOpen && letter !== '0') {
            pen.fillStyle = colors.numbers[letter - 1]
            pen.fillText(letter, x + wide / 2, y + wide * .54)
          } else if (shows && mines[at] && !isOpen) {
            const grown = wide * (.4 + .6 * part)
            drawMine(x + (wide - grown) / 2, y + (wide - grown) / 2, grown)
          }
          if (isOpen && part < 1) { // the lid goes away
            pen.globalAlpha *= 1 - part
            const rest = wide * (1 - part * .5)
            drawClosed(x + (wide - rest) / 2, y + (wide - rest) / 2, rest, odd, at)
            pen.globalAlpha = state.way === SPLIT && !isMine ? .72 : 1
          }
          continue
        }
        drawClosed(x, y, wide, odd, at)
        if (isFlag(letter)) {
          const grown = wide * (part < 1 ? 1.5 - part * .5 : 1)
          drawFlag(x + (wide - grown) / 2, y + (wide - grown) / 2, grown, isRoom ? view.player(letter === 'g' ? 1 : 0).color : MINE_FLAG)
          if (shows && !mines[at]) { // a wrong one
            pen.strokeStyle = colors.isDark || colors.look === 'stars' ? '#fff' : '#000'
            pen.lineWidth = Math.max(1, wide * .09)
            pen.beginPath()
            pen.moveTo(x + wide * .2, y + wide * .2)
            pen.lineTo(x + wide * .8, y + wide * .8)
            pen.moveTo(x + wide * .8, y + wide * .2)
            pen.lineTo(x + wide * .2, y + wide * .8)
            pen.stroke()
          }
        } else if (letter === 'q') {
          pen.fillStyle = colors.isDark || colors.look === 'stars' ? '#fff' : '#222'
          pen.fillText('?', x + wide / 2, y + wide * .54)
        }
      }
      pen.globalAlpha = 1
      if (state.way === SPLIT) { // whose half it is
        const [x, y] = spotOf(start, 0), [u, v] = spotOf(start + field.w, field.h)
        pen.strokeStyle = view.player(i).color
        pen.lineWidth = 2 * dots
        pen.strokeRect(x * dots, y * dots, (u - x) * dots, (v - y) * dots)
      }
    }
    if (cursor && isKeyed && document.activeElement === canvas) {
      const plate = plates().find(({ i }) => i === cursor.i)
      if (plate) {
        const [x, y] = spotOf(plate.x + cursor.at % plate.field.w, Math.floor(cursor.at / plate.field.w))
        pen.lineWidth = Math.max(2, cell * .12) * dots
        pen.strokeStyle = '#000c'
        pen.strokeRect(x * dots, y * dots, cell * dots, cell * dots)
        pen.lineWidth /= 2
        pen.strokeStyle = '#fff'
        pen.strokeRect(x * dots, y * dots, cell * dots, cell * dots)
      }
    }
    if (cell > fit * 1.001) { // where this part is on the whole board
      const [w, h] = [(isTurned ? H : W) * cell, (isTurned ? W : H) * cell]
      pen.fillStyle = colors.isDark ? '#fff8' : '#0007'
      if (w > width + 1) pen.fillRect(-x0 / w * width * dots, (height - 4) * dots, width / w * width * dots, 3 * dots)
      if (h > height + 1) pen.fillRect((width - 4) * dots, -y0 / h * height * dots, 3 * dots, height / h * height * dots)
    }
    if (isMoving) redraw()
    else effect = undefined
  }
  function drawTop(time = view.time()) {
    if (!state) return
    const field = state.fields[own()], flags = [...field.cells].filter(isFlag).length, seconds = state.since === undefined && !state.time ? 0 : Math.max(0, Math.floor(time.total - (state.since ?? 0))), part = (field, by) => by / (field.w * field.h - field.count) * 100
    left.lastChild.textContent = field.count - flags
    left.title = 'Mines left'
    clock.textContent = app.clock(isOver ? state.time : seconds)
    clock.title = 'Time'
    const rows = state.way ? [me, 1 - me].map(seat => [[seat, part(state.fields[seat], state.fields[seat].w * state.fields[seat].h - state.fields[seat].count - state.fields[seat].left)]]) : [isRoom ? [0, 1].map(seat => [seat, part(field, field.by[seat])]) : [[0, part(field, field.by[0])]]]
    rows.forEach((row, i) => {
      const line = bars.children[i] ?? bars.appendChild(make('i'))
      row.forEach(([seat, width], j) => {
        const bit = line.children[j] ?? line.appendChild(make('b'))
        bit.style.width = `${width}%`
        if (isRoom) bit.style.background = view.player(seat).color
      })
    })
    bars.title = bars.ariaLabel = rows.flat().map(([seat, done]) => `${isRoom ? `${view.player(seat).name}: ` : ''}${Math.round(done)}% cleared`).join(', ')
  }

  // ----- where the board is -----

  function place(keepsZoom) {
    if (!state || width < 10 || height < 10) return
    const shown = plates(), last = shown.at(-1)
    W = last.x + last.field.w
    H = last.field.h
    const straight = Math.min(width / W, height / H), turned = Math.min(width / H, height / W), was = cell / fit
    isTurned = turned > straight * 1.15 // a wide board stands up in a high window
    fit = whole(Math.min(44, isTurned ? turned : straight))
    cell = Math.max(fit, keepsZoom && was > 1.01 ? whole(Math.min(56, fit * was)) : isSmall ? 15 : 12) // smaller can't be hit
    hold()
  }
  /** Whole dots of the screen, so that all cells are alike. */
  const whole = (n, round = Math.floor) => round(n * devicePixelRatio) / devicePixelRatio
  /** Keeps the board inside. */
  function hold() {
    const w = (isTurned ? H : W) * cell, h = (isTurned ? W : H) * cell
    x0 = w <= width + 1 ? (width - w) / 2 : Math.min(0, Math.max(width - w, x0))
    y0 = h <= height + 1 ? (height - h) / 2 : Math.min(0, Math.max(height - h, y0))
    x0 = whole(x0, Math.round)
    y0 = whole(y0, Math.round)
    drawFriend(true)
    redraw()
  }
  function zoom(factor, x = width / 2, y = height / 2) {
    const next = factor ? Math.max(fit, Math.min(56, whole(cell * factor, factor > 1 ? Math.ceil : Math.floor))) : fit, [u, v] = [(x - x0) / cell, (y - y0) / cell]
    if (next === cell) return
    cell = next
    x0 = x - u * cell
    y0 = y - v * cell
    hold()
    refresh()
  }
  function showCell({ i, at }) {
    const plate = plates().find(each => each.i === i), [x, y] = spotOf(plate.x + at % plate.field.w, Math.floor(at / plate.field.w))
    if (x < 0) x0 -= x
    if (y < 0) y0 -= y
    if (x + cell > width) x0 -= x + cell - width
    if (y + cell > height) y0 -= y + cell - height
    hold()
  }

  // ----- playing -----

  const canPlay = () => view.canMove() && !isOver && !waiting && state.fields[own()].boom < 0
  /** Makes a board without guesses in small pieces of work, so that the music and the window don't wait for it. */
  async function lay(start, seed) {
    const { w, h, count } = state.fields[own()], work = theMines().lay(w, h, count, start, seed), sign = waiting = area.appendChild(make('div', 'Laying the mines\u2026', 'mg-wait'))
    for (;;) {
      const end = performance.now() + 10
      do {
        const { done, value } = work.next()
        if (!done) continue
        sign.remove()
        waiting = undefined
        return packMines(value.mines)
      } while (performance.now() < end)
      await new Promise(go => setTimeout(go))
      if (isClosed) return
    }
  }
  async function open({ i, at }) {
    if (i !== own() || !canPlay()) return
    const field = state.fields[i], letter = field.cells[at], { total: time } = view.time()
    if (isFlag(letter)) return
    if (!isClosedCell(letter)) return view.move({ type: 'chord', at, time })
    if (field.layout || !state.noGuess) return view.move({ type: 'open', at, time })
    const layout = await lay(at, match.seed + i)
    if (layout && !state.fields[i].layout) view.move({ type: 'open', at, layout, time: view.time().total }) // to lay them took a while, too
  }
  const isClosedCell = letter => '.fgq'.includes(letter)
  function mark({ i, at }) {
    if (i !== own() || !canPlay()) return
    const letter = state.fields[i].cells[at]
    if (isClosedCell(letter)) view.move({ type: 'mark', at, as: isFlag(letter) ? view.option('trayMinesQuestion') ? 2 : 0 : letter === 'q' ? 0 : 1 })
  }
  function press(at) {
    const old = pressed, field = state.fields[own()]
    if (!at || at.i !== own() || !canPlay()) pressed = []
    else if (isClosedCell(field.cells[at.at])) pressed = isFlag(field.cells[at.at]) || marks ? [] : [at.at]
    else pressed = field.cells[at.at] === '0' ? [] : theMines().around(field.w, field.h)[at.at].filter(near => field.cells[near] === '.' || field.cells[near] === 'q')
    if (old.length || pressed.length) redraw()
  }
  canvas.onpointerdown = event => {
    if (!state) return
    isKeyed = false
    const at = under(event)
    if (event.button === 2) {
      event.preventDefault()
      if (at) mark(at)
      return
    }
    if (event.button) return
    canvas.setPointerCapture(event.pointerId)
    down = { x: event.clientX, y: event.clientY, x0, y0 }
    if (at) cursor = at
    press(at)
  }
  canvas.onpointermove = event => {
    if (!state) return
    if (state.way === COOP && isRoom && !isOver && view.option('trayMinesMouse')) {
      const at = canvas.getBoundingClientRect(), [x, y] = placeOf(event.clientX - at.x, event.clientY - at.y)
      view.tell({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 })
    }
    if (!down) return
    const x = event.clientX - down.x, y = event.clientY - down.y
    if (!down.drags && cell > fit * 1.001 && Math.hypot(x, y) > 7) {
      down.drags = true
      press()
      canvas.classList.add('grabbing')
    }
    if (!down.drags) return press(under(event))
    x0 = down.x0 + x
    y0 = down.y0 + y
    hold()
  }
  canvas.onpointerup = event => {
    if (!down || event.button) return
    const { drags } = down, at = under(event)
    down = undefined
    canvas.classList.remove('grabbing')
    press()
    if (drags || !at) return
    if ((marks || event.ctrlKey) && isClosedCell(state.fields[at.i].cells[at.at])) mark(at)
    else open(at)
  }
  canvas.onpointercancel = () => {
    down = undefined
    canvas.classList.remove('grabbing')
    if (state) press()
  }
  canvas.onpointerleave = () => { if (state?.way === COOP && isRoom && view.option('trayMinesMouse')) view.tell({ x: -1, y: -1 }) }
  canvas.oncontextmenu = event => event.preventDefault()
  canvas.addEventListener('wheel', event => {
    const at = canvas.getBoundingClientRect()
    if (event.ctrlKey) zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2, event.clientX - at.x, event.clientY - at.y)
    else if (cell > fit * 1.001) {
      x0 -= event.shiftKey ? event.deltaY : event.deltaX
      if (!event.shiftKey) y0 -= event.deltaY
      hold()
    } else return
    event.preventDefault()
  }, { passive: false })
  canvas.onfocus = canvas.onblur = redraw
  canvas.onkeydown = event => {
    if (!state || event.altKey || event.metaKey) return
    const { key } = event, step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key]
    const field = state.fields[own()]
    cursor ??= { i: own(), at: Math.floor(field.h / 2) * field.w + (field.w >> 1) }
    if (step && !event.ctrlKey) {
      if (isKeyed) {
        const [du, dv] = isTurned ? [step[1], step[0]] : step, w = state.fields[cursor.i].w, u = cursor.at % w + du, v = Math.floor(cursor.at / w) + dv
        if (v >= 0 && v < field.h && u >= 0 && u < w) cursor = { i: cursor.i, at: v * w + u }
        else if (state.way === SPLIT && du && state.fields[cursor.i + du]) cursor = { i: cursor.i + du, at: v * w + (du > 0 ? 0 : w - 1) }
      }
      showCell(cursor)
    } else if (key === 'Enter' || key === ' ') { if (!event.repeat) marks ? mark(cursor) : open(cursor) }
    else if (key.toLowerCase() === 'f' && !event.ctrlKey) mark(cursor)
    else if (key === '+' || key === '=') zoom(1.25)
    else if (key === '-') zoom(.8)
    else if (key === '0' && !event.ctrlKey) zoom()
    else return
    isKeyed = true
    tellCell()
    redraw()
    event.preventDefault()
    event.stopPropagation()
  }
  function tellCell() {
    const { w, cells } = state.fields[cursor.i], letter = cells[cursor.at], row = Math.floor(cursor.at / w) + 1, column = cursor.at % w + 1
    heard.textContent = `Row ${isTurned ? column : row}, column ${isTurned ? row : column}: ${isFlag(letter) ? 'flag' : letter === '.' ? 'closed' : letter === 'q' ? 'question mark' : letter === '0' ? 'nothing near' : letter === '1' ? '1 mine near' : `${letter} mines near`}`
  }

  // ----- the other person's mouse -----

  const arrow = make('div', '', 'mg-mouse gone')
  function drawFriend(isNow) {
    if (!friend) return
    const [x, y] = spotOf(friend.x, friend.y)
    arrow.style.transition = isNow ? 'none' : ''
    arrow.style.transform = `translate(${x}px, ${y}px)`
  }
  view.onTell(data => {
    if (!state || state.way !== COOP || !Number.isFinite(data?.x) || !Number.isFinite(data.y)) return
    const isOut = data.x < 0 || data.y < 0 || data.x > W || data.y > H, wasGone = arrow.classList.contains('gone')
    arrow.classList.toggle('gone', isOut)
    clearTimeout(friendGone)
    if (isOut) return
    friend = { x: data.x, y: data.y }
    drawFriend(wasGone)
    friendGone = setTimeout(() => arrow.classList.add('gone'), 8000)
  })

  // ----- the whole -----

  function resize(w = box.clientWidth, h = box.clientHeight) {
    width = w
    height = h - 30
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    place(true)
  }
  /** The cells that changed since the last picture, each with the moment at which it starts to move. */
  function newEffect(last) {
    const cells = new Map()
    let most = 0
    for (const { field, i } of plates()) {
      const old = before?.fields[i]
      if (!old || old.cells.length !== field.cells.length) continue
      const from = field.boom >= 0 ? field.boom : Number.isInteger(last?.at) ? last.at : 0, far = at => Math.hypot(at % field.w - from % field.w, Math.floor(at / field.w) - Math.floor(from / field.w))
      const mines = field.boom >= 0 && old.boom < 0 ? unpackMines(field.layout, field.w * field.h) : undefined
      for (let at = 0; at < field.cells.length; at++) if (field.cells[at] !== old.cells[at] || mines?.[at]) {
        const delay = Math.min(mines ? 700 : 260, far(at) * (mines ? 45 : 16))
        cells.set(i * 2000 + at, delay)
        most = Math.max(most, delay)
      }
    }
    effect = cells.size ? { cells, each: 150 } : undefined
    return cells.size ? most + 150 : 0
  }
  function draw(next, { last, isNew } = {}) {
    if (!next) return
    const isFirst = !state, sizeBefore = state && plates().length * 1000 + plates()[0].field.cells.length
    before = state
    state = next
    isOver = Boolean(MINES_RULES.over(state)) || !view.canMove() && state.fields.some(({ boom }) => boom >= 0)
    takeColors()
    if (isFirst || sizeBefore !== plates().length * 1000 + plates()[0].field.cells.length) place()
    let takes = 0
    if (isNew && before && !app.calm.matches) takes = newEffect(last)
    else if (!isNew) effect = undefined
    if (isNew && last) {
      const own_ = state.fields[state.way ? last.seat : 0], old = before?.fields[state.way ? last.seat : 0], isMine = !isRoom || last.seat === me
      if (own_.boom >= 0 && old?.boom < 0) view.sound('boom')
      else if (last.type === 'mark' && last.as !== 0 && (isMine || state.way === COOP)) view.sound('flag', isMine ? 1 : .4)
      else if (['open', 'chord'].includes(last.type) && (isMine || state.way === COOP)) view.sound('open', isMine ? 1 : .4)
      if (isOver && newMineBest && state.fields[0].boom < 0) view.say(`Your best time for ${newMineBest}`)
      else if (state.way === SPLIT && !isOver && own_.boom >= 0 && old?.boom < 0) view.say(isMine ? `You hit a mine. ${view.player(1 - me).name} needs ${own_.by[me] + 1} cells in all to win` : `${view.player(last.seat).name} hit a mine. Clear ${own_.by[last.seat] + 1} cells in all to win`)
      if (isKeyed && cursor) tellCell()
    }
    if (state.way === RACE && !state.fields[0].layout && !waiting) { // both make the same board: whoever is first tells the other
      const mine = state
      setTimeout(async () => {
        if (isClosed || state !== mine) return
        const layout = await lay(state.at, match.seed)
        if (layout && !state.fields[0].layout) view.move({ type: 'board', layout })
      }, me ? 2500 : 0)
    }
    drawTop()
    redraw()
    refresh()
    return takes
  }
  function buttons() {
    const list = [
      { label: marks ? 'A click puts a flag. Turn off to open cells' : 'Put flags with a click', icon: 'minesFlag', isOn: marks, action: () => { marks = !marks; refresh() } },
      { label: 'Larger', icon: 'minesIn', action: () => zoom(1.35), isOff: cell >= 56 }, { label: 'Smaller', icon: 'minesOut', action: () => zoom(1 / 1.35), isOff: cell <= fit * 1.001 },
    ]
    if (!isSmall && cell > fit * 1.001) list.push({ label: 'Show the whole board', icon: 'minesFit', action: () => zoom() })
    if (isRoom && state?.way === COOP) list.push({ label: view.option('trayMinesMouse') ? 'Your friend sees your mouse. Click to hide it' : 'Show your mouse to your friend', icon: 'minesMouse', isOn: Boolean(view.option('trayMinesMouse')), action: () => {
      if (view.option('trayMinesMouse')) view.tell({ x: -1, y: -1 })
      app.setOption('trayMinesMouse', view.option('trayMinesMouse') ? 0 : 1)
      refresh()
    } })
    return list
  }
  function refresh() {
    view.refresh?.()
    if (!isSmall) return
    const active = [...keys.children].indexOf(document.activeElement)
    keys.replaceChildren(...buttons().map(({ label, icon, action, isOn, isOff }) => Object.assign(make('button', '', isOn ? 'on' : ''), { type: 'button', title: label, ariaLabel: label, innerHTML: app.ICONS[icon], onclick: action, disabled: Boolean(isOff) })))
    keys.children[active]?.focus()
  }

  left.innerHTML = app.ICONS.minesFlag
  left.append(make('b'))
  arrow.innerHTML = app.icon('M5 3l14 10.500-6.300.900L9.300 20z')
  if (isRoom) arrow.querySelector('path').style.fill = view.player(1 - me).color
  heard.setAttribute('aria-live', 'polite')
  Object.assign(canvas, { tabIndex: 0, ariaLabel: 'Minesweeper. Arrow keys go from cell to cell, Enter opens, F puts a flag' })
  canvas.setAttribute('role', 'application')
  top.append(left, bars, ...isSmall ? [keys] : [], clock)
  area.append(canvas, arrow)
  root.append(top, area, heard)
  box.append(root)
  resize()
  return {
    draw, resize, buttons,
    second: time => { if (!isOver) drawTop(time) },
    where(x, y) {
      const [u, v] = placeOf(x, y - 30)
      if (u >= 0 && v >= 0 && u <= W && v <= H) return [u / W, v / H]
    },
    spot(a, b) {
      const [x, y] = spotOf(a * W, b * H)
      return [Math.min(width, Math.max(0, x)), Math.min(height, Math.max(0, y)) + 30]
    },
    close() {
      isClosed = true
      clearTimeout(friendGone)
      cancelAnimationFrame(frame)
      mineEngine = undefined // it remembers the boards it knows
      root.remove()
    },
  }
}

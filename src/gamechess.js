// Chess. The rules and the computer player are in chessEngine(), which also runs in a Worker and so uses nothing from
// outside. CHESS_RULES makes a game for games.js of them, and openChess() is the board.

/** A position that can be changed and taken back. Squares are 0 (a1) to 63 (h8) outside, and 0x88 numbers inside: row * 16 + file. */
function chessEngine() {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6, NAMES = '.pnbrqk'
  const SIDEWAYS = [1, -1, 16, -16], SLANTED = [15, 17, -15, -17], AROUND = [...SIDEWAYS, ...SLANTED], JUMPS = [14, 18, 31, 33, -14, -18, -31, -33]
  const STEPS = [[], [], JUMPS, SLANTED, SIDEWAYS, AROUND, AROUND]
  const board = new Int8Array(128) // white pieces are 1 to 6, black ones -1 to -6
  const kept = new Int8Array(128).fill(15) // what is left of the right to castle when something moves from or to a square
  kept[0] = ~2; kept[4] = ~3; kept[7] = ~1; kept[112] = ~8; kept[116] = ~12; kept[119] = ~4
  const inside = square => square >> 3 << 4 | square & 7, outside = at => at >> 4 << 3 | at & 7
  let side = 1, castle = 0, passing = -1, half = 0, kings = [0, 0] // whose turn, rights (1 K, 2 Q, 4 k, 8 q), the square behind a pawn that went two, moves without a pawn or a capture
  let score = 0, worth // what white is ahead, for the computer player
  const undo = []

  /** `position`: { board: 64 letters from a1 on, side: 0 or 1, castle: 'KQkq', passing: a square or -1, half } */
  function load(position) {
    board.fill(0)
    for (let square = 0; square < 64; square++) {
      const letter = position.board[square], kind = NAMES.indexOf(letter.toLowerCase())
      if (kind > 0) board[inside(square)] = letter < 'a' ? kind : -kind
      if (kind === KING) kings[letter < 'a' ? 0 : 1] = inside(square)
    }
    side = position.side ? -1 : 1
    castle = [...'KQkq'].reduce((sum, letter, i) => sum + (position.castle.includes(letter) ? 1 << i : 0), 0)
    passing = position.passing < 0 ? -1 : inside(position.passing)
    half = position.half
    undo.length = 0
  }
  const dump = () => ({
    board: Array.from({ length: 64 }, (_, square) => {
      const piece = board[inside(square)], letter = NAMES[Math.abs(piece)]
      return piece > 0 ? letter.toUpperCase() : letter
    }).join(''),
    side: side > 0 ? 0 : 1, castle: [...'KQkq'].filter((_, i) => castle >> i & 1).join(''), passing: passing < 0 ? -1 : outside(passing), half,
  })

  function attacked(at, by) {
    if (board[at - 15 * by] === by || board[at - 17 * by] === by) return true // what is beside the board is always 0
    for (const step of JUMPS) if (board[at + step] === KNIGHT * by) return true
    for (let i = 0; i < 8; i++) {
      const step = AROUND[i], slider = i < 4 ? ROOK : BISHOP
      for (let to = at + step, far = 0; !(to & 0x88); to += step, far++) {
        const piece = board[to] * by
        if (!board[to]) continue
        if (piece === QUEEN || piece === slider || piece === KING && !far) return true
        break
      }
    }
    return false
  }
  const inCheck = () => attacked(kings[side > 0 ? 0 : 1], -side)

  // A move is a number: from, to << 7, and what a pawn becomes << 14.
  /** All moves of the pieces, without a look at whether the own king is safe after them. */
  function moves(onlyTakes) {
    const found = []
    const pawn = (from, to) => {
      if (to >> 4 === (side > 0 ? 7 : 0)) for (let into = QUEEN; into >= KNIGHT; into--) found.push(from | to << 7 | into << 14)
      else found.push(from | to << 7)
    }
    for (let from = 0; from < 120; from++) {
      if (from & 0x88) { from += 7; continue }
      const piece = board[from] * side
      if (piece <= 0) continue
      if (piece === PAWN) {
        const ahead = 16 * side, one = from + ahead
        if (!board[one] && (!onlyTakes || one >> 4 === (side > 0 ? 7 : 0))) {
          pawn(from, one)
          if (!onlyTakes && from >> 4 === (side > 0 ? 1 : 6) && !board[one + ahead]) found.push(from | one + ahead << 7)
        }
        for (const to of [one - 1, one + 1]) if (!(to & 0x88) && (board[to] * side < 0 || to === passing)) pawn(from, to)
        continue
      }
      const slides = piece >= BISHOP && piece <= QUEEN
      for (const step of STEPS[piece]) for (let to = from + step; !(to & 0x88); to += step) {
        if (board[to] * side > 0) break
        if (board[to] || !onlyTakes) found.push(from | to << 7)
        if (board[to] || !slides) break
      }
      if (piece === KING && !onlyTakes) {
        const rights = side > 0 ? castle : castle >> 2
        const free = (...at) => at.every(at => !board[at]), safe = (...at) => !at.some(at => attacked(at, -side))
        if (rights & 1 && board[from + 3] === ROOK * side && free(from + 1, from + 2) && safe(from, from + 1, from + 2)) found.push(from | from + 2 << 7)
        if (rights & 2 && board[from - 4] === ROOK * side && free(from - 1, from - 2, from - 3) && safe(from, from - 1, from - 2)) found.push(from | from - 2 << 7)
      }
    }
    return found
  }
  const value = (piece, at) => worth ? worth[piece + 6][at] : 0
  function put(at, piece) {
    score += value(piece, at) - value(board[at], at)
    board[at] = piece
  }
  function make(move) {
    const from = move & 127, to = move >> 7 & 127, into = move >> 14, piece = board[from], kind = Math.abs(piece), taken = board[to]
    undo.push(move, taken, castle, passing, half, score)
    if (kind === PAWN && to === passing) put(to - 16 * side, 0)
    put(to, into ? into * side : piece)
    put(from, 0)
    if (kind === KING) {
      kings[side > 0 ? 0 : 1] = to
      if (to - from === 2) { put(from + 1, board[from + 3]); put(from + 3, 0) }
      if (from - to === 2) { put(from - 1, board[from - 4]); put(from - 4, 0) }
    }
    half = taken || kind === PAWN ? 0 : half + 1
    passing = kind === PAWN && Math.abs(to - from) === 32 ? from + to >> 1 : -1
    castle &= kept[from] & kept[to]
    side = -side
  }
  function unmake() {
    const old = undo.pop()
    half = undo.pop(); passing = undo.pop(); castle = undo.pop()
    const taken = undo.pop(), move = undo.pop(), from = move & 127, to = move >> 7 & 127
    side = -side
    board[from] = move >> 14 ? side : board[to]
    board[to] = taken
    const kind = Math.abs(board[from])
    if (kind === PAWN && to === passing) board[to - 16 * side] = -side
    if (kind === KING) {
      kings[side > 0 ? 0 : 1] = from
      if (to - from === 2) { board[from + 3] = board[from + 1]; board[from + 1] = 0 }
      if (from - to === 2) { board[from - 4] = board[from - 1]; board[from - 1] = 0 }
    }
    score = old
  }
  /** Whether the king of whoever has just moved can't be taken. */
  const isSafe = () => !attacked(kings[side > 0 ? 1 : 0], side)
  const legal = () => moves().filter(move => {
    make(move)
    const safe = isSafe()
    unmake()
    return safe
  })
  /** A name for the position: the same pieces on the same squares, with the same moves possible. */
  function key() {
    let text = '', free = 0
    for (let at = 0; at < 120; at++) {
      if (at & 0x88) continue
      const piece = board[at]
      if (!piece) { free++; continue }
      if (free) text += free
      free = 0
      text += piece > 0 ? NAMES[piece].toUpperCase() : NAMES[-piece]
    }
    const takes = passing >= 0 && legal().some(move => (move >> 7 & 127) === passing && Math.abs(board[move & 127]) === PAWN)
    return `${text} ${side > 0 ? 'w' : 'b'}${castle}${takes ? '/' + passing : ''}`
  }
  /** How many games of this many moves there are. Known numbers show that moves() is right. */
  function perft(depth) {
    let sum = 0
    for (const move of moves()) {
      make(move)
      if (isSafe()) sum += depth > 1 ? perft(depth - 1) : 1
      unmake()
    }
    return sum
  }

  // ---------- the computer player ----------

  const PRICE = [0, 100, 320, 330, 500, 900, 0], MATE = 30000
  /** What each piece is worth on each square: more in the middle, pawns more near the end, and the king at the edge until the queens are gone. */
  function price() {
    let strength = 0
    for (const piece of board) if (Math.abs(piece) > PAWN) strength += PRICE[Math.abs(piece)]
    const isLate = strength < 2700
    worth = Array.from({ length: 13 }, (_, i) => Int16Array.from({ length: 128 }, (_, at) => {
      const piece = i - 6, kind = Math.abs(piece)
      if (!piece || at & 0x88) return 0
      const file = at & 7, row = piece > 0 ? at >> 4 : 7 - (at >> 4), middle = 3.5 - Math.max(Math.abs(file - 3.5), Math.abs(row - 3.5)), inner = 3.5 - Math.abs(file - 3.5)
      const place = [0,
        row * row * (isLate ? 3 : 1) + (row > 1 ? inner * row * 2 : 0) - (row === 1 && inner > 2 ? 18 : 0),
        middle * 16 - 30 - (row ? 0 : 8), middle * 7 - (row ? 0 : 14), (row === 6 ? 22 : 0) + inner * 3, middle * 3 - (row > 1 && !isLate ? 6 : 0),
        isLate ? middle * 14 : (row ? -30 * row : 0) + (file > 5 || file < 3 && file ? 26 : file === 4 || !file || file === 7 ? 4 : -6)][kind]
      return Math.round(PRICE[kind] + place) * Math.sign(piece)
    }))
    score = 0
    for (let at = 0; at < 120; at++) if (!(at & 0x88)) score += value(board[at], at)
  }
  /**
   * Finds a move and returns { from, to, into }. `level` is 0 to 2, `time` the milliseconds it may take at most, and
   * `seen` has the positions that were there before.
   */
  function think(position, level, time, seen = []) {
    load(position)
    price()
    const isLate = worth[KING + 6][4 * 17] > 0 // the king may go to the middle
    const end = performance.now() + time, liked = new Int32Array(1 << 14), best = [], captures = [2, 4, 10][level]
    let nodes = 0, stop = false
    const order = (list, first) => {
      const weigh = move => {
        const taken = Math.abs(board[move >> 7 & 127])
        return move === first ? 1e9 : taken || move >> 14 ? 1e8 + PRICE[taken] * 10 + (move >> 14) * 900 - Math.abs(board[move & 127]) : liked[move & 16383]
      }
      return list.map(move => [weigh(move), move]).sort((a, b) => b[0] - a[0])
    }
    /** Only captures, until it is quiet, so that no exchange is seen by half. */
    function quiet(low, high, left) {
      const now = score * side
      if (now >= high || !left) return now
      if (now > low) low = now
      for (const [, move] of order(moves(true))) {
        make(move)
        const found = isSafe() ? -quiet(-high, -low, left - 1) : -Infinity
        unmake()
        if (found >= high) return found
        if (found > low) low = found
      }
      return low
    }
    function search(depth, low, high, ply) {
      if (!(++nodes & 1023) && performance.now() > end) stop = true
      if (stop || half >= 100) return 0
      const check = inCheck()
      if (check && ply < 20) depth++
      if (depth <= 0) return quiet(low, high, captures)
      if (depth > 2 && !check && !isLate && score * side > high) { // so good that it would do even without a move
        const was = passing
        side = -side; passing = -1
        const found = -search(depth - 3, -high, 1 - high, ply + 1)
        side = -side; passing = was
        if (found >= high) return high
      }
      let any = false, chosen = 0
      for (const [, move] of order(moves(), best[ply])) {
        make(move)
        if (!isSafe()) { unmake(); continue }
        const found = -search(depth - 1, -high, -low, ply + 1)
        unmake()
        any = true
        if (stop) return 0
        if (found <= low) continue
        low = found
        chosen = move
        if (low < high) continue
        if (!board[move >> 7 & 127]) liked[move & 16383] += depth * depth
        break
      }
      if (!any) return check ? ply - MATE : 0
      if (chosen) best[ply] = chosen
      return low
    }
    const known = new Set(seen), noise = [140, 30, 0][level]
    let list = legal().map(move => ({ move, found: 0, place: Math.random() })).sort((a, b) => a.place - b.place), chosen = list[0]
    if (!chosen) return
    for (let depth = [1, 2, 1][level]; depth <= [1, 2, 24][level] && !stop && list.length > 1; depth++) {
      let low = -Infinity
      for (const entry of list) {
        make(entry.move)
        const again = known.has(key())
        const found = again ? 0 : -search(depth - 1, -Infinity, noise ? Infinity : -low, 1)
        unmake()
        if (stop) break // what is known from this depth still counts: the best one from before came first
        entry.found = found + noise * (Math.random() * 2 - 1)
        if (entry.found > low) {
          low = entry.found
          chosen = entry
        }
      }
      list = [chosen, ...list.filter(entry => entry !== chosen)]
      if (Math.abs(low) > MATE - 100) break
    }
    const { move } = chosen
    return { from: outside(move & 127), to: outside(move >> 7 & 127), into: move >> 14 ? NAMES[move >> 14] : undefined }
  }
  return { load, dump, moves, make, unmake, isSafe, legal, inCheck, key, perft, think, outside }
}

const CHESS_START = `RNBQKBNRPPPPPPPP${'.'.repeat(32)}pppppppprnbqkbnr`
/** Each clock for a new match: seconds at first, and how many come back with each move. The last one is the own one. */
const CHESS_CLOCKS = [['None'], ['Bullet 1+0', 60, 0], ['Blitz 3+2', 180, 2], ['Blitz 5+0', 300, 0], ['Rapid 10+0', 600, 0], ['Rapid 15+10', 900, 10], ['Classical 30+0', 1800, 0], ['My own']]
const chessSquare = square => 'abcdefgh'[square & 7] + ((square >> 3) + 1)
const readSquare = text => text.charCodeAt(0) - 97 + 8 * (text[1] - 1)
let chessBoard // the engine that the rules use, made with the first match
const chessAt = position => {
  chessBoard ??= chessEngine()
  chessBoard.load(position)
  return chessBoard
}

/** The moves of whoever has to move, as { from, to, into } with the into of a promotion. */
function chessMoves(state) {
  const engine = chessAt(state)
  return engine.legal().map(move => ({ move, from: engine.outside(move & 127), to: engine.outside(move >> 7 & 127), into: move >> 14 ? '.pnbrq'[move >> 14] : undefined }))
}
/** Whether this side could still win with what it has, if the other one helps. */
function canWin(board, side) {
  const mine = [...board].map(letter => side ? letter : letter.toLowerCase() === letter ? letter.toUpperCase() : letter.toLowerCase()) // mine in small letters
  const all = mine.map((letter, square) => [letter, (square >> 3) + square & 1]).filter(([letter]) => letter !== '.' && letter.toLowerCase() !== 'k')
  const own = all.filter(([letter]) => letter >= 'a'), others = all.filter(([letter]) => letter < 'a')
  if (own.some(([letter]) => 'pqr'.includes(letter))) return true
  const knights = own.filter(([letter]) => letter === 'n').length, colors = new Set(own.filter(([letter]) => letter === 'b').map(([, color]) => color))
  if (!own.length) return false
  if (knights > 1 || knights && colors.size || colors.size > 1) return true
  // One knight, or bishops on one color, need something of the other side in the way of its king.
  return knights ? others.some(([letter]) => letter !== 'Q') : others.some(([letter, color]) => 'PN'.includes(letter) || letter === 'B' && !colors.has(color))
}
/** The short name of a move, like Nbd7 or exd8=Q. Without + and #. */
function chessName({ from, to, into }, all, board) {
  const kind = board[from].toLowerCase(), takes = board[to] !== '.' || kind === 'p' && (from & 7) !== (to & 7)
  if (kind === 'k' && Math.abs(from - to) === 2) return to > from ? 'O-O' : 'O-O-O'
  if (kind === 'p') return (takes ? chessSquare(from)[0] + 'x' : '') + chessSquare(to) + (into ? '=' + into.toUpperCase() : '')
  const others = all.filter(other => other.to === to && other.from !== from && board[other.from] === board[from]).map(other => other.from)
  const file = others.length && (others.every(other => (other & 7) !== (from & 7)) || others.some(other => other >> 3 === from >> 3)), row = others.some(other => (other & 7) === (from & 7))
  return kind.toUpperCase() + (file ? chessSquare(from)[0] : '') + (row ? chessSquare(from)[1] : '') + (takes ? 'x' : '') + chessSquare(to)
}
const DREW = { same: 'Same position three times', calm: '50 moves without a capture or a pawn move' }
/** What lets somebody claim a draw now: 'same' or 'calm'. */
const chessClaim = state => state.seen.filter(key => key === state.seen.at(-1)).length >= 3 ? 'same' : state.half >= 100 ? 'calm' : undefined

/** The state after a move that the rules allow. */
function playChess(state, all, chosen) {
  const { from, to, into } = chosen, engine = chessAt(state), { board } = state
  engine.make(chosen.move)
  const after = engine.dump(), check = engine.inCheck(), stuck = !engine.legal().length
  const passed = board[from].toLowerCase() === 'p' && (from & 7) !== (to & 7) && board[to] === '.'
  const mover = state.side ? 1 - state.white : state.white, taken = passed ? board[to + (state.side ? 8 : -8)] : board[to], key = engine.key()
  const next = {
    ...state, ...after, check, offer: state.offer === mover ? mover : undefined, // the own move leaves an offer there, the answer with a move refuses it
    moves: [...state.moves, chessSquare(from) + chessSquare(to) + (into ?? '')], names: [...state.names, chessName(chosen, all, board) + (check ? stuck ? '#' : '+' : '')],
    taken: taken === '.' ? state.taken : state.taken + taken,
    seen: after.half ? [...state.seen, key] : [key], // nothing from before a capture or a pawn move can come again
  }
  const end = (winner, why) => ({ ...next, offer: undefined, end: { winner, why } })
  if (stuck) return check ? end(mover, 'Checkmate') : end(null, 'Stalemate: no move is left, and the king is safe')
  if (!canWin(after.board, 0) && !canWin(after.board, 1)) return end(null, 'Too few pieces left to win')
  if (after.half >= 150) return end(null, '75 moves without a capture or a pawn move')
  if (next.seen.filter(other => other === key).length >= 5) return end(null, 'Same position five times')
  return next
}
/** On the free board everything goes. */
function playFree(state, move) {
  const isSquare = square => Number.isInteger(square) && square >= 0 && square < 64, board = [...state.board]
  if (move.type === 'board') return { ...state, board: move.empty ? '.'.repeat(64) : CHESS_START }
  if (move.type === 'put') {
    if (!isSquare(move.at) || typeof move.piece !== 'string' || !/^[.pnbrqkPNBRQK]$/.test(move.piece) || board[move.at] === move.piece) return
    board[move.at] = move.piece
  } else if (move.type === 'move') {
    if (!isSquare(move.from) || !isSquare(move.to) || move.from === move.to || board[move.from] === '.') return
    board[move.to] = board[move.from]
    board[move.from] = '.'
  } else return
  return { ...state, board: board.join('') }
}

const chessSeat = state => state.side ? 1 - state.white : state.white // whose turn it is
const isFreeChess = options => options.rules === 1
const CHESS_RULES = {
  start({ mode, options, random }) {
    if (isFreeChess(options)) return { free: true, board: CHESS_START }
    const choice = mode === 'solo' ? options.side : 1 // otherwise games.js asks who begins, and that is seat 0
    const state = { board: CHESS_START, side: 0, castle: 'KQkq', passing: -1, half: 0, white: choice === 1 ? 0 : choice === 2 ? 1 : random() < .5 ? 0 : 1, moves: [], names: [], taken: '', check: false }
    if (mode === 'solo') state.alone = true // seat 1 is the computer
    return { ...state, seen: [chessAt(state).key()] }
  },
  move(state, move, seat, match) {
    if (!move || state.end) return
    if (state.free) return playFree(state, move)
    if (state.alone) seat = move.by === 'computer' ? 1 : move.type === 'time' ? chessSeat(state) : 0
    const end = (winner, why) => ({ ...state, offer: undefined, end: { winner, why } }), other = 1 - seat
    if (move.type === 'move') {
      if (seat !== chessSeat(state)) return
      const all = chessMoves(state), chosen = all.find(({ from, to, into }) => from === move.from && to === move.to && into === (into ? move.into : undefined))
      return chosen && playChess(state, all, chosen)
    }
    if (move.type === 'time') return canWin(state.board, other === state.white ? 0 : 1) ? end(other, 'Time ran out') : end(null, 'Time ran out, but there are too few pieces left to win')
    if (move.type === 'claim') return chessClaim(state) && end(null, DREW[chessClaim(state)])
    if (state.alone) return // the computer plays on
    if (move.type === 'agree') return match.mode === 'local' ? end(null, 'Draw agreed') : undefined
    if (move.type === 'offer') return state.offer !== undefined || state.asked?.[seat] === state.moves.length ? undefined : { ...state, offer: seat, asked: Object.assign([...state.asked ?? [-1, -1]], { [seat]: state.moves.length }) }
    if (move.type === 'accept') return state.offer === other ? end(null, 'Draw agreed') : undefined
    if (move.type === 'refuse') return state.offer === other ? { ...state, offer: undefined } : undefined
  },
  turn: state => state.free || state.end ? undefined : chessSeat(state),
  over: ({ end, alone }) => end && (alone ? { ...end, winner: end.winner === null ? null : end.winner === 0 } : end),
}

// ---------- how it looks ----------

const CHESS_BOARDS = [ // the light squares, the dark ones, and the mark of the last move
  ['Wood', '#e6c594', '#8f5a34', '#f2b13c'], ['Highlight color', 'color-mix(in oklab, var(--accent) 16%, #f4f1ea)', 'color-mix(in oklab, var(--accent) 62%, #5c5f66)', 'color-mix(in oklab, var(--accent) 50%, #ffe08a)'],
  ['Green', '#ebecd0', '#739552', '#f5e04d'], ['Blue', '#dee5ec', '#7395b5', '#57c3e0'], ['Gray', '#d9d9d9', '#8b8d91', '#e0b84c'], ['Rose', '#f4dfe2', '#bd7286', '#ffb84d'],
  ['Night', '#69728a', '#343b4f', '#8b7bea'], ['Paper', '#fbf8f0', '#d3cbb8', '#9fc9a0'],
]
/** Each set: the pieces, whether they stand on round discs, and lines of gold on top of them. */
const CHESS_SETS = [
  ['Classic', PIECES],
  ['Modern', {
    pawn: 'M12 5.200a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800zM10.300 12.800h3.400l1.900 4.700H8.400zM7 18.500h10V21H7z',
    rook: 'M6.500 4h3v2h1.400V4h2.200v2h1.400V4h3v5h-11zM8.300 10h7.400l.8 7.500H7.500zM6 18.500h12V21H6z',
    knight: 'M12.600 3l1.100 2.300c3.100 1.400 4.500 4.300 4.300 8.100l-.5 4.100H8.200c0-3.200 1.500-4.700 3.500-6.700l-4.300 1.800-1.700-2.500 5.400-4.800zM6.500 18.500h12V21h-12z',
    bishop: 'M12 2.500c3.200 2.700 4.800 5.300 4.800 7.800 0 1.500-.5 2.700-1.300 3.700l-3.300-5-1.500 1 3.200 4.900c-.6.300-1.200.4-1.900.400-2.900 0-4.800-2-4.800-5 0-2.500 1.600-5.100 4.800-7.800zM9.300 16h5.400l.6 1.500H8.700zM6.500 18.500h11V21h-11z',
    queen: 'M3.800 7.300L8 10.700l1.800-6.200L12 10l2.200-5.500 1.800 6.200 4.200-3.400-2.600 10.200H6.400zM6 18.500h12V21H6z',
    king: 'M10.900 2h2.200v1.900H15v2.100h-1.900v2h-2.200V6H9V3.900h1.900zM5.600 9h12.800l-1.600 8.500H7.200zM6 18.500h12V21H6z',
  }],
  ['Discs', PIECES, { disc: true }],
  ['Royal', {
    pawn: 'M12 4.200a2.900 2.900 0 0 1 2 5l1.300.9v1.100h-1.400c.2 2.300 1.200 4 3.100 5.600H7c1.900-1.600 2.900-3.300 3.100-5.600H8.700v-1.100l1.300-.9a2.900 2.900 0 0 1 2-5zM6.700 17.600h10.600l.9 3.400H5.800z',
    rook: 'M5.800 3h2.600v1.700h2.300V3h2.600v1.700h2.300V3h2.600v3.700L16.600 8.300v1.200c0 3 .5 5.200 1.700 7.300H5.700c1.200-2.100 1.700-4.300 1.700-7.300V8.300L5.800 6.700zM5.200 17.600h13.600l.9 3.400H4.300z',
    knight: 'M11.500 1.800l1.700 2.100c4 1 6.100 4.300 6 8.700 0 1.600-.3 3-.8 4.200H7.300c.1-3.200 1.700-4.800 3.700-6.300.8-.6 1.200-1.200 1.200-2-1.200.9-2.600 1.400-4.100 1.500l-1.500 1.600-2.200-1.100.1-2.300 3.800-3.500-.1-2 2.100.8zM6 17.600h13l.9 3.400H5.100z',
    bishop: 'M12 1.300a1.500 1.500 0 0 1 1 2.600c2.600 1.600 4.100 3.700 4.100 5.900 0 1.500-.8 2.700-2 3.500l.3.900c.3 1 .9 1.800 1.700 2.600H6.900c.8-.8 1.400-1.600 1.700-2.600l.3-.9c-1.200-.8-2-2-2-3.500 0-2.200 1.500-4.300 4.100-5.900a1.500 1.500 0 0 1 1-2.600zM6.200 17.600h11.600l.9 3.400H5.300z',
    queen: 'M12 1.800a1.400 1.400 0 0 1 .8 2.500l1.900 4.300 2.300-3.600a1.300 1.300 0 1 1 1.400.6l-.2 4 2.100-1.300a1.200 1.200 0 1 1 .8.900L17.700 16.800H6.300L2.900 9.200a1.200 1.200 0 1 1 .8-.9l2.100 1.300-.2-4A1.300 1.300 0 1 1 7 5l2.300 3.600 1.900-4.300a1.400 1.400 0 0 1 .8-2.500zM5.700 17.600h12.600l.9 3.400H4.800z',
    king: 'M10.900.8h2.200v1.700h1.800v2h-1.800v1.700c.5.300.9.700 1.200 1.300 1.100-.8 2.300-1.100 3.500-.8 2 .4 3.200 2 3.200 4 0 2.300-1.500 3.900-3 6.100H6c-1.500-2.200-3-3.800-3-6.100 0-2 1.200-3.600 3.200-4 1.200-.3 2.400 0 3.500.8.3-.6.700-1 1.200-1.300V4.500H9.100v-2h1.800zM5.700 17.600h12.600l.9 3.400H4.800z',
  }, { gold: {
    pawn: 'M9.300 10.600h5.400M7 19.300h10', rook: 'M7.600 8.300h8.800M5.500 19.300h13M10.300 12.500h3.400', knight: 'M15.300 6.600c1.600 1.300 2.300 3.300 2.100 6M6.300 19.300h12.300M9.300 5.900h.02',
    bishop: 'M12 6.300v4.800M9.900 8.300h4.200M8.800 14.200h6.400M6.500 19.300h11', queen: 'M6.700 14.700c3.500-1 7.100-1 10.600 0M6 19.300h12M12 11.200h.02M8.700 11.700h.02M15.300 11.700h.02', king: 'M6.300 14.600c3.800-1 7.600-1 11.400 0M6 19.300h12M12 8.500v4M6.200 9.800c1.100-.5 2.400.1 3.400 1.500M17.800 9.800c-1.100-.5-2.400.1-3.400 1.500',
  } }],
]
const CHESS_KINDS = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
/** A piece as an svg element. */
function chessPiece(letter, set) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), kind = CHESS_KINDS[letter.toLowerCase()], [, paths, { disc, gold } = {}] = CHESS_SETS[set] ?? CHESS_SETS[0]
  const add = (name, attributes) => {
    const element = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', name))
    for (const key in attributes) element.setAttribute(key, attributes[key])
  }
  svg.setAttribute('viewBox', set === 1 ? '1.400 1.800 21.200 21.200' : '0 0 24 24')
  svg.setAttribute('class', `cg-piece ${letter < 'a' ? 'white' : 'black'}${disc ? ' disc' : ''}${gold ? ' gold' : ''}`)
  svg.setAttribute('aria-hidden', 'true')
  if (disc) {
    add('circle', { cx: 12, cy: 12, r: 10.5 })
    add('circle', { cx: 12, cy: 12, r: 8.9, class: 'rim' })
  }
  add('path', { d: paths[kind], ...disc ? { transform: 'translate(4.800 4.500) scale(.6)' } : {} })
  if (gold) add('path', { d: gold[kind], class: 'trim' })
  return svg
}

MORE.icons.chess = [PIECES.knight, true]
MORE.icons.chessDraw = 'M4 9h16M4 15h16'
MORE.icons.chessClaim = 'M6 3v18M6 4h12l-3 4 3 4H6'
MORE.icons.chessUndo = 'M9 5L4 10l5 5M4 10h10a5.500 5.500 0 0 1 0 11h-3'
MORE.icons.chessClear = 'M4 20h16M7 16l-2-2a1.500 1.500 0 0 1 0-2l7-7a1.500 1.500 0 0 1 2 0l4 4a1.500 1.500 0 0 1 0 2l-5 5z'
MORE.icons.chessEmpty = 'M4 4h16v16H4zM12 4v16M4 12h16'
MORE.icons.chessFull = 'M4 4h16v16H4zM8 9h8M8 15h8'
MORE.icons.chessNow = 'M5 5l8 7-8 7M18 5v14'

MORE.styles.push(`
  .cgame { position: absolute; inset: 0; --gold: #d9a520 } .cgame > * { position: absolute }
  .cg-board { border-radius: 5px; background: conic-gradient(var(--cg-dark) 25%, var(--cg-light) 0 50%, var(--cg-dark) 0 75%, var(--cg-light) 0) 0 0 / 25% 25%; box-shadow: 0 0 0 1px #0004, 0 3px 12px #0003; touch-action: none; user-select: none }
  .cg-board > * { position: absolute; left: 0; top: 0 } .cg-board > :is(svg.cg-lines, .cg-squares) { width: 100%; height: 100% } .cg-lines { z-index: 4; pointer-events: none; overflow: visible }
  .cg-squares { display: grid; grid-template: repeat(8, 1fr) / repeat(8, 1fr) }
  .cg-squares button { min-width: 0; height: auto; border-radius: 0; cursor: default; transition: none; position: relative; background: none; box-shadow: none; outline-offset: -3px; place-self: stretch } .cg-squares button:focus-visible { outline: 3px solid #fff; box-shadow: inset 0 0 0 4px #000a }
  .cg-squares .last { background: color-mix(in srgb, var(--cg-mark) 50%, transparent) } .cg-squares .picked { background: color-mix(in srgb, var(--cg-mark) 78%, transparent) }
  .cg-squares .check { background: radial-gradient(#ff3b30f2 20%, #ff3b3099 52%, transparent 76%) } .cg-squares .own { cursor: grab } .cg-squares :is(.goal, .prey) { cursor: pointer }
  .cg-squares .goal::after { content: ""; position: absolute; inset: 35%; border-radius: 50%; background: #0000003d } .cg-squares .prey::after { content: ""; position: absolute; inset: 3%; border-radius: 50%; border: clamp(2px, .6vmin, 7px) solid #00000042 }
  .cg-squares .over { box-shadow: inset 0 0 0 3px #ffffffc0 } .cg-board.dragging, .cg-board.dragging * { cursor: grabbing !important }
  .cg-squares i { position: absolute; font: 600 max(8px, calc(var(--cg-size) / 42)) / 1 "Segoe UI", sans-serif; color: var(--cg-dark); opacity: .9 } .cg-squares .dark i { color: var(--cg-light) } .cg-squares i.rank { left: 2px; top: 2px } .cg-squares i.file { right: 2px; bottom: 1px }
  .cg-board .cg-piece { z-index: 1 } .cg-piece { width: 12.5%; height: 12.5%; padding: .5%; pointer-events: none; transition: transform .17s ease-out; stroke-linejoin: round } .cg-board.still .cg-piece, .cg-piece.held { transition: none } .cg-board .cg-piece.held { z-index: 3 !important; filter: drop-shadow(0 5px 4px #0005) }
  .cg-piece path { paint-order: stroke; stroke-width: 1.3 } .cg-piece.white path { fill: #fffaf0; stroke: #24180f } .cg-piece.black path { fill: #2b211b; stroke: #fff1da }
  .cg-piece.white circle { fill: #fbf5e8; stroke: #3a2a1c; stroke-width: .8 } .cg-piece.black circle { fill: #2c2724; stroke: #0d0a08; stroke-width: .8 } .cg-piece .rim { stroke-opacity: .28; stroke-width: .6 } .cg-piece.black .rim { stroke: #fff }
  .cg-piece.disc.white path { fill: #4a3526; stroke: none } .cg-piece.disc.black path { fill: #f4e9d6; stroke: none }
  .cg-piece.gold.white path { fill: #fffdf7; stroke: #4f3608 } .cg-piece.gold.black path { fill: #1f2a4d; stroke: #f0cd72 } .cg-piece.gold path.trim { fill: none !important; stroke: var(--gold) !important; stroke-width: 1.1; stroke-linecap: round }
  .cg-board .gone { opacity: 0; transition: opacity .17s } .cg-board.past { filter: saturate(.55) }
  .cg-pick { z-index: 5; width: 12.5%; display: grid; background: #fffdf8; border-radius: 6px; box-shadow: 0 4px 18px #0007; overflow: hidden } .cg-pick button { min-width: 0; height: auto; aspect-ratio: 1; border-radius: 0; background: none; box-shadow: none; outline-offset: -3px } .cg-pick button:hover { background: #f2b13c80 } .cg-pick .cg-piece { width: 92%; height: 92% }
  .cg-bar { display: flex; align-items: center; height: 18px; gap: 1px; font-size: 12px; font-weight: 600; opacity: .9; overflow: hidden } .cg-bar .cg-piece { flex: none; width: 16px; height: 16px; padding: 0 } .cg-bar .cg-piece.same { margin-left: -7px } .cg-bar b { margin-left: 5px; opacity: .7 }
  .cg-moves { display: flex; align-items: center; gap: 1px; overflow: auto hidden; scrollbar-width: none; font-size: 13px; font-variant-numeric: tabular-nums } .cg-moves span { flex: none; opacity: .5; padding: 0 2px 0 7px } .cg-moves button { flex: none; min-width: 0; height: 24px; padding: 0 5px; border-radius: 6px; font-weight: 500; background: none; box-shadow: none; outline-offset: -2px } .cg-moves button:hover { background: var(--tint) } .cg-moves [aria-current] { background: var(--tint); color: var(--accent) }
  .cg-moves.tall { display: grid; grid-template-columns: auto 1fr 1fr; align-content: start; overflow: hidden auto; scrollbar-width: thin; padding: 6px; border-radius: 12px; background: var(--tint) } .cg-moves.tall button { justify-content: start; height: 27px; padding: 0 9px } .cg-moves.tall span { line-height: 27px; text-align: right; padding-right: 7px } .cg-moves p { grid-column: 1 / -1; margin: auto; padding: 8px; opacity: .6; text-align: center }
  .cg-stock { display: grid; gap: 2px; place-content: center; border-radius: 8px; color: #24180f; background: var(--cg-light) } .cg-stock button { position: relative; min-width: 0; height: auto; width: var(--one); aspect-ratio: 1; border-radius: 8px; background: none; box-shadow: none; outline-offset: -2px; touch-action: none } .cg-stock button:hover { background: var(--tint) } .cg-stock [aria-pressed=true] { background: var(--tint); box-shadow: inset 0 0 0 2px var(--accent) } .cg-stock.seven :nth-child(n + 7) { order: 2 } .cg-stock.seven :last-child { order: 1 } .cg-stock .cg-piece { width: 90%; height: 90%; padding: 0 }
  .cg-keys { display: flex; flex-wrap: wrap; gap: 2px } .cg-keys button { min-width: 28px; width: 28px; height: 28px } .cg-keys svg { width: 18px; height: 18px }
  .cg-sample { --gold: #d9a520; display: grid; grid-template-columns: repeat(3, 1fr); place-items: center; background: conic-gradient(#8f5a34 25%, #e6c594 0 50%, #8f5a34 0 75%, #e6c594 0) 0 0 / 66.67% 100% } .cg-sample .cg-piece { width: 92%; height: auto; padding: 0 }
  .cg-floating { position: fixed !important; z-index: 9; margin: 0; filter: drop-shadow(0 5px 4px #0005); pointer-events: none } .cg-heard { width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
  @media (hover: none) { .cg-squares .own { cursor: default } }
`)

// ---------- the game for games.js ----------

MORE.hints.trayChessGoals = 'Dots on the squares that the picked piece can reach'
MORE.hints.trayChessQueen = 'A pawn that reaches the other side becomes a queen, without asking'
MORE.games.chess = {
  label: 'Chess', icon: 'chess', words: 'With a friend, or against the computer', order: 10, small: true, flips: 'always',
  modes: ['solo', 'local', 'room'],
  options: {
    rules: ['Board', 0, ['Standard rules', 'Free board']],
    level: ['Computer', 1, ['Easy', 'Medium', 'Hard']],
    side: ['You play', 0, ['By lot', 'White', 'Black']],
    clock: ['Clock', 0, CHESS_CLOCKS.map(([name]) => name)],
    minutes: ['Minutes each', 20, 1, 180],
    extra: ['Seconds back for each move', 0, 0, 60],
  },
  needs(name, { rules, clock }, mode) {
    if (rules === 1) return name === 'rules'
    return { level: mode === 'solo', side: mode === 'solo', minutes: clock === 7, extra: clock === 7 }[name] ?? true
  },
  clock({ rules, clock, minutes, extra }, mode) {
    if (rules === 1 || !clock) return
    const [, start, add] = clock === 7 ? [, minutes * 60, extra] : CHESS_CLOCKS[clock]
    return { start, add: mode === 'solo' ? add / 2 : add } // alone, the moves of the computer count as made by the same seat
  },
  kind: ({ rules, level, clock, minutes, extra }, mode) => rules === 1 ? 'Free board' : [...mode === 'solo' ? [['Easy', 'Medium', 'Hard'][level]] : [], ...clock ? [clock === 7 ? `${minutes}+${extra}` : CHESS_CLOCKS[clock][0]] : []].join(', '),
  settings: {
    trayChessBoard: ['Board', 0, CHESS_BOARDS.map(([name]) => name)], trayChessSet: ['Pieces', 0, CHESS_SETS.map(([name]) => name)],
    trayChessGoals: ['Show where a piece can go', 1], trayChessNames: ['Letters and numbers at the edge', 1], trayChessQueen: ['Always take a queen', 0],
  },
  locked: { trayChessSet: { 3: 'chess.set.royal' } },
  sample() {
    const box = document.createElement('div')
    box.className = 'cg-sample'
    box.append(...['K', 'q', 'N'].map(letter => chessPiece(letter, 3)))
    return box
  },
  rules: [
    'Click a piece and then a square, or drag it there. Dots show where it can go.',
    'A game is also a draw when nobody can win with the pieces left, or when a player claims it: after the same position three times, or after 50 moves without a capture or a pawn move.',
    'Drag with the right mouse button to draw an arrow, right-click to mark a square. Shift, Ctrl and Alt give other colors. Only you see them.',
    'The free board has no rules: move, add and take away whatever you like.',
  ],
  ...CHESS_RULES,
  isState(state, { options }) {
    const isList = (list, form) => Array.isArray(list) && list.length < 2000 && list.every(text => typeof text === 'string' && form.test(text)), isSeat = seat => seat === 0 || seat === 1
    if (!/^[.pnbrqkPNBRQK]{64}$/.test(state.board) || Boolean(state.free) !== isFreeChess(options)) return false
    if (state.free) return true
    return state.board.split('k').length === 2 && state.board.split('K').length === 2 && isSeat(state.side) && isSeat(state.white) && /^K?Q?k?q?$/.test(state.castle) && Number.isInteger(state.passing) && state.passing >= -1 && state.passing < 64 &&
      Number.isInteger(state.half) && state.half >= 0 && isList(state.moves, /^([a-h][1-8]){2}[nbrq]?$/) && isList(state.names, /^[\w=+#-]{2,9}$/) && state.names.length === state.moves.length && isList(state.seen, /^[\w/ ]{5,90}$/) && state.seen.length > 0 &&
      typeof state.taken === 'string' && /^[pnbrqPNBRQ]{0,32}$/.test(state.taken) && (state.offer === undefined || isSeat(state.offer)) && (!state.end || typeof state.end.why === 'string')
  },
  /** When the friend is gone: on against the computer. */
  alone: (state, seat) => state.free ? state : { ...state, alone: true, white: state.white === seat ? 0 : 1, offer: undefined, asked: undefined },
  count(app, state, { winner, why }, mySeat, { mode, options }) {
    if (state.free) return
    const hasWon = mode === 'solo' ? winner === true : mode === 'room' && winner === mySeat
    if (hasWon && why === 'Checkmate') app.count('game.chess.mate')
    if (hasWon && mode === 'solo') app.count(`game.chess.computer.${['easy', 'medium', 'hard'][options.level]}`)
    if (mode !== 'local' && state.names.some((name, i) => name.includes('=N') && i % 2 === (state.white === mySeat ? 0 : 1))) app.count('game.chess.knight')
  },
  open: openChess,
}

// ---------- the board ----------

const ARROW_COLORS = ['#ef8a17', '#3f9b3f', '#2f83d1', '#d8402f'] // plain, and with Shift, Ctrl and Alt
function openChess(view) {
  const { app, match, box } = view, { make } = app, isFree = isFreeChess(match.options), isAlone = match.mode === 'solo' && !isFree
  const root = make('div', '', 'cgame'), board = make('div', '', 'cg-board'), squares = make('div', '', 'cg-squares'), bars = [make('div', '', 'cg-bar'), make('div', '', 'cg-bar')]
  const keys = make('div', '', 'cg-keys'), list = make('div', '', 'cg-moves'), heard = make('div', '', 'cg-heard'), stock = make('div', '', 'cg-stock')
  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const WHO = ['White', 'Black']
  let state, goals = [], picked, held, draft, picker, past, worker, lastMove, kept = ''
  let shown = '.'.repeat(64), look, turned, pieces = [] // what is on the board now: the letters, the set, whether black is below, and the elements by square
  let place, brush // where the keyboard is, and the piece that a click puts on the free board ('.' takes away)

  // ----- what may be done -----

  const bottomIsBlack = () => Number(view.isFlipped()) !== (state?.white ?? 0) // below is the side of seat 0, or of seat 1 if it is flipped
  const isMyTurn = () => isFree || !state.end && !(isAlone && chessSeat(state)) && (match.mode === 'local' || chessSeat(state) === (isAlone ? 0 : view.mine()))
  const mayMove = () => view.canMove() && past === undefined && isMyTurn()
  const isOwn = square => shown[square] !== '.' && mayMove() && (isFree || (shown[square] < 'a') === (state.side === 0))
  const goalsOf = from => isFree ? [] : (goals.for === state ? goals : goals = Object.assign(chessMoves(state), { for: state })).filter(move => move.from === from)

  // ----- drawing -----

  const at = square => [turned ? 7 - (square & 7) : square & 7, turned ? square >> 3 : 7 - (square >> 3)]
  const put = (piece, square) => {
    const [x, y] = at(square)
    piece.style.transform = `translate(${x * 100}%, ${y * 100}%)`
  }
  /** Brings the board to these 64 letters. What has gone from one square to another slides there. */
  function arrange(letters) {
    const set = view.option('trayChessSet'), black = bottomIsBlack()
    if (set !== look || black !== turned) { // everything anew
      for (const piece of pieces) piece?.remove()
      pieces = []
      shown = '.'.repeat(64)
      look = set
      if (black !== turned) {
        turned = black
        nameSquares()
      }
    }
    const left = new Map(), empty = []
    for (let square = 0; square < 64; square++) {
      if (shown[square] === letters[square]) continue
      if (shown[square] !== '.') left.set(shown[square], [...left.get(shown[square]) ?? [], square])
      if (letters[square] !== '.') empty.push(square)
    }
    const next = [...pieces], moved = new Set()
    for (const square of empty) {
      const from = left.get(letters[square])?.shift()
      if (from === undefined) continue
      next[square] = pieces[from]
      moved.add(from)
      put(next[square], square)
      next[square].style.zIndex = 2 // above the others while it goes
    }
    for (let square = 0; square < 64; square++) {
      if (shown[square] === letters[square]) continue
      if (shown[square] !== '.' && !moved.has(square)) {
        const gone = pieces[square]
        gone.classList.add('gone')
        setTimeout(() => gone.remove(), 180)
      }
      if (letters[square] === '.') next[square] = undefined
      else if (!empty.includes(square) || next[square] === pieces[square] || !next[square]) {
        next[square] = chessPiece(letters[square], look)
        put(next[square], square)
        board.append(next[square])
      }
    }
    pieces = next
    shown = letters
  }
  function nameSquares() {
    for (const button of squares.children) button.replaceChildren()
    const names = view.option('trayChessNames')
    ;[...squares.children].forEach((button, i) => {
      const square = squareAt(i & 7, i >> 3)
      button.className = (square >> 3) + square & 1 ? '' : 'dark'
      if (names && !(i & 7)) button.append(make('i', String((square >> 3) + 1), 'rank'))
      if (names && i >> 3 === 7) button.append(make('i', 'abcdefgh'[square & 7], 'file'))
    })
  }
  const squareAt = (x, y) => (turned ? y : 7 - y) * 8 + (turned ? 7 - x : x)
  const buttonOf = square => { const [x, y] = at(square); return squares.children[y * 8 + x] }
  const nameOf = letter => letter === '.' ? 'empty' : `${WHO[letter < 'a' ? 0 : 1].toLowerCase()} ${CHESS_KINDS[letter.toLowerCase()]}`
  function mark() {
    const possible = new Map(picked === undefined ? [] : goalsOf(picked).map(goal => [goal.to, goal])), hints = view.option('trayChessGoals'), now = past === undefined ? state.moves?.at(-1) ?? lastMove : past ? state.moves[past - 1] : undefined
    const from = now && readSquare(now), to = now && readSquare(now.slice(2)), king = state.check && past === undefined ? shown.indexOf(state.side ? 'k' : 'K') : -1
    for (let square = 0; square < 64; square++) {
      const button = buttonOf(square), { classList } = button, goal = possible.get(square), isPrey = goal && (shown[square] !== '.' || shown[picked].toLowerCase() === 'p' && (square & 7) !== (picked & 7))
      classList.toggle('last', square === from || square === to)
      classList.toggle('picked', square === picked)
      classList.toggle('check', square === king)
      classList.toggle('goal', Boolean(hints && goal && !isPrey))
      classList.toggle('prey', Boolean(hints && isPrey))
      classList.toggle('own', isOwn(square))
      button.ariaLabel = `${chessSquare(square)}, ${nameOf(shown[square])}${goal ? isPrey ? ', can be taken' : ', can go here' : ''}`
      button.ariaPressed = square === picked ? 'true' : null
      button.tabIndex = square === (place ?? (turned ? 60 : 4)) ? 0 : -1
    }
    board.classList.toggle('past', past !== undefined)
  }
  function drawBars() {
    const count = letter => shown.split(letter).length - 1, PRICES = { q: 9, r: 5, b: 3, n: 3, p: 1 }
    const ahead = Object.entries(PRICES).reduce((sum, [kind, price]) => sum + price * (count(kind.toUpperCase()) - count(kind)), 0)
    bars.forEach((bar, i) => { // 0 is above the board
      const isBlack = (i === 0) !== turned, taken = isFree || past !== undefined ? [] : [...state.taken].filter(letter => letter < 'a' === isBlack)
      const sorted = taken.sort((a, b) => 'qrbnp'.indexOf(a.toLowerCase()) - 'qrbnp'.indexOf(b.toLowerCase()))
      bar.replaceChildren(...sorted.map((letter, n) => {
        const piece = chessPiece(letter, look === 2 ? 0 : look)
        if (letter === sorted[n - 1]) piece.classList.add('same')
        return piece
      }))
      const more = isBlack ? -ahead : ahead
      if (more > 0 && taken.length) bar.append(make('b', `+${more}`))
      bar.title = bar.ariaLabel = taken.length ? `Taken by ${WHO[isBlack ? 1 : 0].toLowerCase()}: ${sorted.map(letter => CHESS_KINDS[letter.toLowerCase()]).join(', ')}` : ''
    })
  }
  function drawList() {
    if (isFree || !state) return
    const names = state.names, now = past ?? names.length, text = names.join(' ')
    if (text !== kept || !list.hasChildNodes()) {
      kept = text
      list.replaceChildren(...names.flatMap((name, i) => {
        const button = app.textButton(name, () => lookBack(i + 1))
        button.title = `Show the board after ${Math.floor(i / 2) + 1}${i % 2 ? '\u2026' : '.'} ${name}`
        return i % 2 ? [button] : [make('span', `${i / 2 + 1}.`), button]
      }))
      if (!names.length) list.append(make('p', 'The moves are listed here'))
    }
    list.querySelectorAll('button').forEach((button, i) => { button.ariaCurrent = i + 1 === now ? 'true' : null })
    const current = list.querySelector('[aria-current]')
    if (!current) return
    if (list.classList.contains('tall')) list.scrollTop = current.offsetTop - list.clientHeight / 2
    else list.scrollLeft = current.offsetLeft - list.clientWidth / 2
  }
  /** Shows the board as it was after the first `count` moves. */
  function lookBack(count) {
    drop()
    past = count === state.moves.length ? undefined : count
    let then = { ...state, board: CHESS_START, side: 0, castle: 'KQkq', passing: -1, half: 0 }
    if (past !== undefined) {
      const engine = chessAt(then)
      for (const text of state.moves.slice(0, past)) {
        const from = readSquare(text), to = readSquare(text.slice(2))
        engine.make(engine.moves().find(move => engine.outside(move & 127) === from && engine.outside(move >> 7 & 127) === to && (move >> 14 ? '.pnbrq'[move >> 14] : undefined) === text[4]))
      }
      then = engine.dump()
    } else then = state
    arrange(then.board)
    mark()
    drawBars()
    drawList()
    refresh()
  }

  // ----- arrows and marked squares, only here -----

  const isSquare = value => Number.isInteger(value) && value >= 0 && value < 64
  const marks = () => Array.isArray(view.notes.marks) ? view.notes.marks.filter(mark => Array.isArray(mark) && isSquare(mark[0]) && isSquare(mark[1]) && ARROW_COLORS[mark[2]]) : []
  function drawLines() {
    const element = (name, attributes) => {
      const shape = lines.appendChild(document.createElementNS('http://www.w3.org/2000/svg', name))
      for (const key in attributes) shape.setAttribute(key, attributes[key])
    }
    lines.replaceChildren()
    for (const [from, to, color] of [...marks(), ...draft ? [draft] : []]) {
      const [x, y] = at(from).map(n => n + .5), [u, v] = at(to).map(n => n + .5), far = Math.hypot(u - x, v - y)
      if (!far) {
        element('circle', { cx: x, cy: y, r: .45, fill: 'none', stroke: ARROW_COLORS[color], 'stroke-width': .07, opacity: .85 })
        continue
      }
      const a = (u - x) / far, b = (v - y) / far, point = (along, across) => `${(x + a * along - b * across).toFixed(3)} ${(y + b * along + a * across).toFixed(3)}`, end = far - .1
      element('path', { d: `M${point(.34, .09)}L${point(end - .36, .09)}L${point(end - .36, .24)}L${point(end, 0)}L${point(end - .36, -.24)}L${point(end - .36, -.09)}L${point(.34, -.09)}z`, fill: ARROW_COLORS[color], opacity: .8 })
    }
  }
  /** The same mark again takes it away. */
  function addMark(mark) {
    const same = other => other[0] === mark[0] && other[1] === mark[1], old = marks(), before = old.find(same)
    view.notes.marks = [...old.filter(other => !same(other)), ...before?.[2] === mark[2] ? [] : [mark]].slice(-40)
    drawLines()
    refresh()
  }
  const clearMarks = () => {
    if (!marks().length) return
    view.notes.marks = []
    drawLines()
    refresh()
  }

  // ----- moving -----

  function drop() {
    picked = undefined
    picker?.remove()
    picker = undefined
  }
  function go(from, to, into, isDropped) {
    if (isFree) return send({ type: 'move', from, to }, isDropped)
    const found = goalsOf(from).filter(goal => goal.to === to)
    if (!found.length) return false
    if (found[0].into && !into) {
      if (!view.option('trayChessQueen')) return askPiece(from, to)
      into = 'q'
    }
    return send({ type: 'move', from, to, ...into ? { into } : {} }, isDropped)
  }
  function send(move, isDropped) {
    drop()
    board.classList.toggle('still', Boolean(isDropped))
    if (!view.move(move)) {
      mark()
      return false
    }
    if (!isFree) clearMarks()
    return true
  }
  function askPiece(from, to) {
    drop()
    picked = from
    mark()
    picker = make('div', '', 'cg-pick')
    const [x, y] = at(to), up = y > 3
    Object.assign(picker.style, { left: `${x * 12.5}%`, [up ? 'bottom' : 'top']: '0', ...up ? { top: 'auto' } : {} })
    picker.setAttribute('role', 'group')
    picker.ariaLabel = 'What the pawn becomes'
    const choices = ['q', 'r', 'b', 'n'].map(into => {
      const button = app.textButton('', () => go(from, to, into)), name = CHESS_KINDS[into]
      button.title = button.ariaLabel = name[0].toUpperCase() + name.slice(1)
      button.append(chessPiece(state.side ? into : into.toUpperCase(), look))
      return button
    })
    picker.append(...up ? choices.reverse() : choices)
    picker.onkeydown = event => {
      const i = choices.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
      if (step) choices[(i + step + 4) % 4].focus()
      if (event.key === 'Escape') {
        drop()
        mark()
        buttonOf(from).focus()
      }
      if (step || event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    board.append(picker)
    setTimeout(() => choices[0].focus()) // after the click, which moves the focus too
    return true
  }
  /** A click, or Enter, on a square. */
  function press(square) {
    if (past !== undefined) return lookBack(state.moves.length)
    if (!mayMove()) return
    if (brush && shown[square] !== brush) return send({ type: 'put', at: square, piece: brush })
    if (brush) return
    if (picked !== undefined && picked !== square && (isFree ? true : goalsOf(picked).some(goal => goal.to === square))) return go(picked, square)
    picked = picked !== square && isOwn(square) ? square : undefined
    mark()
  }
  const under = event => {
    const area = board.getBoundingClientRect(), x = Math.floor((event.clientX - area.x) / area.width * 8), y = Math.floor((event.clientY - area.y) / area.height * 8)
    return x < 0 || y < 0 || x > 7 || y > 7 ? undefined : squareAt(x, y)
  }
  const colorOf = event => event.shiftKey ? 1 : event.ctrlKey ? 2 : event.altKey ? 3 : 0
  board.onpointerdown = event => {
    const square = under(event)
    if (event.target.closest?.('.cg-pick') || square === undefined) return
    if (event.button === 2) {
      draft = [square, square, colorOf(event)]
      board.setPointerCapture(event.pointerId)
      return drawLines()
    }
    if (event.button) return
    place = square
    if (picker) {
      drop()
      return mark()
    }
    if (past !== undefined || brush || !isOwn(square) || picked !== undefined && !isFree && goalsOf(picked).some(goal => goal.to === square) || isFree && picked !== undefined && picked !== square) return press(square)
    held = { from: square, x: event.clientX, y: event.clientY, wasPicked: picked === square }
    picked = square
    board.setPointerCapture(event.pointerId)
    mark()
  }
  board.onpointermove = event => {
    if (draft) {
      const to = under(event) ?? draft[0]
      if (to !== draft[1]) {
        draft[1] = to
        drawLines()
      }
    }
    if (!held || !held.piece && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 4) return
    if (!held.piece) {
      held.piece = pieces[held.from]
      held.piece.classList.add('held')
      board.classList.add('dragging')
    }
    const area = board.getBoundingClientRect(), one = area.width / 8, over = under(event)
    held.piece.style.transform = `translate(${event.clientX - area.x - one / 2}px, ${event.clientY - area.y - one / 2}px) scale(1.12)`
    if (over === held.over) return
    if (held.over !== undefined) buttonOf(held.over).classList.remove('over')
    held.over = over
    if (over !== undefined) buttonOf(over).classList.add('over')
  }
  function letGo() {
    const was = held
    held = undefined
    if (!was?.piece) return was
    was.piece.classList.remove('held')
    board.classList.remove('dragging')
    if (was.over !== undefined) buttonOf(was.over).classList.remove('over')
    return was
  }
  board.onpointerup = event => {
    if (draft) {
      const mark = draft
      draft = undefined
      return addMark(mark)
    }
    const was = letGo(), to = under(event)
    if (!was) return
    if (!was.piece) {
      if (was.wasPicked) press(was.from) // a second click lets it go
      return
    }
    board.classList.add('still')
    const isDone = to === undefined ? isFree && send({ type: 'put', at: was.from, piece: '.' }, true) : to !== was.from && go(was.from, to, undefined, true)
    if (pieces[was.from] === was.piece) put(was.piece, was.from) // not moved, or it waits for the choice of a piece
    if (isDone) return
    board.classList.remove('still')
    if (to !== was.from) picked = undefined
    mark()
  }
  board.onpointercancel = () => {
    const was = letGo()
    draft = undefined
    if (was?.piece && pieces[was.from] === was.piece) put(was.piece, was.from)
    drawLines()
  }
  board.oncontextmenu = event => event.preventDefault()
  board.onkeydown = event => {
    if (event.target.closest('.cg-pick') || event.altKey && event.key !== 'm') return
    const now = [...squares.children].indexOf(document.activeElement)
    if (now < 0) return
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key], x = now & 7, y = now >> 3
    if (step && !event.ctrlKey) {
      const next = squareAt(Math.min(7, Math.max(0, x + step[0])), Math.min(7, Math.max(0, y + step[1])))
      place = next
      for (const button of squares.children) button.tabIndex = -1
      buttonOf(next).tabIndex = 0
      buttonOf(next).focus()
    } else if (event.key === 'Enter' || event.key === ' ') press(squareAt(x, y))
    else if (event.key.toLowerCase() === 'm' && !event.ctrlKey) addMark([squareAt(x, y), squareAt(x, y), event.shiftKey ? 1 : 0])
    else if ((event.key === 'Delete' || event.key === 'Backspace') && isFree && shown[squareAt(x, y)] !== '.') send({ type: 'put', at: squareAt(x, y), piece: '.' })
    else if (event.key === 'Escape' && (picked !== undefined || brush)) {
      picked = undefined
      setBrush()
      mark()
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  // ----- the pieces beside the free board -----

  function setBrush(letter) {
    brush = letter === brush ? undefined : letter
    picked = undefined
    for (const button of stock.children) button.ariaPressed = String(button.dataset.piece === brush)
  }
  function drawStock() {
    stock.replaceChildren(...[...'KQRBNP', ...'kqrbnp', '.'].map(letter => {
      const button = make('button'), name = letter === '.' ? 'Take pieces away' : `Put a ${nameOf(letter)} on the board`
      Object.assign(button, { type: 'button', title: name, ariaLabel: name, ariaPressed: 'false' })
      button.dataset.piece = letter
      if (letter === '.') button.innerHTML = app.ICONS.chessClear
      else button.append(chessPiece(letter, look))
      button.onclick = event => { if (!event.detail) setBrush(letter); mark() } // the mouse does it below
      button.onpointerdown = event => {
        if (event.button) return
        button.setPointerCapture(event.pointerId)
        let flying
        button.onpointermove = move => {
          if (letter === '.' || !flying && Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) < 5) return
          const one = board.clientWidth / 8
          if (!flying) {
            flying = chessPiece(letter, look)
            flying.classList.add('cg-floating')
            Object.assign(flying.style, { width: `${one}px`, height: `${one}px` })
            document.body.append(flying)
          }
          Object.assign(flying.style, { left: `${move.clientX - one / 2}px`, top: `${move.clientY - one / 2}px` })
        }
        button.onlostpointercapture = () => {
          flying?.remove()
          button.onpointermove = button.onpointerup = null
        }
        button.onpointerup = up => {
          if (!flying) return setBrush(letter)
          const square = under(up)
          if (square !== undefined && shown[square] !== letter && mayMove()) send({ type: 'put', at: square, piece: letter }, true)
        }
      }
      return button
    }))
  }

  // ----- the computer -----

  const thought = position => {
    worker?.terminate()
    worker = undefined
    if (!isAlone || position.end || !chessSeat(position)) return
    const limit = MORE.games.chess.clock(match.options, 'solo'), left = limit && Math.max(.5, limit.start - view.time().used[1]) // seconds on its clock
    const asked = [{ board: position.board, side: position.side, castle: position.castle, passing: position.passing, half: position.half }, match.options.level, Math.min(900, (left ?? 900) * 25), position.seen.slice(0, -1)], began = performance.now()
    const answer = move => {
      if (state !== position || !root.isConnected) return
      const wait = Math.max(0, 420 - (performance.now() - began)) // at once would be rude
      setTimeout(() => { if (state === position && root.isConnected && view.canMove()) view.move({ ...move, type: 'move', by: 'computer' }) }, wait)
    }
    try {
      const address = URL.createObjectURL(new Blob([`${chessEngine}\nonmessage = event => postMessage(chessEngine().think(...event.data))`], { type: 'text/javascript' }))
      const mine = worker = new Worker(address)
      URL.revokeObjectURL(address)
      const done = () => {
        mine.terminate()
        if (worker === mine) worker = undefined
      }
      mine.onmessage = ({ data }) => { done(); answer(data) }
      mine.onerror = event => { event.preventDefault(); done(); answer(chessEngine().think(asked[0], Math.min(1, asked[1]), 20, asked[3])) }
      mine.postMessage(asked)
    } catch { answer(chessEngine().think(asked[0], Math.min(1, asked[1]), 20, asked[3])) } // no Worker here: a shorter look
  }

  // ----- the whole -----

  function resize(width = box.clientWidth, height = box.clientHeight) {
    if (!width || !height) return
    const keepsRoom = !isSmall && !isFree && height > 420 // for the list of moves and the taken pieces, rather than a slightly larger board
    const isWide = isSmall || width > height + (keepsRoom ? 72 : 50), beside = isSmall ? isFree ? 64 : 39 : Math.max(keepsRoom ? 142 : 0, Math.min(210, width - height)) // what stands beside the board
    const size = Math.floor((isWide ? Math.min(height - 2, width - beside) : Math.min(width - 2, height - 2 - (isFree ? Math.min(64, height / 6) : keepsRoom ? 70 : 0))) / 8) * 8
    const bar = !isFree && !isWide && height - size >= 40 ? 18 : 0, rest = isWide ? width - size - 10 : height - size - 2 * bar
    const isBig = rest >= 130 && isWide, room = Math.min(rest, 260)
    const left = isWide ? Math.max(1, (width - size - 10 - (isBig ? room : Math.min(rest, 120))) / 2) : (width - size) / 2, top = isWide ? (height - size) / 2 : Math.max(bar, Math.min((height - size - bar - (isFree ? 60 : 30)) / 2, 24 + bar))
    const set = (element, x, y, w, h) => Object.assign(element.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: h === undefined ? '' : `${h}px` })
    board.style.setProperty('--cg-size', `${size}px`)
    set(board, left, top, size, size)
    const after = left + size + 10, below = top + size + bar
    bars.forEach((row, i) => {
      row.hidden = isFree || !bar && !(isWide && size > 180)
      if (isWide) set(row, after, i ? top + size - 18 : top, isBig ? room : Math.min(rest, 120), 18)
      else set(row, left, i ? top + size + 1 : top - 19, size, 18)
    })
    list.hidden = isFree || (isWide ? !isBig : height - below < 26)
    list.classList.toggle('tall', isWide)
    if (isWide) set(list, after, top + 24, room, size - 48)
    else set(list, left, below + 1, size, Math.min(34, height - below - 1))
    stock.hidden = !isFree
    if (isFree) {
      const columns = isWide ? rest < 50 ? 1 : 2 : height - size >= 60 ? 7 : 13, rows = Math.ceil(13 / columns)
      const one = Math.floor(Math.min(isWide ? Math.min(rest, 120) / columns - 2 : size / columns - 2, (isWide ? size - (isSmall ? 60 : 0) : height - below - 2) / rows - 2, 52))
      stock.style.gridTemplateColumns = `repeat(${columns}, ${one}px)`
      stock.style.setProperty('--one', `${one}px`)
      stock.classList.toggle('seven', columns === 7)
      if (isWide) set(stock, after, top, Math.min(rest, 120), size - (isSmall ? 60 : 0))
      else set(stock, left, below + 4, size)
    }
    keys.hidden = !isSmall
    if (isSmall && isWide) set(keys, after, top + (isFree ? size - 58 : 22), Math.min(rest, 120))
    else if (isSmall) set(keys, left, below + 2, size)
    drawList()
  }
  let stood // what the line below the board was about
  function draw(next, { last, isNew } = {}) {
    if (!next) return
    const wasSet = look, changed = state !== next
    state = next
    const theme = CHESS_BOARDS[view.option('trayChessBoard')] ?? CHESS_BOARDS[0]
    ;['light', 'dark', 'mark'].forEach((name, i) => root.style.setProperty(`--cg-${name}`, theme[i + 1]))
    if (changed) {
      if (held && state.board[held.from] !== shown[held.from]) board.onpointercancel() // somebody else took it out of the hand
      drop()
      if (held) picked = held.from
      past = undefined
    }
    if (!isNew) board.classList.add('still')
    const before = shown
    arrange(past === undefined ? state.board : shown)
    lastMove = isFree && last?.move?.type === 'move' ? chessSquare(last.move.from) + chessSquare(last.move.to) : undefined
    nameSquares()
    mark()
    drawLines()
    drawBars()
    drawList()
    if (isFree && (look !== wasSet || !stock.hasChildNodes())) drawStock()
    requestAnimationFrame(() => board.classList.remove('still'))
    if (isNew && last) {
      const { type } = last.move ?? last, name = state.names?.at(-1)
      if (type === 'move' || type === 'put') view.sound(state.check && type === 'move' ? 'check' : name?.includes('x') || isFree && before[last.move?.to] !== '.' && type === 'move' ? 'take' : 'move')
      if (type === 'move' && name) heard.textContent = `${WHO[state.side ? 0 : 1]}: ${name.replace('x', ' takes ').replace('+', ', check').replace('#', ', checkmate').replace('O-O-O', 'castles long').replace('O-O', 'castles')}`
    }
    // From the state, not from the move: both sides may have moved at the same moment.
    const stands = isFree ? '' : `${state.moves.length} ${state.offer} ${Boolean(state.end)}`
    if (!isFree && (isNew || stands !== stood)) view.say?.(isNew && (last?.move ?? last)?.type === 'refuse' ? last.seat === view.mine() ? 'You play on' : `${view.player(last.seat).name} plays on`
      : state.end ? '' : chessClaim(state) ? `${DREW[chessClaim(state)]}: you can claim a draw` : state.offer === undefined ? '' : state.offer === view.mine() ? 'You offered a draw' : `${view.player(state.offer).name} offers a draw`)
    stood = stands
    if (changed) thought(state)
    refresh()
    return isNew ? 200 : 0
  }
  /** The square compact player has no row of buttons below the game, so they are beside the board there. */
  const isSmall = Boolean(box.closest('.small'))
  function refresh() {
    view.refresh?.()
    if (isSmall) keys.replaceChildren(...buttons().filter(({ isOff }) => !isOff).map(({ label, icon, action, isOn }) => Object.assign(make('button', '', isOn ? 'on' : ''), { type: 'button', title: label, ariaLabel: label, innerHTML: app.ICONS[icon], onclick: action })))
  }
  function buttons() {
    if (!state) return []
    const found = [], add = (label, icon, action, more) => found.push({ label, icon, action, ...more }), canPlay = view.canMove()
    if (past !== undefined) add('Back to now', 'chessNow', () => lookBack(state.moves.length), { isOn: true })
    if (isFree) {
      add('All pieces', 'chessFull', () => send({ type: 'board' }), { isOff: !canPlay })
      add('Empty board', 'chessEmpty', () => send({ type: 'board', empty: true }), { isOff: !canPlay })
    } else if (!state.end) {
      if (chessClaim(state)) add('Claim a draw', 'chessClaim', () => view.move({ type: 'claim' }), { isOn: true })
      if (match.mode === 'local') add('Agree on a draw', 'chessDraw', async () => { if (await app.ask('End this game as a draw?', 'Draw')) view.move({ type: 'agree' }) }, { isOff: !canPlay || !state.moves.length })
      if (match.mode === 'room' && state.offer === 1 - view.mine()) {
        add('Accept the draw', 'chessDraw', () => view.move({ type: 'accept' }), { isOn: true })
        add('Play on', 'chessNow', () => view.move({ type: 'refuse' }))
      } else if (match.mode === 'room') add(state.offer === undefined ? 'Offer a draw' : 'You offered a draw', 'chessDraw', () => view.move({ type: 'offer' }), { isOff: !canPlay || state.offer !== undefined || state.asked?.[view.mine()] === state.moves.length })
    }
    if (match.mode !== 'room' && !state.end) add(isFree ? 'Undo' : 'Take back', 'chessUndo', () => {
      worker?.terminate()
      const wasComputer = isAlone && !chessSeat(state)
      if (view.undo() && wasComputer && chessSeat(state)) view.undo() // the answer of the computer, and the own move
    }, { isOff: !isFree && state.moves.length < (isAlone && state.white ? 2 : 1) })
    if (marks().length) add('Clear the drawings', 'chessClear', clearMarks)
    return found
  }

  for (let i = 0; i < 64; i++) {
    const button = make('button')
    button.type = 'button'
    button.onclick = event => { if (!event.detail && !event.pointerType) press(squareAt(i & 7, i >> 3)) } // from a screen reader; the rest is done above
    squares.append(button)
  }
  squares.setAttribute('role', 'group')
  squares.ariaLabel = 'Chess board. Arrow keys go from square to square, Enter picks a piece and puts it down, M marks a square'
  lines.setAttribute('viewBox', '0 0 8 8')
  lines.setAttribute('class', 'cg-lines')
  heard.setAttribute('aria-live', 'polite')
  list.onwheel = event => { if (!list.classList.contains('tall')) { list.scrollLeft += event.deltaY; event.preventDefault() } }
  board.append(lines, squares)
  root.append(...bars, board, list, stock, keys, heard)
  box.append(root)
  resize()
  const where = (x, y) => {
    const a = (x - board.offsetLeft) / board.offsetWidth, b = (y - board.offsetTop) / board.offsetHeight
    if (a >= 0 && b >= 0 && a <= 1 && b <= 1) return turned ? [1 - a, 1 - b] : [a, b]
  }
  return {
    draw, resize, buttons, where,
    spot: (a, b) => [board.offsetLeft + (turned ? 1 - a : a) * board.offsetWidth, board.offsetTop + (turned ? 1 - b : b) * board.offsetHeight],
    close() {
      worker?.terminate()
      root.remove()
    },
  }
}

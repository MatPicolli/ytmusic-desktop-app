
// The Chess style: its pieces, and the board that plays famous matches while a song plays.

const PIECES = {
  pawn: 'M12 3a3.500 3.500 0 0 1 2.400 6H16v1.800h-1.800c.1 2.900.9 4.800 2.600 6.200H7.200c1.700-1.400 2.500-3.300 2.600-6.200H8V9h1.600A3.500 3.500 0 0 1 12 3zM6.500 18.200h11V21h-11z',
  rook: 'M6 3.500h2.700v2h2v-2h2.600v2h2v-2H18v4.700l-2 1.600v5l1.500 2.200h-11L8 14.800v-5L6 8.200zM5.500 18.200h13V21h-13z',
  bishop: 'M12 1.800a1.600 1.600 0 0 1 1.200 2.700c2.500 1.700 4 3.900 4 6.200 0 1.500-.8 2.700-1.900 3.500l.9 2.800H7.800l.9-2.800c-1.100-.8-1.900-2-1.900-3.500 0-2.300 1.500-4.500 4-6.200A1.600 1.600 0 0 1 12 1.800zM11.200 7.200V9H9.400v1.600h1.800v2.600h1.600v-2.600h1.800V9h-1.800V7.200zM5.500 18.200h13V21h-13z',
  knight: 'M13 2.300l.6 2.300c3.500 1 5.300 4.100 5.300 8.200 0 1.500-.2 2.800-.6 4.200H7.600c0-3 1.600-4.500 3.300-5.900.6-.5.900-1 .9-1.700-1.100.8-2.300 1.100-3.500 1.200l-1.500 1.700-2.300-1-.2-2L7 5l.5-2.200 2.100.9zM9.400 6.700a.8.8 0 1 0 1.600 0 .8.8 0 1 0-1.600 0zM5.800 18.200h13V21h-13z',
  queen: 'M5.200 8.300l3 3.200 1.100-5.700L12 10.800l2.700-5 1.100 5.700 3-3.200L17 17H7zM3 7a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM7.700 4.500a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM13.300 4.500a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM18 7a1.500 1.500 0 1 1 3 0 1.500 1.500 0 1 1-3 0zM6 18.200h12V21H6z',
  king: 'M11.100 1.500h1.800v1.600h1.600v1.800h-1.600v3h-1.800v-3H9.500V3.100h1.600zM12 8c1-1.200 2.300-1.700 3.700-1.500 2.300.3 3.800 2 3.800 4.200 0 2.400-1.500 4-2.900 6.300H7.400c-1.400-2.300-2.900-3.900-2.900-6.300 0-2.200 1.500-3.900 3.800-4.200C9.700 6.300 11 6.800 12 8zM6 18.200h12V21H6z',
}

/** Real matches: who played, and each move as the square it starts from and the one it ends on. None has a pawn that reaches the end or takes in passing. */
const MATCHES = [
  ['Paul Morphy \u2013 Duke Karl & Count Isouard, Paris 1858', 'e2e4e7e5g1f3d7d6d2d4c8g4d4e5g4f3d1f3d6e5f1c4g8f6f3b3d8e7b1c3c7c6c1g5b7b5c3b5c6b5c4b5b8d7e1c1a8d8d1d7d8d7h1d1e7e6b5d7f6d7b3b8d7b8d1d8'],
  ['Adolf Anderssen \u2013 Lionel Kieseritzky, London 1851', 'e2e4e7e5f2f4e5f4f1c4d8h4e1f1b7b5c4b5g8f6g1f3h4h6d2d3f6h5f3h4h6g5h4f5c7c6g2g4h5f6h1g1c6b5h2h4g5g6h4h5g6g5d1f3f6g8c1f4g5f6b1c3f8c5c3d5f6b2f4d6c5g1e4e5b2a1f1e2b8a6f5g7e8d8f3f6g8f6d6e7'],
  ['Adolf Anderssen \u2013 Jean Dufresne, Berlin 1852', 'e2e4e7e5g1f3b8c6f1c4f8c5b2b4c5b4c2c3b4a5d2d4e5d4e1g1d4d3d1b3d8f6e4e5f6g6f1e1g8e7c1a3b7b5b3b5a8b8b5a4a5b6b1d2c8b7d2e4g6f5c4d3f5h5e4f6g7f6e5f6h8g8a1d1h5f3e1e7c6e7a4d7e8d7d3f5d7e8f5d7e8f8a3e7'],
  ['Donald Byrne \u2013 Bobby Fischer, New York 1956', 'g1f3g8f6c2c4g7g6b1c3f8g7d2d4e8g8c1f4d7d5d1b3d5c4b3c4c7c6e2e4b8d7a1d1d7b6c4c5c8g4f4g5b6a4c5a3a4c3b2c3f6e4g5e7d8b6f1c4e4c3e7c5f8e8e1f1g4e6c5b6e6c4f1g1c3e2g1f1e2d4f1g1d4e2g1f1e2c3f1g1a7b6a3b4a8a4b4b6c3d1h2h3a4a2g1h2d1f2h1e1e8e1b6d8g7f8f3e1c4d5e1f3f2e4d8b8b7b5h3h4h7h5f3e5g8g7h2g1f8c5g1f1e4g3f1e1c5b4e1d1d5b3d1c1g3e2c1b1e2c3b1c1a2c2'],
  ['Richard R\u00e9ti \u2013 Savielly Tartakower, Vienna 1910', 'e2e4c7c6d2d4d7d5b1c3d5e4c3e4g8f6d1d3e7e5d4e5d8a5c1d2a5e5e1c1f6e4d3d8e8d8d2g5d8c7g5d8'],
  ['Edward Lasker \u2013 George Alan Thomas, London 1912', 'd2d4e7e6g1f3f7f5b1c3g8f6c1g5f8e7g5f6e7f6e2e4f5e4c3e4b7b6f3e5e8g8f1d3c8b7d1h5d8e7h5h7g8h7e4f6h7h6e5g4h6g5h2h4g5f4g2g3f4f3d3e2f3g2h1h2g2g1e1d2'],
  ['Georg Rotlewi \u2013 Akiba Rubinstein, Lodz 1907', 'd2d4d7d5g1f3e7e6e2e3c7c5c2c4b8c6b1c3g8f6d4c5f8c5a2a3a7a6b2b4c5d6c1b2e8g8d1d2d8e7f1d3d5c4d3c4b7b5c4d3f8d8d2e2c8b7e1g1c6e5f3e5d6e5f2f4e5c7e3e4a8c8e4e5c7b6g1h1f6g4d3e4e7h4g2g3c8c3g3h4d8d2e2d2b7e4d2g2c3h3'],
  ['Garry Kasparov \u2013 Veselin Topalov, Wijk aan Zee 1999', 'e2e4d7d6d2d4g8f6b1c3g7g6c1e3f8g7d1d2c7c6f2f3b7b5g1e2b8d7e3h6g7h6d2h6c8b7a2a3e7e5e1c1d8e7c1b1a7a6e2c1e8c8c1b3e5d4d1d4c6c5d4d1d7b6g2g3c8b8b3a5b7a8f1h3d6d5h6f4b8a7h1e1d5d4c3d5b6d5e4d5e7d6d1d4c5d4e1e7a7b6f4d4b6a5b2b4a5a4d4c3d6d5e7a7a8b7a7b7d5c4c3f6a4a3f6a6a3b4c2c3b4c3a6a1c3d2a1b2d2d1h3f1d8d2b7d7d2d7f1c4b5c4b2h8d7d3h8a8c4c3a8a4d1e1f3f4f7f5b1c1d3d2a4a7'],
]
const PACE = 2.2 // seconds for a move, more or less
const REST = 4 // moves that the end of a match stays on the board
const beatsOf = ([, moves]) => moves.length / 4 + REST

/** The matches for a song, always the same ones: as many as fit, so that the last one ends with the song. */
function matchesFor(id, seconds) {
  let seed = 7, free = seconds / PACE
  const most = Math.max(free * .7, Math.min(free, 40)) // so that a song has more than one, unless it is short
  for (const letter of id) seed = Math.imul(seed, 31) + letter.charCodeAt() | 0
  const waiting = MATCHES.map(match => {
    seed = Math.imul(seed, 1103515245) + 12345 | 0
    return { match, place: seed >>> 8 }
  }).sort((a, b) => a.place - b.place).map(({ match }) => match), chosen = []
  for (let i; (i = waiting.findIndex(match => beatsOf(match) <= Math.min(free, most))) >= 0;) {
    const [match] = waiting.splice(i, 1)
    waiting.push(match) // again after all the others
    chosen.push(match)
    free -= beatsOf(match)
  }
  return chosen.length ? chosen : [MATCHES.reduce((a, b) => beatsOf(a) < beatsOf(b) ? a : b)]
}

/** Plays matches on an empty svg element. Returns what shows a song at a place from 0 to 1, and tells the name of the match. */
function newBoard(svg) {
  const make = (name, parent, attributes = {}) => {
    const element = parent.appendChild(document.createElementNS('http://www.w3.org/2000/svg', name))
    for (const key in attributes) element.setAttribute(key, attributes[key])
    return element
  }
  const marks = [0, 1].map(() => make('rect', svg, { width: 24, height: 24 })), pieces = make('g', svg)
  const KINDS = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
  const squareOf = (moves, i) => moves.charCodeAt(i) - 97 + 8 * (moves[i + 1] - 1) // a1 is 0, h8 is 63
  const at = (square, lift = 0) => `translate(${square % 8 * 24}px, ${(7 - (square >> 3)) * 24 - lift}px)`
  let squares = [], shownMatch, shownMove // squares: the piece on each
  let song, length, matches, beats

  function setUp() {
    pieces.replaceChildren()
    squares = Array.from('RNBQKBNRPPPPPPPP' + ' '.repeat(32) + 'pppppppprnbqkbnr', letter => letter === ' ' ? undefined
      : make('path', pieces, { class: letter < 'a' ? 'white' : 'black', d: PIECES[KINDS[letter.toLowerCase()]] }))
  }
  function carry(from, to, jumps) {
    const piece = squares[from], taken = squares[to]
    squares[to] = piece
    squares[from] = undefined
    piece.style.transform = at(to)
    if (!jumps) return taken?.remove()
    pieces.append(piece) // above the others
    const middle = `translate(${(from % 8 + to % 8) * 12}px, ${(14 - (from >> 3) - (to >> 3)) * 12 - 7}px)`
    piece.animate([{ transform: at(from) }, { transform: middle }, { transform: at(to) }], { duration: 320, easing: 'ease-in-out' })
    if (taken) taken.animate([{}, { opacity: 0 }], 320).onfinish = () => taken.remove()
  }
  function move(moves, n, jumps) {
    const from = squareOf(moves, n * 4), to = squareOf(moves, n * 4 + 2), isKing = squares[from].getAttribute('d') === PIECES.king
    carry(from, to, jumps)
    if (isKing && Math.abs(to - from) === 2) carry(to > from ? to + 1 : to - 2, (from + to) / 2, jumps) // castling: the rook too
  }
  return (id, seconds, f, isCalm) => {
    if (id !== song || seconds !== length) {
      [song, length] = [id, seconds]
      matches = matchesFor(id, seconds)
      beats = matches.reduce((sum, match) => sum + beatsOf(match), 0)
    }
    let beat = Math.min(beats - 1, Math.floor(f * beats)), i = 0
    while (beat >= beatsOf(matches[i])) beat -= beatsOf(matches[i++])
    const [name, moves] = matches[i], count = moves.length / 4, isSame = i === shownMatch?.i && moves === shownMatch.moves
    if (isSame && beat === shownMove) return name
    const isNext = isSame && beat === shownMove + 1, jumps = isNext && !isCalm
    if (!isNext) {
      setUp()
      squares.forEach((piece, square) => { if (piece) piece.style.transform = at(square) })
    }
    for (let n = isNext ? shownMove : 0; n < Math.min(beat, count); n++) move(moves, n, jumps)
    const last = Math.min(beat, count) - 1
    marks.forEach((mark, end) => {
      mark.style.display = last < 0 ? 'none' : ''
      if (last >= 0) mark.style.transform = at(squareOf(moves, last * 4 + end * 2))
    })
    if (beat > count) { // the king of who would be next lies down
      const square = squares.findIndex(piece => piece?.getAttribute('d') === PIECES.king && piece.classList.contains(count % 2 ? 'black' : 'white'))
      const king = squares[square], turned = angle => `${at(square)} translate(12px, 12px) rotate(${angle}deg) translate(-12px, -12px)`
      if (jumps && beat === count + 1) king.animate([{ transform: turned(0) }, { transform: turned(90) }], { duration: 400, easing: 'ease-in' })
      king.style.transform = turned(90)
    }
    shownMatch = { i, moves }
    shownMove = beat
    return name
  }
}

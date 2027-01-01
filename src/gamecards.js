// The card games: ONE, Solitaire and Spider. First the rules of each, which are pure, then the cards on the table.

/** What was chosen for a match, as a whole number that is allowed. */
const chosenRule = (match, options, name) => {
  const [, first, low, high] = options[name], most = Array.isArray(low) ? low.length - 1 : high ?? 1, value = Number(match.options?.[name] ?? first)
  return Number.isInteger(value) ? Math.min(most, Math.max(Array.isArray(low) ? 0 : low ?? 0, value)) : Number(first)
}
/** The same things in another order. `random` gives numbers from 0 to 1. */
function mixed(things, random) {
  const all = [...things]
  for (let i = all.length - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    [all[i], all[other]] = [all[other], all[i]]
  }
  return all
}

// ---- ONE ----
// A card is a number from 0 to 107. Each color has 25: a zero, two of 1 to 9, and two each of skip, reverse and draw two. Then come 4 wild and 4 wild draw four.
const ONE_KINDS = ['0', '1', '1', '2', '2', '3', '3', '4', '4', '5', '5', '6', '6', '7', '7', '8', '8', '9', '9', 'skip', 'skip', 'reverse', 'reverse', 'two', 'two']
const ONE_COLORS = ['Red', 'Yellow', 'Green', 'Blue']
const ONE_PLAYERS = ['Ada', 'Ben', 'Cleo'] // the ones that the computer plays
const ONE_GOALS = [0, 100, 200, 300, 500]
const ONE_OPTIONS = {
  rivals: ['Computer players', 1, ['1', '2', '3']],
  extra: ['Computer players too', 0, ['None', '1', '2']],
  level: ['They play', 1, ['Just for fun', 'To win']],
  cards: ['Cards at the start', 7, 3, 10],
  goal: ['Play for', 0, ['One round', '100 points', '200 points', '300 points', '500 points']],
  stack: ['Passing on draw cards', 0, ['Off', 'The same card', 'Any draw card']],
  drawing: ['When nothing fits, draw', 0, ['One, and play it', 'One, and wait', 'Until one fits']],
  four: ['Wild draw four', 0, ['At any time', 'In need only']],
  seven: ['Sevens swap, zeros pass on', 0],
  call: ['Saying ONE', 0, ['By yourself', 'By itself']],
}
const oneColor = card => card < 100 ? Math.floor(card / 25) : undefined // none for a wild card
const oneKind = card => card < 100 ? ONE_KINDS[card % 25] : card < 104 ? 'wild' : 'four'
const onePoints = card => card >= 100 ? 50 : card % 25 > 18 ? 20 : Number(oneKind(card))
const isDrawCard = card => ['two', 'four'].includes(oneKind(card))
const oneNext = (state, who = state.at, steps = 1) => {
  const { order, way } = state, n = order.length
  return order[((order.indexOf(who) + way * steps) % n + n) % n]
}
const isComputer = (state, who) => who >= state.people

/** Whether the player whose turn it is may play this card. */
function oneFits(state, card) {
  const { rules } = state, top = state.heap.at(-1), kind = oneKind(card), color = oneColor(card)
  if (state.due) return rules.stack > 0 && isDrawCard(card) && (kind === oneKind(top) || rules.stack === 2 && (kind === 'four' || color === state.color))
  if (state.drew !== undefined && state.drew !== card) return false
  if (kind === 'four' && rules.four) return !state.hands[state.at].some(other => oneColor(other) === state.color)
  return color === undefined || color === state.color || kind === oneKind(top)
}

function oneRound(state, random) {
  const { order, rules } = state
  let pile = mixed(Array.from({ length: 108 }, (_, i) => i), random)
  const hands = order.map(() => [])
  for (let i = 0; i < rules.cards; i++) for (const who of order) hands[who].push(pile.pop())
  const first = pile.findLastIndex(card => card < 100 && card % 25 < 19) // a number, so that nobody is hit before it starts
  const [top] = pile.splice(first, 1)
  const starts = state.round ? oneNext({ order, way: 1 }, state.first) : order[Math.floor(random() * order.length)]
  return {
    ...state, hands, pile, heap: [top], color: oneColor(top), way: 1, at: starts, first: starts, due: 0, drew: undefined, idle: 0,
    said: order.map(() => false), forgot: undefined, round: state.round + 1, phase: 'play', winner: undefined, did: [{ what: 'deal' }],
  }
}
function oneStart(match) {
  const people = match.seats === 2 ? 2 : 1, rules = Object.fromEntries(Object.keys(ONE_OPTIONS).map(name => [name, chosenRule(match, ONE_OPTIONS, name)]))
  const count = people === 1 ? 2 + rules.rivals : 2 + rules.extra
  const order = people === 2 && count === 4 ? [0, 2, 1, 3] : Array.from({ length: count }, (_, i) => i) // two people sit opposite each other
  return oneRound({ people, order, rules, points: order.map(() => 0), round: 0, n: 0 }, match.random)
}

/** Gives cards from the pile to a player. The cards below the one on top are used again when it is empty. Returns how many there were. */
function oneDraw(state, who, count, random) {
  let given = 0
  for (; given < count; given++) {
    if (!state.pile.length) {
      if (state.heap.length < 2) break
      const top = state.heap.pop()
      state.pile = mixed(state.heap, random)
      state.heap = [top]
      state.did.push({ what: 'shuffle' })
    }
    state.hands[who].push(state.pile.pop())
  }
  if (given) state.said[who] = false
  return given
}
function onePass(state, steps = 1) {
  state.at = oneNext(state, state.at, steps)
  state.drew = undefined
}
function oneEnd(state, who) {
  state.phase = 'end'
  state.winner = who
  state.forgot = undefined
  state.points[who] += state.hands.flat().reduce((sum, card) => sum + onePoints(card), 0)
  state.did.push({ what: 'out', who })
}
function onePlay(state, card, color, other, random) {
  const who = state.at, hand = state.hands[who], kind = oneKind(card)
  const needs = oneColor(card) === undefined, swaps = state.rules.seven && kind === '7' && hand.length > 1
  if (!hand.includes(card) || !oneFits(state, card)) return
  if (needs && !(Number.isInteger(color) && color >= 0 && color < 4)) return
  if (swaps && !(state.order.includes(other) && other !== who)) return
  hand.splice(hand.indexOf(card), 1)
  state.heap.push(card)
  state.color = needs ? color : oneColor(card)
  state.forgot = undefined
  state.idle = 0
  state.did.push({ what: 'play', who, card, color: needs ? color : undefined })
  if (hand.length === 1 && !state.said[who] && !swaps) {
    if (state.rules.call) state.said[who] = true
    else state.forgot = who
  }
  if (hand.length !== 1) state.said[who] = false
  let steps = 1
  if (kind === 'skip') {
    steps = 2
    state.did.push({ what: 'skip', who: oneNext(state) })
  }
  if (kind === 'reverse') {
    state.way = -state.way
    if (state.order.length === 2) {
      steps = 2
      state.did.push({ what: 'skip', who: oneNext(state) })
    } else state.did.push({ what: 'turn' })
  }
  if (isDrawCard(card)) {
    state.due += kind === 'two' ? 2 : 4
    if (!state.rules.stack || !hand.length) {
      const next = oneNext(state)
      state.did.push({ what: 'take', who: next, count: oneDraw(state, next, state.due, random) })
      state.due = 0
      steps = 2
    }
  }
  if (!hand.length) return oneEnd(state, who)
  if (swaps) {
    [state.hands[who], state.hands[other]] = [state.hands[other], state.hands[who]]
    state.said[who] = state.said[other] = false
    state.did.push({ what: 'swap', who, other })
  }
  if (state.rules.seven && kind === '0') {
    const old = state.hands
    state.hands = old.map((_, i) => old[oneNext(state, i, -1)])
    state.said = state.said.map(() => false)
    state.forgot = undefined
    state.did.push({ what: 'around' })
  }
  onePass(state, steps)
}
function oneTake(state, random) {
  const who = state.at
  if (state.drew !== undefined) return false
  state.forgot = undefined
  if (state.due) {
    state.did.push({ what: 'take', who, count: oneDraw(state, who, state.due, random) })
    state.due = 0
    return onePass(state)
  }
  let count = 0, fits = false
  do {
    if (!oneDraw(state, who, 1, random)) break
    count++
    fits = oneFits(state, state.hands[who].at(-1))
  } while (!fits && state.rules.drawing === 2)
  state.did.push({ what: 'draw', who, count })
  state.idle = count ? 0 : state.idle + 1
  if (state.idle > state.order.length) { // nobody can play and nothing is left to draw: the fewest points win
    const sums = state.hands.map(hand => hand.reduce((sum, card) => sum + onePoints(card), 0))
    return oneEnd(state, sums.indexOf(Math.min(...sums)))
  }
  if (fits && state.rules.drawing !== 1) state.drew = state.hands[who].at(-1)
  else onePass(state)
}
function oneCatch(state, by, random) {
  const who = state.forgot
  state.forgot = undefined
  state.did.push({ what: 'caught', who, by, count: oneDraw(state, who, 2, random) })
}

/** A turn of a computer player. It knows its own cards and how many the others have, like everybody. */
function oneThink(state, random) {
  const who = state.at, hand = state.hands[who], isGood = state.rules.level === 1
  if (state.forgot !== undefined && state.forgot !== who && random() < (isGood ? .6 : .3)) return oneCatch(state, who, random)
  const fitting = hand.filter(card => oneFits(state, card))
  if (!fitting.length) return oneTake(state, random)
  const sums = [0, 1, 2, 3].map(color => hand.reduce((sum, card) => sum + (oneColor(card) === color ? 10 + onePoints(card) / 10 : 0), 0))
  const fewest = Math.min(...state.hands.filter((_, i) => i !== who).map(({ length }) => length)), next = state.hands[oneNext(state)].length
  const worth = card => {
    const kind = oneKind(card), color = oneColor(card)
    if (!isGood) return random()
    if (color === undefined) return (fewest < 3 || hand.length < 3 ? 60 : -40) + (kind === 'four' ? next < 3 ? 30 : -10 : 0)
    return sums[color] + onePoints(card) + (Number(kind) >= 0 ? 0 : next < 3 ? 50 : 5) + random()
  }
  const card = fitting.map(card => [worth(card), card]).sort(([a], [b]) => b - a)[0][1]
  const color = isGood ? sums.indexOf(Math.max(...sums)) : Math.floor(random() * 4)
  const other = state.order.filter(other => other !== who).sort((a, b) => state.hands[a].length - state.hands[b].length)[0]
  if (hand.length === 2 && random() < (isGood ? .85 : .65)) {
    state.said[who] = true
    state.did.push({ what: 'one', who })
  }
  onePlay(state, card, color, other, random)
}

const isOneOver = ({ phase, points, rules }) => phase === 'end' && (!rules.goal || Math.max(...points) >= ONE_GOALS[rules.goal])
/** `n` counts the moves, so that a computer's turn or the next round that both sides ask for happens only once. */
function oneMove(given, move, seat, match) {
  const state = structuredClone(given), { random } = match, who = seat
  state.did = []
  state.n++
  if (!(who >= 0 && who < state.people)) return
  if (move?.type === 'next') {
    if (state.phase !== 'end' || isOneOver(state) || move.n !== given.n) return
    return oneRound(state, random)
  }
  if (state.phase !== 'play') return
  const isTurn = state.at === who, hand = state.hands[who]
  switch (move?.type) {
    case 'go':
      if (!isComputer(state, state.at) || move.n !== given.n) return
      oneThink(state, random)
      break
    case 'one':
      if (state.said[who] || !(state.forgot === who || isTurn && hand.length === 2 && hand.some(card => oneFits(state, card)))) return
      state.said[who] = true
      if (state.forgot === who) state.forgot = undefined
      state.did.push({ what: 'one', who })
      break
    case 'catch':
      if (state.forgot === undefined || state.forgot === who) return
      oneCatch(state, who, random)
      break
    case 'play':
      if (!isTurn) return
      onePlay(state, move.card, move.color, move.other, random)
      break
    case 'draw':
      if (!isTurn || oneTake(state, random) === false) return
      break
    case 'keep':
      if (!isTurn || state.drew === undefined) return
      state.forgot = undefined
      state.did.push({ what: 'keep', who })
      onePass(state)
      break
    default: return
  }
  return state.did.length ? state : undefined
}
const isCount = (value, least = 0, most = 1e6) => Number.isInteger(value) && value >= least && value <= most
const areCards = (cards, count) => cards.length === count && new Set(cards).size === count && cards.every(card => isCount(card, 0, count - 1))
/** Whether something that was saved or sent can be a state of this game. */
function isOneState(state, match) {
  const { people, order, rules, hands, pile, heap, points, said, at, first, color, way, due, drew, forgot, winner, phase, did } = state, n = order.length, isWho = value => isCount(value, 0, n - 1)
  return people === (match.seats === 2 ? 2 : 1) && n >= 2 && n <= 4 && areCards(order, n) && Object.keys(ONE_OPTIONS).every(name => isCount(rules[name], 0, 10)) && rules.cards >= 3 && Boolean(ONE_GOALS[rules.goal] !== undefined) &&
    [hands, points, said].every(all => Array.isArray(all) && all.length === n) && hands.every(Array.isArray) && areCards([...hands.flat(), ...pile, ...heap], 108) && heap.length > 0 && points.every(sum => isCount(sum)) &&
    isWho(at) && isWho(first) && isCount(color, 0, 3) && (way === 1 || way === -1) && isCount(due, 0, 100) && isCount(state.n) && isCount(state.round) && isCount(state.idle) &&
    (drew === undefined || hands[at].includes(drew)) && (forgot === undefined || isWho(forgot)) && (phase === 'play' ? winner === undefined && hands.every(hand => hand.length) : phase === 'end' && isWho(winner)) &&
    Array.isArray(did) && did.length < 20 && did.every(one => typeof one?.what === 'string' && [one.who, one.other, one.by].every(who => who === undefined || isWho(who)) && (one.card === undefined || isCount(one.card, 0, 107)) && (one.count === undefined || isCount(one.count, 0, 108)))
}
/** The same match for one person: the computer plays on for the other one. */
function oneAlone(given, seat) {
  const state = structuredClone(given), last = state.order.length - 1
  const moved = who => who === seat ? 0 : who > 1 ? who - 1 : last // the other computer players keep their names
  for (const name of ['hands', 'points', 'said']) state[name] = state[name].reduce((all, one, who) => { all[moved(who)] = one; return all }, [])
  for (const name of ['at', 'first', 'forgot', 'winner']) if (state[name] !== undefined) state[name] = moved(state[name])
  return { ...state, people: 1, order: state.order.map(moved), did: [] }
}
function oneOver(state) {
  if (!isOneOver(state)) return
  const best = state.rules.goal ? state.points.indexOf(Math.max(...state.points)) : state.winner, score = state.points[best]
  const why = state.rules.goal ? 'Most points' : 'No cards left', computer = ONE_PLAYERS[best - state.people]
  if (state.people === 1) return computer ? { winner: false, why: `${computer} won`, score: state.rules.goal ? state.points[0] : undefined } : { winner: true, why, score }
  return computer ? { winner: false, why: `${computer} won` } : { winner: best, why, score }
}

// ---- Solitaire and Spider ----
// A card is its rank (0 is the ace) plus 13 times its deck of one suit. Spider has 8 of those, and how many suits there are depends on the match.
const SUITS = ['Spades', 'Hearts', 'Clubs', 'Diamonds'] // red and black take turns
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const RANK_NAMES = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' }
const HOME = 10, WASTE = 20, STOCK = 21 // places: 0 to 9 are the piles, 10 to 13 the foundations (in Spider 10 has the finished runs)
const SOLITAIRE_OPTIONS = {
  kind: ['Kind', 0, ['Klondike', 'Spider']],
  turn: ['Cards at a time', 0, ['One', 'Three']],
  passes: ['Times through the pile', 0, ['No limit', 'Three times', 'Once']],
  sure: ['Only deals that can be won', 1],
  suits: ['Suits', 0, ['One, easy', 'Two', 'Four, hard']],
  points: ['Points', 0, ['Standard', 'None']],
}
// Deals that were solved with three cards at a time and three times through the pile, so they work out with the other rules too: three signs each, a seed for newDice.
const SURE_DEALS = '10110210410710a10e10k10l10m10p10q10r10s10t10v10x10z11311411511911a11b11c11d11i11o11p11u11x12412712a12c12d12e12g12h12n12q12s12t12w12y13013113213513713813913a13c13e13h13i13k13n13o13s13t13u13v13w13x14314514814b14e14f14h14j14m14o14r14s14u14x14y14z15515615715915a15c15e15h15n15p15q15v16416816e16g16h16i16n16o16q16r16t16x16z17017a17d17k17o17p17v17x17y18018118218718918a18d18f18m18n18p18s18u18v18w18x18y19019319419519g19h19i19j19o19r19s19u19y1a11a21a31a41a61ad1ae1ah1am1ar1ay1b01b41b51b61bb1bh1br1bs1bu1bw1bz1c11c21c51ca1cc1cd1ck1cl1cn1cp1ct1cu1cx1cy1cz1d11d21d61df1dh1dn1dq1ds1dt1dw1dy1dz1e91ea1eb1ej1en1eo1ep1eq1et1ev1ex1f11f51f91fa1fe1ff1fl1fr1fw1fy1g51g71gd1gg1gi1gp1gr1gu1gw1h31h41h51h81h91hb1hd1he1hp1hu1hz1i11i31i51i71ic1ig1is1iu1ix1iy1j51j61j71j91ja1jd1je1jh1jj1jk1jp1jr1jv1k01k41k71kd1ke1kg1kk1kl1kn1ko1kt1kv1kw1kx1l01l21l41l51l61l81l91lc1ld1lj1lk1lt1lv1ly1m41m71mh1mj1mo1mq1mx1my1n11n61na1nd1ne1ng1nh1nk1nl1nm1ns1nx1o01o31o61o71ob1of1og1oi1oj1ol1on1oo1op1os1ov1ox1oy1oz1p01p11p21pa1pe1pg1ph1pl1pm1pq1pr1ps1pt1pw1pz1q01q11q41q61q71qf1qk1ql1qp1qr1r11r41r71ra1rj1rm1rn1rp1rs1rv1rx1rz1s11s31s51s91se1sf1sj1sm1so1sq1st1sw1t01t41t51t81t91ta1tc1th1ts1tz1u21u51ui1uk1ul1uu1uw1v01v11v31v81v91va1vk1vl1vp1vu1vv1vw1vy1w11w51w61w71w91wd1we1wi1wl1wx1x01x21x31x41x91xc1xe1xg1xi1xk1xo1xt1xu1xx1y21y61yc1yi1yl1ym1yn1yt1yz1z11z21z31z61z91za1zb1zd1ze1zf1zg1zj1zn1zo1zp1zu1zx1zz20620720820b20j20o20q20r20t20u20w20y20z21221721821d21h21i21m21y21z22022422722c22f22g22h22i22j22k22l22n22p22t22u22w22y23023323823b23h23l23o23q23r23t23w24024224624824b24h24j24k24l24m24o24p24r24x24z25025725a25e25f25h25m25p25q25t26026226326426a26b26e26f26k26p26s26w26z27227327527a27b27d27l27s27t27v27w27z28228428828d28f28h28i28k28l28m28n28p28u28v28w28x28z29029429f29q29s29u29w29z2a22a52a72a92aa2ac2ae2ag2ai2aj2ao2ap2at2au2aw2b12b82ba2bb2bc2bd'
const rankOf = card => card % 13
const suitOf = (state, card) => Math.floor(card / 13) % (state.suits || 4)
const isRed = (state, card) => suitOf(state, card) % 2 === 1
const cardName = (state, card) => `${RANK_NAMES[RANKS[rankOf(card)]] ?? RANKS[rankOf(card)]} of ${SUITS[suitOf(state, card)].toLowerCase()}`
const stackAt = (state, place) => place === STOCK ? state.stock : place === WASTE ? state.waste : place >= HOME ? state.home[place - HOME] : state.up[place]

// What a move does is a list of small steps that can be done and undone: [0, from, to, count] takes cards along, [1, pile] turns a card over,
// [2, from, to, count] takes them one by one, so that they end up the other way round, [3, more] counts the times through the pile, [4, more] the points.
function solitaireStep(state, [kind, a, b, n], isBack) {
  if (kind === 0) stackAt(state, isBack ? a : b).push(...stackAt(state, isBack ? b : a).splice(-n))
  if (kind === 1) isBack ? state.down[a].push(state.up[a].pop()) : state.up[a].push(state.down[a].pop())
  if (kind === 2) for (let i = 0; i < n; i++) stackAt(state, isBack ? a : b).push(stackAt(state, isBack ? b : a).pop())
  if (kind === 3) state.round += isBack ? -a : a
  if (kind === 4) state.score += isBack ? -a : a
}
/** Whether the last `n` cards of a pile go down one by one in one suit. */
const isRunOf = (state, pile, n) => pile.slice(-n).every((card, i, run) => !i || rankOf(run[i - 1]) === rankOf(card) + 1 && suitOf(state, run[i - 1]) === suitOf(state, card))
/** Whether the last `n` cards of a place may go to another one. */
function solitaireFits(state, from, to, n) {
  const stack = from === STOCK ? undefined : stackAt(state, from), card = stack?.at(-n)
  if (card === undefined || from === to) return false
  const target = stackAt(state, to)
  if (state.kind) { // Spider: a run of one suit, on any card that is one higher
    return isRunOf(state, stack, n) && (!target.length || rankOf(target.at(-1)) === rankOf(card) + 1)
  }
  if (to >= HOME) return n === 1 && (from < HOME || from === WASTE) && to - HOME === suitOf(state, card) && target.length === rankOf(card)
  if (from >= HOME && n !== 1) return false
  return target.length ? rankOf(target.at(-1)) === rankOf(card) + 1 && isRed(state, target.at(-1)) !== isRed(state, card) : rankOf(card) === 12
}
const isPlace = (state, place) => Number.isInteger(place) && (place >= 0 && place < state.up.length || !state.kind && (place === WASTE || place >= HOME && place < HOME + 4))

/** Does a move on the given state, and returns the steps it took, or nothing if it isn't allowed. */
function solitaireDo(state, move) {
  const steps = [], add = (...step) => { solitaireStep(state, step); steps.push(step) }
  const points = (count, least = 0) => { if (state.scored && Math.max(count, least - state.score)) add(4, Math.max(count, least - state.score)) }
  const turnOver = pile => {
    if (state.up[pile].length || !state.down[pile].length) return
    add(1, pile)
    if (!state.kind) points(5)
  }
  const finishRun = pile => {
    const all = state.up[pile]
    if (all.length < 13 || rankOf(all.at(-1)) || !isRunOf(state, all, 13)) return
    add(0, pile, HOME, 13)
    points(100)
    turnOver(pile)
  }
  const { from, to, n } = move
  if (move.type === 'deal' && state.kind) {
    if (state.stock.length < 10 || state.up.some(pile => !pile.length)) return
    points(-1)
    for (let pile = 0; pile < 10; pile++) add(2, STOCK, pile, 1)
    for (let pile = 0; pile < 10; pile++) finishRun(pile)
  } else if (move.type === 'deal') {
    if (state.stock.length) add(2, STOCK, WASTE, Math.min(state.deal, state.stock.length))
    else {
      if (!state.waste.length || state.most && state.round >= state.most) return
      add(2, WASTE, STOCK, state.waste.length)
      add(3, 1)
      if (state.deal === 1) points(-100)
      else if (state.round > 4) points(-20)
    }
  } else if (move.type === 'move') {
    if (!isPlace(state, from) || !isPlace(state, to) || !(Number.isInteger(n) && n > 0) || n > stackAt(state, from).length || !solitaireFits(state, from, to, n)) return
    if (state.kind) points(-1)
    else if (to >= HOME) points(10)
    else if (from >= HOME) points(from === WASTE ? 5 : -15)
    add(0, from, to, n)
    if (to < HOME && state.kind) finishRun(to)
    if (from < HOME) turnOver(from)
  } else return
  return steps
}
const copySolitaire = state => ({ ...state, stock: [...state.stock], waste: [...state.waste], home: state.home.map(pile => [...pile]), up: state.up.map(pile => [...pile]), down: state.down.map(pile => [...pile]) })
/** When every card on the table is open: the steps that bring all of them home, or nothing if that doesn't work out by itself. */
function solitaireEnding(given) {
  if (given.kind || given.down.some(pile => pile.length) || given.home.every(pile => pile.length === 13)) return
  const state = copySolitaire(given), steps = []
  for (let since = 0; since < 60;) {
    const from = [0, 1, 2, 3, 4, 5, 6, WASTE].find(place => stackAt(state, place).length && solitaireFits(state, place, HOME + suitOf(state, stackAt(state, place).at(-1)), 1))
    const did = solitaireDo(state, from === undefined ? { type: 'deal' } : { type: 'move', from, to: HOME + suitOf(state, stackAt(state, from).at(-1)), n: 1 })
    if (!did) return
    steps.push(...did)
    if (state.home.every(pile => pile.length === 13)) return steps
    since = from === undefined ? since + 1 : 0
  }
}

function solitaireStart(match) {
  const rule = name => chosenRule(match, SOLITAIRE_OPTIONS, name), kind = rule('kind'), { random } = match
  const sure = !kind && rule('sure') && rule('passes') < 2 && SURE_DEALS.length
  const seed = sure ? parseInt(SURE_DEALS.slice(Math.floor(random() * sure / 3) * 3).slice(0, 3), 36) : undefined
  const stock = mixed(Array.from({ length: kind ? 104 : 52 }, (_, i) => i), sure ? newDice(seed) : random), count = kind ? 10 : 7
  const up = [], down = []
  for (let pile = 0; pile < count; pile++) {
    down.push(stock.splice(0, kind ? pile < 4 ? 5 : 4 : pile))
    up.push(stock.splice(0, 1))
  }
  return {
    kind, suits: kind ? [1, 2, 4][rule('suits')] : 4, deal: rule('turn') ? 3 : 1, most: kind ? 0 : [0, 3, 1][rule('passes')], scored: !rule('points'),
    stock, waste: [], home: kind ? [[]] : [[], [], [], []], up, down, round: 1, moves: 0, undone: 0, score: kind && !rule('points') ? 500 : 0, past: [],
  }
}
function solitaireMove(given, move, seat, match) {
  const state = { ...copySolitaire(given), past: [...given.past] }
  if (solitaireOver(given)) return
  if (move?.type === 'undo' || move?.type === 'restart') {
    if (!state.past.length) return
    for (const steps of state.past.splice(move.type === 'undo' ? -1 : 0).reverse()) {
      for (const step of [...steps].reverse()) solitaireStep(state, step, true)
      state.moves--
    }
    state.undone++
    return state
  }
  if (move?.type === 'finish') {
    const steps = solitaireEnding(state)
    if (!steps) return
    for (const step of steps) solitaireStep(state, step)
    state.past.push(steps)
  } else {
    const steps = solitaireDo(state, move ?? {})
    if (!steps) return
    state.past.push(steps)
  }
  state.moves++
  return state
}
/** Whether something that was saved can be a state of this game. */
function isSolitaireState(state) {
  const { kind, suits, deal, most, stock, waste, home, up, down, past } = state, count = kind ? 10 : 7, places = value => isCount(value, 0, STOCK)
  return (kind === 0 || kind === 1) && [1, 2, 4].includes(suits) && [1, 3].includes(deal) && isCount(most, 0, 3) && [state.round, state.moves, state.undone, state.score].every(value => isCount(value)) &&
    up.length === count && down.length === count && home.length === (kind ? 1 : 4) && up.every((pile, i) => pile.length || !down[i].length) && areCards([stock, waste, ...home, ...up, ...down].flat(), kind ? 104 : 52) &&
    Array.isArray(past) && past.every(steps => Array.isArray(steps) && steps.every(([what, a, b, n]) => what === 0 || what === 2 ? places(a) && places(b) && isCount(n, 1, 104) : what === 1 ? isCount(a, 0, count - 1) : (what === 3 || what === 4) && Number.isInteger(a)))
}
const solitaireOver = ({ kind, home, score, scored }) => home.reduce((sum, { length }) => sum + length, 0) === (kind ? 104 : 52) ? { winner: true, why: 'Solved', score: scored ? score : undefined } : undefined

/** What could be done, the best first, as { from, to, n, worth }. Moves that lead nowhere are left out. */
function solitaireHints(state) {
  const found = [], add = (worth, from, to, n) => { if (solitaireFits(state, from, to, n)) found.push({ worth, from, to, n }) }
  const empty = state.up.findIndex(pile => !pile.length), last = place => stackAt(state, place).at(-1)
  const targets = state.up.map((_, i) => i).filter(to => state.up[to].length || to === empty)
  if (state.kind) {
    state.up.forEach((pile, from) => {
      if (!pile.length) return
      let n = 1
      while (n < pile.length && isRunOf(state, pile, n + 1)) n++
      const under = pile.at(-n - 1), card = pile.at(-n), isAll = n === pile.length, turns = isAll && state.down[from].length > 0
      for (const to of targets) {
        const top = last(to), isSame = top !== undefined && suitOf(state, top) === suitOf(state, card)
        if (top === undefined) {
          if (!isAll || turns) add(turns ? 30 : 10, from, to, n)
        } else if (isSame) add(80 + n + (turns ? 10 : 0), from, to, n)
        else if (under === undefined || rankOf(under) !== rankOf(card) + 1) add(isAll ? turns ? 60 : 50 : 40, from, to, n)
      }
    })
    return found.sort((a, b) => b.worth - a.worth)
  }
  const least = [1, 0].map(red => Math.min(...[0, 1, 2, 3].filter(suit => suit % 2 === red).map(suit => state.home[suit].length))) // of the other color
  for (const from of [WASTE, 0, 1, 2, 3, 4, 5, 6]) {
    const card = last(from)
    if (card === undefined) continue
    const length = from === WASTE ? 1 : state.up[from].length, hidden = from === WASTE ? 0 : state.down[from].length
    add(rankOf(card) < 2 || rankOf(card) <= least[isRed(state, card) ? 1 : 0] + 1 ? 100 : length === 1 && hidden ? 95 : 55, from, HOME + suitOf(state, card), 1)
    const needsRoom = [0, 1, 2, 3, 4, 5, 6].some(pile => pile !== from && state.down[pile].length && rankOf(state.up[pile][0]) === 12) || from !== WASTE && rankOf(state.waste.at(-1) ?? 0) === 12
    for (const to of targets) {
      if (from === WASTE) add(70, from, to, 1)
      else if (hidden) add(80 + hidden, from, to, length)
      else if (state.up[to].length && needsRoom) add(50, from, to, length)
      if (from === WASTE || !state.up[to].length) continue
      for (let n = 1; n < length; n++) { // part of a run, when the card below can go home then
        const under = state.up[from].at(-n - 1)
        if (rankOf(under) === state.home[suitOf(state, under)].length) add(45, from, to, n)
      }
    }
  }
  return found.sort((a, b) => b.worth - a.worth)
}
/** Whether nothing useful is left: no move on the table, and no card of the pile that could go anywhere. */
function isStuck(state) {
  if (solitaireHints(state).length || solitaireOver(state)) return false
  if (state.kind) return !state.stock.length
  const comes = state.most && state.round >= state.most ? state.stock : [...state.stock, ...state.waste]
  return !comes.some(card => {
    const probe = { ...state, waste: [card] }
    return solitaireFits(probe, WASTE, HOME + suitOf(state, card), 1) || state.up.some((_, to) => solitaireFits(probe, WASTE, to, 1))
  })
}

// ---- How the cards look ----
// Each face is an SVG picture that is drawn once, so it is sharp at any size and a card is only one element.
const cardPictures = new Map()
function cardPicture(name, width, height, draw) {
  if (!cardPictures.has(name)) cardPictures.set(name, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="Segoe UI Variable Display, Segoe UI, sans-serif">${draw()}</svg>`)}")`)
  return cardPictures.get(name)
}
const SUIT_SHAPES = [
  'M12 2C5 8 2.500 11 2.500 14.500a4.600 4.600 0 0 0 8.300 2.700C10.600 19.300 9.800 21 8.400 22h7.200c-1.400-1-2.200-2.700-2.400-4.800a4.600 4.600 0 0 0 8.300-2.700C21.500 11 19 8 12 2z',
  'M12 21.500C5 16 2 12.500 2 8.500a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8.500c0 4-3 7.500-10 13z',
  'M12 2a4.700 4.700 0 0 1 4.300 6.600 4.700 4.700 0 1 1-3.200 8.300c.2 2 .9 3.900 2.500 5.100H8.400c1.600-1.200 2.300-3.100 2.500-5.100a4.700 4.700 0 1 1-3.200-8.300A4.700 4.700 0 0 1 12 2z',
  'M12 1.500C14 5.500 17 9 20.500 12 17 15 14 18.500 12 22.500 10 18.500 7 15 3.500 12 7 9 10 5.500 12 1.500z',
]
const CARD_FACES = ['Classic', 'Large numbers', 'Four colors', 'Dark']
const CARD_BACKS = ['Waves', 'Checks', 'Vinyl', 'Stripes', 'Plain', 'Midnight']
const BACK_COLORS = { Blue: '#2d5f9e', Red: '#a83a3f', Green: '#2c7a55', Purple: '#6a4c9c', 'Highlight color': 'var(--accent)' }
const CARD_TABLES = {
  'Like the app': ['var(--tint)', 'var(--ink)'], 'Green felt': ['radial-gradient(#33855d, #1f5f41)', '#fff'], 'Blue felt': ['radial-gradient(#33679a, #1f4570)', '#fff'],
  Wine: ['radial-gradient(#8a3348, #5d1d2e)', '#fff'], Wood: ['repeating-linear-gradient(90deg, #0000 0 46px, #0002 46px 47px), linear-gradient(#8a5a36, #6d4326)', '#fff'], Slate: ['linear-gradient(#4a525d, #343a43)', '#fff'],
}
const shapeAt = (path, x, y, scale, more = '') => `<path transform="translate(${x} ${y}) scale(${scale})" d="${path}" ${more}/>`
const PIPS = { 2: [[50, 46], [50, 118]], 4: [[30, 46], [70, 46], [30, 118], [70, 118]], 9: [30, 70].flatMap(x => [46, 70, 94, 118].map(y => [x, y])) }
PIPS[3] = [...PIPS[2], [50, 82]]
PIPS[5] = [...PIPS[4], [50, 82]]
PIPS[6] = [...PIPS[4], [30, 82], [70, 82]]
PIPS[7] = [...PIPS[6], [50, 64]]
PIPS[8] = [...PIPS[7], [50, 100]]
PIPS[10] = [...PIPS[9], [50, 58], [50, 106]]
PIPS[9] = [...PIPS[9], [50, 82]]
/** A playing card. `isBig` leaves only what can be read on a very small one. */
function playingCard(rank, suit, face, isBig) {
  const isDark = face === 3, colors = isDark ? ['#eef1f5', '#ff8287'] : ['#1f2328', '#cc2d39'], color = face === 2 && suit > 1 ? ['#1b7a43', '#2261c2'][suit - 2] : colors[suit % 2]
  const name = RANKS[rank], shape = SUIT_SHAPES[suit], paper = isDark ? '#262b35' : '#fffdf8'
  return cardPicture(`card ${rank} ${suit} ${face} ${isBig}`, 100, 140, () => {
    const back = `<path fill="${paper}" d="M0 0h100v140H0z"/>`, text = (size, x, y) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" letter-spacing="${name === '10' ? -size * .06 : 0}" fill="${color}">${name}</text>`
    if (isBig || face === 1) return `${back}${text(46, 6, 40)}${shapeAt(shape, 64, 8, 1.3, `fill="${color}"`)}${shapeAt(shape, 15, 58, 2.9, `fill="${color}"`)}`
    const corner = text(29, 7, 28) + shapeAt(shape, name === '10' ? 40 : 30, 8, .88, `fill="${color}"`)
    const pips = rank === 0 ? shapeAt(shape, 50 - 31, 82 - 31, 2.6, `fill="${color}"`)
      : rank < 10 ? PIPS[rank + 1].map(([x, y]) => shapeAt(shape, x - 9.5, y - 9.5, .8, `fill="${color}"`)).join('')
      : `<rect x="17" y="38" width="66" height="92" rx="8" fill="${color}" fill-opacity=".09" stroke="${color}" stroke-opacity=".45" stroke-width="1.500"/>
        ${shapeAt(PIECES[['knight', 'queen', 'king'][rank - 10]], 50 - 30, 84 - 31, 2.5, `fill="${color}"`)}${shapeAt(shape, 20.5, 41, .5, `fill="${color}"`)}${shapeAt(shape, 67.5, 115, .5, `fill="${color}"`)}`
    return back + corner + pips
  })
}
/** The back of a playing card: white lines, so that the color below can be any. */
const cardBack = kind => cardPicture(`back ${kind}`, 100, 140, () => {
  const frame = '<rect x="6" y="6" width="88" height="128" rx="6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2"/>', fill = (size, height, pattern) => `<pattern id="p" width="${size}" height="${height}" patternUnits="userSpaceOnUse">${pattern}</pattern><rect x="10" y="10" width="80" height="120" rx="3" fill="url(#p)"/>`
  return [
    () => frame + fill(20, 10, '<path d="M0 2q5-4 10 0t10 0M0 7q5-4 10 0t10 0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.400"/>'),
    () => frame + fill(16, 16, '<path d="M8 0l8 8-8 8-8-8z" fill="#fff" fill-opacity=".3"/><circle cx="8" cy="8" r="1.500" fill="#fff" fill-opacity=".7"/>'),
    () => `${frame}<g fill="none" stroke="#fff" stroke-width="1.300">${[38, 33, 28, 23].map(r => `<circle cx="50" cy="70" r="${r}" stroke-opacity=".5"/>`).join('')}</g><circle cx="50" cy="70" r="14" fill="#fff" fill-opacity=".75"/><circle cx="50" cy="70" r="2.500" fill="#0008"/>`,
    () => frame + fill(10, 10, '<path d="M-2 2l4-4M0 10L10 0M8 12l4-4" stroke="#fff" stroke-opacity=".4" stroke-width="2.500"/>'),
    () => `${frame}<path transform="translate(32 52) scale(1.500)" d="M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.500" stroke-linejoin="round"/>`,
    () => `<linearGradient id="n" x2="0" y2="1"><stop stop-color="#0b1030"/><stop offset="1" stop-color="#2b2b63"/></linearGradient><path fill="url(#n)" d="M0 0h100v140H0z"/><g fill="none" stroke="#e8c46a"><rect x="5" y="5" width="90" height="130" rx="6" stroke-width="2"/><rect x="9" y="9" width="82" height="122" rx="4" stroke-opacity=".5"/></g>
      <path fill="#f0d184" d="M58 42a25 25 0 1 0 14 40 21 21 0 0 1-14-40z"/><g fill="#f6e3ae">${[[24, 28, 1.6], [76, 24, 1.1], [66, 56, 1.7], [80, 66, 1], [22, 104, 1.2], [44, 116, 1.6], [76, 108, 1.5], [60, 100, .9], [40, 22, .9], [18, 64, .9]].map(([x, y, s]) => shapeAt('M0-4L1-1 4 0 1 1 0 4-1 1-4 0-1-1z', x, y, s)).join('')}</g>`,
  ][kind]()
})

// The colors of ONE have a shape each, so that they can be told apart without seeing the color.
const ONE_LOOKS = ['Classic', 'Minimalist', 'Translucent', 'Gold']
const ONE_SHAPES = ['M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0z', 'M0-8.500L9.500 7.500H-9.500z', 'M-7.500-7.500h15v15h-15z', 'M0-11L3.200-3.200 11 0 3.200 3.200 0 11-3.200 3.200-11 0-3.200-3.200z']
const ONE_INKS = ['#d8405a', '#eda21c', '#1d9a76', '#3f63dd'], ONE_DEEP = ['#a82444', '#cf7f0a', '#0f6f58', '#2a45b0']
const oneShape = (color, x, y, scale, more = '') => shapeAt(ONE_SHAPES[color], x, y, scale, `stroke-linejoin="round" ${more}`)
/** The shape of a color, as a picture for a button or a label. */
const oneMark = color => `<svg viewBox="-12 -12 24 24" aria-hidden="true">${oneShape(color, 0, 0, 1, `fill="${ONE_INKS[color]}" stroke="${ONE_INKS[color]}" stroke-width="2"`)}</svg>`
function oneFace(card, look) {
  const kind = oneKind(card), color = oneColor(card)
  return cardPicture(`one ${look} ${color} ${kind}`, 100, 146, () => {
    const isWild = color === undefined, ink = isWild ? '#3a3f4d' : ONE_INKS[color], deep = isWild ? '#20232c' : ONE_DEEP[color]
    const sign = look === 1 ? ink : look === 3 ? 'url(#g)' : color === 1 ? '#3d2600' : '#fff' // white can't be read on yellow
    // What is on the card, around the middle 0, 0 and about 50 high.
    const arrow = 'M-20-11H12M4-19l9 8-9 8M20 11H-12M-4 3l-9 8 9 8', line = width => `fill="none" stroke="${sign}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`
    const four = (x, y, size) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => oneShape(i, x + a * size * 1.25, y + b * size * 1.25, size / 10, `fill="${ONE_INKS[i]}" stroke="${look === 1 ? ONE_INKS[i] : look === 3 ? '#f0cf7e' : '#fff'}" stroke-width="1.800"`)).join('')
    const text = (words, x, y, size) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${sign}">${words}</text>`
    const draw = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})">${kind === 'skip' ? `<path d="M-20-17L2 0-20 17zM0-17L20 0 0 17z" fill="${sign}"/><path d="M22-17v34" ${line(6)}/>` : kind === 'reverse' ? `<path d="${arrow}" ${line(6.5)}/>` : kind === 'two' ? text('+2', 0, 17, 50) : kind === 'four' ? text('+4', 0, 17, 50) : text(kind, 0, 24, 68)}</g>`
    const back = [
      () => `<linearGradient id="b" x2=".6" y2="1"><stop stop-color="${ink}"/><stop offset="1" stop-color="${deep}"/></linearGradient><path fill="url(#b)" d="M0 0h100v146H0z"/>${isWild ? '' : oneShape(color, 50, 80, 4.1, 'fill="#fff" fill-opacity=".2" stroke="#fff" stroke-opacity=".2" stroke-width="1.500"')}`,
      () => `<path fill="#fbfaf7" d="M0 0h100v146H0z"/><path fill="${isWild ? '#3a3f4d' : ink}" d="M0 136h100v10H0z"/>`,
      () => `<linearGradient id="b" x2="1"><stop stop-color="${ink}" stop-opacity=".95"/><stop offset=".35" stop-color="${ink}" stop-opacity=".8"/><stop offset="1" stop-color="${deep}" stop-opacity=".5"/></linearGradient><path fill="url(#b)" d="M0 0h100v146H0z"/><path fill="#fff" fill-opacity=".16" d="M0 0h100L0 92z"/><rect x="1.500" y="1.500" width="97" height="143" rx="8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.500"/>`,
      () => `<linearGradient id="g" x2="1" y2="1"><stop stop-color="#fff0bd"/><stop offset=".5" stop-color="#e0ad45"/><stop offset="1" stop-color="#ffe7a1"/></linearGradient><radialGradient id="b" cy=".55" r=".8"><stop stop-color="${ink}"/><stop offset=".95" stop-color="${isWild ? '#101218' : deep}"/></radialGradient><path fill="#14110c" d="M0 0h100v146H0z"/>
        <rect x="5" y="5" width="90" height="136" rx="7" fill="url(#b)" fill-opacity=".72" stroke="url(#g)" stroke-width="2.500"/>${isWild ? '' : oneShape(color, 50, 80, 3.9, 'fill="none" stroke="url(#g)" stroke-opacity=".75" stroke-width=".5"')}`,
    ][look]()
    const middle = kind === 'wild' ? four(50, 80, 17) : kind === 'four' ? four(50, 98, 12) + draw(50, 50, .95) : draw(50, 80, 1)
    const corner = isWild ? four(16, 19, 5) : `${kind.length > 1 ? draw(20, 21, kind === 'two' ? .5 : .4) : text(kind, 17, 32, 30)}${oneShape(color, 17, look === 3 ? 45 : 44, .62, look === 1 ? `fill="${ink}" stroke="${ink}" stroke-width="2"` : `fill="${look === 3 ? 'url(#g)' : sign}"`)}`
    return back + middle + corner
  })
}
const oneBack = look => cardPicture(`one back ${look}`, 100, 146, () => {
  const paper = ['#2b2f3d', '#e9e6df', '#39405a', '#14110c'][look], line = ['#fff', '#8d8a84', '#fff', '#e0ad45'][look]
  return `<path fill="${paper}" fill-opacity="${look === 2 ? .75 : 1}" d="M0 0h100v146H0z"/><rect x="6" y="6" width="88" height="134" rx="7" fill="none" stroke="${line}" stroke-opacity=".6" stroke-width="2"/>
    ${[0, 1, 2, 3].map(i => oneShape(i, 50 + [-20, 20, -20, 20][i], 73 + [-36, -36, 36, 36][i], 1.05, look === 3 ? 'fill="none" stroke="#e0ad45" stroke-width="1.600"' : `fill="${ONE_INKS[i]}" stroke="${ONE_INKS[i]}" stroke-width="2"`)).join('')}
    <text x="50" y="84" text-anchor="middle" font-size="31" font-weight="800" letter-spacing="2" fill="${line}">ONE</text>`
})

/** Three cards side by side, for the page with the achievements. */
function cardSample(...pictures) {
  const box = document.createElement('div')
  box.className = 'cardsample'
  box.append(...pictures.map(picture => Object.assign(document.createElement('i'), { style: `background-image: ${picture}` })))
  return box
}
MORE.styles.push('.cardsample { display: flex; align-items: center; justify-content: center } .cardsample i { flex: none; width: 34%; aspect-ratio: 100 / 143; border-radius: 5px; background-size: 100% 100%; box-shadow: 0 0 0 .6px #0006, 0 1px 3px #0005 } .cardsample i:nth-child(1) { rotate: -12deg; translate: 22% 3% } .cardsample i:nth-child(2) { z-index: 1 } .cardsample i:nth-child(3) { rotate: 12deg; translate: -22% 3% }')

// ---- Cards on the table ----
MORE.styles.push(`
  .playtable { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 6px; font-size: 13px } .playtable > .felt { position: relative; flex: 1; min-height: 0; overflow: hidden; border-radius: 14px; background: var(--felt); color: var(--on); touch-action: none; isolation: isolate }
  .playtable .felt:focus-visible { outline-offset: -2px }
  .playcard, .playtable .slot { position: absolute; left: 0; top: 0; width: var(--w); height: var(--h) } .playcard { transition: transform .22s cubic-bezier(.3, .8, .4, 1); cursor: pointer }
  .playcard i { position: absolute; inset: 0; border-radius: calc(var(--w) * .09); background-size: 100% 100%; box-shadow: 0 0 0 .6px #0006, 0 1px 2px #0003; transition: translate .12s } .playcard.closed { cursor: default }
  .playcard.flat i { box-shadow: none } .playcard.going { pointer-events: none }
  .playcard.held { transition: none; cursor: grabbing } .playcard.held i { box-shadow: 0 0 0 .6px #0006, 0 7px 14px #0006 }
  .playcard.dim i::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: #1118; opacity: .55 }
  .playcard.at i, .playcard.picked i, .playcard.hinted i { box-shadow: 0 0 0 2.5px var(--mark), 0 2px 6px #0005 } .playtable .slot.at, .playtable .slot.hinted { box-shadow: 0 0 0 2.5px var(--mark) }
  .playtable { --mark: #ffb020 } .playtable .felt:not(:focus-visible) .at:not(.picked) i { box-shadow: 0 0 0 .6px #0006, 0 1px 2px #0003 } .playtable .felt:not(:focus-visible) .slot.at:not(.hinted) { box-shadow: none }
  .playtable .slot { display: grid; place-items: center; border-radius: calc(var(--w) * .09); border: 1.5px solid color-mix(in srgb, var(--on) 26%, transparent) } .playtable .slot svg { width: 52%; height: auto; opacity: .3; fill: currentColor } .playtable .slot svg.line { fill: none }
  .playtable .spot { position: absolute; border-radius: 9px; box-shadow: 0 0 0 3px var(--mark); pointer-events: none }
  .playtable.still .playcard { transition: none } .playtable.noglide :is(.playcard, .playcard i) { transition: none }
  .playtable .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
  .cardbar { flex: none; display: flex; align-items: center; gap: 4px; min-height: 32px } .cardbar button { min-width: 34px; height: 32px; background: var(--tint) } .cardbar button:disabled { opacity: .35; pointer-events: none } .cardbar svg { width: 18px; height: 18px } .cardbar .wordy { display: flex; gap: 6px; padding: 0 12px; font-weight: 600 }
  .cardbar.thin { min-height: 0; justify-content: center } .cardbar.thin button { display: none } .cardbar.thin span { margin: 0; padding: 0 }
  .match:has(.playtable) > .who { display: none } .cardbar span { margin-left: auto; padding-right: 4px; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  .playtable .askcard { position: absolute; z-index: 5000; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; padding: 12px; border-radius: 16px; background: var(--bg); color: var(--ink); border: 1px solid var(--line); box-shadow: 0 6px 20px #0004; text-align: center; left: 50%; translate: -50% 0; width: max-content; max-width: min(calc(100% - 16px), 340px) }
  .playtable .askcard p { width: 100%; font-weight: 600 } .playtable .askcard button { height: 34px; padding: 0 14px; background: var(--tint); font-weight: 600 }
`)
/** Shows cards, and lets them be dragged, clicked and double-clicked. What may be done with them is asked:
 *  `grab(id)` tells which cards go along, `goals(ids)` where they may land as { key, x, y, w, h }, `drop(ids, key)` does it or returns false, `click(id, key)` gets a card or a free place, `twice(id)` the card of a double click. */
function newCardTable(view, { grab, goals, drop, click, twice, label }) {
  const { app, box } = view, { make } = app, root = make('div', '', 'playtable'), felt = make('div', '', 'felt'), voice = make('div', '', 'unseen')
  const cards = new Map(), isCalm = () => app.calm.matches
  let width = 0, height = 0, held, lastClick, settling, isSettling = false
  felt.tabIndex = 0
  felt.setAttribute('role', 'application')
  felt.setAttribute('aria-label', label)
  voice.setAttribute('aria-live', 'polite')
  root.append(felt, voice)
  box.append(root)

  const move = (card, x, y, turn = card.turn) => { card.element.style.transform = `translate(${x}px, ${y}px)${turn ? ` rotate(${turn}deg)` : ''}${card.scale === 1 ? '' : ` scale(${card.scale})`}` }
  const paint = ({ face }) => { face.style.backgroundImage = face.picture; face.style.backgroundColor = face.color }
  /** Puts a card on the table or moves it. `picture` is its face now, `color` what shines through a back, `level` what it lies on, `above` the same on its way, `wait` in ms, `from` where a new one comes from: { x, y, picture, color, turn }. */
  function place(id, x, y, { picture, color = 'transparent', level = 0, above = level, turn = 0, scale = 1, wait = 0, from, isOpen = true, isFlat = false } = {}) {
    let card = cards.get(id)
    const isNew = !card, moves = !isCalm() && !root.classList.contains('still')
    if (isNew) {
      const element = make('div', '', 'playcard'), face = make('i')
      element.append(face)
      cards.set(id, card = { id, element, face, x: from?.x ?? x, y: from?.y ?? y, turn: from?.turn ?? turn, scale })
      if (from?.picture) Object.assign(face, { picture: from.picture, color: from.color ?? 'transparent' })
      else Object.assign(face, { picture, color })
      paint(card)
      element.cardId = id
      felt.append(element)
    }
    const { element, face } = card, hasMoved = card.x !== x || card.y !== y || card.turn !== turn || card.scale !== scale
    element.classList.toggle('closed', !isOpen)
    element.classList.toggle('flat', isFlat)
    if (hasMoved && moves) {
      if (isNew) element.animate([{ transform: `translate(${card.x}px, ${card.y}px) rotate(${card.turn}deg)` }, {}], { duration: 260, delay: wait, fill: 'backwards', easing: 'cubic-bezier(.3, .8, .4, 1)' })
      element.style.transitionDelay = `${wait}ms`
      card.until = performance.now() + wait + 260
    }
    if (face.picture !== picture || face.color !== color) {
      const old = { backgroundImage: face.picture, backgroundColor: face.color }, next = { backgroundImage: picture, backgroundColor: color }
      Object.assign(face, { picture, color })
      paint(card)
      if (moves) face.animate([{ ...old, transform: 'none' }, { ...old, transform: 'scaleX(0)', offset: .5 }, { ...next, transform: 'scaleX(0)', offset: .5 }, { ...next, transform: 'none' }], { duration: 240, delay: wait, fill: 'backwards' })
    }
    Object.assign(card, { x, y, turn, scale, level })
    if (held?.isMoving && held.ids.includes(id)) return card
    move(card, x, y)
    element.style.zIndex = card.until > performance.now() ? 1000 + above : level // above the others on its way
    if (!isSettling) queueMicrotask(() => { // once for all that are placed together
      isSettling = false
      settle()
    })
    isSettling = true
    return card
  }
  /** Lays the cards down that have arrived. */
  function settle() {
    clearTimeout(settling)
    const now = performance.now()
    let next = Infinity
    for (const card of cards.values()) {
      const isLeaving = card.until - 130 > now // it is still near to where it was, and a click there is meant for what is below
      card.element.classList.toggle('going', isLeaving)
      if (card.until > now) next = Math.min(next, isLeaving ? card.until - 130 : card.until)
      else if (!held?.ids?.includes(card.id)) card.element.style.zIndex = card.level
    }
    if (next < Infinity) settling = setTimeout(settle, next - now + 10)
  }
  function remove(id) {
    if (held?.ids?.includes(id)) letGo()
    cards.get(id)?.element.remove()
    cards.delete(id)
  }
  /** A card that only flies from one place to another and is gone then. */
  function fly(picture, from, to, wait = 0) {
    if (isCalm() || box.ownerDocument.hidden) return
    const element = make('div', '', 'playcard'), face = make('i')
    face.style.backgroundImage = picture
    element.style.zIndex = 2000
    element.append(face)
    felt.append(element)
    element.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: `translate(${to.x}px, ${to.y}px) scale(.4)`, opacity: .4 }], { duration: 300, delay: wait, fill: 'both', easing: 'ease-in-out' }).onfinish = () => element.remove()
  }

  const spot = make('div', '', 'spot')
  const at = event => {
    const frame = felt.getBoundingClientRect(), scale = frame.width / felt.offsetWidth || 1
    return { x: (event.clientX - frame.left) / scale, y: (event.clientY - frame.top) / scale }
  }
  function letGo() {
    const { ids, isMoving } = held
    held = undefined
    spot.remove()
    if (!isMoving) return
    for (const id of ids) {
      const card = cards.get(id)
      if (!card) continue
      card.element.classList.remove('held')
      card.element.style.transitionDelay = ''
      card.until = performance.now() + 260
      card.element.offsetWidth // so that it glides from here
      move(card, card.x, card.y)
    }
    settle()
  }
  felt.onpointerdown = event => {
    if (event.button || held) return
    const id = event.target.closest?.('.playcard')?.cardId, key = event.target.closest?.('.slot')?.dataset.key
    if (id === undefined && key === undefined) return
    held = { id, key, ids: id === undefined ? undefined : grab(id), ...at(event), pointer: event.pointerId }
    try { felt.setPointerCapture(event.pointerId) } catch {}
  }
  felt.onpointermove = event => {
    if (!held || event.pointerId !== held.pointer) return
    if (!(event.buttons & 1)) return letGo()
    const now = at(event), dx = now.x - held.x, dy = now.y - held.y
    if (!held.isMoving) {
      if (!held.ids?.length || Math.hypot(dx, dy) < 5) return
      held.isMoving = true
      held.goals = goals(held.ids)
      held.ids.forEach((id, i) => {
        const { element } = cards.get(id)
        element.classList.add('held')
        element.style.zIndex = 3000 + i
      })
    }
    for (const id of held.ids) move(cards.get(id), cards.get(id).x + dx, cards.get(id).y + dy)
    const { x, y } = cards.get(held.ids[0]), left = x + dx, top = y + dy
    const covered = ({ x, y, w, h }) => Math.max(0, Math.min(x + w, left + width) - Math.max(x, left)) * Math.max(0, Math.min(y + h, top + height) - Math.max(y, top))
    const best = held.goals.map(goal => [covered(goal), goal]).sort(([a], [b]) => b - a)[0]
    held.goal = best?.[0] > 0 ? best[1] : undefined
    if (!held.goal) return spot.remove()
    Object.assign(spot.style, { left: `${held.goal.x}px`, top: `${held.goal.y}px`, width: `${held.goal.w}px`, height: `${held.goal.h}px`, zIndex: 2999 })
    if (!spot.isConnected) felt.append(spot)
  }
  felt.onpointerup = event => {
    if (!held || event.pointerId !== held.pointer) return
    const { id, key, ids, goal, isMoving } = held
    if (isMoving) {
      if (goal) { // where it is now is where it goes on from
        for (const id of ids) cards.get(id).element.classList.remove('held')
      }
      const isDone = goal && drop(ids, goal.key) !== false
      if (held) letGo()
      return isDone
    }
    held = undefined
    const now = performance.now(), isTwice = lastClick && now - lastClick.at < 300 && Math.hypot(event.clientX - lastClick.x, event.clientY - lastClick.y) < 6
    if (isTwice && twice?.(lastClick.id) === true) return void (lastClick = undefined)
    lastClick = { id, at: now, x: event.clientX, y: event.clientY }
    click(id, key)
  }
  felt.onpointercancel = felt.onlostpointercapture = () => { if (held) letGo() }

  return {
    root, felt, cards, place, remove, fly, isCalm,
    size(w, h) {
      if (w === width && h === height) return false
      width = w
      height = h
      root.style.setProperty('--w', `${w}px`)
      root.style.setProperty('--h', `${h}px`)
      return true
    },
    /** Does something without any movement. */
    still(action) {
      root.classList.add('still')
      action()
      felt.offsetWidth
      root.classList.remove('still')
    },
    look(table) {
      const [back, ink] = Object.values(CARD_TABLES)[table] ?? Object.values(CARD_TABLES)[0]
      root.style.setProperty('--felt', back)
      root.style.setProperty('--on', ink)
      root.classList.toggle('noglide', isCalm())
    },
    slot(key, x, y, picture = '', title = '') {
      let slot = [...felt.querySelectorAll('.slot')].find(slot => slot.dataset.key === String(key))
      if (!slot) {
        slot = make('div', '', 'slot')
        slot.dataset.key = key
        felt.append(slot)
      }
      if (slot.picture !== picture) slot.innerHTML = slot.picture = picture
      slot.title = title
      slot.style.transform = `translate(${x}px, ${y}px)`
      return slot
    },
    /** A short shake of the head: this doesn't go. */
    refuse(id) {
      if (!isCalm()) cards.get(id)?.face.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], 220)
    },
    say: words => { voice.textContent = words },
    close() {
      clearTimeout(settling)
      held = undefined
      root.remove()
    },
  }
}

// ---- ONE on the table ----
MORE.styles.push(`
  .onetable .rivals { position: absolute; inset: 6px 6px auto; display: flex; justify-content: space-evenly; gap: 6px; z-index: 900; pointer-events: none } .onetable .rival { position: relative; flex: 0 1 180px; min-width: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 0 7px; padding: 5px 8px 5px 5px; border-radius: 24px; background: color-mix(in srgb, var(--on) 9%, transparent) }
  .onetable .letter { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; color: #fff; font-weight: 700; font-size: 15px } .onetable .letter svg { width: 20px; height: 20px } .onetable .rival b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px } .onetable .rival small { white-space: nowrap; font-size: 12px; opacity: .85; font-variant-numeric: tabular-nums }
  .onetable .letter { grid-row: span 2 } .onetable :is(.rival, .myself .letter).turn { box-shadow: 0 0 0 2.5px var(--mark) } .onetable .rival.one::after { content: 'ONE'; position: absolute; right: 4px; bottom: -8px; padding: 0 7px; border-radius: 9px; background: var(--mark); color: #2b1a00; font-size: 11px; font-weight: 800; line-height: 18px }
  .onetable .glow { position: absolute; z-index: 0; border-radius: 50%; opacity: .5; background: radial-gradient(closest-side, var(--now), transparent); transition: background-color .2s; pointer-events: none }
  .onetable .now { position: absolute; z-index: 300; display: flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px 0 6px; border-radius: 12px; background: var(--bg); color: var(--ink); font-size: 12px; font-weight: 600; translate: -50% 0; white-space: nowrap } .onetable .now svg { width: 15px; height: 15px }
  .onetable .pileleft { position: absolute; z-index: 300; font-size: 12px; opacity: .85; translate: -50% 0; line-height: 24px; white-space: nowrap } .onetable .way { position: absolute; z-index: 1; width: 26px; height: 26px; margin: -13px; opacity: .6 } .onetable .way svg { width: 100%; height: 100% } .onetable .way.back { scale: -1 1 }
  .onetable .duesum { position: absolute; z-index: 400; display: grid; place-items: center; min-width: 30px; height: 30px; margin: -15px; padding: 0 7px; border-radius: 15px; background: #d8405a; color: #fff; font-weight: 800 }
  .onetable .myself { position: absolute; z-index: 900; left: 8px; right: 8px; display: flex; align-items: center; gap: 8px; pointer-events: none } .onetable .myself .letter { width: 30px; height: 30px; flex: none } .onetable .myself p { flex: 1; min-width: 0; line-height: 1.25; font-weight: 600 } .onetable .myself p small { display: block; font-size: 11.5px; font-weight: 400; opacity: .8 }
  .onetable .myself button { pointer-events: auto; flex: none; height: 32px; min-width: 0; padding: 0 12px; border-radius: 16px; background: var(--bg); color: var(--ink); font-weight: 600; box-shadow: 0 1px 4px #0004; white-space: nowrap } .onetable .myself button.call { background: var(--mark); color: #2b1a00; font-weight: 800; letter-spacing: .5px }
  .onetable .call-out { position: absolute; z-index: 4000; padding: 5px 12px; border-radius: 15px; background: var(--bg); color: var(--ink); font-weight: 700; box-shadow: 0 2px 8px #0005; translate: -50% -50%; pointer-events: none; white-space: nowrap } .onetable .call-out.loud { background: var(--mark); color: #2b1a00; font-size: 20px; font-weight: 800 }
  .onetable .colors { display: grid; grid-template-columns: 1fr 1fr } .onetable .colors p { grid-column: 1 / -1 } .onetable .colors button { display: flex; gap: 8px; justify-content: flex-start; min-width: 104px; height: 42px; border-radius: 13px } .onetable .askcard svg { width: 20px; height: 20px }
  .gamebox:has(> .gamecover:not([hidden])) .ending { display: none } .onetable table { width: 100%; border-spacing: 0 3px; text-align: left } .onetable td:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; padding-left: 14px } .onetable td small { opacity: .7 } .onetable tr.best { font-weight: 700 }
  .onetable .playcard.mine:not(.dim, .closed):hover i, .onetable .playcard.at i { translate: 0 -8px }
`)
const ONE_ICONS = {
  computer: '<svg viewBox="0 0 24 24" class="line"><path d="M5 8h14v10H5zM12 8V4M9 12.500v1M15 12.500v1M3 12v3M21 12v3"/></svg>',
  way: '<svg viewBox="0 0 24 24" class="line"><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5"/></svg>',
}
const oneName = card => {
  const kind = oneKind(card), color = ONE_COLORS[oneColor(card)], words = { skip: 'skip', reverse: 'reverse', two: 'draw two', wild: 'Wild', four: 'Wild draw four' }[kind] ?? kind
  return color ? `${color} ${words}` : words
}
function openOne(view) {
  const { app, match } = view, { make } = app, isLocal = match.mode === 'local'
  const table = newCardTable(view, { label: 'ONE. Arrows choose a card, Enter plays it, D draws, O says ONE', grab, goals, drop, click }), { felt, root } = table
  root.classList.add('onetable')
  const rivals = make('div', '', 'rivals'), glow = make('div', '', 'glow'), now = make('div', '', 'now'), left = make('div', '', 'pileleft'), way = make('div', '', 'way'), due = make('div', '', 'duesum'), mine = make('div', '', 'myself')
  way.innerHTML = ONE_ICONS.way
  felt.append(glow, rivals, now, left, way, due, mine)
  let state, seen, me, isShown = !isLocal, passing, waiting, ask, cursor, place = {}

  const nameOf = who => isComputer(state, who) ? ONE_PLAYERS[who - state.people] : view.player(who)?.name ?? `Player ${who + 1}`
  const isMe = who => !isLocal && who === me
  const colorOf = who => isComputer(state, who) ? ['#7a6fb0', '#4b8a8f', '#a06a52'][who - state.people] : view.player(who)?.color ?? 'var(--accent)'
  const letterOf = who => {
    const letter = make('span', isComputer(state, who) ? '' : view.player(who)?.letter ?? nameOf(who)[0], 'letter')
    if (isComputer(state, who)) letter.innerHTML = ONE_ICONS.computer
    letter.style.background = colorOf(who)
    return letter
  }
  const myHand = () => [...state.hands[me]].sort((a, b) => a - b)
  const isMyTurn = () => state.phase === 'play' && state.at === me && isShown && !passing
  const play = move => view.move(move, isLocal ? me : undefined) !== false

  /** What a player can do with a card from the hand: play it, if nothing has to be chosen first. */
  function playCard(card, color, other) {
    const kind = oneKind(card)
    if (!isMyTurn() || !oneFits(state, card)) {
      table.refuse(card)
      if (isMyTurn()) table.say(kind === 'four' && state.rules.four && !state.due ? 'Only when you have no card of the color in play' : `${oneName(card)} doesn't fit`)
      return false
    }
    if (oneColor(card) === undefined && color === undefined) {
      choose('Which color?', 'colors', ONE_COLORS.map((name, i) => ({ name, picture: oneMark(i), action: () => playCard(card, i, other) })), card)
      return true
    }
    if (kind === '7' && state.rules.seven && state.hands[me].length > 1 && other === undefined) {
      choose('Swap cards with', '', state.order.filter(who => who !== me).map(who => ({ name: `${nameOf(who)} (${state.hands[who].length})`, action: () => playCard(card, color, who) })), card)
      return true
    }
    return play({ type: 'play', card, color, other })
  }
  function closeAsk() {
    ask?.element.remove()
    ask = undefined
  }
  function choose(question, kind, choices, card) {
    closeAsk()
    const element = make('div', '', `askcard ${kind}`)
    element.append(make('p', question))
    for (const { name, picture = '', action } of choices) {
      const button = make('button')
      button.type = 'button'
      button.innerHTML = picture
      button.append(name)
      button.onclick = () => { closeAsk(); if (action() === false) draw(state) }
      element.append(button)
    }
    ask = { element, card }
    element.style.top = `${Math.max(6, place.top)}px`
    element.onkeydown = event => {
      event.stopPropagation()
      const all = [...element.querySelectorAll('button')], step = { ArrowRight: 1, ArrowDown: kind ? 2 : 1, ArrowLeft: -1, ArrowUp: kind ? -2 : -1 }[event.key]
      if (step) all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus()
      if (event.key === 'Escape') { closeAsk(); draw(state); felt.focus() }
    }
    felt.append(element)
    table.place(card, place.heap.x, place.heap.y, { picture: oneFace(card, look()), level: 990, scale: place.scale })
    element.querySelector('button').focus({ preventScroll: true })
  }

  const look = () => view.option('trayOneLook')
  const takes = () => state.drew === undefined && play({ type: 'draw' })
  function grab(id) {
    if (!isMyTurn() || ask) return
    if (typeof id === 'string') return id === 'pile 2' && state.drew === undefined ? [id] : undefined
    return state.hands[me].includes(id) ? [id] : undefined
  }
  function goals([id]) {
    if (typeof id === 'string') return [{ key: 'hand', x: 4, y: place.hand - 10, w: place.width - 8, h: place.height - place.hand + 6 }]
    return oneFits(state, id) ? [{ key: 'heap', x: place.heap.x - 16, y: place.heap.y - 20, w: place.w + 32, h: place.h + 40 }] : []
  }
  function drop([id], key) { return key === 'hand' ? takes() : playCard(id) }
  function click(id) {
    if (ask) return closeAsk(), draw(state)
    if (!isShown && !passing && state.phase === 'play' && state.hands[me].includes(id)) return show()
    if (!isMyTurn()) return
    if (typeof id === 'string') return void takes()
    if (state.hands[me].includes(id)) playCard(id)
  }
  function show() {
    isShown = true
    draw(state)
    felt.focus({ preventScroll: true })
  }

  /** What a player just did or had to take, next to them for a moment. */
  function callOut(who, words, isLoud) {
    const spot = who === undefined ? { x: place.width / 2, y: place.heap.y - place.grown - 20 } : who === me ? { x: place.width / 2, y: place.hand - 62 } : place.seats[who], element = make('div', words, `call-out${isLoud ? ' loud' : ''}`)
    if (!spot) return
    element.style.left = `${Math.min(place.width - 46, Math.max(46, spot.x))}px`
    element.style.top = `${spot.y + (who === me || who === undefined ? 0 : 34)}px`
    felt.append(element)
    const isCalm = table.isCalm()
    element.animate([{ opacity: 0, scale: isCalm ? 1 : .6 }, { opacity: 1, scale: 1, offset: .12 }, { opacity: 1, offset: .8 }, { opacity: 0 }], 1700).onfinish = () => element.remove()
  }
  function tellWhatHappened() {
    const words = []
    for (const { what, who, card, color, count, other, by } of state.did) {
      if (who !== undefined && !['skip', 'out'].includes(what)) words.push(nameOf(who))
      if (what === 'play') {
        words.push(`plays ${oneName(card)}`)
        if (color !== undefined) words.push(ONE_COLORS[color])
        view.sound('card')
      }
      if (what === 'one') callOut(who, 'ONE', true), view.sound('call')
      if (what === 'skip') callOut(who, state.order.length === 2 ? 'Misses a turn' : 'Skipped'), words.push(nameOf(who), 'misses a turn')
      if (what === 'turn') callOut(undefined, 'The other way round')
      if (what === 'swap') callOut(who, `Swaps with ${isMe(other) ? 'you' : nameOf(other)}`), view.sound('shuffle', .6)
      if (what === 'around') callOut(undefined, 'All cards move on'), view.sound('shuffle', .6)
      if (what === 'shuffle') view.sound('shuffle', .5)
      if (what === 'deal') view.sound('deal')
      if (what === 'take' || what === 'caught' || what === 'draw') {
        words.push(`takes ${count}`)
        view.sound('card', .6)
        if (what === 'take') callOut(who, `+${count}`)
        if (what === 'caught') callOut(who, `Caught: +${count}`), view.sound('flag')
        if (who !== me) for (let i = 0; i < Math.min(count, 4); i++) table.fly(oneBack(look()), place.pile, { x: place.seats[who].x - place.w / 2, y: place.seats[who].y - place.h / 2 }, i * 90)
      }
    }
    table.say(words.join(' '))
  }

  function layOut() {
    const width = felt.clientWidth, height = felt.clientHeight, isSmall = height < 330, top = (isSmall ? 50 : 62)
    const w = Math.round(Math.min(118, Math.max(38, Math.min(width * .2, (height - top) * .195)))), h = Math.round(w * 1.46)
    const count = state.hands[me].length, rows = Math.min(3, Math.max(1, Math.ceil((count - 1) * w * .32 / (width - 16 - w)))), lift = Math.round(h * .42)
    const hand = height - h - (rows - 1) * lift - 8, bottom = hand - 44, middle = Math.round(top + Math.max(0, bottom - top - h - 26) / 2), scale = Math.max(1, Math.min(1.3, (bottom - top - 50) / h, width / w / 3.9)), grown = h * (scale - 1) / 2
    place = { width, height, w, h, scale, grown, rows, lift, hand, top, pile: { x: Math.round(width / 2 - w * (.5 + .8 * scale)), y: middle }, heap: { x: Math.round(width / 2 + w * (.8 * scale - .5)), y: middle }, seats: {} }
    const others = state.order.filter(who => who !== me), from = state.order.indexOf(me), n = state.order.length
    place.others = Array.from({ length: n - 1 }, (_, i) => state.order[(from + 1 + i) % n]) // in the order of their turns
    place.others.forEach((who, i) => { place.seats[who] = { x: width * (i + .5) / others.length, y: top / 2 } })
    table.size(w, h)
  }
  const button = (words, title, action, kind = '') => {
    const element = make('button', words, kind)
    element.type = 'button'
    element.title = title
    element.onclick = action
    return element
  }
  const pointsOf = who => state.rules.goal ? `${state.points[who]} points` : ''

  function drawSigns() {
    const isOver = state.phase === 'end'
    rivals.replaceChildren(...place.others.map(who => {
      const count = state.hands[who].length, element = make('div', '', 'rival'), isNow = !isOver && state.at === who
      element.classList.toggle('turn', isNow)
      element.classList.toggle('one', count === 1 && state.forgot !== who)
      element.append(letterOf(who), make('b', nameOf(who)), make('small', [`${count} ${count === 1 ? 'card' : 'cards'}`, state.rules.goal && place.others.length < 3 ? state.points[who] + ' points' : ''].filter(Boolean).join(' \u2022 ')))
      element.title = [nameOf(who), isComputer(state, who) ? 'played by the computer' : '', `${count} ${count === 1 ? 'card' : 'cards'}`, pointsOf(who)].filter(Boolean).join(', ')
      return element
    }))
    const { heap, pile, w, h } = place, size = w * 2.8 * place.scale
    root.style.setProperty('--now', ONE_INKS[state.color])
    Object.assign(glow.style, { width: `${size}px`, height: `${size}px`, left: `${heap.x + w / 2 - size / 2}px`, top: `${heap.y + h / 2 - size / 2}px` })
    now.innerHTML = oneMark(state.color)
    now.append(ONE_COLORS[state.color])
    now.title = `The color in play is ${ONE_COLORS[state.color].toLowerCase()}`
    Object.assign(now.style, { left: `${heap.x + w / 2}px`, top: `${heap.y + h + place.grown + 5}px` })
    left.textContent = state.pile.length
    left.title = `${state.pile.length} cards left to draw`
    Object.assign(left.style, { left: `${pile.x + w / 2}px`, top: `${pile.y + h + place.grown + 4}px` })
    way.hidden = state.order.length < 3
    way.title = state.way > 0 ? 'The turns go to the right' : 'The turns go to the left'
    way.classList.toggle('back', state.way < 0)
    Object.assign(way.style, { left: `${Math.min(place.width - 20, heap.x + w * (1.25 + .5 * place.scale))}px`, top: `${heap.y + h / 2}px` })
    due.hidden = !state.due
    due.textContent = `+${state.due}`
    Object.assign(due.style, { left: `${pile.x + w + place.grown / 2}px`, top: `${pile.y + 4 - place.grown}px` })

    const fits = state.at === me && state.hands[me].some(card => oneFits(state, card)), isMine = state.at === me && !isOver, words = make('p')
    words.append(isOver ? 'The round is over' : !isShown && !passing ? `${nameOf(me)}, it's your turn` : !isMine ? `${nameOf(state.at)}'s turn`
      : state.due ? fits ? `Take ${state.due}, or put a draw card on top` : `Nothing to put on top. Take ${state.due}` : state.drew !== undefined ? 'It fits. Play it, or keep it' : fits ? 'Your turn' : 'Nothing fits. Draw a card')
    const detail = [isLocal ? nameOf(me) : '', pointsOf(me)].filter(Boolean).join(' \u2022 ')
    if (detail && isShown) words.append(make('small', detail))
    const letter = letterOf(me), buttons = []
    letter.classList.toggle('turn', isMine)
    if (!isOver) {
      if (!isShown && !passing) buttons.push(button('Show my cards', 'Nobody else should look now', show, 'call'))
      else {
        if (canCall()) buttons.push(button('ONE', 'Say that you have one card left (O)', () => play({ type: 'one' }), 'call'))
        if (canCatch()) buttons.push(button(`Catch ${nameOf(state.forgot)}`, 'They have one card left and did not say so (C)', () => play({ type: 'catch' }), 'call'))
        if (isMyTurn() && state.drew !== undefined) buttons.push(button('Keep it', 'Keep the card and end your turn (K)', () => play({ type: 'keep' })))
        else if (isMyTurn() && state.due) buttons.push(button(`Take ${state.due}`, 'Draw the cards (D)', takes))
      }
    }
    const isFocused = mine.contains(document.activeElement)
    mine.replaceChildren(letter, words, ...buttons)
    if (isFocused) felt.focus({ preventScroll: true })
    mine.style.top = `${place.hand - 42}px`
    mine.style.left = mine.style.right = `${Math.max(8, (place.width - place.w * 7.5) / 2)}px`
  }
  const canCall = () => isShown && state.phase === 'play' && !state.said[me] && (state.forgot === me || isMyTurn() && state.hands[me].length === 2 && state.hands[me].some(card => oneFits(state, card)))
  const canCatch = () => isShown && state.phase === 'play' && state.forgot !== undefined && state.forgot !== me && !(isLocal && passing)

  function drawEnd() {
    root.querySelector('.ending')?.remove()
    if (state.phase !== 'end') return
    const element = make('div', '', 'askcard ending'), list = make('table'), isDone = isOneOver(state)
    for (const who of [...state.order].sort((a, b) => state.points[b] - state.points[a])) {
      const row = list.insertRow(), count = state.hands[who].length
      row.className = who === state.winner ? 'best' : ''
      row.insertCell().textContent = nameOf(who)
      row.insertCell().append(make('small', count ? `${count} left` : 'out'))
      row.insertCell().textContent = `${state.points[who]}`
    }
    element.append(make('p', isMe(state.winner) ? 'You win this round' : `${nameOf(state.winner)} wins this round`), list)
    if (!isDone) {
      const next = button('Next round', 'Deal again (Enter)', () => play({ type: 'next', n: state.n }))
      next.classList.add('strong')
      element.append(next)
    }
    felt.append(element)
    element.style.top = `${place.top}px`
  }

  /** The computer players take their turns after a moment. In a room the host's copy moves them, and the guest's only when nothing comes. */
  function wakeComputers() {
    clearTimeout(waiting)
    waiting = undefined
    if (view.box.ownerDocument.hidden || state.phase !== 'play' || !isComputer(state, state.at)) return
    const pace = [1900, 1100, 550][view.option('trayOnePace')] ?? 1100, { n } = state
    const wait = (state.forgot !== undefined && !isComputer(state, state.forgot) ? Math.max(2600, pace) : state.forgot !== undefined ? pace + 1300 : pace) + (match.mode === 'room' && me ? 4000 : 0)
    const go = () => { // refused while the other person is away: then it is tried again
      if (state.n === n && !view.move({ type: 'go', n }) && !app.games?.match()?.result) waiting = setTimeout(go, 2500)
    }
    waiting = setTimeout(go, wait)
  }

  function draw(next, { isNew } = {}) {
    state = next
    const isChanged = seen !== state.n, isFirst = seen === undefined
    if (!isLocal) me = view.mine() ?? 0
    else {
      const turn = state.phase === 'play' && !isComputer(state, state.at) ? state.at : me ?? 0
      if (me === undefined) me = turn
      clearTimeout(passing)
      passing = undefined
      if (turn !== me && !isShown) me = turn
      else if (turn !== me) passing = setTimeout(() => { // the one who played still sees what came of it
        passing = undefined
        me = state.at
        isShown = false
        cursor = undefined
        for (const id of table.cards.keys()) if (typeof id === 'number' && !state.heap.includes(id)) table.remove(id)
        draw(state)
      }, state.forgot === me ? 3200 : 1300)
    }
    if (ask && !(isMyTurn() && state.hands[me].includes(ask.card) && !isChanged)) closeAsk()
    table.look(view.option('trayOneTable'))
    layOut()
    const { heap, pile, w, width, rows, lift, hand } = place, back = oneBack(look()), moved = state.did.find(({ what }) => what === 'swap' || what === 'around'), isDealt = isChanged && state.did.some(({ what }) => what === 'deal') && (!isFirst || isNew)
    for (let i = 0; i < 3; i++) {
      if (state.pile.length > 2 - i) table.place(`pile ${i}`, pile.x + i * 1.5, pile.y - i * 1.5, { picture: back, level: i, scale: place.scale, isOpen: false }).element.title = i === 2 ? 'Draw a card (D)' : ''
      else table.remove(`pile ${i}`)
    }
    table.cards.get('pile 2')?.element.classList.toggle('hinted', isMyTurn() && state.drew === undefined && !state.hands[me].some(card => oneFits(state, card)))
    const mineNow = myHand(), heaped = state.heap.slice(-4), played = isChanged && !isFirst && state.did.find(({ what }) => what === 'play')
    for (const id of table.cards.keys()) if (typeof id === 'number' && !mineNow.includes(id) && !heaped.includes(id)) table.remove(id)
    heaped.forEach((card, i) => {
      const seat = played?.card === card && played.who !== me && place.seats[played.who], turn = i || state.heap.length > 4 ? card * 37 % 23 - 11 : 0
      const { element } = table.place(card, heap.x, heap.y, { picture: oneFace(card, look()), level: 10 + i, turn, scale: place.scale, from: seat ? { x: seat.x - w / 2, y: seat.y - 20, picture: back } : undefined })
      element.classList.remove('mine', 'dim', 'at')
      element.title = i === heaped.length - 1 ? oneName(card) : ''
    })
    // The hand, in up to three rows when there are many.
    const perRow = Math.ceil(mineNow.length / rows), helps = view.option('trayOneHelp') && isMyTurn()
    let fresh = 0
    mineNow.forEach((card, i) => {
      if (ask?.card === card) return
      const row = Math.floor(i / perRow), count = Math.min(perRow, mineNow.length - row * perRow), step = Math.min(w * .8, (width - 16 - w) / Math.max(1, count - 1))
      const x = Math.round(width / 2 - (w + step * (count - 1)) / 2 + step * (i - row * perRow)), isFresh = !table.cards.has(card)
      const from = isFresh && isChanged && (!isFirst || isNew) ? moved ? { x: width / 2, y: 0, picture: back } : { ...pile, picture: back } : undefined
      const { element } = table.place(card, x, hand + row * lift, { picture: isShown ? oneFace(card, look()) : back, level: 100 + i, isOpen: isShown, from, wait: from ? fresh++ * (isDealt ? 55 : 110) : 0 })
      element.classList.add('mine')
      element.classList.toggle('dim', Boolean(helps && !oneFits(state, card)))
      element.classList.toggle('at', isShown && i === cursor)
      element.title = isShown ? oneName(card) : ''
    })
    if (cursor >= mineNow.length) cursor = mineNow.length - 1
    drawSigns()
    drawEnd()
    if (isChanged) {
      seen = state.n
      if (!isFirst || isNew) tellWhatHappened()
      wakeComputers()
    }
    return state.phase === 'end' ? 2000 : 0
  }
  felt.onkeydown = event => {
    if (event.target !== felt || event.ctrlKey || event.altKey || event.metaKey || !state) return
    const hand = myHand(), step = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[event.key]
    const actions = {
      Enter: () => state.phase === 'end' ? !isOneOver(state) && play({ type: 'next', n: state.n }) : !isShown ? show() : cursor !== undefined && playCard(hand[cursor]), d: () => isMyTurn() && takes(), ArrowDown: () => isMyTurn() && takes(),
      o: () => canCall() && play({ type: 'one' }), c: () => canCatch() && play({ type: 'catch' }), k: () => isMyTurn() && state.drew !== undefined && play({ type: 'keep' }),
    }
    actions[' '] = actions.ArrowUp = actions.Enter
    const action = actions[event.key] ?? actions[event.key.toLowerCase()]
    if (step && isShown && hand.length) {
      cursor = cursor === undefined ? 0 : Math.min(hand.length - 1, Math.max(0, cursor + step))
      table.say(`${oneName(hand[cursor])}${isMyTurn() ? oneFits(state, hand[cursor]) ? ', fits' : ', does not fit' : ''}`)
      draw(state)
    } else if (action) action()
    else return
    event.preventDefault()
    event.stopPropagation()
  }
  const onSeen = () => { if (state) wakeComputers() }
  const pages = new Set([document, view.box.ownerDocument])
  for (const page of pages) page.addEventListener('visibilitychange', onSeen)
  return {
    draw, resize: () => { if (state) table.still(() => draw(state)) },
    close() {
      clearTimeout(passing)
      clearTimeout(waiting)
      for (const page of pages) page.removeEventListener('visibilitychange', onSeen)
      table.close()
    },
  }
}

// ---- Solitaire and Spider on the table ----
const CARD_ICONS = {
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9', hint: 'M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-3.600 10.800c.7.600 1.100 1.300 1.100 2.200h5c0-.900.4-1.600 1.100-2.200A6 6 0 0 0 12 3z', finish: 'M12 19V6M6 12l6-6 6 6M5 21h14',
  again: 'M19 12a7 7 0 1 1-2.200-5.100L19 9M19 4v5h-5', none: 'M7 7l10 10M17 7L7 17',
}
MORE.icons.cardundo = CARD_ICONS.undo
MORE.icons.cardhint = CARD_ICONS.hint
const cardIcon = name => `<svg viewBox="0 0 24 24" class="line" aria-hidden="true"><path d="${CARD_ICONS[name]}"/></svg>`
function openSolitaire(view) {
  const { app } = view, { make } = app
  const table = newCardTable(view, { label: 'Cards. Arrows move, Enter takes and puts down, Space deals, F sends a card home, U takes back, H gives a hint', grab, goals, drop, click, twice }), { felt, root } = table
  const bar = make('div', '', 'cardbar'), facts = make('span'), tool = (name, title, action) => {
    const button = make('button')
    button.type = 'button'
    button.innerHTML = cardIcon(name)
    button.title = title
    button.setAttribute('aria-label', title)
    button.onclick = action
    return button
  }
  const undo = tool('undo', 'Take back (U)', () => move({ type: 'undo' })), hint = tool('hint', 'Give me a hint (H)', showHint), finish = tool('finish', 'Bring all cards home', () => move({ type: 'finish' }))
  finish.classList.add('wordy')
  finish.append('Finish')
  bar.append(undo, hint, finish, facts)
  root.append(bar)
  root.classList.add('solotable')
  let state, spots = {}, size = {}, seen, hints, hintAt = 0, hinting, cursor, picked, ending
  const isSmall = () => Boolean(root.closest('.small')) // the window has its own row for the buttons

  const move = move => {
    if (view.move(move) !== false) return true
    return false
  }
  const placeOf = id => [...state.up.keys(), WASTE, STOCK, ...state.home.map((_, i) => HOME + i)].find(place => stackAt(state, place).includes(id)) ?? state.down.findIndex(pile => pile.includes(id))
  /** How many cards go along with this one, when it can be taken. */
  function runAt(id) {
    const from = placeOf(id), stack = stackAt(state, from), n = stack.length - stack.indexOf(id)
    if (from === STOCK || !stack.includes(id) || state.kind && (from >= HOME || !isRunOf(state, stack, n)) || from >= HOME && n > 1) return
    return { from, n, ids: stack.slice(-n) }
  }
  function grab(id) { return solitaireOver(state) ? undefined : runAt(id)?.ids }
  function goals(ids) {
    const { from, n } = runAt(ids[0]), all = [...state.up.keys(), ...state.kind ? [] : [HOME, HOME + 1, HOME + 2, HOME + 3]]
    return all.filter(to => solitaireFits(state, from, to, n)).map(to => {
      const { x, y } = spots[to], last = table.cards.get(stackAt(state, to).at(-1)), bottom = (to < HOME ? last?.y ?? y : y) + size.h
      return { key: to, x, y: to < HOME ? last?.y ?? y : y, w: size.w, h: bottom - (to < HOME ? last?.y ?? y : y) }
    })
  }
  function drop(ids, to) { return move({ type: 'move', ...pick(runAt(ids[0])), to }) }
  const pick = ({ from, n }) => ({ from, n })
  /** Where a click sends these cards: what helps the most, and else any place where they fit. */
  function bestFor(from, n) {
    const helpful = solitaireHints(state).find(hint => hint.from === from && hint.n === n)
    if (helpful) return helpful.to
    const all = [...state.up.keys()].filter(to => solitaireFits(state, from, to, n)), card = stackAt(state, from).at(-1)
    return all.find(to => state.up[to].length) ?? (!state.kind && from < HOME && n === 1 && solitaireFits(state, from, HOME + suitOf(state, card), 1) ? HOME + suitOf(state, card) : n === stackAt(state, from).length && from < HOME && !state.down[from].length ? undefined : all[0])
  }
  function deal() {
    if (state.kind && state.stock.length && state.up.some(pile => !pile.length)) return tell('Put a card on each free place first')
    if (!move({ type: 'deal' }) && !state.kind && state.waste.length) tell('The pile may not be turned over again')
  }
  function click(id, key) {
    if (!state || solitaireOver(state)) return
    const place = id === undefined ? Number(key) : placeOf(id)
    if (place === STOCK) return deal()
    if (picked && !view.option('traySolitaireClick')) return putDown(place)
    const run = id !== undefined && runAt(id)
    if (!run) return id !== undefined && place < HOME && table.refuse(id)
    if (!view.option('traySolitaireClick')) return pickUp(run)
    const to = bestFor(run.from, run.n)
    if (to === undefined) run.ids.forEach(table.refuse)
    else move({ type: 'move', ...pick(run), to })
  }
  /** The second click: the card goes home from wherever the first one sent it. */
  function twice(id) {
    if (id === undefined || state.kind || solitaireOver(state)) return false
    const run = runAt(id)
    if (run?.from >= HOME && run.from < WASTE) return true // it is there already, and the card that was below it stays
    return Boolean(run?.n === 1 && run.from < HOME && goHome(run.from))
  }
  const goHome = from => {
    const card = stackAt(state, from).at(-1), to = card === undefined ? HOME : HOME + suitOf(state, card)
    return !state.kind && solitaireFits(state, from, to, 1) && move({ type: 'move', from, to, n: 1 })
  }
  function pickUp(run) {
    picked = run
    draw(state)
  }
  function putDown(to) {
    const { from, n } = picked
    picked = undefined
    const home = to >= HOME && to < WASTE && !state.kind ? HOME + suitOf(state, stackAt(state, from).at(-n)) : to
    if (from === to || !move({ type: 'move', from, n, to: home })) draw(state)
  }

  let telling
  function tell(words, ...buttons) {
    root.querySelector('.askcard')?.remove()
    clearTimeout(telling)
    if (!words) return
    const element = make('div', '', 'askcard')
    element.append(make('p', words), ...buttons)
    element.style.bottom = '8px'
    felt.append(element)
    table.say(words)
    if (!buttons.length) telling = setTimeout(() => element.remove(), 2600)
  }
  const wordy = (words, title, action) => {
    const button = make('button', words)
    button.type = 'button'
    button.title = title
    button.onclick = action
    return button
  }
  function clearHint() {
    clearTimeout(hinting)
    for (const element of root.querySelectorAll('.hinted')) element.classList.remove('hinted')
  }
  function showHint() {
    clearHint()
    if (solitaireOver(state)) return
    hints ??= solitaireHints(state)
    const canDeal = state.kind ? state.stock.length && state.up.every(pile => pile.length) : state.stock.length || state.waste.length && !(state.most && state.round >= state.most)
    if (!hints.length && !canDeal) return tell(state.stock.length ? 'Put a card on each free place first' : 'I see no useful move', ...state.stock.length ? [] : [wordy('Take back', 'Take the last move back', () => move({ type: 'undo' }))])
    const { from, to, n } = hintAt < hints.length ? hints[hintAt] : canDeal ? { from: STOCK } : hints[hintAt = 0]
    hintAt = (hintAt + 1) % (hints.length + (canDeal ? 1 : 0))
    const marks = from === STOCK ? [] : [...stackAt(state, from).slice(-n)]
    const target = from === STOCK ? undefined : stackAt(state, to).at(-1), goal = target === undefined ? felt.querySelector(`.slot[data-key="${from === STOCK ? STOCK : to}"]`) : table.cards.get(target).element
    if (from === STOCK && state.stock.length) table.cards.get(state.stock.at(-1)).element.classList.add('hinted')
    else goal?.classList.add('hinted')
    for (const id of marks) {
      const { element, face, x, y } = table.cards.get(id), dx = spots[to].x - x, dy = (table.cards.get(target)?.y ?? spots[to].y) - y, far = Math.hypot(dx, dy) || 1
      element.classList.add('hinted')
      if (!table.isCalm()) face.animate([{ translate: '0 0' }, { translate: `${dx / far * 12}px ${dy / far * 12}px` }, { translate: '0 0' }], { duration: 500, iterations: 2, easing: 'ease-in-out' })
    }
    table.say(from === STOCK ? state.kind ? 'Deal the next cards' : 'Turn over the next card' : `${cardName(state, marks[0])} to ${target === undefined ? 'the free place' : cardName(state, target)}`)
    hinting = setTimeout(clearHint, 1800)
  }

  function drawFacts() {
    const words = [app.clock(Math.floor(view.time().total)), `${state.moves} ${state.moves === 1 ? 'move' : 'moves'}`]
    if (state.scored) words.push(`${state.score} ${felt.clientWidth > 330 ? 'points' : 'pts'}`)
    if (state.most) words.push(`${felt.clientWidth > 330 ? 'round ' : ''}${state.round}/${state.most}`)
    facts.textContent = words.join(' \u2022 ')
    facts.title = [`Time ${words[0]}`, ...words.slice(1)].join(', ')
  }
  function layOut() {
    const width = felt.clientWidth, height = felt.clientHeight, columns = state.up.length, isSpider = state.kind === 1, least = isSpider ? 2 : width < 400 ? 4 : 6
    const w = Math.max(20, Math.floor(Math.min(130, (width - least * (columns + 1)) / columns, height / (1.4 * (isSpider ? 4.2 : 4.1))))), h = Math.round(w * 1.4)
    const gap = Math.min(w * .28, (width - w * columns) / (columns + 1)), left = (width - w * columns - gap * (columns - 1)) / 2, top = Math.max(4, Math.min(16, height * .014)), x = column => Math.round(left + column * (w + gap)), below = top + h + Math.max(6, h * .1)
    size = { w, h, gap, top, below, height }
    spots = {}
    for (let i = 0; i < columns; i++) spots[i] = { x: x(i), y: below }
    if (isSpider) Object.assign(spots, { [HOME]: { x: x(0), y: top }, [STOCK]: { x: x(9), y: top } })
    else Object.assign(spots, { [STOCK]: { x: x(0), y: top }, [WASTE]: { x: x(1), y: top } }, Object.fromEntries([0, 1, 2, 3].map(i => [HOME + i, { x: x(3 + i), y: top }])))
    return table.size(w, h)
  }

  function draw(next, { isNew, last } = {}) {
    state = next
    const isChanged = seen !== state, isFirst = seen === undefined, before = seen
    seen = state
    if (isChanged) {
      clearHint()
      hints = undefined
      hintAt = 0
      picked = undefined
      tell()
    }
    table.look(view.option('traySolitaireTable'))
    bar.classList.toggle('thin', !isSmall())
    layOut()
    root.style.setProperty('--back', Object.values(BACK_COLORS)[view.option('traySolitaireColor')] ?? BACK_COLORS.Blue)
    const { w, h, height, below } = size, face = view.option('traySolitaireFace'), back = { picture: cardBack(view.option('traySolitaireBack')), color: 'var(--back)', isOpen: false }, isBig = w < 40
    const faceOf = card => playingCard(rankOf(card), suitOf(state, card), face, isBig), isDealt = isFirst && isNew, isSpiderDeal = state.kind && !isFirst && isChanged && before.stock.length === state.stock.length + 10
    const order = last?.type === 'finish' && isChanged ? state.past.at(-1).filter(step => step[0] === 0 && step[2] >= HOME) : undefined
    let level = 0
    const put = (id, x, y, more) => {
      const card = table.place(id, x, y, { level: level++, from: isDealt ? { ...spots[STOCK], ...back } : undefined, ...more })
      card.element.classList.toggle('picked', Boolean(picked?.ids.includes(id)))
      return card
    }
    // The places without cards.
    for (const pile of state.up.keys()) table.slot(pile, spots[pile].x, below)
    const canTurn = state.waste.length && !(state.most && state.round >= state.most)
    table.slot(STOCK, spots[STOCK].x, size.top, state.kind ? '' : cardIcon(canTurn ? 'again' : 'none'), state.kind || !canTurn ? '' : 'Turn the pile over (Space)')
    state.home.forEach((_, i) => table.slot(HOME + i, spots[HOME + i].x, size.top, state.kind ? '' : `<svg viewBox="0 0 24 24"><path d="${SUIT_SHAPES[i]}"/></svg>`, state.kind ? 'Finished runs' : SUITS[i]))

    state.stock.forEach((id, i) => {
      const shift = state.kind ? -Math.floor((state.stock.length - 1 - i) / 10) * w * .2 : 0
      put(id, spots[STOCK].x + Math.round(shift), size.top, { ...back, from: undefined, isFlat: (state.stock.length - 1 - i) % (state.kind ? 10 : 52) > 0 }).element.title = state.kind ? 'Deal a card to each pile (Space)' : 'Turn over (Space)'
    })
    const open = Math.min(3, state.waste.length), fan = w * (state.deal === 3 ? .42 : .16)
    state.waste.forEach((id, i) => put(id, spots[WASTE].x + Math.round(Math.max(0, i - state.waste.length + open) * fan), size.top, { picture: faceOf(id), isFlat: i < state.waste.length - open, wait: last?.type === 'deal' && isChanged && i >= state.waste.length - open ? (i - state.waste.length + open) * 60 : 0 }).element.title = cardName(state, id))
    let n = 0
    state.home.forEach((pile, i) => pile.forEach((id, j) => {
      const at = order?.findIndex((step, k) => step[2] === HOME + i && order.slice(0, k + 1).filter(other => other[2] === HOME + i).length === j - (pile.length - order.filter(other => other[2] === HOME + i).length) + 1) ?? -1
      put(id, spots[HOME + i].x + (state.kind ? Math.round(Math.floor(j / 13) * w * .3) : 0), size.top, { picture: faceOf(id), isFlat: state.kind ? j % 13 < 12 : j < pile.length - 1, ...at >= 0 && { wait: at * 45, above: order.length - at } })
    }))
    state.up.forEach((pile, i) => {
      const hidden = state.down[i], room = height - below - h - 4, steps = Math.max(0, pile.length - 1)
      // The closed ones give way first, so that the open ones can still be read.
      let openStep = h * (isBig ? .36 : .33), hiddenStep = h * .18
      if (steps * openStep + hidden.length * hiddenStep > room) {
        hiddenStep = Math.max(3, Math.min(hiddenStep, (room - steps * openStep) / (hidden.length || 1)))
        openStep = Math.max(5, Math.min(openStep, (room - hidden.length * hiddenStep) / (steps || 1)))
      }
      hidden.forEach((id, j) => { put(id, spots[i].x, Math.round(below + j * hiddenStep), { ...back, wait: isDealt ? (j * state.up.length + i) * 16 : 0 }).element.title = '' })
      pile.forEach((id, j) => {
        const isLast = j === pile.length - 1
        put(id, spots[i].x, Math.round(below + hidden.length * hiddenStep + j * openStep), { picture: faceOf(id), wait: isDealt ? ((hidden.length + j) * state.up.length + i) * 16 : isSpiderDeal && isLast ? i * 45 : 0 }).element.title = cardName(state, id)
      })
    })
    undo.disabled = !state.past.length || Boolean(solitaireOver(state))
    const canFinish = !solitaireOver(state) && Boolean(solitaireEnding(state)), finishes = canFinish && view.option('traySolitaireFinish') && !view.box.ownerDocument.hidden && last?.type !== 'undo'
    hint.disabled = Boolean(solitaireOver(state))
    finish.hidden = !canFinish || finishes
    clearTimeout(ending)
    if (finishes) ending = setTimeout(() => move({ type: 'finish' }), 450)
    drawFacts()
    drawCursor()
    if (!isChanged) return
    if (isDealt) view.sound('deal')
    else if (!isFirst) {
      const homes = state.home.reduce((sum, pile) => sum + pile.length, 0) - before.home.reduce((sum, pile) => sum + pile.length, 0)
      view.sound(homes > 0 ? 'take' : last?.type === 'deal' && !state.kind && state.stock.length > before.stock.length ? 'shuffle' : last?.type === 'deal' && state.kind ? 'deal' : 'card')
    }
    if (!order && isStuck(state)) tell('No useful moves are left', ...!state.past.length ? [] : [wordy('Take back', 'Take the last move back', () => move({ type: 'undo' })), wordy('Start this deal again', 'The same cards from the start', () => move({ type: 'restart' }))])
    return order && !table.isCalm() ? order.length * 45 + 500 : 500
  }

  // ---- with the keyboard: a place, and how many cards from its end ----
  const rowsOf = () => state.kind ? [[HOME, STOCK], [...state.up.keys()]] : [[STOCK, WASTE, HOME, HOME + 1, HOME + 2, HOME + 3], [...state.up.keys()]]
  const cursorCard = () => cursor && (cursor.place === STOCK ? state.stock.at(-1) : stackAt(state, cursor.place).at(-cursor.n))
  function drawCursor() {
    for (const element of root.querySelectorAll('.at')) element.classList.remove('at')
    if (!cursor) return
    cursor.n = Math.min(cursor.n, Math.max(1, stackAt(state, cursor.place).length))
    const id = cursorCard();
    (id === undefined ? felt.querySelector(`.slot[data-key="${cursor.place}"]`) : table.cards.get(id)?.element)?.classList.add('at')
  }
  const placeName = place => place === STOCK ? 'the pile' : place === WASTE ? 'the open cards' : place >= HOME ? state.kind ? 'the finished runs' : SUITS[place - HOME] : `pile ${place + 1}`
  function go(dx, dy) {
    cursor ??= { place: 0, n: 1 }
    const [top, bottom] = rowsOf(), isTop = cursor.place >= HOME, row = isTop ? top : bottom, i = row.indexOf(cursor.place)
    if (dx) cursor = { place: row[(i + dx + row.length) % row.length], n: 1 }
    else if (isTop && dy > 0) cursor = { place: bottom.reduce((best, place) => Math.abs(spots[place].x - spots[cursor.place].x) < Math.abs(spots[best].x - spots[cursor.place].x) ? place : best), n: 1 }
    else if (!isTop && dy > 0) cursor.n = Math.max(1, cursor.n - 1)
    else if (!isTop && cursor.n < state.up[cursor.place].length && !picked) cursor.n++
    else if (!isTop) cursor = { place: top.reduce((best, place) => Math.abs(spots[place].x - spots[cursor.place].x) < Math.abs(spots[best].x - spots[cursor.place].x) ? place : best), n: 1 }
    cursor.n = Math.max(1, cursor.n)
    const id = cursorCard()
    table.say(`${id === undefined ? 'Nothing' : cursor.place === STOCK ? `${state.stock.length} cards` : cardName(state, id)}, ${placeName(cursor.place)}`)
    drawCursor()
  }
  function take() {
    cursor ??= { place: 0, n: 1 }
    if (cursor.place === STOCK) return picked ? undefined : deal()
    if (picked) return putDown(cursor.place)
    const id = cursorCard(), run = id !== undefined && runAt(id)
    if (run) {
      pickUp(run)
      table.say(`Took ${cardName(state, id)}`)
    } else if (id !== undefined) table.refuse(id)
  }
  felt.onkeydown = event => {
    if (!state || event.altKey || event.metaKey || event.target !== felt) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    const actions = event.ctrlKey ? { z: () => move({ type: 'undo' }) } : {
      ArrowLeft: () => go(-1, 0), ArrowRight: () => go(1, 0), ArrowUp: () => go(0, -1), ArrowDown: () => go(0, 1), Enter: take, ' ': deal, u: () => move({ type: 'undo' }), Backspace: () => move({ type: 'undo' }), h: showHint,
      f: () => cursor && goHome(cursor.place), ...picked && { Escape: () => pickUp(undefined) },
    }
    if (!actions[key]) return
    event.preventDefault()
    event.stopPropagation()
    actions[key]()
  }
  return {
    buttons: () => isSmall() || !state ? [] : [
      ...finish.hidden ? [] : [{ label: 'Finish', action: finish.onclick }],
      { label: undo.title, icon: 'cardundo', action: undo.onclick, isOff: undo.disabled }, { label: hint.title, icon: 'cardhint', action: hint.onclick, isOff: hint.disabled },
    ],
    second: drawFacts,
    draw, resize: () => { if (state) table.still(() => draw(state)) },
    close() {
      clearTimeout(hinting)
      clearTimeout(telling)
      clearTimeout(ending)
      table.close()
    },
  }
}

// ---- What the games' page gets ----
MORE.icons.cards = 'M8.500 4.500l9-1.200a1.500 1.500 0 0 1 1.700 1.300l1.500 11.200a1.500 1.500 0 0 1-1.300 1.700l-1.400.2M4.500 7h9A1.500 1.500 0 0 1 15 8.500v10a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 3 18.500v-10A1.500 1.500 0 0 1 4.500 7zM9 10.500l2.300 3L9 16.500l-2.300-3z'
MORE.icons.one = 'M6.500 3h11A1.500 1.500 0 0 1 19 4.500v15a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-15A1.500 1.500 0 0 1 6.500 3zM10.500 9.500L12.500 8v8M10.500 16h4'
MORE.games.one = {
  label: 'ONE', icon: 'one', words: 'Be the first without any cards', order: 20, modes: ['solo', 'local', 'room'], small: true,
  options: ONE_OPTIONS,
  needs: (name, options, mode) => name === 'rivals' ? mode === 'solo' : name === 'extra' ? mode !== 'solo' : name === 'level' ? mode === 'solo' || Number(options.extra) > 0 : true,
  settings: { trayOneLook: ['Cards', 0, ONE_LOOKS], trayOneTable: ['Table', 0, Object.keys(CARD_TABLES)], trayOneHelp: ['Show which cards fit', 1], trayOnePace: ['Computer players take their turns', 1, ['Slowly', 'At a normal pace', 'Quickly']] },
  locked: { trayOneLook: { 3: 'cards.gold' } },
  sample: () => cardSample(oneFace(7, 3), oneFace(103, 3), oneFace(84, 3)),
  kind: ({ goal }) => goal ? ONE_OPTIONS.goal[2][goal] : '',
  optionHints: {
    four: 'In need: with no card of the color in play',
    stack: 'Whoever can, adds a card instead of drawing. The next one takes them all', goal: 'The winner of a round gets the points of all cards that are left', seven: 'Who plays a seven chooses someone to swap all cards with. After a zero all cards go to the next player',
    call: 'Whoever forgets it can be caught, and draws two',
  },
  rules: [
    'Play a card of the same color, or with the same number or sign. A wild card always fits, and you choose the color.', 'Nothing fits? Draw a card. You can also draw when you could play.', 'Skip: the next player misses a turn. Reverse: the turns go the other way round. With two players it is a skip too.',
    'Draw two and wild draw four: the next player draws and misses a turn.', 'Say ONE when you play your second to last card, or right after it. Whoever forgets can be caught until the next player moves, and draws two.', 'Whoever has no cards left wins the round. Numbers count what they say, signs 20 and wild cards 50.',
    'Keys: arrows choose a card, Enter plays it, D draws, K keeps the drawn card, O says ONE, C catches.',
  ],
  flips: false,
  start: oneStart, move: oneMove, over: oneOver, isState: isOneState, alone: oneAlone,
  turn: state => state.phase === 'play' && !isComputer(state, state.at) ? state.at : undefined,
  open: openOne,
  count(app, state, over, mySeat, { mode }) {
    if (mode === 'local' || over.winner !== true && over.winner !== mySeat || state.phase !== 'end') return
    if (state.order.length === 4) app.count('game.one.four')
    if (state.rules.goal === 4) app.count('game.one.long')
  },
}
MORE.games.solitaire = {
  label: 'Solitaire', icon: 'cards', words: 'The classic Klondike, and Spider', order: 30, modes: ['solo'], small: true,
  options: SOLITAIRE_OPTIONS,
  needs: (name, options) => ({ turn: !Number(options.kind), passes: !Number(options.kind), sure: !Number(options.kind) && Number(options.passes) < 2, suits: Number(options.kind) === 1 })[name] ?? true,
  settings: {
    traySolitaireFace: ['Card faces', 0, CARD_FACES], traySolitaireBack: ['Card backs', 0, CARD_BACKS], traySolitaireColor: ['Color of the backs', 0, Object.keys(BACK_COLORS)], traySolitaireTable: ['Table', 0, Object.keys(CARD_TABLES)],
    traySolitaireClick: ['A click moves a card', 1], traySolitaireFinish: ['Finish by itself', 1],
  },
  locked: { traySolitaireBack: { 5: 'cards.midnight' } },
  sample: () => cardSample(cardBack(5), cardBack(5), playingCard(0, 0, 3)),
  kind: ({ kind }) => kind ? 'Spider' : 'Klondike', bestOf: ({ kind }) => kind ? 'Spider' : 'Klondike',
  optionHints: { sure: 'Each of them was solved once. It can still go wrong', points: 'A card that goes home brings 10, going through the pile again costs some' },
  rules: [
    'Klondike: build down in the piles, red on black and black on red. Only a king goes on a free place.', 'Bring all cards home, each suit from the ace to the king.', 'Spider: build down on any card, but only cards of one suit move together. A whole run from king to ace leaves the table.', 'Spider deals a card to each pile, and there has to be a card on every one of them before.',
    'A click sends a card to the best place, a double click home. You can also drag it.', 'Keys: arrows move, Enter takes and puts down, Space deals, F sends a card home, U takes back, H gives a hint.',
  ],
  flips: false,
  start: solitaireStart, move: solitaireMove, over: solitaireOver, turn: () => 0, isState: isSolitaireState,
  open: openSolitaire,
  count(app, state, over) {
    if (over.winner !== true) return
    const name = state.kind ? 'game.spider' : 'game.klondike'
    app.count(`${name}.win`)
    if (!state.undone) app.count(`${name}.clean`)
    if (state.kind && state.suits === 4) app.count('game.spider.four')
    if (!state.kind && state.deal === 3) app.count('game.klondike.three')
  },
}
Object.assign(MORE.hints, {
  trayOneHelp: 'The others get darker when it is your turn',
  traySolitaireClick: 'To the best place. Off: click a card, then where it goes',
  traySolitaireFinish: 'The last cards go home on their own once all are open',
})
Object.assign(MORE.needs, { traySolitaireColor: () => Number(localStorage.traySolitaireBack ?? 0) !== 5 })

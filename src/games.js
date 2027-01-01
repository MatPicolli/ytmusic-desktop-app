// What all games share: their page, matches alone and together, pings, sounds, and what is saved.
// A game is an entry of MORE.games with pure functions for its rules and open() for its looks. Everything that counts is
// in its state, which only changes by its move(). In a room the copy of the host is the judge: see hear() below.

const GAME_PINGS = ['Arrow', 'Arrow and circle', 'Ripple', 'Avatar', 'My own 1', 'My own 2', 'My own 3', 'Comet'], OWN_PINGS = 4, COMET = 7 // where the own ones begin, and the one that an achievement gives
const GAME_COLORS = ['#4f8ff7', '#ee7c4b'] // of the players, if they have none
const MODES_OF_GAMES = { solo: 'Alone', local: 'Two at this PC', room: 'Together' }
// What is heard: [kind, start, length, frequency, loudness, frequency at the end]. The kind is a wave, or 'hiss' for
// noise around that frequency.
const GAME_SOUNDS = {
  move: [['hiss', 0, .035, 1500, .55], ['sine', 0, .07, 230, .6, 150]],
  take: [['hiss', 0, .035, 1700, .55], ['sine', 0, .07, 250, .6, 160], ['hiss', .06, .04, 1100, .5], ['sine', .06, .09, 180, .6, 110]],
  card: [['hiss', 0, .1, 3600, .4, 1900]],
  shuffle: [0, .05, .1, .15, .2, .25, .3].map(at => ['hiss', at, .045, 3000 + at * 2500, .3]),
  deal: [0, .09, .18].map(at => ['hiss', at, .07, 3400, .35, 2200]),
  dice: [[0, 900], [.055, 1300], [.12, 1000], [.2, 1500], [.3, 1100], [.43, 1350], [.6, 950]].flatMap(([at, tone]) => [['hiss', at, .03, tone * 2, .5], ['triangle', at, .05, tone / 2, .25, tone / 3]]),
  coin: [['sine', 0, .7, 2637, .2], ['sine', 0, .5, 3951, .12], ['sine', 0, .3, 5274, .06]],
  hit: [['hiss', 0, .015, 4200, .45], ['sine', 0, .05, 1500, .5, 900]],
  pocket: [['sine', 0, .18, 190, .7, 85], ['hiss', .05, .12, 480, .4]],
  cushion: [['sine', 0, .09, 140, .6, 90], ['hiss', 0, .03, 500, .3]],
  open: [['hiss', 0, .03, 1200, .35], ['sine', 0, .05, 480, .25]],
  flag: [['triangle', 0, .08, 620, .3, 830]],
  boom: [['hiss', 0, .7, 240, 1, 60], ['sine', 0, .5, 95, .9, 35]],
  check: [['triangle', 0, .12, 740, .35], ['triangle', .1, .2, 988, .35]],
  win: [523, 659, 784, 1047].map((tone, i) => ['triangle', i * .11, i === 3 ? .5 : .22, tone, .35]),
  lose: [440, 370, 311].map((tone, i) => ['triangle', i * .16, i === 2 ? .45 : .24, tone, .28]),
  draw: [523, 494, 523].map((tone, i) => ['triangle', i * .14, .24, tone, .28]),
  tick: [['sine', 0, .03, 1150, .2]],
  call: [['triangle', 0, .14, 880, .35], ['triangle', .12, .24, 1175, .35]],
  ping: [['sine', 0, .3, 1320, .35, 1560], ['sine', .07, .25, 1980, .15]],
}

/** Plays the sounds above. What it needs for that sleeps three seconds after the last one. */
function newGameSounds() {
  let context, hiss, tired
  const open = () => {
    context = new AudioContext({ latencyHint: 'interactive' })
    hiss = new AudioBuffer({ length: context.sampleRate, sampleRate: context.sampleRate })
    const noise = hiss.getChannelData(0)
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1
  }
  return (name, loudness) => {
    if (!Object.hasOwn(GAME_SOUNDS, name) || !(loudness > 0)) return
    if (!context) open()
    clearTimeout(tired)
    tired = setTimeout(() => context.suspend(), 3000)
    if (context.state !== 'running') context.resume()
    for (const [kind, at, length, tone, level, end = tone] of GAME_SOUNDS[name]) {
      const start = context.currentTime + .01 + at, fade = new GainNode(context, { gain: 0 }), isHiss = kind === 'hiss'
      const source = isHiss ? new AudioBufferSourceNode(context, { buffer: hiss }) : new OscillatorNode(context, { type: kind, frequency: tone })
      const filter = isHiss && new BiquadFilterNode(context, { type: 'bandpass', frequency: tone, Q: .8 })
      if (end !== tone) (filter || source).frequency.setValueAtTime(tone, start).exponentialRampToValueAtTime(end, start + length)
      fade.gain.setValueAtTime(0, start)
      fade.gain.linearRampToValueAtTime(level * Math.min(1, loudness), start + .004)
      fade.gain.exponentialRampToValueAtTime(.0001, start + length)
      if (filter) source.connect(filter).connect(fade)
      else source.connect(fade)
      fade.connect(context.destination)
      if (isHiss) source.start(start, Math.random() * .3, length)
      else source.start(start)
      source.stop(start + length)
    }
  }
}

function newGames(app) {
  const { $, ICONS, make, textButton, option } = app
  const playSound = newGameSounds(), isWhole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high
  const gameOf = name => typeof name === 'string' && Object.hasOwn(MORE.games, name) ? MORE.games[name] : undefined
  const games = Object.entries(MORE.games).sort(([, a], [, b]) => (a.order ?? 50) - (b.order ?? 50))
  const soundOf = (name, loudness = 1) => { if (option('trayGameSounds')) playSound(name, loudness * option('trayGameVolume') / 100) }
  const iconButton = (name, label, action, cls = '') => Object.assign(make('button', '', cls), { type: 'button', innerHTML: ICONS[name] ?? ICONS.games, title: label, ariaLabel: label, onclick: action })
  const plain = value => JSON.parse(JSON.stringify(value))
  /** The same short number for the same text on both PCs. */
  const printOf = text => {
    let hash = 2166136261
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
    return hash >>> 0
  }

  // ---------- the record of a match ----------
  // { id, game, mode, options, seed, seats, seat (of who sits here, in a room), judge, partner, names, state, n (moves), log,
  //   used and total (milliseconds), made (moves of each seat, for the clock), k and ahead (moves of a guest), notes, turned,
  //   result, began, at }

  const records = new Map() // by their place in localStorage: one for each game and mode
  const placeOf = ({ game, mode }) => `trayMatch-${game}-${mode}`
  const passing = new WeakMap() // what isn't saved of a record
  const extra = record => {
    if (!passing.has(record)) passing.set(record, { mark: 0, got: 0, tries: 0, heard: Date.now(), isLooking: true })
    return passing.get(record)
  }
  const matchOf = (record, n) => ({ game: record.game, mode: record.mode, options: record.options, seed: record.seed, seats: record.seats, random: newDice(Math.imul(record.seed ^ Math.imul(n + 1, 0x9E3779B1), 0x85EBCA6B) ^ n) })

  /** The options of a game, each with a choice that exists. */
  function cleanOptions(game, given) {
    const result = {}
    for (const [name, [, standard, min, max]] of Object.entries(game.options ?? {})) {
      const value = given && Object.hasOwn(given, name) ? Number(given[name]) : standard
      if (min?.map) result[name] = isWhole(value, 0, min.length - 1) ? value : standard
      else if (max) result[name] = Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : standard
      else result[name] = Number(value === 1)
    }
    return result
  }
  function isFine(record) {
    const game = gameOf(record.game), match = matchOf(record, record.n)
    try {
      if (!record.state || typeof record.state !== 'object' || game.isState && !game.isState(record.state, match)) return false
      game.turn(record.state)
      game.over(record.state)
      return true
    } catch { return false }
  }
  const isPair = pair => Array.isArray(pair) && pair.length === 2 && pair.every(value => Number.isFinite(value) && value >= 0)
  const cleanResult = result => result && { winner: [0, 1, true, false, 'done'].includes(result.winner) ? result.winner : null, why: String(result.why ?? '').slice(0, 80), ...Number.isFinite(result.score) && { score: result.score } }
  /** A record from outside (saved, imported or sent), checked. Undefined if it can't be one. */
  function cleanRecord(raw) {
    const game = gameOf(raw?.game)
    if (!game || !game.modes.includes(raw.mode) || !isWhole(raw.seed, 0, 2 ** 32 - 1) || !isWhole(raw.n, 0, 1e6) || !/^[0-9a-f]{12}$/.test(raw.id)) return
    const isRoom = raw.mode === 'room'
    if (isRoom && !(isWhole(raw.seat, 0, 1) && /^[\w-]{1,40}$/.test(raw.partner?.id))) return
    const isLog = Array.isArray(raw.log) && raw.log.length === raw.n && raw.log.every(entry => Array.isArray(entry) && isWhole(entry[0], 0, 1))
    const record = {
      id: raw.id, game: raw.game, mode: raw.mode, options: cleanOptions(game, raw.options), seed: raw.seed, seats: raw.seats === 1 ? 1 : 2, state: raw.state, n: raw.n,
      log: isLog ? raw.log : undefined, used: isPair(raw.used) ? raw.used : [0, 0], total: Number(raw.total) > 0 ? Number(raw.total) : 0, made: isPair(raw.made) ? raw.made : [0, 0],
      k: isWhole(raw.k, 0, 1e6) ? raw.k : 0, ahead: Array.isArray(raw.ahead) ? raw.ahead.filter(entry => Array.isArray(entry) && isWhole(entry[0], 0, 1e6)) : [],
      notes: raw.notes && typeof raw.notes === 'object' && !Array.isArray(raw.notes) ? raw.notes : {}, turned: raw.turned === true, result: cleanResult(raw.result),
      began: Number(raw.began) || Date.now(), at: Number(raw.at) || Date.now(),
      names: Array.isArray(raw.names) ? [0, 1].map(seat => String(raw.names[seat] ?? '').slice(0, 20)) : ['', ''],
      ...isRoom && { seat: raw.seat, judge: raw.judge === true, partner: { id: raw.partner.id, name: String(raw.partner.name ?? '').slice(0, 60) || 'Guest' } },
    }
    return isFine(record) ? record : undefined
  }

  function load(place) {
    if (!records.has(place)) {
      const record = localStorage[place] === undefined ? undefined : cleanRecord(readSaved(place))
      if (!record) delete localStorage[place]
      records.set(place, record)
    }
    return records.get(place)
  }
  const allRecords = mode => games.flatMap(([game, { modes }]) => modes.filter(each => !mode || each === mode).map(each => load(placeOf({ game, mode: each })))).filter(Boolean)
  const openRecords = () => allRecords().filter(({ result }) => !result).sort((a, b) => b.at - a.at)
  const SPACE = 600000 // letters that all matches together may take
  function keep(record) {
    const place = placeOf(record)
    if (records.get(place) !== record) return // another one took its place
    const text = JSON.stringify(record)
    const older = () => Object.keys(localStorage).filter(name => name.startsWith('trayMatch-') && name !== place).map(name => [name, readSaved(name)?.at ?? 0]).sort((a, b) => a[1] - b[1])[0]?.[0]
    for (let tries = 0; tries < 30; tries++) try {
      localStorage[place] = text
      const size = Object.keys(localStorage).reduce((sum, name) => sum + (name.startsWith('trayMatch-') ? localStorage[name].length : 0), 0)
      if (size < SPACE || !older()) return
      forget(older())
    } catch { // no room left
      if (!older()) return
      forget(older())
    }
  }
  function forget(place) {
    records.set(place, undefined)
    delete localStorage[place]
  }

  const isRoom = record => record.mode === 'room', isJudge = record => !isRoom(record) || record.judge
  const isHere = record => app.room?.partner?.id === record.partner?.id && Boolean(record.partner)
  const isWaiting = record => isRoom(record) && !record.result && (!isHere(record) || extra(record).isQuiet === true)
  /** What is on the board. For a guest that is a bit ahead of what the host has answered so far. */
  const now = record => extra(record).shown ?? record
  const turnOf = record => record.result ? undefined : gameOf(record.game).turn(now(record).state)
  const isMyTurn = record => !record.result && (turnOf(record) ?? record.seat) === record.seat
  const kindOf = ({ game, mode, options }) => { try { return gameOf(game).kind?.(options, mode) ?? '' } catch { return '' } }
  const fullName = record => [gameOf(record.game).label, kindOf(record)].filter(Boolean).join(' \u2022 ')

  /** The state after a move, or nothing if the game refuses it. Always a fresh copy, the same as if it had been sent. */
  function step(record, state, n, move, seat) {
    try {
      const next = gameOf(record.game).move(state, move, seat, matchOf(record, n + 1))
      return next ? plain(next) : undefined
    } catch (error) { console.error(error) }
  }
  function commit(record, state, move, seat) {
    const game = gameOf(record.game), before = game.turn(record.state)
    settle(record)
    const own = extra(record)
    own.hasMoved = true
    record.state = state
    record.n++
    own.tail = [...(own.tail ?? []).slice(-99), [record.n, seat, move]]
    record.at = Date.now()
    if (game.turn(state) !== before && move?.type !== 'time') record.made[seat]++
    if (record.log?.length < 4000) record.log.push([seat, move])
    else record.log = undefined
  }
  /** Afterwards, when all sides know: is it over? */
  function look(record, last, isNew) {
    if (!record.result && isJudge(record)) {
      const over = gameOf(record.game).over(record.state)
      if (over) finish(record, over)
    }
    keep(record)
    redraw(record, last, isNew)
    runClocks()
    changed()
  }
  const lastOf = (move, seat) => ({ ...move && typeof move === 'object' ? move : {}, move, seat })

  function create(game, mode, options, more = {}) {
    const rules = gameOf(game), record = {
      id: app.hex(app.random(6)), game, mode, options: cleanOptions(rules, options), seed: crypto.getRandomValues(new Uint32Array(1))[0], seats: mode === 'solo' ? 1 : 2,
      n: 0, log: [], used: [0, 0], total: 0, made: [0, 0], k: 0, ahead: [], notes: {}, turned: false, began: Date.now(), at: Date.now(), names: ['', ''], ...more,
    }
    record.state = plain(rules.start(matchOf(record, 0)))
    begin(record)
    return record
  }
  function begin(record) {
    const old = load(placeOf(record))
    if (old && live?.record === old) unmount()
    $('toast').hidden = true // what was said before would lie on the board
    records.set(placeOf(record), record)
    keep(record)
    for (const name of ['game.start', `game.${record.game}.start`]) app.count(name)
    changed()
  }

  // ---------- the end of a match ----------

  const MOST_MATCHES = 50
  const didWin = (record, winner) => winner === true || winner !== false && winner !== null && record.mode !== 'local' && winner === (record.seat ?? 0)
  function finish(record, over) {
    if (record.result) return
    settle(record)
    extra(record).since = undefined
    record.result = cleanResult(over)
    record.ahead = []
    extra(record).shown = undefined
    const { winner, score, why } = record.result, { game, mode } = record, isLocal = mode === 'local'
    const won = isLocal || winner === 'done' ? undefined : winner === null ? 0 : didWin(record, winner) ? 1 : -1
    save('trayGameHistory', [{ game, mode, kind: kindOf(record), won: isLocal && winner === false ? -1 : won, winner: isLocal && (winner === 0 || winner === 1) ? nameOf(record, winner) : undefined, with: record.partner?.name, why, score, n: record.n, seconds: Math.round(record.total / 1000), at: Date.now() }, ...history()].slice(0, MOST_MATCHES))
    const all = numbers(), mine = { played: 0, won: 0, lost: 0, drawn: 0, seconds: 0, streak: 0, longest: 0, ...all[game] }, rules = gameOf(game)
    mine.played++
    mine.seconds += Math.round(record.total / 1000)
    if (won !== undefined) {
      mine[won ? won > 0 ? 'won' : 'lost' : 'drawn']++
      mine.streak = won > 0 ? mine.streak + 1 : 0
      mine.longest = Math.max(mine.longest, mine.streak)
    }
    // In a match of two the points are those of the winner.
    if (score !== undefined && (won > 0 || mode === 'solo' && !rules.scoreIs?.isLow)) {
      const part = rules.bestOf?.(record.options, mode), best = part ? Object(mine.bests)[part] : mine.best, isBetter = !(rules.scoreIs?.isLow ? best <= score : best >= score)
      if (isBetter && part) mine.bests = { ...mine.bests, [part]: score }
      else if (isBetter && !rules.bestOf) mine.best = score
    }
    save('trayGameNumbers', { ...all, [game]: mine })
    const counted = ['done', won === undefined ? undefined : won ? won > 0 ? 'win' : 'lose' : 'draw'].filter(Boolean)
    for (const name of counted) {
      app.count(`game.${name}`)
      app.count(`game.${game}.${name}`)
      if (mode === 'room') app.count(`game.room.${name}`)
    }
    try { rules.count?.(app, record.state, record.result, record.seat ?? 0, matchOf(record, record.n)) } catch (error) { console.error(error) }
  }
  const history = () => {
    const all = readSaved('trayGameHistory', [])
    return Array.isArray(all) ? all.filter(entry => gameOf(entry?.game)) : []
  }
  const numbers = () => {
    const all = readSaved('trayGameNumbers', {})
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {}
  }
  /** What to say about the end: a big and a small line. */
  function endWords(record) {
    const { winner, why, score } = record.result, { scoreIs } = gameOf(record.game), points = score === undefined ? '' : scoreText(scoreIs, score)
    const head = winner === 'done' ? 'Finished' : winner === null ? 'A draw' : winner === true ? 'You did it' : winner === false ? 'Not this time' : isRoom(record) ? winner === record.seat ? 'You won' : `${nameOf(record, winner)} won` : record.mode === 'solo' ? winner === 0 ? 'You won' : 'You lost' : `${nameOf(record, winner)} won`
    return [head, [why, points].filter(Boolean).join(' \u2022 ')]
  }
  const scoreText = (scoreIs, score) => scoreIs?.isTime ? app.clock(score) : `${score.toLocaleString('en')} ${(scoreIs?.label ?? 'points').toLowerCase().replace(/s$/, score === 1 ? '' : 's')}`

  // ---------- who plays ----------

  const nameOf = (record, seat) => isRoom(record) ? seat === record.seat ? 'You' : record.partner.name : record.mode === 'solo' ? 'You' : record.names[seat] || `Player ${seat + 1}`
  function playerOf(record, seat) {
    const name = nameOf(record, seat), id = isRoom(record) ? seat === record.seat ? app.me : record.partner.id : seat ? undefined : app.me
    let look
    try { look = id && app.avatarOf?.(id) } catch {}
    const color = CSS.supports('color', look?.color ?? '') ? look.color : GAME_COLORS[seat]
    return { name, color, letter: record.mode === 'local' ? [...name][0] === 'P' && /^Player \d$/.test(name) ? String(seat + 1) : [...name][0].toUpperCase() : String(look?.letter ?? [...name][0]).slice(0, 2).toUpperCase() }
  }

  // ---------- time ----------

  const needsTime = record => {
    const game = gameOf(record.game)
    return Boolean(game.clock?.(record.options, record.mode) || game.tick || live?.record === record && live.hand?.second)
  }
  const isRunning = record => !record.result && (isRoom(record) ? !isWaiting(record) : live?.record === record && live.isOpen && !live.stage.ownerDocument.hidden)
  /** Adds the time since the last look at the clock to whoever has to move. */
  function settle(record) {
    const own = extra(record), at = Date.now()
    if (own.since === undefined) return
    const spent = Math.max(0, Math.min(at - own.since, 3600000)), turn = record.result ? undefined : gameOf(record.game).turn(record.state)
    record.total += spent
    if (turn === 0 || turn === 1) record.used[turn] += spent
    own.since = at
  }
  function timeOf(record) {
    const own = extra(record), spent = own.since === undefined ? 0 : Date.now() - own.since, turn = record.result ? undefined : gameOf(record.game).turn(record.state)
    return { used: record.used.map((used, seat) => (used + (seat === turn ? spent : 0)) / 1000), total: (record.total + spent) / 1000 }
  }
  /** Seconds left for a seat, or undefined without a clock. */
  function leftOf(record, seat, time = timeOf(record)) {
    const clock = gameOf(record.game).clock?.(record.options, record.mode)
    return clock ? Math.max(0, clock.start + (clock.add ?? 0) * record.made[seat] - time.used[seat]) : undefined
  }
  let ticking, savedAt = 0
  function runClocks() {
    let isNeeded = false
    for (const record of new Set([live?.record, ...allRecords('room')])) {
      if (!record) continue
      const own = extra(record)
      if (isRunning(record)) {
        own.since ??= Date.now()
        if (needsTime(record)) isNeeded = true
      } else if (own.since !== undefined) {
        settle(record)
        own.since = undefined
        keep(record)
      }
    }
    if (isNeeded) ticking ??= setInterval(tick, 1000)
    else if (ticking) ticking = void clearInterval(ticking)
  }
  function tick() {
    for (const record of [live?.record, ...allRecords('room').filter(each => each !== live?.record)]) {
      if (!record || !isRunning(record) || !needsTime(record)) continue
      const own = extra(record), game = gameOf(record.game), time = timeOf(record), turn = game.turn(record.state)
      if (isRoom(record) && !own.isOutOfTime) {
        if (Date.now() - own.heard > 13000) { // gone without a word: the seconds since then don't count
          settle(record)
          if (turn === 1 - record.seat) record.used[turn] = Math.max(0, record.used[turn] - (Date.now() - own.heard))
          setQuiet(record, true)
          continue
        }
        if (Date.now() - (own.beatAt ?? 0) > 5000) {
          own.beatAt = Date.now()
          post(record, { beat: 1 })
        }
      }
      if (isJudge(record) && !own.isOutOfTime) {
        const grace = isRoom(record) && turn !== record.seat ? .8 : 0 // a move may be on its way
        let late = [0, 1].find(seat => seat === turn && leftOf(record, seat, time) !== undefined && leftOf(record, seat, time) + grace <= 0)
        if (late === undefined && game.tick) try { late = game.tick(record.state, matchOf(record, record.n), time) } catch (error) { console.error(error) }
        if (late === 0 || late === 1) {
          own.isOutOfTime = true
          const move = { type: 'time' }, state = step(record, record.state, record.n, move, late)
          if (!state) finish(record, { winner: 1 - late, why: 'The time is up' })
          else {
            commit(record, state, move, late)
            own.isOutOfTime = false
          }
          look(record, lastOf(move, late), true)
          if (isRoom(record)) postFull(record)
          continue
        }
      }
      if (live?.record === record) {
        drawClocks()
        try { live.hand?.second?.(time) } catch (error) { console.error(error) }
      }
    }
    if (live && Date.now() - savedAt > 15000) {
      savedAt = Date.now()
      settle(live.record)
      keep(live.record)
    }
  }

  // ---------- the match on screen ----------

  let live // { record, root, stage, hand (what the game returned), isOpen, isSmall }

  function myMove(record, move, asked) {
    if (record.result || isWaiting(record)) return false
    const shown = now(record), rules = gameOf(record.game)
    const seat = isRoom(record) ? record.seat : record.mode === 'solo' ? 0 : asked === 0 || asked === 1 ? asked : rules.turn(record.state) ?? 0
    try { move = plain(move) } catch { return false }
    if (move?.type === 'time') return false
    const state = step(record, shown.state, shown.n, move, seat)
    if (!state) return false
    const last = lastOf(move, seat)
    if (live) live.line = ''
    if (isJudge(record)) {
      const from = record.n
      commit(record, state, move, seat)
      if (isRoom(record)) postMoves(record, from, [[seat, move, 0]])
      look(record, last, true)
      if (record.result && isRoom(record)) postFull(record)
      return true
    }
    settle(record)
    record.k++
    record.ahead.push([record.k, move])
    extra(record).shown = { state, n: shown.n + 1 }
    post(record, { do: [[record.k, move]], spent: Math.round(record.used[seat]) })
    extra(record).tries = 0
    nag(record)
    look(record, last, true)
    return true
  }
  /** Takes the last move back, by playing all others again. */
  function undo(record) {
    if (isRoom(record) || !record.log?.length || record.result) return false
    const log = record.log.slice(0, -1), game = gameOf(record.game), made = [0, 0]
    let state = plain(game.start(matchOf(record, 0)))
    for (const [i, [seat, move]] of log.entries()) {
      const next = step(record, state, i, move, seat)
      if (!next) return false
      if (game.turn(next) !== game.turn(state) && move?.type !== 'time') made[seat]++
      state = next
    }
    settle(record)
    Object.assign(record, { state, log, n: log.length, made })
    // The seconds that the move gave are gone with it. Nobody loses on time by that alone.
    const clock = game.clock?.(record.options, record.mode)
    if (clock) record.used = record.used.map((used, seat) => Math.min(used, (clock.start + (clock.add ?? 0) * made[seat] - 1) * 1000))
    look(record, lastOf(...[...log.at(-1) ?? []].reverse()), false)
    return true
  }

  /** A game can say that its board is never turned, or 'always': also when playing alone. */
  const canTurn = ({ game, seats }) => gameOf(game).flips === 'always' || seats > 1 && gameOf(game).flips !== false
  const isFlipped = record => (isRoom(record) ? record.seat === 1 : record.mode === 'local' && option('trayGameTurn') === 1 && turnOf(record) === 1) !== record.turned
  /** Looks that need a reward, and this PC doesn't have it, count as not chosen. */
  function lookOf(name) {
    const value = option(name)
    for (const { locked } of Object.values(MORE.games)) {
      const reward = locked?.[name]?.[value]
      if (reward && !hasReward(reward)) return app.OPTIONS[name][1]
    }
    return value
  }
  const hasReward = name => app.hasReward?.(name) ?? true

  function mount(parent, record, isSmall) {
    unmount()
    const root = make('div', '', `match${isSmall ? ' small' : ''}`), box = make('div', '', 'gamebox'), stage = make('div', '', 'stage'), pings = make('div', '', 'pings'), cover = make('div', '', 'gamecover')
    const bars = [make('div', '', 'who'), make('div', '', 'who')], line = make('p', '', 'gameline'), keys = make('div', '', 'gamekeys')
    cover.hidden = true
    line.setAttribute('role', 'status')
    pings.ariaHidden = true
    box.append(stage, pings, cover)
    if (isSmall) root.append(smallBar(record, bars[1]), box, cover)
    else root.append(...record.seats === 1 && record.mode === 'solo' ? [bars[1], box, line, keys] : [bars[0], box, bars[1], line, keys])
    parent.replaceChildren(root)
    live = { record, root, box, stage, pings, cover, bars, lineBox: line, keys, isSmall, line: '', isOpen: false }
    const mine = live
    // It also tells when the match leaves the screen, by any way: then it has no size any more.
    const measure = () => {
      if (live !== mine) return
      root.classList.toggle('wide', !isSmall && root.clientWidth > 620 && root.clientWidth > root.clientHeight * 1.05)
      fit()
      if (!root.isConnected) unmount()
    }
    // A moment later: what the game does then can change sizes again.
    mine.watch = new ResizeObserver(() => {
      clearTimeout(mine.sized)
      mine.sized = setTimeout(measure)
    })
    mine.watch.observe(box)
    mine.watch.observe(root)
    for (const kind of ['pointerup', 'keyup']) root.addEventListener(kind, () => {
      clearTimeout(mine.notesSoon)
      mine.notesSoon = setTimeout(saveNotes, 800, mine)
    })
    // The middle button would start the browser's own scrolling.
    box.addEventListener('mousedown', event => { if (event.button === 1) event.preventDefault() })
    box.addEventListener('pointermove', event => { mine.pointer = [event.clientX, event.clientY] }, { passive: true })
    box.addEventListener('pointerleave', () => { mine.pointer = undefined })
    box.addEventListener('pointerdown', event => {
      mine.pointer = [event.clientX, event.clientY]
      if (event.button > 0 && keyName(event) === pingKey()) {
        event.preventDefault()
        event.stopPropagation()
        pingHere()
      }
    }, true)
    if (isSmall) root.addEventListener('pointerdown', event => { if (box.contains(event.target)) event.stopPropagation() }) // or the window would move with it
    drawAround()
    runClocks()
    changed()
    return mine
  }
  const saveNotes = ({ record, notes }) => {
    const text = JSON.stringify(record.notes)
    if (text !== notes) keep(record)
    if (live?.record === record) live.notes = text
  }
  /** Gives the game its box, as large as there is room, and opens or closes it when it comes and goes. */
  function fit() {
    const { box, stage, record } = live, width = box.clientWidth, height = box.clientHeight
    if (width < 40 || height < 40) return sleep()
    if (live.isOpen && live.width === width && live.height === height) return
    Object.assign(live, { width, height })
    Object.assign(stage.style, { width: `${width}px`, height: `${height}px` })
    if (!live.isOpen) return wake()
    try { live.hand?.resize?.(width, height) } catch (error) { console.error(error) }
  }
  function wake() {
    const mine = live, { record, stage } = live
    live.isOpen = true
    live.view = viewOf(mine)
    live.notes = JSON.stringify(record.notes)
    document.body.classList.toggle('gaming', !live.isSmall)
    stage.replaceChildren()
    try {
      live.hand = gameOf(record.game).open(live.view) ?? {}
      const [seat, move] = record.log?.at(-1) ?? []
      live.last = seat === undefined ? undefined : lastOf(move, seat)
      live.hand.draw?.(now(record).state, { last: live.last, isNew: false })
    } catch (error) {
      console.error(error)
      stage.replaceChildren(make('p', "This game couldn't be shown. Go back and start a new match.", 'gamesorry'))
    }
    tellLook(record, true)
    drawAround()
    runClocks()
    changed()
  }
  function sleep() {
    if (!live?.isOpen) return
    const { record, hand, stage } = live
    live.isOpen = false
    document.body.classList.remove('gaming')
    clearTimeout(live.coverSoon)
    try { hand?.close?.() } catch (error) { console.error(error) }
    live.hand = live.view = undefined
    stage.replaceChildren()
    live.pings.replaceChildren()
    runClocks()
    keep(record)
    tellLook(record, false)
    changed()
  }
  function unmount() {
    if (!live) return
    sleep()
    clearTimeout(live.notesSoon)
    live.watch.disconnect()
    live.root.remove()
    live = undefined
    runClocks()
    changed()
  }
  const tellLook = (record, isLooking) => { if (isRoom(record) && isHere(record) && !record.result) post(record, { look: isLooking }) }

  function viewOf(mine) {
    const { record, stage } = mine, isMe = () => live === mine && mine.isOpen
    let hears
    return {
      app, box: stage, match: matchOf(record, 0), notes: record.notes,
      mine: () => isRoom(record) ? record.seat : record.mode === 'solo' ? 0 : turnOf(record) ?? 0,
      isFlipped: () => isFlipped(record),
      move: (move, seat) => isMe() && myMove(record, move, seat),
      undo: () => isMe() && undo(record),
      moves: () => now(record).n,
      canMove: () => !record.result && !isWaiting(record),
      tell: data => { if (isMe() && isRoom(record) && isHere(record) && extra(record).isLooking && JSON.stringify(data)?.length < 2048) post(record, { tell: data }) },
      onTell: hear => { hears = hear },
      hear: data => { try { hears?.(data) } catch (error) { console.error(error) } },
      sound: soundOf,
      option: lookOf,
      time: () => timeOf(record),
      player: seat => playerOf(record, seat),
      say: text => {
        if (!isMe()) return
        mine.line = String(text ?? '')
        drawLine()
      },
      refresh: () => { if (isMe()) drawKeys() },
      save: () => saveNotes(mine),
    }
  }

  function redraw(record, last, isNew) {
    if (live?.record !== record || !live.isOpen) { // not on screen
      if (record.result && !record.isTold) {
        record.isTold = true
        keep(record)
        if (isRoom(record)) app.toast(`${gameOf(record.game).label}: ${endWords(record).filter(Boolean).join('. ')}`)
      } else if (isRoom(record) && isNew && isMyTurn(record) && last?.seat !== record.seat) soundOf('call', .6)
      return
    }
    let takes = 0
    if (last) live.last = last
    if (live.isOpen) {
      try { takes = Number(live.hand?.draw?.(now(record).state, { last: live.last, isNew: Boolean(isNew) })) || 0 } catch (error) { console.error(error) }
    }
    drawAround(isNew && record.result ? Math.min(6000, Math.max(450, takes)) : 0)
  }

  /** Names, clocks, buttons and what lies on top. `wait` is how long the game still moves before the result may show. */
  function drawAround(wait = 0) {
    if (!live) return
    const { record, root } = live, flipped = isFlipped(record), turn = turnOf(record)
    const { winner } = record.result ?? {}, shownSeat = live.isSmall ? winner === 0 || winner === 1 ? winner : turn : undefined // there is room for one
    live.bars.forEach((bar, i) => {
      const seat = record.seats === 1 && record.mode === 'solo' ? 0 : shownSeat ?? Number((i === 0) !== flipped), { name, color, letter } = playerOf(record, seat), isOn = turn === seat && record.seats > 1
      const face = make('i', letter), names = make('b', name), state = make('small', record.seats === 1 ? fullName(record) : isOn ? 'to move' : isRoom(record) && seat !== record.seat && !isWaiting(record) && !extra(record).isLooking && !record.result ? 'looks at something else' : ''), clock = make('span', '', 'gameclock')
      face.style.setProperty('--who', color)
      bar.dataset.seat = seat
      bar.classList.toggle('turn', isOn)
      bar.replaceChildren(face, names, state, clock)
    })
    root.dataset.mode = record.mode
    if (live.turnBox) live.turnBox.textContent = turnText(record)
    drawClocks()
    drawLine()
    drawKeys()
    clearTimeout(live.coverSoon)
    if (wait) live.coverSoon = setTimeout(drawCover, wait, true)
    else drawCover()
  }
  const turnText = record => {
    if (record.result) return endWords(record)[0]
    if (record.mode === 'solo') return fullName(record)
    const turn = turnOf(record)
    return turn === undefined ? fullName(record) : isRoom(record) && turn === record.seat ? 'Your turn' : `${nameOf(record, turn)}: to move`
  }
  function drawClocks() {
    if (!live) return
    const { record } = live, time = timeOf(record)
    for (const bar of live.bars) {
      const left = leftOf(record, Number(bar.dataset.seat), time), clock = bar.querySelector('.gameclock')
      if (!clock || left === undefined) continue
      clock.textContent = app.clock(Math.ceil(left))
      clock.classList.toggle('low', left < 11)
    }
  }
  function drawLine() {
    const { line, lineBox, turnBox, record } = live
    if (lineBox.textContent !== line) lineBox.textContent = line
    if (turnBox && line) turnBox.textContent = line
  }
  function drawKeys() {
    const { record, keys, hand, isSmall } = live
    if (isSmall) return
    let own = []
    try { own = hand?.buttons?.() ?? [] } catch (error) { console.error(error) }
    const active = keys.contains(document.activeElement) ? document.activeElement.ariaLabel : undefined
    const buttons = own.map(({ label, icon, action, isOn, isOff }) => {
      const button = icon ? iconButton(icon, label, action) : Object.assign(textButton(label, action), { title: label, ariaLabel: label })
      if (isOn !== undefined) button.ariaPressed = Boolean(isOn)
      button.disabled = Boolean(isOff)
      return button
    })
    if (canTurn(record)) buttons.push(iconButton('flip', 'Turn the board around', flip))
    if (record.mode !== 'solo') buttons.push(iconButton('ping', pingWords(), () => toastPing())) // alone nobody would see it
    const more = iconButton('more', 'More', () => matchMenu(more, record))
    buttons.push(more)
    keys.replaceChildren(...buttons)
    if (active) [...keys.children].find(button => button.ariaLabel === active)?.focus()
  }
  const pingWords = () => {
    const keys = app.keyName?.(pingKey())
    return keys ? `Signal (${keys} on the board)` : 'Signal'
  }
  const toastPing = () => {
    if (!live) return
    const { left, top, width, height } = live.stage.getBoundingClientRect()
    live.pointer = [left + width / 2, top + height / 2]
    pingHere()
    live.pointer = undefined
  }
  function flip() {
    const { record } = live
    record.turned = !record.turned
    keep(record)
    redraw(record)
  }
  function matchMenu(anchor, record) {
    const entries = [], isOpen = !record.result
    if (isOpen) entries.push([record.mode === 'solo' ? 'Give up\u2026' : 'Resign\u2026', () => resign(record)])
    if (isOpen && record.n === 0 || !isOpen) entries.push([isOpen ? 'Start again' : 'Rematch', () => again(record)])
    entries.push([option('trayGameSounds') ? 'Sounds off' : 'Sounds on', () => app.setOption('trayGameSounds', 1 - option('trayGameSounds'))])
    entries.push(['Copy this match as text', () => copyMatch(record)], ['Save this match as a file', () => saveFile(record)], ['Settings of the games', openSettings])
    if (isOpen) entries.push(['End the match\u2026', () => endMatch(record)])
    app.openMenu(anchor, entries)
  }

  /** What lies on top of the board: waiting for the other person, or the result. */
  function drawCover(isNew) {
    if (!live) return
    const { record, cover } = live, wait = isWaiting(record), { root } = live
    const state = wait ? 'wait' : record.result && !live.isSeen ? `end ${record.result.winner}` : ''
    if (isNew && record.result) {
      const { winner } = record.result
      soundOf(winner === null ? 'draw' : winner === 'done' || record.mode === 'local' && winner !== false || didWin(record, winner) ? 'win' : 'lose')
      record.isTold = true
      keep(record)
    }
    cover.hidden = !state
    if (cover.dataset.state === state) return
    cover.dataset.state = state
    root.classList.toggle('waiting', wait)
    if (!state) return cover.replaceChildren()
    const card = make('div', '', 'gamecard'), buttons = make('div', '', 'gamebuttons'), add = (...all) => buttons.append(textButton(...all))
    card.setAttribute('role', 'status')
    if (wait) {
      const { alone, modes } = gameOf(record.game), { name } = record.partner
      card.append(make('b', `Waiting for ${name}`), make('small', 'The match goes on by itself when they are back. You can also go on without them, and this one stays saved.'))
      if (modes.includes('local')) add('In turns at this PC', () => goOn(record, 'local'))
      if (alone && modes.includes('solo')) add('Alone', () => goOn(record, 'solo'))
      if (!app.room) add('Open Social', () => app.profile('Friends', 'My friends'))
    } else {
      const [head, words] = endWords(record)
      card.append(make('b', head), make('small', words))
      add('Rematch', () => again(record), 'strong')
      add('Look at the board', () => {
        live.isSeen = true
        drawCover()
      })
      if (!live.isSmall) add('All games', () => app.openPage('Games'))
    }
    card.append(buttons)
    cover.replaceChildren(card)
    if (isNew) app.appear(card, '0 10px')
  }

  // ---------- leaving, ending, starting again ----------

  async function resign(record) {
    if (!await app.ask(record.mode === 'solo' ? 'Give up this match? It counts as lost.' : 'Resign? The other side wins this match.', record.mode === 'solo' ? 'Give up' : 'Resign') || record.result) return
    if (!isJudge(record)) return isHere(record) ? post(record, { resign: 1 }) : app.toast(`${record.partner.name} isn't here. End the match instead.`)
    finish(record, { winner: record.mode === 'solo' ? false : 1 - (isRoom(record) ? record.seat : turnOf(record) ?? 0), why: record.mode === 'solo' ? 'Given up' : 'Resigned' })
    if (isRoom(record)) postFull(record)
    closeWith(record)
  }
  /** The end came from outside of the board. */
  function closeWith(record) {
    redraw(record)
    if (live?.record === record) drawCover(true)
    runClocks()
    changed()
  }
  async function endMatch(record) {
    const words = isRoom(record) ? `End the match? It won't count, and it is gone for ${record.partner.name} too. You stay connected.` : "End the match? It won't count, and it can't go on later."
    if (!await app.ask(words, 'End the match')) return
    if (isRoom(record) && isHere(record)) post(record, { end: 1 }, true)
    throwAway(record)
  }
  const ENDED = 'trayGameEnded' // the last ones that were thrown away: these don't come back
  const endedOnes = () => { const saved = readSaved(ENDED); return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [] }
  function throwAway(record) {
    if (isRoom(record)) save(ENDED, [record.id, ...endedOnes()].slice(0, 20))
    const wasLive = live?.record === record, { isSmall } = live ?? {}
    if (wasLive) unmount()
    if (records.get(placeOf(record)) === record) forget(placeOf(record))
    if (wasLive && isSmall) closeSmall()
    else if (app.page === 'Games') app.openPage('Games')
    changed()
  }
  function again(record) {
    if (isRoom(record)) return ask(record.game, record.options, record.seat ? 0 : 1, true)
    const next = create(record.game, record.mode, record.options, { names: [record.names[1], record.names[0]] })
    showMatch(next)
  }
  /** Goes on with a copy, without the partner. */
  async function goOn(record, mode) {
    const place = placeOf({ game: record.game, mode })
    if (!await mayReplace(load(place))) return
    let state = plain(now(record).state)
    if (mode === 'solo') try { state = plain(gameOf(record.game).alone(state, record.seat, matchOf(record, record.n))) } catch { return app.toast("This match can't go on alone.") }
    const copy = cleanRecord({ ...plain(record), id: app.hex(app.random(6)), mode, state, seats: mode === 'solo' ? 1 : 2, names: undefined, log: undefined, turned: false, n: record.n, at: Date.now() })
    if (!copy) return app.toast("This match can't go on without the other person.")
    begin(copy)
    showMatch(copy)
  }
  const mayReplace = async old => !old || old.result || old.n === 0 || app.ask(`You have an open match of ${gameOf(old.game).label} (${isRoom(old) ? `with ${old.partner.name}` : MODES_OF_GAMES[old.mode].toLowerCase()}). Start a new one in its place?`, 'Start a new one')
  function showMatch(record) {
    if (isSmallPlayer() && !small.hidden && canBeSmall(record)) return openSmall(record)
    app.openPage('Games', 'play', placeOf(record))
  }

  // ---------- in a room ----------
  // Everything goes in one kind of message, at most about two a second: { id, ...parts }. The judge is who was the host when
  // the match began. They send each move with its number, and a short print of the state after it. The guest's own
  // moves have numbers as well (k). Whoever misses something, or has another print, gets the whole state.

  const waitingOut = new Map() // by the id of a match: what still has to be sent
  let budget = 5, budgetAt = Date.now(), flushing
  function post(record, parts, isLast) {
    if (!isHere(record)) return
    const out = waitingOut.get(record.id) ?? { id: record.id }, own = extra(record)
    if (own.owes !== undefined) {
      out.got = own.owes
      own.owes = undefined
      clearTimeout(own.owesSoon)
    }
    for (const [name, value] of Object.entries(parts)) {
      if (name === 'do' || name === 'pings') out[name] = [...out[name] ?? [], ...value]
      else if (name === 'moves') {
        if (out.moves) out.moves.list.push(...value.list)
        else out.moves = value
        out.moves.print = value.print
      } else out[name] = value
    }
    if (parts.full) delete out.moves // it has them
    waitingOut.set(record.id, out)
    if (isLast) sendNow()
    else flush()
  }
  /** Says what has arrived: with the next message, or on its own if there is none soon. */
  function answer(record, mark) {
    const own = extra(record)
    own.owes = mark
    clearTimeout(own.owesSoon)
    own.owesSoon = setTimeout(post, 600, record, {})
  }
  function flush() {
    if (flushing) return
    const at = Date.now()
    budget = Math.min(5, budget + (at - budgetAt) / 500)
    budgetAt = at
    if (budget >= 1) sendNow()
    else flushing = setTimeout(() => { flushing = undefined; flush() }, (1 - budget) * 500 + 10)
  }
  function sendNow() {
    for (const out of waitingOut.values()) {
      budget--
      app.toRoom('game', out)
    }
    waitingOut.clear()
  }
  const timesOf = record => {
    settle(record)
    return { used: record.used.map(Math.round), total: Math.round(record.total), made: record.made }
  }
  function postMoves(record, from, list) {
    const own = extra(record)
    post(record, { moves: { from, list, print: printOf(JSON.stringify(record.state)) }, ...timesOf(record), mark: ++own.mark })
    own.tries = 0
    nag(record)
  }
  function postFull(record, more) {
    const own = extra(record), { game, options, seed, state, n, k, began, result } = record
    post(record, { full: { game, options, seed, state, n, k: record.judge || !record.ahead.length ? k : record.ahead[0][0] - 1, began, seat: 1 - record.seat, result }, ...more, ...timesOf(record), mark: ++own.mark })
    nag(record)
  }
  /** Sends again what had no answer, less and less often, as long as the other person is there. */
  function nag(record) {
    const own = extra(record), isOpen = () => isHere(record) && (record.judge ? own.got < own.mark : record.ahead.length > 0)
    clearTimeout(own.nag)
    if (!isOpen()) return
    own.nagSince ??= Date.now()
    own.nag = setTimeout(() => {
      if (!isOpen()) return
      own.tries++
      if (Date.now() - own.nagSince > 9000) setQuiet(record, true)
      if (record.judge) postFull(record)
      else {
        post(record, { do: record.ahead, need: 1 })
        nag(record)
      }
    }, Math.min(20000, 3500 * 2 ** own.tries))
  }
  function setQuiet(record, isQuiet) {
    const own = extra(record)
    if (Boolean(own.isQuiet) === isQuiet) return
    own.isQuiet = isQuiet
    clearInterval(own.calls)
    if (isQuiet) own.calls = setInterval(() => { // the line may be there again, and someone has to say the first word
      if (!isHere(record) || record.result) return clearInterval(own.calls)
      post(record, { beat: 2 })
    }, 5000)
    else post(record, record.judge ? { beat: 1 } : { need: 1 })
    if (live?.record === record) drawAround()
    runClocks()
    changed()
  }

  const size = value => { try { return JSON.stringify(value)?.length ?? 0 } catch { return Infinity } }
  const isMove = move => move !== undefined && size(move) < 8000
  /** What the other copy of the app sent. It can be anything. */
  function hear(data, partner) {
    if (!data || typeof data !== 'object' || !partner) return
    if (data.ask) return heardAsk(data.ask, partner)
    if (data.no) return heardNo(data.no, partner)
    if (data.yes) return heardYes(data.yes, partner)
    if (data.off) return dropInvite(data.off)
    if (data.hi) { // they just came: their copy may have lost a match
      for (const record of allRecords('room')) if (!record.result && record.n && record.partner.id === partner.id) post(record, { beat: 1 })
      return
    }
    const { id } = data
    if (!/^[0-9a-f]{12}$/.test(id)) return
    const record = allRecords('room').find(each => each.id === id && each.partner.id === partner.id)
    if (!record) {
      if (data.full && agreed.has(id)) return takeFirst(data, partner)
      if (data.full && data.again && takeBack(data, partner)) return
      if (!data.gone && !data.end && !data.look && data.look !== false) app.toRoom('game', { id, gone: !data.again ? 1 : endedOnes().includes(id) ? 2 : 3 })
      return
    }
    const own = extra(record)
    own.heard = Date.now()
    if (data.end || data.gone) {
      if (record.result) return
      if (!record.n && !data.end) return throwAway(record) // nothing has happened in it
      // An app that was ended hard may have lost the last minute, and with it this match: it gets a copy, unless it doesn't want that.
      if (data.gone === 1) {
        if (!own.offered) postFull(record, { again: 1, judge: record.judge })
        own.offered = true
        return
      }
      if (data.gone === 3) return throwAway(record) // they have a newer one
      app.toast(data.end ? `${partner.name} ended the match of ${gameOf(record.game).label}` : `The match of ${gameOf(record.game).label} with ${partner.name} is over`)
      return throwAway(record)
    }
    setQuiet(record, false)
    if (typeof data.look === 'boolean' && data.look !== own.isLooking) {
      own.isLooking = data.look
      if (live?.record === record) drawAround()
    }
    if (data.beat === 2) post(record, { beat: 1 })
    if (record.judge) hearGuest(record, data, own)
    else hearJudge(record, data, own)
    if (data.tell !== undefined && live?.record === record && live.isOpen && size(data.tell) < 2048) live.view.hear(data.tell)
    if (Array.isArray(data.pings) && option('trayGamePingSee') && live?.record === record && live.isOpen) data.pings.slice(0, 3).forEach(ping => theirPing(record, ping))
  }
  function hearGuest(record, data, own) {
    if (isWhole(data.got, 0, own.mark)) {
      own.got = Math.max(own.got, data.got)
      if (own.got === own.mark) {
        own.tries = 0
        own.nagSince = undefined
        clearTimeout(own.nag)
      }
    }
    const seat = 1 - record.seat
    if (data.resign && !record.result) {
      finish(record, { winner: record.seat, why: 'Resigned' })
      postFull(record)
      return closeWith(record)
    }
    if (data.redo) return hearAgain(record, data.redo, own)
    let needsAll = Boolean(data.need), from = record.n
    const list = []
    if (Array.isArray(data.do)) {
      // Their clock knows better how long they thought, if it is about what it was here.
      if (Number.isFinite(data.spent) && turnOf(record) === seat) {
        settle(record)
        if (data.spent < record.used[seat] && data.spent > record.used[seat] - 2500) record.used[seat] = Math.max(0, data.spent)
      }
      for (const entry of data.do.slice(0, 50)) {
        const [k, move] = Array.isArray(entry) ? entry : []
        if (!isWhole(k, 1, 1e6) || !isMove(move)) continue
        if (k <= record.k) { // it came before, so the answer got lost
          needsAll = true
          continue
        }
        record.k = k
        const state = record.result || move?.type === 'time' ? undefined : step(record, record.state, record.n, move, seat)
        if (!state) {
          needsAll = true
          continue
        }
        commit(record, state, move, seat)
        list.push([seat, move, k])
        look(record, lastOf(move, seat), true)
      }
    }
    if (needsAll || record.result && list.length) postFull(record)
    else if (list.length) postMoves(record, from, list)
  }
  /** After a hard end of this app the other one may know more moves than were saved here. Each has to be allowed, as always. */
  function hearAgain(record, { from, list, k }, own) {
    if (!own.hasMoved && !record.result && from === record.n && Array.isArray(list)) {
      for (const entry of list.slice(0, 4000)) {
        const [seat, move] = Array.isArray(entry) ? entry : [], state = isWhole(seat, 0, 1) && isMove(move) ? step(record, record.state, record.n, move, seat) : undefined
        if (!state) break
        commit(record, state, move, seat)
      }
      if (isWhole(k, record.k, 1e6)) record.k = k
    }
    postFull(record)
    look(record, undefined, false)
  }
  function hearJudge(record, data, own) {
    if (isPair(data.used) && Number.isFinite(data.total)) {
      record.used = data.used.slice()
      record.total = Math.max(0, data.total)
      if (isPair(data.made)) record.made = data.made.slice()
      own.since = own.since === undefined ? undefined : Date.now()
    }
    if (isWhole(data.mark, 0, 1e9)) answer(record, data.mark)
    if (data.full) return takeFull(record, data.full)
    const { from, list, print } = data.moves ?? {}
    if (!isWhole(from, 0, 1e6) || !Array.isArray(list)) return
    if (from > record.n) return post(record, { need: 1 }) // one got lost
    const before = JSON.stringify(now(record).state)
    let theirs
    for (const entry of list.slice(record.n - from, 200)) {
      const [seat, move, k] = Array.isArray(entry) ? entry : [], state = isWhole(seat, 0, 1) && isMove(move) ? step(record, record.state, record.n, move, seat) : undefined
      if (!state) return post(record, { need: 1 })
      commit(record, state, move, seat)
      if (seat !== record.seat || !k) theirs = lastOf(move, seat)
      if (k) record.ahead = record.ahead.filter(([mine]) => mine > k)
      if (theirs && !record.ahead.length) {
        own.shown = undefined
        look(record, theirs, true)
        theirs = undefined
      }
    }
    if (print !== printOf(JSON.stringify(record.state))) return post(record, { need: 1 })
    playAhead(record)
    if (JSON.stringify(now(record).state) !== before && (theirs || record.ahead.length)) look(record, theirs, Boolean(theirs))
    else look(record, undefined, false)
  }
  /** The guest's moves that the judge hasn't seen yet, on top of what is sure. */
  function playAhead(record) {
    const own = extra(record), sure = record.ahead
    let { state, n } = record
    record.ahead = []
    for (const [k, move] of sure) {
      const next = record.result ? undefined : step(record, state, n, move, record.seat)
      if (!next) continue
      state = next
      n++
      record.ahead.push([k, move])
    }
    own.shown = record.ahead.length ? { state, n } : undefined
    if (!record.ahead.length) {
      own.tries = 0
      own.nagSince = undefined
      clearTimeout(own.nag)
    }
  }
  function takeFull(record, full) {
    if (full.game !== record.game || size(full) > 60000) return
    const own = extra(record), list = (own.tail ?? []).filter(([n]) => n > full.n).map(([, seat, move]) => [seat, move])
    if (full.n < record.n && list.length === record.n - full.n && full.seed === record.seed && !full.result && !(Date.now() - own.redoneAt < 15000)) {
      const redo = { from: full.n, list, k: record.ahead.length ? record.ahead[0][0] - 1 : record.k }
      own.redoneAt = Date.now()
      if (size(redo) < 30000) return post(record, { redo })
    }
    own.tail = undefined
    const before = JSON.stringify(now(record).state), isSame = full.n === record.n && printOf(JSON.stringify(full.state)) === printOf(JSON.stringify(record.state))
    const next = cleanRecord({ ...record, state: full.state, n: full.n, options: full.options, seed: full.seed, log: isSame ? record.log : undefined, result: undefined })
    if (!next) return console.error('The state of the other side makes no sense')
    Object.assign(record, { state: next.state, n: next.n, options: next.options, seed: next.seed, log: next.log })
    if (isWhole(full.k, 0, 1e6)) {
      record.k = Math.max(record.k, full.k)
      record.ahead = record.ahead.filter(([k]) => k > full.k)
    }
    playAhead(record)
    if (record.ahead.length) {
      post(record, { do: record.ahead })
      nag(record)
    }
    const over = !record.result && cleanResult(full.result)
    if (over) {
      finish(record, over)
      keep(record)
      redraw(record, undefined, false)
      if (live?.record === record) drawAround(500)
      runClocks()
      return changed()
    }
    if (before !== JSON.stringify(now(record).state)) look(record, undefined, false)
    else {
      keep(record)
      runClocks()
      changed()
    }
  }

  // ---------- invitations ----------

  let asking, invite // what this side asked, and what the other person asked: { id, game, options, seat (of who asks, 2: by chance), isAgain }
  const agreed = new Map()
  const isHost = () => app.room?.host === true
  async function ask(game, options, seat, isAgain) {
    const { partner } = app.room ?? {}
    if (!partner) return app.toast('Nobody is connected. Meet someone in Social first.')
    const old = load(placeOf({ game, mode: 'room' }))
    if (!isAgain && !await mayReplace(old)) return
    if (invite?.game === game && invite.isAgain && isAgain) return accept()
    asking = { id: app.hex(app.random(6)), game, options: cleanOptions(gameOf(game), options), seat, isAgain: Boolean(isAgain) }
    app.toRoom('game', { ask: asking })
    const mine = asking
    if (!isHost()) agreed.set(mine.id, mine) // the host starts it right away
    setTimeout(() => {
      if (asking !== mine) return
      cancelAsk()
      app.toast(`No answer from ${partner.name}`)
    }, 120000)
    drawInvite()
    changed()
  }
  function cancelAsk() {
    if (asking) {
      agreed.delete(asking.id)
      app.toRoom('game', { off: asking.id })
    }
    asking = undefined
    drawInvite()
    changed()
  }
  function heardAsk(data, partner) {
    const game = gameOf(data?.game)
    if (!game?.modes.includes('room') || !/^[0-9a-f]{12}$/.test(data.id)) return
    const asked = { id: data.id, game: data.game, options: cleanOptions(game, data.options), seat: isWhole(data.seat, 0, 2) ? data.seat : 2, isAgain: data.isAgain === true, name: partner.name }
    if (asking?.game === asked.game) { // both asked at the same time
      if (isHost()) return
      const isBoth = asking.isAgain === asked.isAgain
      asking = undefined
      if (isBoth) {
        invite = asked
        return accept()
      }
    }
    if (invite?.id === asked.id) return
    invite = asked
    app.chime([660, 880])
    if (document.hidden && app.form !== 'bar') app.toast(inviteWords())
    drawInvite()
    changed()
  }
  function dropInvite(id) {
    if (invite?.id !== id) return
    invite = undefined
    drawInvite()
    changed()
  }
  function heardNo(id) {
    if (asking?.id !== id) return
    asking = undefined
    app.toast(`${app.room?.partner?.name ?? 'The other person'} doesn't want to play now`)
    drawInvite()
    changed()
  }
  function heardYes(id, partner) {
    if (asking?.id !== id || !isHost()) return
    const mine = asking
    asking = undefined
    startRoom(mine, mine.seat === 2 ? app.random(1)[0] & 1 : mine.seat, partner)
  }
  async function accept() {
    const wanted = invite, partner = app.room?.partner
    if (!wanted || !partner) return
    const old = load(placeOf({ game: wanted.game, mode: 'room' }))
    if (old?.partner.id !== partner.id && !await mayReplace(old) || invite !== wanted) return
    invite = undefined
    if (isHost()) startRoom(wanted, wanted.seat === 2 ? app.random(1)[0] & 1 : 1 - wanted.seat, partner)
    else {
      agreed.set(wanted.id, wanted)
      app.toRoom('game', { yes: wanted.id })
    }
    drawInvite()
    changed()
  }
  function decline() {
    if (invite) app.toRoom('game', { no: invite.id })
    invite = undefined
    drawInvite()
    changed()
  }
  /** The host makes the match and sends it. */
  function startRoom({ id, game, options }, seat, { id: partner, name }) {
    const record = create(game, 'room', options, { id, seat, judge: true, partner: { id: partner, name } })
    postFull(record)
    drawInvite()
    showMatch(record)
  }
  /** A guest gets a match that both agreed on. */
  function takeFirst(data, partner) {
    const { full } = data
    const record = cleanRecord({ id: data.id, mode: 'room', game: full.game, options: full.options, seed: full.seed, state: full.state, n: full.n, k: 0, seat: full.seat, judge: false, partner: { id: partner.id, name: partner.name }, used: data.used, total: data.total, made: data.made, log: full.n === 0 ? [] : undefined, began: Date.now(), at: Date.now() })
    if (!record || record.game !== agreed.get(data.id).game) return console.error('The match of the other side makes no sense')
    agreed.delete(data.id)
    asking = undefined
    begin(record)
    extra(record).heard = Date.now()
    if (isWhole(data.mark, 0, 1e9)) answer(record, data.mark)
    drawInvite()
    showMatch(record)
  }
  /** A match that the other copy still has and this one lost. Returns whether it is here again. */
  function takeBack({ id, full, used, total, made, judge, mark }, partner) {
    const game = gameOf(full.game), old = game && load(placeOf({ game: full.game, mode: 'room' }))
    if (!game?.modes.includes('room') || endedOnes().includes(id) || size(full) > 60000) return false
    if (old && !old.result && old.n && !(old.partner.id === partner.id && old.began < full.began)) return false
    const record = cleanRecord({ ...full, id, mode: 'room', judge: judge !== true, partner, used, total, made, log: undefined, result: undefined, at: Date.now() })
    if (!record) return false
    if (live?.record === old) unmount()
    records.set(placeOf(record), record)
    keep(record)
    extra(record).heard = Date.now()
    if (!record.judge && isWhole(mark, 0, 1e9)) answer(record, mark)
    app.toast(`Your match of ${game.label} with ${partner.name} goes on`)
    changed()
    if (app.page === 'Games' && !live) app.openPage('Games', ...shownPage)
    return true
  }
  app.onRoom('game', hear)
  app.on('room', () => {
    const partner = app.room?.partner
    if (partner) app.toRoom('game', { hi: 1 })
    if (!partner) {
      asking = invite = undefined
      waitingOut.clear()
    }
    for (const record of allRecords('room')) {
      if (record.result || partner?.id !== record.partner.id) continue
      Object.assign(extra(record), { heard: Date.now(), isQuiet: false, isLooking: true, tries: 0, nagSince: undefined, offered: false })
      if (record.judge) postFull(record)
      else post(record, { need: 1, ...record.ahead.length && { do: record.ahead } })
      if (live?.record === record) tellLook(record, live.isOpen)
    }
    if (live) drawAround()
    drawInvite()
    runClocks()
    changed()
    if (app.page === 'Games' && !live) app.openPage('Games', ...shownPage)
  })

  const inviteCard = make('div', '', 'gameask')
  inviteCard.hidden = true
  inviteCard.setAttribute('role', 'alertdialog')
  inviteCard.ariaLabel = 'Invitation to a game'
  inviteCard.addEventListener('pointerdown', event => event.stopPropagation())
  document.body.append(inviteCard)
  const inviteWords = () => `${invite.name} would like to play ${gameOf(invite.game).label}`
  let inBar // the invitation that a message tells about: the card can't be seen in the bar
  function tellInBar() {
    const now = app.form === 'bar' ? invite : undefined
    if (now === inBar) return
    if (inBar && $('toast').textContent.includes(' would like to play ')) $('toast').hidden = true
    inBar = now
    if (now) app.toast(inviteWords(), 20000, ['Play', accept])
  }
  function drawInvite() {
    tellInBar()
    const one = invite ?? asking
    inviteCard.hidden = !one
    if (!one) return inviteCard.replaceChildren()
    const { label, icon } = gameOf(one.game), names = make('div'), buttons = make('div', '', 'gamebuttons'), picture = make('i'), name = app.room?.partner?.name ?? ''
    picture.innerHTML = ICONS[icon] ?? ICONS.games
    names.append(make('b', invite ? `${one.name} asks for ${one.isAgain ? 'a rematch' : 'a match'}` : `Waiting for ${name}'s answer`), make('small', [label, kindOf({ game: one.game, options: one.options, mode: 'room' })].filter(Boolean).join(' \u2022 ')))
    if (invite) buttons.append(textButton('Play', accept, 'strong'), textButton('Not now', decline))
    else buttons.append(textButton('Cancel', cancelAsk))
    inviteCard.replaceChildren(picture, names, buttons)
    app.appear(inviteCard, '0 -10px')
  }

  // ---------- pings ----------

  /** How a key or a mouse button is called in the settings, like 'Ctrl+KeyM' or 'Mouse1'. */
  const keyName = event => [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift', event.metaKey && 'Meta', event.code || `Mouse${event.button}`].filter(Boolean).join('+')
  const pingKey = () => app.keyOf?.('game.ping') ?? 'Mouse1'
  const PING_LIMITS = { size: [50, 200], time: [500, 5000] }
  /** At most two signs, as people count them: an emoji can be many letters. */
  const twoSigns = text => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(String(text ?? '').slice(0, 60))].slice(0, 2).map(({ segment }) => segment).join('')
  const cleanPing = ({ shape, color, size: large, time, text } = {}) => ({
    shape: isWhole(shape, 0, 4) ? shape : 1, color: /^#[0-9a-f]{6}$/i.test(color) ? color : '', text: twoSigns(text),
    size: Math.min(PING_LIMITS.size[1], Math.max(PING_LIMITS.size[0], Math.round(Number(large)) || 100)), time: Math.min(PING_LIMITS.time[1], Math.max(PING_LIMITS.time[0], Math.round(Number(time)) || 1600)),
  })
  const ownPings = () => {
    const all = readSaved('trayGamePings', [])
    return [0, 1, 2].map(i => cleanPing(Array.isArray(all) && all[i] && typeof all[i] === 'object' ? all[i] : [{ shape: 1, color: '#e0457b' }, { shape: 2, color: '#2fb58a', size: 130 }, { shape: 3, color: '#f2b13c', text: '\u{1F440}' }][i]))
  }
  function chosenPing() {
    const chosen = option('trayGamePing')
    if (chosen === COMET) return cleanPing(hasReward('ping.comet') ? { shape: 4, size: 110 } : {})
    return chosen < OWN_PINGS ? cleanPing({ shape: chosen }) : ownPings()[chosen - OWN_PINGS]
  }
  let pingedAt = 0
  function pingHere() {
    if (!live?.isOpen || Date.now() - pingedAt < 250) return
    const { stage, record, hand } = live, box = stage.getBoundingClientRect(), focus = document.activeElement
    let [x, y] = live.pointer ?? []
    if (x === undefined) { // without a mouse: where the keyboard is
      if (!stage.contains(focus)) return
      const at = focus.getBoundingClientRect()
      x = at.left + at.width / 2
      y = at.top + at.height / 2
    }
    x -= box.left
    y -= box.top
    if (x < 0 || y < 0 || x > box.width || y > box.height) return
    pingedAt = Date.now()
    const look = chosenPing(), seat = live.view.mine()
    showPing(x, y, look, playerOf(record, seat))
    app.count('game.ping')
    if (!isRoom(record) || !isHere(record) || !option('trayGamePingShare')) return
    let place
    try { place = hand?.where ? hand.where(x, y) : isFlipped(record) ? [1 - x / box.width, 1 - y / box.height] : [x / box.width, y / box.height] } catch {}
    if (place?.every?.(Number.isFinite)) post(record, { pings: [{ at: place.map(value => Math.round(value * 1e4) / 1e4), ...look }] })
  }
  function theirPing(record, data) {
    const { at } = data ?? {}, { stage, hand } = live
    if (!Array.isArray(at) || at.length !== 2 || !at.every(value => Number.isFinite(value) && value >= 0 && value <= 1)) return
    let place
    try { place = hand?.spot ? hand.spot(...at) : (isFlipped(record) ? at.map(value => 1 - value) : at).map((value, i) => value * (i ? stage.clientHeight : stage.clientWidth)) } catch {}
    if (place?.every?.(Number.isFinite)) showPing(...place, cleanPing(data), playerOf(record, 1 - record.seat))
  }
  function showPing(x, y, look, player) {
    const element = drawPing(look, player)
    element.style.left = `${x}px`
    element.style.top = `${y}px`
    if (live.pings.childElementCount > 5) live.pings.firstElementChild.remove()
    live.pings.append(element)
    if (option('trayGamePingSound')) playSound('ping', option('trayGamePingVolume') / 100)
    try { live.hand?.ping?.(x, y) } catch (error) { console.error(error) }
  }
  function drawPing({ shape, color, size: large, time, text }, { color: theirs, letter }) {
    const element = make('div', '', 'ping'), part = (cls, words = '') => element.append(make('i', words, cls))
    element.style.cssText = `--ping: ${color || theirs}; --size: ${large / 100}; --time: ${time}ms`
    if (shape === 1) part('circle')
    if (shape === 2) for (const i of [0, 1, 2]) part(`wave${i} ripple`)
    if (shape < 2) element.insertAdjacentHTML('beforeend', '<svg class="arrow" viewBox="0 0 24 30"><path d="M12 29L2.500 16H8V2h8v14h5.500z"/></svg>')
    if (shape === 3) part('face', letter)
    if (shape === 4) for (const name of ['landing ripple', 'landing ripple wave2', 'comet', 'spark']) part(name)
    if (text) part('words', text)
    setTimeout(() => element.remove(), time)
    return element
  }
  addEventListener('keydown', event => {
    if (!live?.isOpen || event.repeat || event.target.closest?.('input, textarea, select') || keyName(event) !== pingKey()) return
    event.preventDefault()
    pingHere()
  })

  // ---------- as text and as a file ----------

  const MARK = 'ytm-tray-match'
  function textOf(record) {
    const { game, mode, options, seed, seats, seat, names, log, state, n, used, total, made, notes } = record
    return JSON.stringify({ kind: MARK, version: 1, game, mode, options, seed, seats, seat, names: isRoom(record) ? [0, 1].map(each => each === seat ? '' : record.partner.name) : names, n, used: used.map(Math.round), total: Math.round(total), made, ...log ? { moves: log } : { state }, ...size(notes) < 20000 && { notes } })
  }
  const copyMatch = record => navigator.clipboard.writeText(textOf(record)).then(() => app.toast('Copied. Paste it in Games, under "Open a saved match"'), () => app.toast("Couldn't copy the match"))
  function saveFile(record) {
    const address = URL.createObjectURL(new Blob([textOf(record)], { type: 'text/plain' })), day = new Date().toLocaleDateString('sv')
    Object.assign(make('a'), { href: address, download: `${gameOf(record.game).label} ${day}.txt`.replace(/[\\/:*?"<>|]/g, '') }).click()
    setTimeout(() => URL.revokeObjectURL(address), 60000)
  }
  /** Reads what textOf() wrote. All moves are played again, so a wrong one is found. Throws what to tell the user. */
  async function readMatch(text) {
    const wrong = new Error("That isn't a saved match, or a part of it is missing.")
    let raw
    try { raw = JSON.parse(text.trim()) } catch { throw wrong }
    const game = gameOf(raw?.game)
    if (raw?.kind !== MARK || raw.version !== 1) throw wrong
    if (!game) throw new Error("This version of the app doesn't have that game.")
    // Who played with someone else goes on alone at this PC.
    const mode = raw.mode === 'solo' ? 'solo' : game.modes.includes('local') ? 'local' : undefined
    if (!mode || !game.modes.includes(mode)) throw new Error('This match was played together, and this game needs the other person for that.')
    const record = { ...raw, id: app.hex(app.random(6)), mode, began: Date.now(), at: Date.now() }
    if (Array.isArray(raw.moves)) {
      if (raw.moves.length > 4000 || !isWhole(raw.seed, 0, 2 ** 32 - 1)) throw wrong
      const base = { game: raw.game, mode: raw.mode, options: cleanOptions(game, raw.options), seed: raw.seed, seats: raw.seats === 1 ? 1 : 2 }
      let since = performance.now(), state
      try { state = plain(game.start(matchOf(base, 0))) } catch { throw wrong }
      for (const [i, entry] of raw.moves.entries()) {
        state = Array.isArray(entry) && isWhole(entry[0], 0, 1) && isMove(entry[1]) ? step(base, state, i, entry[1], entry[0]) : undefined
        if (!state) throw new Error(`Move ${i + 1} of this match isn't allowed, so it can't be opened.`)
        if (performance.now() - since < 20) continue
        await new Promise(done => setTimeout(done))
        since = performance.now()
      }
      Object.assign(record, { state, log: raw.moves, n: raw.moves.length })
    } else if (size(raw.state) > 60000) throw wrong
    const clean = cleanRecord(record)
    if (!clean) throw wrong
    return clean
  }
  async function openText(text) {
    await app.attempt(async () => {
      const record = await readMatch(text)
      if (!await mayReplace(load(placeOf(record)))) return
      begin(record)
      const over = gameOf(record.game).over(record.state)
      if (over) record.result = cleanResult(over) // only to look at: it counts for nobody
      keep(record)
      showMatch(record)
    })
  }

  // ---------- the page ----------

  let shownPage = [] // what is on it now
  /** The title is beside the page when the player has a place of its own. */
  const setTitle = title => {
    if ($('place')) $('place').textContent = title
    if (!document.body.classList.contains('playing')) $('heading').textContent = title
  }
  const picture = name => {
    const element = make('i', '', 'gameicon')
    element.innerHTML = ICONS[name] ?? ICONS.games
    return element
  }
  const ago = at => {
    const minutes = (Date.now() - at) / 60000
    return minutes < 1 ? 'just now' : minutes < 60 ? `${Math.floor(minutes)} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} h ago` : new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'short' })
  }
  const withWhom = record => isRoom(record) ? `With ${record.partner.name}` : MODES_OF_GAMES[record.mode]
  function draw(box, what, ...more) {
    shownPage = what ? [what, ...more] : []
    if (live && !live.isSmall) unmount()
    setTitle('Games')
    if (what === 'play') return drawMatch(box, ...more)
    if (what === 'new' && gameOf(more[0])) return drawStart(box, ...more)
    box.classList.add('games')
    const tab = ['Matches', 'Numbers'].includes(what) ? what : 'Play'
    $('tabs').replaceChildren(...app.chips(['Play', 'Matches', 'Numbers'], tab, name => app.openPage('Games', ...name === 'Play' ? [] : [name])))
    if (MORE.pages.Achievements) $('tabs').append(iconButton(MORE.pages.Achievements.icon, 'Achievements', () => app.openPage('Achievements')))
    $('tabs').append(iconButton('options', 'Settings of the games', openSettings))
    if (tab === 'Matches') return drawHistory(box)
    if (tab === 'Numbers') return drawNumbers(box)
    const open = openRecords()
    if (open.length) box.append(app.make('h3', 'Go on'), ...open.map(goOnCard))
    box.append(app.make('h3', open.length ? 'New match' : 'Choose a game'))
    const all = make('div', '', 'gamelist')
    all.append(...games.map(([name, { label, icon, words }]) => {
      const card = Object.assign(make('button'), { type: 'button', onclick: () => app.openPage('Games', 'new', name) })
      card.append(picture(icon), make('b', label), make('small', words ?? ''))
      return card
    }))
    box.append(all, drawImport())
  }
  function goOnCard(record) {
    const card = make('div', '', 'gamegoon'), main = Object.assign(make('button'), { type: 'button', onclick: () => showMatch(record) }), names = make('div')
    const status = isRoom(record) ? isHere(record) ? turnOf(record) === undefined ? 'running' : isMyTurn(record) ? 'your turn' : `${record.partner.name} is thinking` : `waits for ${record.partner.name}` : ago(record.at)
    names.append(make('b', fullName(record)), make('small', `${withWhom(record)} \u2022 ${status}`))
    main.append(picture(gameOf(record.game).icon), names, make('span', 'Go on'))
    main.ariaLabel = `Go on with ${fullName(record)}, ${withWhom(record)}`
    card.append(main, iconButton('close', `End this match of ${fullName(record)}`, () => endMatch(record), 'soft'))
    return card
  }
  function drawImport() {
    const field = Object.assign(make('textarea', '', 'field'), { placeholder: 'Paste the copied text here', rows: 2, spellcheck: false, ariaLabel: 'Text of a saved match' })
    const file = Object.assign(make('input'), { type: 'file', accept: '.txt,text/plain', hidden: true })
    file.onchange = async () => {
      const [chosen] = file.files
      file.value = ''
      if (chosen?.size > 2e6) return app.toast("That isn't a saved match.")
      if (chosen) openText(await chosen.text())
    }
    const buttons = make('div', '', 'gamebuttons')
    buttons.append(textButton('Open', () => { if (field.value.trim()) openText(field.value); else field.focus() }), textButton('Choose a file\u2026', () => file.click()))
    const element = app.foldable('Open a saved match', make('p', 'From the menu of a match: "Copy this match as text" or "Save this match as a file".'), field, buttons, file)
    return element
  }

  let setup = { mode: undefined, seat: 2 } // what was chosen last, until the app closes
  function drawStart(box, name, asked) {
    const game = gameOf(name), saved = readSaved(`trayGame-${name}`, {}), options = cleanOptions(game, saved.options)
    const partner = app.room?.partner, can = game.modes, last = can.includes(saved.mode) ? saved.mode : can[0]
    const mode = can.includes(asked) ? asked : partner && can.includes('room') ? 'room' : last === 'room' ? can[0] : last
    shownPage = ['new', name, mode]
    app.backTo(() => app.openPage('Games'))
    setTitle(game.label)
    box.classList.add('games')
    const head = make('div', '', 'gamehead'), words = make('div'), remember = () => save(`trayGame-${name}`, { options, mode, names: saved.names })
    words.append(make('b', game.label), make('small', game.words ?? ''))
    head.append(picture(game.icon), words)
    const modes = make('div', '', 'gamemodes')
    modes.setAttribute('role', 'group')
    modes.ariaLabel = 'Who plays'
    modes.append(...can.map(each => {
      const button = textButton(each === 'room' ? partner ? `With ${partner.name}` : 'With a friend' : MODES_OF_GAMES[each], () => app.openPage('Games', 'new', name, each))
      button.ariaPressed = each === mode
      return button
    }))
    box.append(head, modes)
    const old = load(placeOf({ game: name, mode })), isOpen = old && !old.result
    if (mode === 'room' && !partner) {
      const parts = [make('p', `To play ${game.label} with someone, meet them in Social first: ask a friend, or make a code and send it. You don't have to listen to the same music.`), textButton('Open Social', () => app.profile('Friends', 'My friends'), 'strong')]
      if (isOpen) parts.splice(1, 0, make('p', `Your match with ${old.partner.name} is saved, and goes on when you are both here.`))
      return box.append(app.group('Nobody is connected', ...parts), rulesOf(game))
    }
    const lines = new Map(), hidden = () => { for (const [each, row] of lines) row.hidden = game.needs?.(each, options, mode) === false }
    for (const [each, [label, , min, max]] of Object.entries(game.options ?? {})) {
      const input = make(min?.map ? 'select' : 'input')
      if (min?.map) input.append(...min.map((choice, i) => new Option(choice, i)))
      Object.assign(input, min?.map ? { value: options[each] } : max ? { type: 'number', min, max, value: options[each] } : { type: 'checkbox', checked: options[each] === 1 })
      input.onchange = () => {
        options[each] = cleanOptions(game, { ...options, [each]: input.type === 'checkbox' ? Number(input.checked) : input.value })[each]
        if (max) input.value = options[each]
        remember()
        hidden()
      }
      lines.set(each, app.line(label, input, game.optionHints?.[each]))
      input.ariaLabel = label
    }
    hidden()
    const more = []
    if (mode === 'room') {
      const seats = make('select')
      seats.append(new Option('By chance', 2), new Option('You', 0), new Option(partner.name, 1))
      seats.value = setup.seat
      seats.ariaLabel = 'Who begins'
      seats.onchange = () => { setup.seat = Number(seats.value) }
      more.push(app.line('Who begins', seats))
    } else if (mode === 'local') {
      saved.names = Array.isArray(saved.names) ? [0, 1].map(seat => String(saved.names[seat] ?? '').slice(0, 20)) : ['', '']
      const fields = [0, 1].map(seat => {
        const input = Object.assign(make('input', '', 'field'), { value: saved.names[seat], placeholder: `Player ${seat + 1}`, maxLength: 20, autocomplete: 'off', ariaLabel: `Name of player ${seat + 1}` })
        input.onchange = () => {
          saved.names[seat] = input.value.trim()
          remember()
        }
        return input
      })
      const both = make('div', '', 'gamenames')
      both.append(...fields)
      more.push(both)
    }
    const begin = async () => {
      if (mode === 'room') return ask(name, options, setup.seat)
      if (!await mayReplace(old)) return
      remember()
      showMatch(create(name, mode, options, { names: mode === 'local' ? saved.names.slice() : ['', ''] }))
    }
    const buttons = make('div', '', 'gamebuttons gamestart')
    buttons.append(textButton(mode === 'room' ? `Ask ${partner.name}` : 'Start', begin, 'strong'), ...isOpen ? [textButton('Go on with the last one', () => showMatch(old))] : [])
    box.append(app.group('This match', ...lines.values(), ...more), buttons, rulesOf(game))
  }
  const rulesOf = game => {
    if (!game.rules?.length) return ''
    const list = make('ul', '', 'changes')
    list.append(...game.rules.map(rule => make('li', rule)))
    return app.foldable('How to play', list)
  }
  function drawMatch(box, place) {
    const record = typeof place === 'string' && place.startsWith('trayMatch-') ? load(place) : undefined
    app.backTo(() => app.openPage('Games'))
    if (!record) return app.note('This match is over.', 'All games', () => app.openPage('Games'))
    setTitle(fullName(record))
    mount(box, record, false)
  }

  function drawHistory(box) {
    const all = history()
    if (!all.length) return app.note('The matches you finish will show up here.', 'Choose a game', () => app.openPage('Games'))
    box.append(...all.map(entry => {
      const element = make('div', '', 'gameold'), names = make('div'), game = gameOf(entry.game), end = make('small', entry.won > 0 ? 'Won' : entry.won < 0 ? 'Lost' : entry.won === 0 ? 'Draw' : '', entry.won > 0 ? 'won' : '')
      const who = entry.mode === 'room' ? `With ${entry.with}` : entry.mode === 'local' ? entry.winner ? `${entry.winner} won` : entry.won < 0 ? MODES_OF_GAMES.local : 'A draw' : 'Alone'
      names.append(make('b', [game.label, entry.kind].filter(Boolean).join(' \u2022 ')), make('small', [who, entry.why, Number.isFinite(entry.score) && scoreText(game.scoreIs, entry.score), ago(entry.at)].filter(Boolean).join(' \u2022 ')))
      element.append(picture(game.icon), names, end)
      return element
    }))
  }
  function drawNumbers(box) {
    const all = numbers(), shown = games.filter(([name]) => all[name]?.played)
    if (!shown.length) return app.note('Your wins, streaks and best results will show up here.', 'Choose a game', () => app.openPage('Games'))
    const sum = name => shown.reduce((total, [game]) => total + (Number(all[game][name]) || 0), 0)
    const cell = (value, label) => {
      const element = make('div')
      element.append(make('b', value), make('small', label))
      return element
    }
    const sums = make('div', '', 'gamesums')
    sums.append(cell(sum('played'), sum('played') === 1 ? 'match' : 'matches'), cell(sum('won'), 'won'), cell(app.span(sum('seconds')), 'played'))
    box.append(sums)
    for (const [name, game] of shown) {
      const mine = all[name], cells = make('div', '', 'gamesums small'), title = make('div', '', 'gametitle')
      cells.append(cell(mine.played, 'played'), cell(mine.won, 'won'), cell(mine.lost, 'lost'), cell(mine.drawn, 'drawn'))
      const bests = Object.entries(Object(mine.bests)).filter(([, best]) => Number.isFinite(best)).map(([part, best]) => `${part} ${scoreText(game.scoreIs, best)}`)
      const rest = [mine.longest > 1 && `Longest streak: ${mine.longest}`, !game.bestOf && Number.isFinite(mine.best) && `Best: ${scoreText(game.scoreIs, mine.best)}`, bests.length && `Best: ${bests.join(', ')}`, mine.seconds >= 60 && `Time: ${app.span(mine.seconds)}`].filter(Boolean).join(' \u2022 ')
      title.append(picture(game.icon), make('b', game.label))
      const element = make('section', '', 'gamenumbers')
      element.append(title, cells, make('small', rest))
      box.append(element)
    }
  }
  function openSettings() {
    $('options').click()
    const group = [...document.querySelectorAll('#list details.group')].find(each => each.querySelector('summary')?.textContent.trim() === 'Games')
    if (!group) return
    group.open = true
    group.scrollIntoView({ block: 'start' })
    group.querySelector('summary').focus({ preventScroll: true })
  }

  // ---------- in the compact player ----------

  const small = make('div', '', 'gamesmall')
  small.hidden = true
  document.body.append(small)
  const isSmallPlayer = () => app.form === 'compact' // the bar has no room for a match, nor for saying so
  const canBeSmall = record => app.shape() === 1 && gameOf(record.game).small === true
  const backToGame = iconButton('games', 'Back to the game', () => openSmall(lastSmall() ?? openRecords()[0]), 'soft gameback')
  backToGame.hidden = true
  $('compact').before(backToGame)
  let smallRecord // the match that was on screen last in there
  const lastSmall = () => smallRecord && records.get(placeOf(smallRecord)) === smallRecord ? smallRecord : undefined
  function smallBar(record, bar) {
    const top = make('div', '', 'smallbar'), turn = make('b')
    top.append(iconButton('note', 'Back to the cover', closeSmall), bar, turn, iconButton('expand', 'Open in the window', () => openInWindow(record)))
    queueMicrotask(() => {
      if (!live?.isSmall) return
      live.turnBox = turn
      drawAround()
    })
    return top
  }
  function openInWindow(record) {
    closeSmall()
    if (app.setLayout) app.setLayout('window')
    else app.setCompact(false)
    app.openPage('Games', 'play', placeOf(record))
  }
  function openSmall(record) {
    if (!record || !isSmallPlayer()) return
    smallRecord = record
    small.hidden = false
    document.body.classList.add('insmall')
    if (canBeSmall(record)) return mount(small, record, true)
    unmount()
    const { label, small: isSmall } = gameOf(record.game), card = make('div', '', 'gamecard'), buttons = make('div', '', 'gamebuttons')
    card.append(make('b', `${label} needs more room`), make('small', isSmall ? 'It fits in the window and in the square compact player.' : 'It fits in the window.'))
    buttons.append(textButton('Open the window', () => openInWindow(record), 'strong'))
    if (isSmall) buttons.append(textButton('Make it square', () => {
      closeSmall()
      app.setOption('trayCompactShape', 1)
      app.applyPin(undefined)
      app.emit('layout')
      openSmall(record)
    }))
    buttons.append(textButton('Back to the music', closeSmall))
    card.append(buttons)
    small.replaceChildren(card)
  }
  function closeSmall() {
    if (live?.isSmall) unmount()
    small.hidden = true
    small.replaceChildren()
    document.body.classList.remove('insmall')
    changed()
  }
  /** The compact player took the match off the page. This puts it back, and shows the page only if it was shown anyway. */
  function fillPage() {
    const box = $('list').querySelector('.part')
    if (!live && shownPage[0] === 'play' && app.heading === 'Games' && box && !box.hasChildNodes()) draw(box, ...shownPage)
  }
  /** The side window shows the match, so the compact player beside it is free for the music. */
  const isAside = () => isBeside('library') && app.heading === 'Games' && shownPage[0] === 'play'
  let wasCompact = isSmallPlayer()
  app.on('layout', () => {
    if (live && !live.root.isConnected) unmount() // another page took its place while nobody could see it
    const isCompact = isSmallPlayer(), before = live?.record
    if (isAside()) {
      if (!small.hidden) closeSmall()
    } else if (isCompact && !wasCompact) {
      if (before && !before.result) openSmall(before)
    } else if (!isCompact && wasCompact && !small.hidden) {
      const record = live?.isSmall ? live.record : smallRecord
      closeSmall()
      if (record && !record.result && !app.compact) app.openPage('Games', 'play', placeOf(record))
    } else if (isCompact && !small.hidden) openSmall(lastSmall() ?? before)
    if (!app.compact || isAside()) fillPage()
    if (live && !live.isSmall && app.heading === 'Games') setTitle(fullName(live.record)) // the layout writes its own
    tellInBar()
    wasCompact = isCompact
    changed()
  })
  // Another shape of the compact player is only seen by the classes of the page.
  let wasShape = app.shape()
  new MutationObserver(() => {
    const now = app.shape()
    if (now === wasShape) return
    wasShape = now
    if (!isSmallPlayer() || !wasCompact) return
    if (!small.hidden) openSmall(lastSmall())
    changed()
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  // ---------- what others see ----------

  let toldRunning
  /** After anything that may change whose turn it is: the sign on the button, and whoever listens. */
  function changed() {
    const button = $('go').querySelector('[data-page=Games]'), room = allRecords('room').filter(record => !record.result && isHere(record))
    const calls = Boolean(invite) || room.some(record => turnOf(record) === record.seat && !(live?.record === record && live.isOpen))
    if (button) {
      button.classList.toggle('news', calls)
      button.title = button.ariaLabel = invite ? 'Games: an invitation' : calls ? 'Games: your turn' : 'Games'
    }
    backToGame.hidden = !isSmallPlayer() || !small.hidden || isAside() || app.shape() === 2 || !(lastSmall() ?? openRecords()[0]) || Boolean(lastSmall()?.result)
    backToGame.classList.toggle('news', calls)
    const state = JSON.stringify([room[0]?.id, room[0] && turnOf(room[0]), calls])
    if (state === toldRunning) return
    toldRunning = state
    app.emit('games')
  }
  function running() {
    const record = allRecords('room').filter(each => !each.result && isHere(each)).sort((a, b) => b.at - a.at)[0]
    return record && { game: record.game, label: fullName(record), mode: record.mode, isMine: isMyTurn(record), open: () => showMatch(record) }
  }

  document.addEventListener('visibilitychange', () => {
    runClocks()
    if (live) {
      settle(live.record)
      keep(live.record)
    }
  })
  addEventListener('pagehide', () => {
    for (const record of new Set([live?.record, ...allRecords('room')])) if (record) {
      settle(record)
      keep(record)
    }
  })
  app.on('keys', () => { if (live) drawKeys() })
  app.on('options', () => {
    if (!live?.isOpen) return
    redraw(live.record)
  })
  changed()

  return {
    draw, running, pingHere, flip: () => { if (live?.isOpen && canTurn(live.record)) flip() },
    /** Shows the match that is on, or the last one that isn't over. Returns whether there is one. */
    goOn() { const record = live?.record ?? openRecords()[0]; if (record) showMatch(record); return Boolean(record) },
    chosenPing, ownPings, cleanPing, drawPing, hasReward,
    start: (game, mode, options = {}, more) => { const record = create(game, mode, options, more); showMatch(record); return record },
    match: () => live?.record, view: () => live?.view, hand: () => live?.hand, textOf, openText, ask, accept, decline,
  }
}

// ---------- looks ----------

MORE.styles.push(`
  .games { padding: 0 8px } .games > h3 { padding: 4px 2px 8px; font-size: 14px; font-weight: 600 } .games .group { margin-inline: 0 } .gameicon { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; font-style: normal; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent) } .gameicon svg { width: 26px; height: 26px }
  .chess nav:has([data-name=Matches]) button::before { display: none }
  .gamelist { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 8px; margin-bottom: 16px } .gamelist button { display: flex; flex-direction: column; align-items: start; gap: 2px; min-width: 0; height: 128px; padding: 12px; border-radius: 16px; background: var(--tint) } .gamelist button:hover { background: var(--line) } .gamelist b { margin-top: 8px; font-size: 15px; font-weight: 600 } .gamelist small, .gamehead small { font-size: 12px; line-height: 1.35; opacity: .72 } .gamelist small { flex: none; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden }
  .gamegoon { display: flex; align-items: center; gap: 2px; margin-bottom: 8px; padding-right: 6px; border-radius: 16px; background: var(--tint) } .gamegoon > button:first-child { flex: 1; display: flex; align-items: center; gap: 12px; min-width: 0; height: 62px; padding: 0 4px 0 9px; border-radius: 16px } .gamegoon div, .gameold div { flex: 1; min-width: 0 } :is(.gamegoon, .gameold, .gameask) :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .gamegoon b, .gameold b { font-weight: 600 } :is(.gamegoon, .gameold) small { font-size: 12px; opacity: .72 }
  .gamegoon span { flex: none; padding: 0 12px; line-height: 30px; border-radius: 15px; font-size: 13px; font-weight: 600; color: var(--bg); background: var(--ink) }
  .gameold { display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 4px } .gameold .gameicon { width: 38px; height: 38px } .gameold > small { flex: none; font-weight: 600 } .gameold .won { color: var(--accent); opacity: 1 }
  .gamebuttons { display: flex; flex-wrap: wrap; gap: 8px; padding-block: 8px 14px } .group > .gamebuttons { padding: 8px 14px 14px } .games .group .field { width: calc(100% - 28px); margin: 6px 14px 2px } .gamebuttons button { height: 34px; padding: 0 16px } .games .field { resize: none; height: auto; padding: 8px 12px !important; border: 0; border-radius: 12px; font: inherit; font-size: 13px; color: inherit }
  .games > .gamestart { position: sticky; z-index: 1; top: 0; bottom: -14px; margin: -8px -8px 6px; padding: 8px 10px 12px; background: linear-gradient(transparent, var(--bg) 9px) }
  .gamehead { display: flex; align-items: center; gap: 12px; padding: 2px 2px 12px } .gamehead b { display: block; font-size: 19px; font-weight: 600 } .gamemodes { display: flex; gap: 4px; margin-bottom: 12px; padding: 4px; border-radius: 20px; background: var(--tint) } .gamemodes button { flex: 1; min-width: 0; height: 32px; padding: 0 6px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .gamemodes [aria-pressed=true] { color: var(--bg); background: var(--ink) }
  .group > .gamenames { padding: 0 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px } .games .gamenames .field { width: 100%; min-width: 0; margin: 6px 0 4px }
  .gamesums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; text-align: center } .gamesums > div { padding: 10px 4px; border-radius: 13px; background: var(--tint) } .gamesums :is(b, small) { display: block } .gamesums b { font-size: 17px; font-weight: 600 } .gamesums small { font-size: 12px; opacity: .72 } .gamenumbers { margin-bottom: 10px; padding: 12px; border-radius: 16px; background: var(--tint) } .gamenumbers > small { font-size: 12px; opacity: .72 } .gamesums.small { grid-template-columns: repeat(4, 1fr); margin: 8px 0 6px } .gamesums.small > div { padding: 2px; background: none } .gametitle { display: flex; align-items: center; gap: 10px } .gametitle .gameicon { width: 32px; height: 32px; border-radius: 9px } .gametitle svg { width: 20px; height: 20px }
  .chess :is(.gamelist button, .gamegoon, .gamegoon > button, .gamegoon span, .gameicon, .gamesums > div, .gamenumbers, .gamemodes, .gamecard, .gameask, .gameask > i, .games .field) { border-radius: 5px } .crystal :is(.gamelist button, .gamegoon, .gamenumbers, .gamesums:not(.small) > div) { box-shadow: var(--edge) }
  :is(:is(.crystal, .chess) .games, body:has(> #scene:not([hidden])) .games) > .gamestart { background: none; backdrop-filter: blur(14px); mask: linear-gradient(transparent, #000 8px) }
  /* A match. Everything around the board keeps its height, and the board takes the rest. */
  .gaming #find { display: none } .gaming #list { overflow: hidden; padding: 0 } .part:has(> .match) { height: 100% } .match { display: flex; flex-direction: column; gap: 6px; height: 100%; padding: 0 2px 10px }
  .gamebox { position: relative; isolation: isolate; flex: 1; min-width: 0; min-height: 0 } .stage { position: absolute; isolation: isolate; left: 0; top: 0; overflow: hidden; touch-action: none } .pings { position: absolute; inset: 0; overflow: hidden; pointer-events: none } .gamesorry { padding: 30% 24px; text-align: center; line-height: 1.5 }
  .who { flex: none; display: flex; align-items: center; gap: 9px; height: 34px; padding: 0 8px 0 5px; border-radius: 17px } .who.turn { background: var(--tint) } .who > i { position: relative; flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; font-size: 13px; font-weight: 700; font-style: normal; color: #fff; text-shadow: 0 1px 2px #0006; background: var(--who) } .who.turn > i { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--who) } .who b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .who small { flex: 1; min-width: 0; font-size: 12px; opacity: .72; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .gameclock { font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums } .gameclock:not(:empty) { padding: 0 8px; line-height: 26px; border-radius: 8px; background: var(--tint) } .gameclock.low { color: #fff; background: #d92638 }
  .gameline { flex: none; min-height: 20px; font-size: 13px; line-height: 20px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .gameline:empty { display: none } .gamekeys { flex: none; display: flex; justify-content: center; gap: 8px } .gamekeys button { padding: 0 9px; height: 34px; font-size: 13px; background: var(--tint) } .gamekeys button:not(:has(svg)) { padding: 0 14px } .gamekeys :disabled { opacity: .4; pointer-events: none } .gamekeys [aria-pressed=true] { color: var(--bg); background: var(--ink) } .gamekeys svg { width: 20px; height: 20px }
  .match.wide { display: grid; grid-template: auto 1fr auto auto auto / minmax(0, 1fr) 230px; gap: 8px 18px; padding: 0 16px 16px } .wide .gamebox { grid-area: 1 / 1 / -1 / 2 } .wide > :is(.who, .gameline, .gamekeys) { grid-column: 2 } .wide > .who:first-child { grid-row: 1 } .wide > .who:not(:first-child) { grid-row: 3 } .wide > .gameline { grid-row: 4 } .wide > .gamekeys { grid-row: 5; flex-wrap: wrap }
  .gamecover { position: absolute; z-index: 3; inset: 0; display: grid; place-items: center; padding: 12px; border-radius: 10px; background: color-mix(in srgb, var(--bg) 55%, transparent) } .gamecard { max-width: 300px; padding: 18px 20px 8px; border-radius: 20px; text-align: center; background: var(--bg); box-shadow: 0 0 0 1px var(--line), 0 12px 36px #0006 } .gamecard > b { display: block; font-size: 20px; font-weight: 600 } .gamecard > small { display: block; margin-top: 3px; font-size: 13px; line-height: 1.4; opacity: .8 } .gamecard .gamebuttons { justify-content: center; padding-top: 14px } .gamecard button { background: var(--tint) }
  /* An invitation, on top of every page. */
  .gameask { position: absolute; z-index: 4; left: 14px; right: 14px; top: 62px; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 11px; max-width: 420px; margin: 0 auto; padding: 11px 12px 0; border-radius: 18px; background: var(--bg); box-shadow: 0 0 0 1px var(--line), 0 10px 30px #0005 } .gameask > i { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent) } .gameask > div:nth-child(2) { flex: 1; min-width: 0 } .gameask b { font-weight: 600 } .gameask small { font-size: 12px; opacity: .75 } .gameask .gamebuttons { width: 100%; justify-content: end; padding-bottom: 11px } .gameask button { background: var(--tint) }
  .isbar .gameask { display: none } .compact .gameask { top: 10px } .circle .gameask { left: 46px; right: 46px; top: 74px }
  /* The square compact player: the game lies over it, and the player below goes on. */
  .gamesmall { position: absolute; z-index: 1; inset: 0; display: grid; place-items: center; padding: 6px 8px 8px; border-radius: inherit; overflow: hidden; background: var(--window, var(--bg)) } .gamesmall::before { content: ""; position: absolute; z-index: -1; inset: 0; background: var(--bg) } .circle .gamesmall { padding: 24px } .circle .gamesmall > .gamecard small { display: none } .circle .gamesmall > .gamecard .gamebuttons button { padding: 6px 12px } :root:not(.tile, .circle) .gamesmall > .gamecard { max-width: none } .ad .gamesmall { display: none } .gamesmall > .gamecard { padding: 8px; box-shadow: none; background: none } .gamesmall > .gamecard .gamebuttons { gap: 6px; padding: 10px 0 0 } .insmall :is(main, header) { visibility: hidden }
  .match.small { width: 100%; gap: 5px; padding: 0 } .smallbar { flex: none; display: flex; align-items: center; gap: 4px; padding: 0 8px } .smallbar button { min-width: 30px; height: 30px } .smallbar svg { width: 18px; height: 18px } .smallbar b { flex: 1; min-width: 0; font-size: 13px; font-weight: 600; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .smallbar .who { height: 28px; padding: 0; background: none } .smallbar .who :is(b, small) { display: none } .smallbar .who > i { width: 22px; height: 22px; font-size: 11px } .smallbar .gameclock { font-size: 12px } .small .gamecover { inset: 36px 0 0 }
  .circle .gameback { display: none } :root:not(.compact) .gameback { display: none }
  /* Pings: 0 by 0, at the place they point to. */
  .ping { position: absolute; width: 0; height: 0; color: var(--ping); scale: var(--size); animation: pinged var(--time) linear both } @keyframes pinged { 80% { opacity: 1 } to { opacity: 0 } } .ping > * { position: absolute; font-style: normal }
  .ping .arrow { left: -15px; bottom: 2px; width: 30px; height: 38px; fill: var(--ping); stroke: #fff; stroke-width: 2; stroke-linejoin: round; filter: drop-shadow(0 2px 3px #0007); animation: pointed .55s ease-in-out infinite alternate } @keyframes pointed { from { translate: 0 -13px } }
  .ping .circle { left: -19px; top: -19px; width: 38px; height: 38px; border: 4px solid var(--ping); border-radius: 50%; box-shadow: 0 0 0 1.500px #fffb, inset 0 0 0 1.500px #fffb; animation: circled .55s ease-in-out infinite alternate } @keyframes circled { to { scale: .78 } }
  .ping .ripple { left: -40px; top: -40px; width: 80px; height: 80px; border: 5px solid var(--ping); border-radius: 50%; opacity: 0; animation: rippled 1.1s ease-out infinite } .ping .wave1 { animation-delay: .25s } .ping .wave2 { animation-delay: .5s } @keyframes rippled { from { scale: .1; opacity: 1 } 70% { opacity: .8 } to { scale: 1; opacity: 0 } }
  .ping .face { left: -17px; bottom: 9px; display: grid; place-items: center; width: 34px; height: 34px; border: 2.500px solid #fff; border-radius: 50%; color: #fff; font-weight: 700; text-shadow: 0 1px 2px #0007; background: var(--ping); box-shadow: 0 3px 8px #0006; animation: pointed .55s ease-in-out infinite alternate } .ping .face::after { content: ""; position: absolute; left: 50%; top: 100%; translate: -50% 0; border: 6px solid transparent; border-top-color: #fff; border-bottom: 0 }
  .ping .comet { left: -7px; top: -7px; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(#fff 30%, var(--ping)); box-shadow: 0 0 0 1px #fff9, 0 0 14px 5px var(--ping); animation: fallen .5s cubic-bezier(.5, 0, .9, .6) backwards } @keyframes fallen { from { translate: 84px -112px; scale: .4 } } .ping .comet::before { content: ""; position: absolute; left: 50%; bottom: 50%; width: 11px; height: 74px; translate: -50% 0; rotate: 37deg; transform-origin: 50% 100%; clip-path: polygon(50% 0, 100% 100%, 0 100%); background: linear-gradient(transparent, var(--ping) 70%, #fff) }
  .ping .spark { left: -14px; top: -14px; width: 28px; height: 28px; clip-path: polygon(50% 0, 57% 43%, 100% 50%, 57% 57%, 50% 100%, 43% 57%, 0 50%, 43% 43%); background: #fff; animation: sparkled .6s .45s ease-out backwards } @keyframes sparkled { from { scale: 0; rotate: -60deg } 50% { scale: 1.700 } } .ping .landing { animation-delay: .45s } .ping .landing.wave2 { animation-delay: .8s }
  .ping .words { left: 0; bottom: 46px; translate: -50% 0; font-size: 26px; line-height: 1; font-weight: 700; white-space: nowrap; text-shadow: 0 1px 3px #000a } .ping:not(:has(.arrow, .face)) .words { bottom: -13px } .calm .ping .ripple { opacity: 1 } .calm .ping .wave1 { scale: .66 } .calm .ping .wave2 { scale: .33 }
  .option:has(.ownping) { flex-wrap: wrap; gap: 0 } .ownping { display: flex; align-items: center; gap: 10px; width: 100%; padding-bottom: 10px } .ownping:empty { display: none } .pingtry { position: relative; flex: none; width: 92px; height: 130px; border-radius: 12px; overflow: hidden; background: var(--bg) } .pingtry .ping { left: 50%; top: 66% } .pingfields { flex: 1; display: grid; gap: 4px; min-width: 0 } .pingfields label { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 13px } .pingfields :is(input[type=number], input[type=text], select) { width: 104px !important; height: 28px; cursor: auto } .pingfields button { height: 28px }
`)

// ---------- settings ----------

MORE.icons.games = 'M7.500 7.500h9a5 5 0 0 1 5 5v1.800a2.900 2.900 0 0 1-5.400 1.400l-.700-1.200H8.600l-.7 1.200a2.900 2.900 0 0 1-5.400-1.400v-1.800a5 5 0 0 1 5-5zM7.800 9.800v3.400M6.100 11.500h3.400M15.200 12.600h.01M17.600 10.600h.01'
MORE.icons.flip = 'M7 4v15M3.500 15.500L7 19l3.500-3.500M17 20V5M13.500 8.500L17 5l3.500 3.500'
MORE.icons.ping = 'M12 12h.01M14.800 9.200a4 4 0 0 1 0 5.600M9.200 14.800a4 4 0 0 1 0-5.600M17.700 6.300a8 8 0 0 1 0 11.400M6.300 17.700a8 8 0 0 1 0-11.400'
MORE.pages.Games = { icon: 'games', label: 'Games', order: 20, draw: (app, box, ...what) => app.games.draw(box, ...what) }
MORE.actions['game.ping'] = { label: 'Signal on the board', group: 'Games', keys: 'Mouse1', run: app => app.games.pingHere() }
/** The field of a setting where some choices need a reward: they can't be picked before, and say what to do for it. */
function lockedField(app, setting, rewards) {
  const field = app.optionField(setting)
  for (const [choice, reward] of Object.entries(rewards)) if (!app.games.hasReward(reward) && field.options?.[choice]) {
    const words = app.badges?.wayTo(reward)
    field.options[choice].disabled = true
    field.options[choice].textContent += words ? ` \u2013 ${words}` : ' (locked)'
  }
  return field
}
MORE.fields.trayGamePing = app => lockedField(app, 'trayGamePing', { [COMET]: 'ping.comet' })
// The files with the games come after this one, so the group is put together when panel.js asks for it.
Object.defineProperty(MORE.settings, 'Games', { enumerable: true, configurable: true, get() {
  const all = {
    trayGameSounds: ['Sounds in the games', 1],
    trayGameVolume: ['Loudness (%)', 60, 5, 100],
    trayGameTurn: ['Turn the board after each move', 0],
    trayGamePing: ['Signal', 1, GAME_PINGS],
    trayGameOwnPing: ['My own signal'],
    trayGamePingShare: ['Show my signals to the other person', 1],
    trayGamePingSee: ['Show the signals of the other person', 1],
    trayGamePingSound: ['Sound of the signals', 1],
    trayGamePingVolume: ['Loudness of the signals (%)', 50, 5, 100],
  }
  const games = Object.entries(MORE.games).sort(([, a], [, b]) => (a.order ?? 50) - (b.order ?? 50))
  for (const [name, { label, settings, locked }] of games) {
    if (!Object.keys(settings ?? {}).length) continue
    const title = `trayGamePart-${name}`
    all[title] = [label] // the lines after it fold away below it, see rowsOf() in panel.js
    Object.assign(all, settings)
    for (const [setting, rewards] of Object.entries(locked ?? {})) MORE.fields[setting] ??= (app = gamesApp) => lockedField(app, setting, rewards)
  }
  return all
} })
Object.assign(MORE.hints, {
  Games: 'How they look and sound is only for you: the other person has their own choice.',
  trayGameVolume: 'The music stays as loud as it is',
  trayGameTurn: 'For two people at this PC',
  trayGamePing: 'Points at something on the board. Its key is under Keys and mouse',
  trayGameOwnPing: 'With up to two emoji or letters',
  trayGamePingShare: 'In a match with someone in your room',
})
Object.assign(MORE.needs, {
  trayGameVolume: () => Number(localStorage.trayGameSounds ?? 1),
  trayGameOwnPing: () => Number(localStorage.trayGamePing ?? 1) >= OWN_PINGS && Number(localStorage.trayGamePing) < COMET,
  trayGamePingVolume: () => Number(localStorage.trayGamePingSound ?? 1),
})
let gamesApp // for the fields, which are made without being given it
let pingField // what draws the newest field of the own signal again. Only that one is kept
MORE.fields.trayGameOwnPing = () => {
  const app = gamesApp, box = app.make('div', '', 'ownping'), stage = app.make('div', '', 'pingtry')
  const fill = () => {
    const at = app.option('trayGamePing') - OWN_PINGS
    if (at < 0 || at >= COMET - OWN_PINGS) return box.replaceChildren()
    const all = app.games.ownPings(), ping = all[at]
    const field = (label, kind, more) => Object.assign(app.make(kind), { ariaLabel: label, title: label }, more)
    const shape = field('Shape', 'select'), color = field('Color', 'input', { type: 'color', value: ping.color || '#4f8ff7' }), size = field('Size in percent', 'input', { type: 'number', min: 50, max: 200, step: 10, value: ping.size })
    const time = field('Seconds on screen', 'input', { type: 'number', min: .5, max: 5, step: .1, value: ping.time / 1000 }), text = field('Emoji or letters', 'input', { type: 'text', value: ping.text, maxLength: 30, placeholder: '\u{1F600}' })
    shape.append(...GAME_PINGS.slice(0, OWN_PINGS).map((name, i) => new Option(name, i)))
    shape.value = ping.shape
    const show = () => {
      stage.replaceChildren(app.games.drawPing(app.games.ownPings()[at], { color: '#4f8ff7', letter: 'A' }))
    }
    const keep = () => {
      all[at] = app.games.cleanPing({ shape: Number(shape.value), color: color.value, size: Number(size.value), time: Number(time.value) * 1000, text: text.value })
      save('trayGamePings', all)
      size.value = all[at].size
      time.value = all[at].time / 1000
      text.value = all[at].text
      show()
    }
    for (const input of [shape, color, size, time, text]) input.onchange = keep
    color.oninput = keep
    const named = (label, input) => {
      const element = app.make('label', label)
      element.append(input)
      return element
    }
    const fields = app.make('div', '', 'pingfields')
    fields.append(named('Shape', shape), named('Color', color), named('Size (%)', size), named('Seconds', time), named('Emoji', text), app.textButton('Try it', show))
    box.replaceChildren(stage, fields)
  }
  fill()
  const look = () => box.isConnected ? fill() : app.off('options', look)
  app.off('options', pingField)
  pingField = look
  setTimeout(() => { if (pingField === look) app.on('options', look) }) // it isn't on the page yet
  return box
}

MORE.parts.push(app => {
  gamesApp = app
  app.games = newGames(app)
})

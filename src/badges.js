// Achievements: medals for what was done, with titles and emblems to wear and looks for the games.
// What counts comes from app.count() and from numbers that are saved anyway. All of it stays on this PC, in trayMedals.

const MEDAL_FILTERS = ['All', 'Player', 'Games', 'Secret']
const MEDAL_AREAS = { // in the order of the page
  Listening: 'Player', 'Lights and skies': 'Player', 'Ambient sounds': 'Player', Radio: 'Player', 'With friends': 'Player', 'Your own': 'Player',
  'All games': 'Games', Chess: 'Games', Pool: 'Games', Minesweeper: 'Games', 'General and the coin': 'Games', 'ONE and Solitaire': 'Games', Secret: 'Secret',
}
/** Each: id, area, metal, picture, name, what to do, what is counted (or several things, each of which counts once), how much of it, and what
 *  it brings: `title` to wear, `reward` from REWARDS. The ids are saved, so they stay as they are. */
const MEDALS = [
  ['songs10', 'Listening', 'bronze', 'note', 'First notes', 'Hear 10 different songs', 'songs', 10],
  ['songs150', 'Listening', 'silver', 'album', 'Crate digger', 'Hear 150 different songs', 'songs', 150],
  ['songs500', 'Listening', 'gold', 'queue', 'Walking jukebox', 'Hear 500 different songs', 'songs', 500, { title: 'Walking jukebox' }],
  ['hours10', 'Listening', 'bronze', 'recent', 'Ten good hours', 'Listen for 10 hours in all', 'seconds', 36000],
  ['hours100', 'Listening', 'gold', 'volume', 'All ears', 'Listen for 100 hours in all', 'seconds', 360000, { title: 'All ears' }],
  ['week', 'Listening', 'silver', 'flame', 'A whole week', 'Have some music on 7 days in a row', 'days', 7, { title: 'Regular' }],
  ['remix', 'Listening', 'bronze', 'shuffle', 'Stirred', 'Remix the queue, from its menu', 'queue.remix', 1],
  ['nap', 'Listening', 'bronze', 'moon', 'Tucked in', 'Let the sleep timer look after the music', 'timer.used', 1],

  ['styles5', 'Lights and skies', 'bronze', 'visualizer', 'Light show', 'See 5 styles of the visualizer', 'visual.style', 5],
  ['styles18', 'Lights and skies', 'gold', 'spark', 'Every shape of sound', 'See all 18 styles of the visualizer', 'visual.style', 18, { title: 'Light artist' }],
  ['morph', 'Lights and skies', 'silver', 'motion', 'Shapeshifter', 'Let the visualizer change its style by itself 25 times', 'visual.morph', 25, { title: 'Shapeshifter' }],
  ['skies', 'Lights and skies', 'silver', 'cloud', 'Under every sky', 'Try all 6 moving backgrounds', ['scene.fluid', 'scene.rain', 'scene.river', 'scene.snow', 'scene.night', 'scene.fractal'], 6, { reward: 'bubble.aurora' }],
  ['wish', 'Lights and skies', 'silver', 'medalstar', 'Make a wish', 'See 20 shooting stars in the night sky background', 'scene.meteor', 20, { reward: 'ping.comet' }],
  ['storm', 'Lights and skies', 'bronze', 'medalbolt', 'Count to three', 'Sit through 20 flashes of lightning in the rain background', 'scene.lightning', 20],

  ['quiet1', 'Ambient sounds', 'bronze', 'leaf', 'A quiet corner', 'Have ambient sounds on for an hour', 'ambient.seconds', 3600],
  ['quiet10', 'Ambient sounds', 'silver', 'medalhouse', 'Cabin weekend', 'Have ambient sounds on for 10 hours in all', 'ambient.seconds', 36000, { title: 'Cozy soul' }],
  ['five', 'Ambient sounds', 'bronze', 'options', 'Small orchestra', 'Hear 5 ambient sounds at the same time', 'ambient.channels', 5],
  ['blend', 'Ambient sounds', 'bronze', 'plus', 'House blend', 'Save a mix of your own', 'ambient.profile', 1],
  ['bell', 'Ambient sounds', 'bronze', 'medalbell', 'Ripples', 'Hear the singing bowl or the gong 10 times', 'ambient.bell', 10],

  ['dial', 'Radio', 'silver', 'radar', 'Around the dial', 'Listen to 10 radio stations', 'station.heard', 10, { title: 'Globetrotter' }],
  ['home', 'Radio', 'bronze', 'like', 'Home frequencies', 'Keep 3 favorite stations', 'station.kept', 3],
  ['tape1', 'Radio', 'bronze', 'record', 'Caught on tape', 'Record something from the radio', 'record.saved', 1],
  ['tape10', 'Radio', 'silver', 'medaltape', 'The archive', 'Save 10 recordings', 'record.saved', 10],

  ['friend', 'With friends', 'bronze', 'profile', 'Someone on the line', 'Add a friend', 'friend.added', 1],
  ['together1', 'With friends', 'bronze', 'together', 'Two pairs of ears', 'Listen together for half an hour', 'together', 1800],
  ['together10', 'With friends', 'gold', 'home', 'Shared living room', 'Listen together for 10 hours in all', 'together', 36000, { title: 'Good company' }],
  ['mixtape', 'With friends', 'silver', 'playlist', 'Mixtape', 'Make a playlist for a friend', 'gifts', 1],
  ['react', 'With friends', 'bronze', 'medalsmile', 'Loud and clear', 'Send 15 reactions while you listen together', 'react.sent', 15],

  ['files', 'Your own', 'bronze', 'library', 'From your own shelf', 'Play 10 sound files from this PC', 'files.played', 10],
  ['lend', 'Your own', 'silver', 'medalhand', 'Lent a record', 'Share a file from this PC while you listen together', 'files.shared', 1],
  ['chapter', 'Your own', 'bronze', 'medalbook', 'Once upon a time', 'Listen to an audiobook for an hour', 'book.seconds', 3600],
  ['ending', 'Your own', 'silver', 'medalbook', 'The end', 'Finish an audiobook', 'book.finished', 1, { title: 'Bookworm' }],
  ['layouts', 'Your own', 'silver', 'compact', 'Room for everything', 'Use all 5 layouts: window, compact, bar, full screen and side by side', ['layout.window', 'layout.compact', 'layout.bar', 'layout.full', 'layout.side'], 5],
  ['mine', 'Your own', 'silver', 'palette', 'Made it mine', 'Save a color, change a key and choose a mouse pointer', ['color.saved', 'keys.changed', 'cursor.chosen'], 3, { title: 'Interior designer' }],

  ['win', 'All games', 'bronze', 'trophy', 'First win', 'Win a match of any game', 'game.win', 1],
  ['lose', 'All games', 'bronze', 'medalhand', 'Good sport', 'Lose a match, and still like the game', 'game.lose', 1],
  ['streak', 'All games', 'silver', 'flame', 'On a roll', 'Win 5 matches of the same game in a row', 'game.streak', 5, { title: 'Hot hand' }],
  ['allgames', 'All games', 'gold', 'games', 'A bit of everything', 'Finish a match of all 7 games', ['chess', 'pool', 'mines', 'one', 'solitaire', 'general', 'coin'].map(game => `game.${game}.done`), 7, { title: 'All-rounder' }],
  ['versus', 'All games', 'bronze', 'together', 'Across the table', 'Finish a match with a friend in your room', 'game.room.done', 1],

  ['mate1', 'Chess', 'bronze', 'chess', 'Checkmate', 'End a match with a checkmate', 'game.chess.mate', 1],
  ['mate3', 'Chess', 'silver', 'medalking', 'The king is yours', 'Win 3 matches with a checkmate', 'game.chess.mate', 3, { reward: 'chess.set.royal' }],
  ['hard', 'Chess', 'gold', 'medalqueen', 'Deep thought', 'Beat the computer on Hard', 'game.chess.computer.hard', 1, { title: 'Chess mind' }],

  ['balls', 'Pool', 'bronze', 'pool', 'Chalked up', 'Sink 30 balls', 'game.pool.balls', 30],
  ['run5', 'Pool', 'silver', 'poolShoot', 'Run of five', 'Sink 5 balls without giving up the turn', 'game.pool.run5', 1, { reward: 'pool.cue.neon' }],
  ['wins10', 'Pool', 'silver', 'medaldragon', 'House champion', 'Win 10 matches of pool', 'game.pool.win', 10, { reward: 'pool.cue.dragon' }],
  ['clean', 'Pool', 'gold', 'poolRack', 'Clean table', 'Clear a whole rack without giving up the turn', 'game.pool.clean', 1, { reward: 'pool.cue.gold' }],
  ['variants', 'Pool', 'gold', 'trophy', 'All four games', 'Win at 8-ball, 9-ball, 10-ball and straight pool', ['eight', 'nine', 'ten', 'straight'].map(kind => `game.pool.win.${kind}`), 4, { title: 'Pool shark', reward: 'pool.table.royal' }],

  ['field', 'Minesweeper', 'bronze', 'minesFlag', 'Clear field', 'Solve a board', 'game.mines.win', 1],
  ['noguess', 'Minesweeper', 'silver', 'mines', 'No luck needed', 'Solve 3 boards without guessing', 'game.mines.noguess', 3, { reward: 'mines.night' }],
  ['steady', 'Minesweeper', 'gold', 'medalstar', 'Steady hands', 'Solve a Hard or Evil board', ['game.mines.hard', 'game.mines.evil'], 1, { title: 'Mine whisperer' }],

  ['sheets', 'General and the coin', 'silver', 'medaldie', 'Dice by night', 'Finish 5 matches of General', 'game.general.done', 5, { reward: 'dice.night' }],
  ['general', 'General and the coin', 'silver', 'medalfive', 'Five of a kind', 'Write down a General: five equal dice', 'game.general.five', 1, { reward: 'dice.gold' }],
  ['points200', 'General and the coin', 'gold', 'medalstar', 'At your command', 'Score 200 points in a match of General', 'game.general.200', 1, { title: 'The General' }],
  ['flips', 'General and the coin', 'bronze', 'medalcoin', 'Loose change', 'Flip the coin 25 times', 'coin.flip', 25, { reward: 'coin.rare' }],

  ['lastcard', 'ONE and Solitaire', 'silver', 'one', 'Last card', 'Win 5 matches of ONE', 'game.one.win', 5, { reward: 'cards.gold' }],
  ['table4', 'ONE and Solitaire', 'silver', 'profile', 'Full table', 'Win a match of ONE with four players', 'game.one.four', 1, { title: 'Card sharp' }],
  ['patience', 'ONE and Solitaire', 'silver', 'cards', 'Patience', 'Solve 3 games of Klondike', 'game.klondike.win', 3, { reward: 'cards.midnight' }],
  ['noundo', 'ONE and Solitaire', 'gold', 'cardundo', 'No second thoughts', 'Solve a game of Klondike without taking a move back', 'game.klondike.clean', 1],
  ['spider', 'ONE and Solitaire', 'silver', 'medalspider', 'Spider silk', 'Solve a game of Spider', 'game.spider.win', 1],
  ['spider4', 'ONE and Solitaire', 'gold', 'medalspider', 'Eight legs, four suits', 'Solve Spider with four suits', 'game.spider.four', 1, { title: 'Spider tamer' }],

  ['boom', 'Secret', 'opal', 'mines', 'Found one', 'Step on a mine', 'game.mines.boom', 1, { title: 'Mine detector' }],
  ['golden', 'Secret', 'opal', 'pool', 'Blink and you miss it', 'Sink the 9 right on the break', 'game.pool.golden', 1],
  ['served', 'Secret', 'opal', 'medalfive', 'Born lucky', 'Throw five equal dice at the first go, and win with it', 'game.general.served', 1, { title: 'Lucky one' }],
  ['horse', 'Secret', 'opal', 'chess', 'Horse sense', 'Turn a pawn into a knight, not a queen', 'game.chess.knight', 1],
  ['owl', 'Secret', 'opal', 'moon', 'Still up?', 'Play something between three and four at night', 'secret.owl', 1, { title: 'Night owl' }],
  ['newyear', 'Secret', 'opal', 'spark', 'First song of the year', 'Play something on the first of January', 'secret.newyear', 1],
  ['stuck', 'Secret', 'opal', 'repeat', 'Stuck in your head', 'Play one song 30 times', 'secret.again', 30],
  ['undecided', 'Secret', 'opal', 'motion', 'Hard to please', 'Change the layout 6 times within half a minute', 'secret.undecided', 1],
  ['weather', 'Secret', 'opal', 'cloud', 'Too much weather', 'Turn on all 16 ambient sounds at once', 'ambient.channels', 16, { title: 'Storm in a teacup' }],
  ['polish', 'Secret', 'opal', 'medal', 'Spotless', 'Polish your emblem at the top of this page until it shines', 'secret.polish', 1, { title: 'Medal polisher' }],
].map(([id, area, metal, picture, name, words, counts, need, more]) => ({ id, area, group: MEDAL_AREAS[area], metal, picture, name, words, counts: [counts].flat(), need, ...more }))
const medalOf = id => MEDALS.find(medal => medal.id === id)

/** What a medal unlocks: its name, where it is used, and the setting and the choice there, if games.js doesn't know them. */
const REWARDS = {
  'dice.gold': { name: 'Gold dice', place: 'General' }, 'dice.night': { name: 'Night sky dice', place: 'General' }, 'coin.rare': { name: 'Rainbow coin', place: 'the coin' },
  'chess.set.royal': { name: 'Royal pieces', place: 'chess' }, 'mines.night': { name: 'Night board', place: 'Minesweeper' }, 'cards.gold': { name: 'Gold cards', place: 'ONE' }, 'cards.midnight': { name: 'Midnight backs', place: 'Solitaire' },
  'pool.cue.gold': { name: 'Gold cue', place: 'pool' }, 'pool.cue.neon': { name: 'Neon cue', place: 'pool' }, 'pool.cue.dragon': { name: 'Dragon cue', place: 'pool' }, 'pool.table.royal': { name: 'Royal table', place: 'pool' },
  'ping.comet': { name: 'Comet signal', place: 'the boards', setting: 'trayGamePing', choice: 7 }, 'bubble.aurora': { name: 'Aurora bubbles', place: 'your reactions', setting: 'trayAurora', choice: 1 },
}

Object.assign(MORE.icons, {
  medal: 'M7.500 3l3 6M16.500 3l-3 6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 12.500l.9 1.700 1.900.300-1.400 1.300.300 1.900-1.700-.9-1.700.9.300-1.900-1.400-1.300 1.900-.300z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5.500H4.500C4.500 9 6 10.500 8.300 10.500M16 5.500h3.500c0 3.500-1.500 5-3.800 5M12 13v4M8.500 20h7M9.500 20c0-2 1-3 2.500-3s2.500 1 2.500 3',
  medalstar: ['M12 3l2.600 6 6.500.600-4.900 4.300 1.500 6.400L12 16.900l-5.700 3.400 1.500-6.400L2.900 9.600 9.400 9z', true],
  medalbolt: ['M13.500 2L5 13.500h5.500L9.500 22 19 9.500h-6z', true],
  medalhouse: 'M4 12l8-7 8 7M6 10.500V20h12v-9.500M12 17.500c-1.600 0-2.400-1-2.400-2.200 0-1.300 1.300-1.800 2-3.300 1.600 1 2.800 2 2.800 3.400 0 1.200-.9 2.100-2.400 2.100z',
  medalbell: 'M4 11h16c0 4.500-3.500 8-8 8s-8-3.500-8-8zM9 21.500h6M12 2.500v3M7 4l1 2.500M17 4l-1 2.500',
  medaltape: 'M3 6h18v12H3zM8.500 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM15.500 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8.500 14h7',
  medalsmile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14c1 1.700 2.300 2.500 4 2.500s3-.8 4-2.500M9 9.300v.01M15 9.300v.01',
  medalhand: 'M3 9l4-3 5 2 5-2 4 3M3 9v6l3 .500M21 9v6l-3 .500M12 8l-3.500 3c1.500 1.500 3.200 1 4.500-.200L18 15.500c-.5 1.500-2 1.500-2.600.700.1 1.500-1.700 2-2.600.9-.5 1.200-2.200 1.100-2.800-.100L6 13.500',
  medalbook: 'M12 7c-2-1.700-4.700-2.200-8-2v13c3.300-.2 6 .3 8 2 2-1.700 4.700-2.200 8-2V5c-3.300-.2-6 .3-8 2zM12 7v13',
  medalking: [PIECES.king], medalqueen: [PIECES.queen],
  medaldragon: 'M4 17c2.500 0 2.500-3 5-3s2.500 4 5.500 4 5.500-2.500 5.500-5.500S17.500 8 15 8.500L11 6l.5 3-3 1.500M15 12h.01M20 12.500l1.500-2.500M17.500 8.500L19 6',
  medaldie: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.500 8.500h.01M15.500 15.500h.01M15.500 8.500h.01M8.500 15.500h.01',
  medalfive: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.500 8.500h.01M15.500 15.500h.01M15.500 8.500h.01M8.500 15.500h.01M12 12h.01',
  medalcoin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9l2.500-1.700v9.400M9.500 16.700h5',
  medalspider: 'M12 8.500a3.500 4 0 1 0 0 8 3.500 4 0 0 0 0-8zM12 8.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.700 11L5 9.500 4 5.500M8.500 13H3.500M9 15l-3.500 2-.500 4M15.300 11L19 9.500l1-4M15.500 13h5M15 15l3.500 2 .500 4',
  medalhidden: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500h.01',
})

// The outline of each metal is another one, so that they can be told apart without seeing the color: round, scalloped, with points, and cut like a stone.
const MEDAL_METALS = {
  bronze: { words: 'Bronze', colors: ['#f6cfa6', '#c98650', '#8d5028'], ink: '#4a2610', outline: () => 19 },
  silver: { words: 'Silver', colors: ['#ffffff', '#c3cad3', '#818b98'], ink: '#323a45', outline: angle => 18.4 + 1.1 * Math.cos(angle * 14) },
  gold: { words: 'Gold', colors: ['#fff3bf', '#eab937', '#ac760d'], ink: '#553603', outline: angle => 17.6 + 2.4 * Math.abs(Math.cos(angle * 8)) ** 1.5 },
  opal: { words: 'Opal', colors: ['#ffdff3', '#b7a7fb', '#79d6e6'], ink: '#31246a', outline: angle => 18.2 / Math.cos((angle + Math.PI / 8 + Math.PI * 4) % (Math.PI / 4) - Math.PI / 8) },
}
for (const metal of Object.values(MEDAL_METALS)) metal.path = `M${Array.from({ length: 112 }, (_, i) => {
  const angle = i / 112 * Math.PI * 2, far = metal.outline(angle)
  return `${(24 + Math.sin(angle) * far).toFixed(2)} ${(35 - Math.cos(angle) * far).toFixed(2)}`
}).join('L')}z`
let medalCount = 0 // each drawing has gradients of its own: those of a picture that isn't shown can't be used by others
/** A medal as an element, sized by --m, its width. `isSmall` is without the ribbon, for beside a name. */
function medalPicture(app, { metal, group, picture }, { isSmall, isLocked } = {}) {
  const { colors, ink, path } = MEDAL_METALS[metal], element = app.make('span', '', `medal${isSmall ? ' tiny' : ''}${isLocked ? ' locked' : ''}`), id = `medal-${++medalCount}`
  element.dataset.group = group
  element.ariaHidden = true
  element.style.setProperty('--on', ink)
  element.innerHTML = `<svg viewBox="${isSmall ? '4 15 40 40' : '0 0 48 56'}">${isSmall ? '' : '<path class="band" d="M10 0h11l9 20-9 5z"/><path class="band over" d="M38 0H27l-9 20 9 5z"/>'}
    ${isLocked ? `<path class="disc" d="${path}"/>` : `<linearGradient id="${id}" x1=".15" y1="0" x2=".8" y2="1">${colors.map((color, i) => `<stop offset="${[0, .5, 1][i]}" stop-color="${color}"/>`).join('')}</linearGradient>
    <linearGradient id="${id}-in" x1=".8" y1="1" x2=".15" y2="0">${colors.map((color, i) => `<stop offset="${[0, .62, 1][i]}" stop-color="${color}"/>`).join('')}</linearGradient>
    <path d="${path}" fill="url(#${id})" stroke="${ink}" stroke-opacity=".45" stroke-width=".8"/><circle cx="24" cy="35" r="14.300" fill="url(#${id}-in)" stroke="${ink}" stroke-opacity=".28" stroke-width=".7"/><path d="M12.500 33a11.700 11.700 0 0 1 9-9.500" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.300" stroke-linecap="round"/>`}</svg>${app.ICONS[picture] ?? app.ICONS.medal}`
  return element
}

function newBadges(app) {
  const { make, textButton, option } = app, wanted = new Map() // the medals for each name that counts
  for (const medal of MEDALS) for (const name of medal.counts) wanted.set(name, [...wanted.get(name) ?? [], medal])
  const MOSTS = ['ambient.channels', 'station.kept'] // what they bring is a number of now: the largest one counts
  const TIMES = ['seconds', 'together', 'ambient.seconds', 'book.seconds']
  const amount = value => Number.isFinite(value) && value > 0 ? Math.min(value, 1e9) : 0

  // ---------- what is saved ----------
  // n: how much of each name. was: [all that was before, the last one seen] of the numbers that start from 0 again after signing out.
  // got: when each medal was earned. fresh: those not seen on the page yet. wait: those not told yet.

  const store = clean(readSaved('trayMedals'))
  let isFirst = !store.began // what was done before this version is told in one sentence
  function clean(raw) {
    const from = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, part = name => Object(from[name]), got = {}, n = {}, was = {}
    for (const { id } of MEDALS) if (amount(part('got')[id])) got[id] = Math.min(Date.now(), part('got')[id])
    for (const name of wanted.keys()) if (amount(part('n')[name])) n[name] = amount(part('n')[name])
    for (const name of ['songs', 'seconds', 'together']) if (Array.isArray(part('was')[name])) was[name] = [0, 1].map(i => amount(part('was')[name][i]))
    const ids = name => Array.isArray(from[name]) ? [...new Set(from[name])].filter(id => typeof id === 'string' && Object.hasOwn(got, id)) : []
    return { began: amount(from.began), n, was, got, fresh: ids('fresh'), wait: ids('wait'), title: medalOf(from.title)?.title && got[from.title] ? from.title : undefined, emblem: got[from.emblem] ? from.emblem : undefined }
  }
  let keepSoon
  function keep() {
    clearTimeout(keepSoon)
    keepSoon = undefined
    try { save('trayMedals', store) } catch (error) { console.error(error) } // no room left
  }
  /** Counting alone isn't worth writing each time. */
  const later = () => { keepSoon ??= setTimeout(keep, 20000) }
  const keepNow = () => { if (keepSoon) keep() }

  // ---------- counting ----------

  const has = id => Object.hasOwn(store.got, id)
  /** How far a medal is, from 0 to what it needs. */
  const reached = medal => has(medal.id) ? medal.need : Math.min(medal.need, medal.counts.length > 1 ? medal.counts.filter(name => store.n[name]).length : store.n[medal.counts[0]] ?? 0)
  function look(name) {
    let isNew = false
    for (const medal of wanted.get(name)) {
      if (has(medal.id) || reached(medal) < medal.need) continue
      store.got[medal.id] = Date.now()
      store.fresh.push(medal.id)
      store.wait.push(medal.id)
      isNew = true
    }
    if (!isNew) return
    keep()
    drawDot()
    if (isFirst) return
    tellSoon(2500)
    app.emit('badges')
  }
  function raise(name, value) {
    if (!wanted.has(name) || !(amount(value) > (store.n[name] ?? 0))) return
    store.n[name] = amount(value)
    later()
    look(name)
  }
  /** games.js keeps these itself, and measureGames() reads them. */
  const isNumber = name => /^game\.(win|lose)$/.test(name) || /^game\.\w+\.(done|win)$/.test(name) && Object.hasOwn(MORE.games, name.split('.')[1])
  const add = (name, number = 1) => MOSTS.includes(name) ? raise(name, number) : raise(name, (store.n[name] ?? 0) + amount(number))
  /** For numbers that panel.js keeps: they are cleared when the user signs out, and the medals go on from where they were. */
  function follow(name, value) {
    const now = amount(value), [sum, last] = store.was[name] ?? [0, 0]
    if (now !== last) store.was[name] = [now < last ? sum + last : sum, now]
    raise(name, store.was[name] ? store.was[name][0] + now : now)
  }
  const list = name => { const all = readSaved(name, []); return Array.isArray(all) ? all : [] }
  /** Reads what is counted elsewhere, also from before there were medals. */
  function measure() {
    const now = new Date()
    if (app.isPlaying() && now.getHours() === 3) add('secret.owl')
    if (app.isPlaying() && now.getMonth() === 0 && now.getDate() === 1) add('secret.newyear')
    try {
      const { seconds, days, together } = Object(readSaved('trayStats', {})), heard = new Set(Object.entries(Object(days)).filter(([, seconds]) => seconds >= 60).map(([day]) => day))
      follow('songs', list('trayKnown').length)
      follow('seconds', seconds)
      follow('together', Object.values(Object(together)).reduce((sum, { seconds } = {}) => sum + amount(seconds), 0))
      let run = 0
      for (const day of heard) {
        const date = new Date(`${day}T12:00`)
        for (run = 0; heard.has(date.toLocaleDateString('sv')); run++) date.setDate(date.getDate() - 1)
        raise('days', run)
      }
      raise('secret.again', list('trayPlays').reduce((most, song) => Math.max(most, amount(song?.plays)), 0))
      raise('station.heard', list('trayTuned').length)
      raise('station.kept', list('trayStations').length)
      raise('friend.added', app.friends.length)
      raise('gifts', list('traySent').length)
      raise('visual.style', list('trayVisualSeen').length)
      measureGames()
    } catch (error) { console.error(error) }
  }
  function measureGames() {
    const all = Object.entries(Object(readSaved('trayGameNumbers', {}))).filter(([game]) => Object.hasOwn(MORE.games, game)), sum = name => all.reduce((total, [, numbers]) => total + amount(numbers?.[name]), 0)
    raise('game.win', sum('won'))
    raise('game.lose', sum('lost'))
    raise('game.streak', Math.max(0, ...all.map(([, numbers]) => amount(numbers?.longest))))
    for (const [game, numbers] of all) {
      raise(`game.${game}.done`, numbers?.played)
      raise(`game.${game}.win`, numbers?.won)
    }
  }
  let measuring
  const measureSoon = (wait = 2000) => {
    clearTimeout(measuring)
    measuring = setTimeout(() => requestIdleCallback(measure, { timeout: 5000 }), wait)
  }

  // ---------- telling ----------

  let telling
  const tellSoon = (wait = 2000) => {
    clearTimeout(telling)
    telling = setTimeout(tell, wait)
  }
  /** In the middle of a match nobody wants to read, and another message should stay for its time. */
  const isBusy = () => !app.$('toast').hidden || app.$('ask').open || Boolean(app.games?.view()) && !app.games.match()?.result
  const listed = names => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join('')
  let isSummary = false
  function tell() {
    if (!store.wait.length) return
    if (option('trayMedalToast') !== 1) {
      store.wait = []
      return later()
    }
    if (document.hidden) return // until the window opens
    if (isBusy()) return tellSoon()
    const medals = store.wait.map(medalOf), [first] = medals, box = make('span', '', 'medaltold'), names = make('span')
    store.wait = []
    keep()
    const brings = medals.flatMap(({ title, reward }) => [reward && REWARDS[reward].name, title && `the title \u201c${title}\u201d`]).filter(Boolean)
    const line = medals.length === 1 ? [`New medal${brings.length ? `, with ${listed(brings)}` : ''}`, first.name]
      : [listed(medals.length > 3 ? [...medals.slice(0, 2).map(({ name }) => name), `${medals.length - 2} more`] : medals.map(({ name }) => name)), `${medals.length} ${isSummary ? 'medals for what you did so far' : 'new medals'}`]
    isSummary = false
    names.append(make('b', line[1]), make('small', line[0]))
    box.append(medalPicture(app, medals.find(({ metal }) => metal === 'gold') ?? first), names)
    app.toast(box, medals.length > 1 ? 9000 : 7000, ['Look', () => open(medals.length > 1 ? undefined : first.id)])
    if (option('trayMedalSound') === 1) app.chime([784, 988, 1319])
  }

  // ---------- titles and emblems ----------

  /** What this PC wears beside the name: ids, or nothing. */
  const wears = () => store.title || store.emblem ? { title: store.title, emblem: store.emblem } : undefined
  /** The same from a friend. Only ids are sent, so nobody can write what they like there. */
  function readWears(raw) {
    const title = medalOf(raw?.title)?.title && raw.title, emblem = medalOf(raw?.emblem) && raw.emblem
    return title || emblem ? { title: title || undefined, emblem: emblem || undefined } : undefined
  }
  /** An element for beside a name, or an empty text. */
  function mark(worn = wears()) {
    if (!worn) return ''
    const element = make('span', '', 'worn'), title = medalOf(worn.title)?.title, emblem = medalOf(worn.emblem)
    if (emblem) element.append(medalPicture(app, emblem, { isSmall: true }))
    if (title) element.append(make('span', title))
    element.title = [title, emblem && `Medal: ${emblem.name}`].filter(Boolean).join('. ')
    return element
  }
  function wear(what, id) {
    store[what] = id
    keep()
    app.tellFriends?.()
    app.emit('badges')
  }

  // ---------- rewards ----------

  const giverOf = reward => MEDALS.find(medal => medal.reward === reward)
  const hasReward = reward => !giverOf(reward) || has(giverOf(reward).id)
  /** What to do for it, in a few words. */
  const wayTo = reward => giverOf(reward)?.words
  /** The setting that it belongs to and the number of the choice there. */
  function useOf(reward) {
    const { setting, choice } = REWARDS[reward]
    if (setting) return app.OPTIONS[setting] ? { setting, choice } : undefined
    for (const { locked } of Object.values(MORE.games)) for (const [setting, rewards] of Object.entries(locked ?? {})) for (const [choice, name] of Object.entries(rewards)) if (name === reward) return { setting, choice: Number(choice) }
  }
  const samples = new Map()
  /** A picture of it, drawn by the game itself. A copy each time, because it can be on the page twice. */
  function sampleOf(reward) {
    if (reward === 'ping.comet') return cometSample()
    if (!samples.has(reward)) {
      let picture
      try {
        picture = reward === 'bubble.aurora' ? bubbleSample() : Object.values(MORE.games).find(({ locked }) => Object.values(locked ?? {}).some(all => Object.values(all).includes(reward)))?.sample?.(reward)
      } catch (error) { console.error(error) }
      samples.set(reward, picture ?? make('span'))
    }
    const sample = samples.get(reward), copy = sample.cloneNode(true)
    if (sample instanceof HTMLCanvasElement) copy.getContext('2d').drawImage(sample, 0, 0)
    return copy
  }
  function cometSample() {
    const box = make('div', '', 'medalcomet'), id = `medal-${++medalCount}`
    box.innerHTML = `<svg viewBox="0 0 120 80"><linearGradient id="${id}" x1="1" y1="0" x2="0" y2="1"><stop stop-color="#4f8ff7" stop-opacity="0"/><stop offset=".75" stop-color="#4f8ff7"/><stop offset="1" stop-color="#fff"/></linearGradient><path d="M104 4L50 52l-6-6z" fill="url(#${id})"/><circle cx="46" cy="50" r="17" fill="none" stroke="#4f8ff7" stroke-opacity=".5" stroke-width="2.500"/><circle cx="46" cy="50" r="25" fill="none" stroke="#4f8ff7" stroke-opacity=".25" stroke-width="2"/><circle cx="46" cy="50" r="6.500" fill="#4f8ff7"/><path d="M46 38l2.200 9.800L58 50l-9.800 2.200L46 62l-2.200-9.800L34 50l9.800-2.200z" fill="#fff"/></svg>`
    return box
  }
  function bubbleSample() {
    const box = make('div', '', 'medalbubbles')
    box.append(...['\u2764\ufe0f', '\u{1F3B5}', '\u{1F44F}'].map(sign => make('i', sign)))
    return box
  }

  // ---------- the page ----------

  let shown // { box, filter } of the page on screen
  const isHiding = medal => medal.group === 'Secret' && !has(medal.id) && option('trayMedalHide') === 1
  const inFilter = filter => MEDALS.filter(({ group }) => filter === 'All' || group === filter)
  const howMany = medals => medals.filter(({ id }) => has(id)).length
  const bar = (part, label) => {
    const element = make('i', '', 'medalbar')
    element.style.setProperty('--part', part)
    element.role = 'progressbar'
    element.ariaLabel = label
    element.ariaValueNow = Math.round(part * 100)
    return element
  }
  function farWords(medal) {
    const isTime = TIMES.includes(medal.counts[0]), now = reached(medal)
    return isTime ? `${now ? app.span(now) : '0'} of ${app.span(medal.need)}` : `${now.toLocaleString('en')} of ${medal.need.toLocaleString('en')}`
  }
  const dayOf = time => new Date(time).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })

  function draw(box, filter = 'All', id) {
    if (!MEDAL_FILTERS.includes(filter)) filter = 'All'
    shown = { box, filter }
    measure()
    const fresh = new Set(store.fresh), medals = inFilter(filter), got = howMany(medals)
    if (fresh.size) {
      store.fresh = []
      later()
      drawDot()
    }
    const gear = Object.assign(textButton('', () => app.settings('Achievements')), { innerHTML: app.ICONS.options, title: 'Settings of the achievements', ariaLabel: 'Settings of the achievements' })
    app.$('tabs').replaceChildren(...app.chips(MEDAL_FILTERS, filter, name => app.openPage('Achievements', name)), gear)
    box.classList.add('medals')
    const sum = make('div', '', 'medalsum'), part = medals.length ? got / medals.length : 0
    sum.append(make('b', `${got} of ${medals.length} medals`), make('small', `${Math.round(part * 100)} %`), bar(part, `${got} of ${medals.length} medals`))
    box.replaceChildren(drawWorn(), sum)
    for (const [area, group] of Object.entries(MEDAL_AREAS)) {
      const mine = medals.filter(medal => medal.area === area)
      if (!mine.length) continue
      const head = make('h3', area)
      head.append(make('small', `${howMany(mine)} of ${mine.length}`))
      box.append(head, ...group === 'Secret' ? [hideLine()] : [], ...mine.map(medal => drawMedal(medal, fresh.has(medal.id))))
    }
    drawSamples(box)
    if (!id) return
    const row = box.querySelector(`[data-medal="${CSS.escape(id)}"]`)
    if (!row) return
    openRow(row)
    row.scrollIntoView({ block: 'center' })
    row.querySelector('summary')?.focus({ preventScroll: true })
  }
  function openRow(row) {
    fillRow(row)
    row.open = true
  }
  /** After something changed, without losing the place. */
  function redraw() {
    if (app.page !== 'Achievements' || !shown?.box.isConnected) return
    const { box, filter } = shown, place = app.$('list').scrollTop, opened = [...box.querySelectorAll('details[open]')].map(row => row.dataset.medal), page = box.ownerDocument, active = box.contains(page.activeElement) ? page.activeElement.dataset.way ?? page.activeElement.closest('[data-medal]')?.dataset.medal : undefined
    draw(box, filter)
    for (const row of box.querySelectorAll('details')) if (opened.includes(row.dataset.medal)) openRow(row)
    app.$('list').scrollTop = place
    if (active) (box.querySelector(`[data-way="${CSS.escape(active)}"]`) ?? box.querySelector(`[data-medal="${CSS.escape(active)}"] > summary`))?.focus({ preventScroll: true })
  }
  function hideLine() {
    const input = Object.assign(make('input'), { type: 'checkbox', checked: option('trayMedalHide') === 1 }), row = app.line('Hide the names of those you don\'t have', input, 'So that they stay a surprise')
    input.dataset.way = 'hide'
    input.onchange = () => {
      app.setOption('trayMedalHide', Number(input.checked))
      redraw()
    }
    row.classList.add('medalhide')
    return row
  }
  let rubs = 0
  /** At the top: who wears what. */
  function drawWorn() {
    const card = make('div', '', 'medalworn'), names = make('div'), name = make('b', '\u00a0'), title = medalOf(store.title)?.title, emblem = medalOf(store.emblem), mine = MEDALS.filter(({ id }) => has(id))
    const button = textButton('', () => {
      rubs++
      if (rubs === 12) add('secret.polish')
      if (!app.calm.matches) button.animate([{ rotate: '0deg' }, { rotate: `${rubs % 2 ? -7 : 7}deg` }, { rotate: '0deg' }], { duration: 260, easing: 'ease-out' })
    }, 'medalrub')
    button.title = button.ariaLabel = emblem ? `Your emblem: ${emblem.name}` : 'You have no emblem yet'
    button.dataset.way = 'rub'
    button.append(medalPicture(app, emblem ?? { metal: 'bronze', group: 'Player', picture: 'medal' }, { isLocked: !emblem }))
    app.myName().then(text => { name.textContent = text === 'Guest' ? 'You' : text })
    names.append(name, make('small', title ?? (mine.length ? 'No title chosen' : 'Your first medal is closer than you think')))
    card.append(button, names)
    if (!mine.length) return card
    const choose = (what, label, entries) => {
      const field = make('label', label), input = make('select')
      input.append(new Option('None', ''), ...entries.map(([text, id]) => new Option(text, id)))
      input.value = store[what] ?? ''
      input.dataset.way = what
      input.onchange = () => wear(what, input.value || undefined)
      field.append(input)
      return field
    }
    const titles = mine.filter(({ title }) => title), fields = make('div', '', 'medalfields')
    fields.append(...titles.length ? [choose('title', 'Title', titles.map(({ title, id }) => [title, id]))] : [], choose('emblem', 'Emblem', mine.map(({ name, id }) => [name, id])))
    card.append(fields, make('small', 'They show beside your name. Your friends see them too.'))
    return card
  }
  function drawMedal(medal, isNew) {
    const { id, name, words, reward, title, need } = medal, isMine = has(id), isHidden = isHiding(medal), row = make('details', '', `medalrow${isMine ? ' mine' : ''}`), head = make('summary'), names = make('div'), line = make('div', '', 'medalfar')
    const shownName = isHidden ? 'Secret medal' : name, far = isHidden ? '' : farWords(medal)
    row.dataset.medal = id
    names.append(make('b', shownName), make('small', isHidden ? 'You will know it when you find it' : words))
    if (isNew) names.firstChild.append(make('span', 'New', 'count'))
    line.append(bar(reached(medal) / need, `${shownName}: ${isMine ? 'earned' : far || 'not earned yet'}`))
    if (isMine || far) line.append(make('small', isMine ? dayOf(store.got[id]) : far))
    names.append(line)
    if (title && !isHidden) line.before(make('small', `Title: ${title}`, 'medaltitle'))
    head.append(medalPicture(app, isHidden ? { ...medal, picture: 'medalhidden' } : medal, { isLocked: !isMine }), names)
    if (reward) {
      const thumb = make('span', '', 'medalthumb')
      thumb.dataset.reward = reward
      head.append(thumb)
    }
    head.append(app.drawing('ahead'))
    row.append(head)
    return row
  }
  /** What is below the line of a medal, made when it is opened. */
  function fillRow(row) {
    if (row.querySelector('.medalmore')) return
    const medal = medalOf(row.dataset.medal), { id, metal, reward, title } = medal, isMine = has(id), more = make('div', '', 'medalmore')
    if (isHiding(medal)) more.append(make('p', 'Play around with the app and the games, and it will come to you.'))
    else {
      more.append(make('p', `${MEDAL_METALS[metal].words} medal. ${isMine ? `Earned on ${dayOf(store.got[id])}.` : `So far: ${farWords(medal)}.`}`))
      if (reward) more.append(drawReward(reward, isMine))
      if (title) more.append(offer('profile', `\u201c${title}\u201d`, 'A title beside your name', isMine, store.title === id, 'Wear it', () => wear('title', store.title === id ? undefined : id), `title-${id}`))
      if (isMine) more.append(offer('medal', 'As your emblem', 'This medal, beside your name', true, store.emblem === id, 'Wear it', () => wear('emblem', store.emblem === id ? undefined : id), `emblem-${id}`))
    }
    row.append(more)
    fillSamples(more.querySelectorAll('[data-reward]'))
  }
  /** A line with a picture, what it is, and a button to use it. */
  function offer(picture, name, words, isMine, isNow, label, action, way) {
    const element = make('div', '', 'medaloffer'), names = make('div'), box = make('span', '', 'medalsign')
    box.innerHTML = app.ICONS[picture]
    names.append(make('b', name), make('small', words))
    element.append(box, names)
    if (!isMine) return element
    const button = textButton(isNow ? 'Take it off' : label, action)
    button.ariaLabel = `${button.textContent}: ${name}`
    button.dataset.way = way
    element.append(button)
    return element
  }
  function drawReward(reward, isMine) {
    const { name, place } = REWARDS[reward], use = useOf(reward), element = make('div', '', 'medalreward'), picture = make('span'), names = make('div')
    picture.dataset.reward = reward
    names.append(make('b', name), make('small', `For ${place}${isMine ? '' : '. Comes with this medal'}`))
    element.append(picture, names)
    if (!isMine || !use) return element
    const isNow = app.option(use.setting) === use.choice, button = textButton(isNow ? 'In use' : 'Use it', () => {
      app.setOption(use.setting, use.choice)
      redraw()
    })
    button.disabled = isNow
    button.ariaLabel = `${button.textContent}: ${name}`
    button.dataset.way = `use-${reward}`
    element.append(button)
    return element
  }
  const fillSamples = places => { for (const place of places) if (!place.firstChild) place.append(sampleOf(place.dataset.reward)) }
  /** The small pictures of the rewards come one after the other, when there is time. */
  function drawSamples(box) {
    for (const row of box.querySelectorAll('details')) row.addEventListener('toggle', () => { if (row.open) fillRow(row) })
    const waiting = [...box.querySelectorAll('.medalthumb')]
    const next = () => requestIdleCallback(() => {
      if (!box.isConnected || !waiting.length) return
      fillSamples([waiting.shift()])
      next()
    }, { timeout: 1000 })
    next()
  }

  const open = id => {
    const medal = medalOf(id)
    app.openPage('Achievements', medal && medal.group !== 'Player' ? medal.group : 'All', id)
  }
  /** The button in the bar has a dot while there are new ones. */
  function drawDot() {
    const button = app.$('go').querySelector('[data-page=Achievements]'), count = store.fresh.length
    if (!button) return
    button.classList.toggle('news', count > 0)
    button.title = count ? `Achievements: ${count} new` : 'Achievements' // the list at the side shows the other name, in little room
  }

  // ---------- starting ----------

  app.on('count', (name, number) => {
    if (wanted.has(name) && !isNumber(name)) add(name, number)
    if (name === 'game.done') measureGames()
    if (name.startsWith('layout.')) noteLayout()
  })
  let changes = []
  function noteLayout() {
    changes = [...changes, app.steady()].filter(at => app.steady() - at < 30000)
    if (changes.length >= 6) add('secret.undecided')
  }
  for (const event of ['song', 'state', 'room']) app.on(event, () => measureSoon())
  app.on('badges', redraw)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) keepNow()
    else if (store.wait.length) tellSoon(1500)
  })
  addEventListener('pagehide', keepNow)
  drawDot()
  // A moment after the start, when nothing else needs the time.
  setTimeout(() => requestIdleCallback(() => {
    measure()
    if (isFirst) {
      isFirst = false
      store.began = Date.now()
      isSummary = store.wait.length > 1
      keep()
    }
    if (store.wait.length) tellSoon(1000)
  }, { timeout: 5000 }), 3000)

  return {
    isAurora: () => hasReward('bubble.aurora') && option('trayAurora') === 1,
    draw, open, has, hasReward, wayTo, wears, readWears, mark, sample: sampleOf,
    list: () => MEDALS.map(medal => ({ ...medal, reached: reached(medal), isEarned: has(medal.id), at: store.got[medal.id] })),
    /** The title and the emblem that the user wears: { id, text, emblem, picture() }, or nothing. */
    title: () => wears() && { id: store.title, text: medalOf(store.title)?.title ?? '', emblem: store.emblem, picture: () => mark() },
    /** The way here from the profile, with the last ones earned. */
    card() {
      const last = MEDALS.filter(({ id }) => has(id)).sort((a, b) => store.got[b.id] - store.got[a.id]).slice(0, 3), button = textButton('', () => app.openPage('Achievements'), 'alone medalcard'), names = make('div'), pictures = make('span', '', 'medallast')
      pictures.append(...last.length ? last.map(medal => medalPicture(app, medal)) : [medalPicture(app, MEDALS[0], { isLocked: true })])
      names.append(make('b', 'Achievements'), make('small', `${last.length ? howMany(MEDALS) : 'None yet'} of ${MEDALS.length} medals`.replace('None yet of', 'None of')))
      button.append(pictures, names, app.drawing('ahead'))
      return button
    },
    /** A line for the Social page. */
    row() {
      const button = textButton(wears() ? 'Change\u2026' : 'Choose\u2026', () => app.openPage('Achievements')), worn = mark(), row = app.line('Your title and emblem', button)
      button.ariaLabel = `${button.textContent} Your title and emblem`
      if (worn) row.insertBefore(worn, button)
      return row
    },
  }
}

// ---------- looks, settings and the page ----------

MORE.styles.push(`
  .medal { --m: 44px; position: relative; flex: none; display: block; width: var(--m); height: calc(var(--m) * 1.167) } .medal.tiny { height: var(--m) } .medal.medal > svg:first-child { display: block; width: 100%; height: 100% }
  .medal.medal.medal > svg:last-child { position: absolute; left: 28%; top: 43.5%; width: 44%; height: 38%; fill: var(--on) } .medal.medal.medal > svg.line:last-child { fill: none; stroke: var(--on); stroke-width: 2.1 } .medal.medal.tiny > svg:last-child { left: 23%; top: 23%; width: 54%; height: 54% } .medal.medal.tiny > svg.line:last-child { stroke-width: 2.600 }
  .medal .band { fill: #e08a2e } .medal .band.over { fill: #f2a54c } .medal[data-group=Games] .band { fill: #2f67b8 } .medal[data-group=Games] .band.over { fill: #4a86dc } .medal[data-group=Secret] .band { fill: #6a3fa8 } .medal[data-group=Secret] .band.over { fill: #8a5bcc }
  .medal.locked { --on: var(--ink) !important } .medal.locked .band { fill: var(--ink); opacity: .1 } .medal.locked .disc { fill: color-mix(in srgb, var(--ink) 9%, transparent); stroke: var(--ink); stroke-opacity: .35; stroke-width: 1; stroke-dasharray: 2.500 2 } .medal.locked > svg:last-child { opacity: .5 }
  .medals { padding: 0 8px 10px } .medals b { font-weight: 600 } .medals h3 { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 14px 2px 8px; font-size: 14px; font-weight: 600 } .medals h3 small { font-size: 12px; font-weight: 400; opacity: .72 }
  .medalworn { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 2px 14px; padding: 12px 14px; border-radius: 16px; background: var(--tint) } .medalworn > div:nth-child(2) :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .medalworn > div:nth-child(2) > b { font-size: 18px } .medalworn small { font-size: 12.500px; opacity: .78 } .medalworn > small { grid-column: 1 / -1; padding-top: 6px; font-size: 12px }
  .medalrub { width: auto; height: auto; min-width: 0; padding: 2px; border-radius: 12px } .medalrub .medal { --m: 52px } .medalfields { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; padding-top: 10px } .medalfields label { display: grid; gap: 4px; min-width: 0; font-size: 12px } .medalfields select { width: 100%; height: 32px; padding: 0 8px; border: 0; border-radius: 10px; background: var(--bg); font: inherit; font-size: 13px; color: inherit }
  .medalsum { display: grid; grid-template-columns: 1fr auto; gap: 7px 8px; align-items: baseline; padding: 16px 2px 2px } .medalsum small { opacity: .72 } .medalsum .medalbar { grid-column: 1 / -1; height: 7px }
  .medalbar { display: block; flex: 1; height: 4px; border-radius: 4px; overflow: hidden; background: var(--line) } .medalbar::before { content: ""; display: block; height: 100%; width: calc(var(--part) * 100%); border-radius: 4px; background: var(--accent) }
  .medalrow { content-visibility: auto; contain-intrinsic-size: auto 82px; margin-bottom: 6px; border-radius: 16px; background: var(--tint) } .medalrow > summary { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 16px; cursor: pointer; list-style: none } .medalrow > summary:hover { background: var(--tint) } .medalrow > summary > div { flex: 1; min-width: 0 } .medalrow > summary :is(b, div > small) { display: block } .medalrow b { line-height: 18px } .medalrow > summary > div > small { font-size: 12.500px; line-height: 1.35; opacity: .78 } .medalrow .count { display: inline-block; margin-left: 7px; line-height: 16px }
  .medals .medal svg, .medals .cg-sample svg { rotate: none !important } .medalrow > summary { padding-right: 8px !important } .medalrow > summary { padding-bottom: 9px !important } .medalrow > summary > svg:last-child { flex: none; width: 14px; height: 14px; opacity: .6 } .medalrow > summary > div > .medaltitle { color: var(--accent); font-weight: 600; opacity: 1 }
  .medalfar { display: flex; align-items: center; gap: 9px; margin-top: 6px } .medalfar small { flex: none; font-size: 11.500px; opacity: .72; font-variant-numeric: tabular-nums }
  .medalthumb { flex: none; display: grid; place-items: center; width: 54px; height: 38px; border-radius: 8px; overflow: hidden; background: var(--bg) } .medalthumb > *, .medalreward > span > * { width: 100%; height: 100%; object-fit: contain } .medalrow:not(.mine) .medalthumb { filter: grayscale(.55); opacity: .75 }
  .medalmore { display: grid; gap: 10px; padding: 2px 14px 14px } .medalmore p { font-size: 12.500px; line-height: 1.5; opacity: .78 } .medaloffer, .medalreward { display: flex; align-items: center; gap: 11px } .medalmore > div > div { flex: 1; min-width: 0 } .medalmore :is(b, small) { display: block } .medalmore small { font-size: 12px; opacity: .72 } .medalmore button { flex: none; height: 32px; padding: 0 14px; font-size: 13px; background: var(--bg) } .medalmore button:disabled { opacity: .55; cursor: default }
  .medalsign { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent) } .medalreward { flex-wrap: wrap } .medalreward > span { width: 100%; height: 130px; border-radius: 12px; overflow: hidden; background: var(--bg) } .medals .option { padding: 0 2px 6px } .medals .option small { opacity: .7 }
  .medalthumb .cardsample { width: 76%; margin: auto } .medalreward .cardsample { padding: 0 24% } .medalreward .cg-sample { margin: auto; width: 195px } .medalthumb .cg-sample .cg-piece:nth-child(3) { display: none } .medalthumb .cg-sample { grid-template-columns: 1fr 1fr; background-size: 100% 133% }
  .medalcomet svg { display: block; width: 100%; height: 100% } .medalbubbles { display: flex; align-items: center; justify-content: center; gap: 6% } .medalbubbles i { display: grid; place-items: center; height: 56%; aspect-ratio: 1; border-radius: 50%; font-style: normal; font-size: 30px; background: radial-gradient(circle at 32% 26%, #fffd, #fff0 26%), radial-gradient(circle, #fff0 52%, #fff8 72%), conic-gradient(from 40deg, #5ff2c4, #58b7ff, #b07bff, #ff8ad0, #5ff2c4); box-shadow: 0 0 14px #6fe3d080 } .medalthumb .medalbubbles i { height: auto; width: 34%; font-size: 9px; box-shadow: none } .medalthumb .medalbubbles i:first-child { display: none }
  .reacts .ball.aurora { background: radial-gradient(circle at 32% 26%, #fffc, #fff0 26%), radial-gradient(circle, #fff0 52%, #fff8 72%), conic-gradient(from 40deg, #5ff2c4, #58b7ff, #b07bff, #ff8ad0, #5ff2c4); box-shadow: 0 0 16px #6fe3d0a0 }
  #go .news[data-page=Achievements] { opacity: 1 }
  .medaltold { display: flex; align-items: center; gap: 12px; min-width: 0 } .medaltold .medal { --m: 36px } .medaltold > span:last-child { min-width: 0 } .medaltold :is(b, small) { display: block } .medaltold b { font-weight: 600 } .medaltold small { font-size: 12.500px; line-height: 1.35; opacity: .8 } .circle .medaltold .medal { display: none }
  .worn { display: inline-flex; align-items: center; gap: 4px; min-width: 0; font-size: 12px; font-weight: 500; line-height: 18px; vertical-align: top; opacity: .9 } .worn .medal { --m: 18px } .row b .worn { margin-left: 7px } .self .worn { display: flex; font-size: 13px } .self .worn .medal { --m: 20px } .option > .worn { margin-left: auto; flex: none } .option > .worn > span:last-child { overflow: hidden; text-overflow: ellipsis }
  .hub .medalcard { grid-template-columns: auto minmax(0, 1fr) 16px; margin-top: 8px } .about .medalcard > .medallast { display: flex } .medallast .medal { --m: 28px } .medallast .medal:not(:first-child) { margin-left: -9px }
  .chess .medalrow, .chess .medalrow > summary, .chess .medalworn, .chess .medalthumb, .chess .medalreward > span, .chess .medalfields select { border-radius: 5px } .crystal :is(.medalrow, .medalworn) { box-shadow: var(--edge) } .chess nav:has([data-name=Secret]) button::before { display: none }
`)
MORE.settings.Achievements = {
  trayMedalToast: ['Tell me about new medals', 1],
  trayMedalSound: ['With a soft sound', 1],
  trayMedalHide: ['Hide the names of secret medals', 1],
  trayAurora: ['Aurora bubbles for my reactions', 1],
}
Object.assign(MORE.hints, {
  Achievements: 'For things you do in the player and in the games. They stay on this PC, also when you sign out.',
  trayMedalToast: 'Never in the middle of a match. While the window is closed, they wait',
  trayMedalSound: 'As loud as the alerts, see Sound',
  trayMedalHide: 'Only of those you don\'t have yet',
  trayAurora: 'Friends see them too',
})
MORE.needs.trayAurora = () => medalsApp?.hasReward('bubble.aurora')
let medalsApp
MORE.needs.trayMedalSound = () => localStorage.trayMedalToast !== '0'
MORE.pages.Achievements = { icon: 'medal', label: 'Achievements', order: 50, draw: (app, box, ...what) => app.badges.draw(box, ...what) }
MORE.actions.achievements = { label: 'Achievements', group: 'Pages', run: app => app.openPage('Achievements') }
MORE.parts.push(app => {
  medalsApp = app
  app.badges = newBadges(app)
  app.hasReward = app.badges.hasReward
  app.title = app.badges.title
})

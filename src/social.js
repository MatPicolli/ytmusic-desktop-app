// Being together beyond the music: what two people in a room share, the small figures with a color, reactions that float
// over the window, and the quiet line that says when a connection is gone.

// Whoever wants a key for GIPHY in every copy of the app can put it here (free at developers.giphy.com). Empty: only people with their own key search there.
const GIPHY_KEY = ''

Object.assign(MORE.icons, {
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14c1 1.800 2.500 2.600 4 2.600s3-.8 4-2.600M9 9.500h.01M15 9.500h.01',
  sparkles: 'M9 4l1.500 4.500L15 10l-4.500 1.500L9 16l-1.500-4.500L3 10l4.500-1.500zM17.500 13.500l.9 2.600 2.600.9-2.600.9-.9 2.600-.9-2.600-2.600-.9 2.600-.9z',
  sticker: 'M5.500 4h13A1.500 1.500 0 0 1 20 5.500V14l-6 6H5.500A1.500 1.500 0 0 1 4 18.500v-13A1.500 1.500 0 0 1 5.500 4zM20 14h-4.500a1.500 1.500 0 0 0-1.500 1.500V20M8.500 9.500h.01M13.500 9.500h.01M8.500 13c1.300 1.500 3.200 1.500 4.500 0',
  photo: 'M4 5h16v14H4zM4 16l4.500-4.500 3.500 3.500 3-3 5 5M15 9h.01',
  gif: 'M4 6h16v12H4zM10 10.300c-.4-.5-.9-.8-1.500-.8-1.100 0-1.900 1-1.900 2.500s.8 2.500 1.900 2.500c.8 0 1.500-.5 1.500-1.300v-1H8.700M12.700 9.500v5M15.300 14.500v-5h2.500M15.300 12h2',
  star: 'M12 3.800l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z',
})
MORE.settings['Listen together'] = {
  ...MORE.settings['Listen together'],
  trayMusicTogether: ['Hear the same music when we meet', 1],
  trayFigure: ['My color'],
}
MORE.settings.Reactions = {
  trayReact: ['Show reactions', 1],
  trayReactButton: ['Button for reactions in the player', 1],
  trayGiphySee: ['Show GIFs from GIPHY', 0],
  trayGiphyKey: ['GIPHY key'],
}
Object.assign(MORE.hints, {
  trayMusicTogether: 'If not, each keeps their own music at first. In a room, a button switches it at any time',
  trayFigure: 'Of the figure with your letter, in the queue, in games and for your friends',
  Reactions: 'Emoji, stickers, effects and small pictures that float over the window, between you and a friend.',
  trayReact: 'If not, they still count in your numbers on the Social page',
  trayReactButton: 'At the top, while someone is in the room with you',
  trayGiphySee: 'When a friend sends one. It loads from GIPHY, which then sees the address of your PC',
  trayGiphyKey: 'To search GIFs. Free at developers.giphy.com. GIPHY sees what you search and the address of your PC',
})
Object.assign(MORE.needs, { trayFigurePlace: () => Number(localStorage.trayBadges ?? 1) })
MORE.fields.trayFigure = app => app.social.colors()
MORE.fields.trayGiphyKey = app => {
  const input = Object.assign(app.make('input', '', 'giphykey'), { type: 'text', value: localStorage.trayGiphyKey ?? '', maxLength: 64, placeholder: 'None', autocomplete: 'off', spellcheck: false })
  input.onchange = () => {
    const key = input.value.trim()
    if (key && !/^\w{10,64}$/.test(key)) return app.toast("That doesn't look like a key. It has 32 letters and digits.")
    if (key) localStorage.trayGiphyKey = key
    else delete localStorage.trayGiphyKey
  }
  return input
}
Object.assign(MORE.actions, {
  react: { label: 'Send a reaction', group: 'Together', keys: 'KeyE', run: app => app.social.react() },
  roomMusic: { label: 'Same music or my own, in a room', group: 'Together', keys: '', run: app => app.social.toggleMusic() },
})

// ---------- the internet ----------

const NO_NET = 'There is no internet right now.'
/** Whether there is a way to the internet. It only asks when something went wrong, and then again and again until it works. */
const network = {
  isOff: false,
  /** Asks now. Returns whether there is one. */
  check() {
    network.asking ??= fetch('/generate_204', { cache: 'no-store', credentials: 'omit', mode: 'no-cors', signal: AbortSignal.timeout(6000) }).then(() => true, () => false).then(isOn => {
      network.asking = undefined
      const was = network.isOff
      network.isOff = !isOn
      clearTimeout(network.again)
      if (!isOn) network.again = setTimeout(network.check, 8000)
      if (was === isOn) network.onChange?.(isOn) // it was off and is on, or the other way around
      return isOn
    })
    return network.asking
  },
}

// ---------- the small figures ----------

const FIGURE_COLORS = ['#e5484d', '#f2711c', '#d9a400', '#3aa655', '#0fa3a3', '#3b82f6', '#8b5cf6', '#e0529c']
const safeColor = color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : undefined
/** The one that someone has who never chose: always the same for this id. */
const colorFor = id => FIGURE_COLORS[[...String(id)].reduce((sum, letter) => (sum * 31 + letter.charCodeAt()) >>> 0, 7) % FIGURE_COLORS.length]
/** Black or white, whichever can be read better on this color. */
function inkOver(color) {
  const [r, g, b] = [1, 3, 5].map(at => (parseInt(color.slice(at, at + 2), 16) / 255) ** 2.2)
  return .2126 * r + .7152 * g + .0722 * b > .38 ? '#1b1b1f' : '#ffffff'
}
/** Someone as a small figure: a head, and the first letter of the name on the body. */
function figure({ color, letter }, title = '') {
  const draw = (name, more, words) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const [key, value] of Object.entries(more)) element.setAttribute(key, value)
    if (words) element.textContent = words
    return element
  }
  const shape = draw('svg', { class: 'figure', viewBox: '0 0 24 27', role: 'img', 'aria-label': title })
  if (title) shape.append(draw('title', {}, title))
  shape.append(draw('circle', { cx: 12, cy: 5.3, r: 4.8, fill: color }), draw('path', { d: 'M1.500 26v-5.500a10.500 9.500 0 0 1 21 0V26a1 1 0 0 1-1 1h-19a1 1 0 0 1-1-1z', fill: color }),
    draw('text', { x: 12, y: 24.3, 'text-anchor': 'middle', fill: inkOver(color) }, letter))
  return shape
}

MORE.styles.push(`
  .figure { width: 15px; height: 17px; flex: none; fill: none; overflow: visible } .figure text { font: 700 12.500px "Segoe UI", sans-serif }
  .row .figure { float: left; margin: 1px 6px 0 0 } .figure-right .row .figure { float: right; margin: 1px 0 0 6px }
  .swatches { display: flex; flex-wrap: wrap; align-items: center; gap: 5px } .swatches button { position: relative; flex: none; min-width: 0 !important; width: 20px !important; height: 20px !important; padding: 0 !important; border-radius: 50%; background: var(--own) !important; box-shadow: inset 0 0 0 1px #0003 }
  .swatches [aria-pressed=true] { outline: 2px solid var(--ink); outline-offset: 2px } .swatches button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px } .swatches .figure { width: 24px; height: 27px; margin-right: 4px } .swatches input[type=color] { width: 24px; height: 24px }
  .option:has(.swatches) { flex-wrap: wrap; row-gap: 2px; padding-bottom: 9px !important } .giphykey { width: 128px !important; text-align: left !important; cursor: text !important; user-select: text }
  .friend .figure { width: 26px; height: 30px; margin: 0 } .row.friend > i:has(.figure) { background: none } .friend .life { display: flex; gap: 10px; opacity: .85 } .friend .life span { display: flex; align-items: center; gap: 4px; min-width: 0; overflow: hidden; text-overflow: ellipsis } .friend .life span:has(~ span) { flex: 0 1 auto } .friend .life span + span { flex: none; max-width: 50% } .friend .life svg { flex: none; width: 13px; height: 13px } .friend .life b { display: inline; overflow: hidden; text-overflow: ellipsis; font-size: 12px; font-weight: 400 }
  .group > .row.friend { height: auto; min-height: 56px } .friendline { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: 0 8px 0 0 !important } .friendline > .row { height: auto; min-height: 56px; margin: 0; padding: 4px 6px 4px 14px; background: none } .friendline > button:last-child { min-width: 34px; width: 34px; padding: 0; background: none } .friendline > button:last-child:hover { background: var(--bg) } .crystal .friendline > button { box-shadow: none }

  /* What two people in a room share. */
  .ties { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px } .group > .ties { padding: 4px 14px 8px !important } .lounge > .ties { margin-top: 8px }
  .ties > button, .hub .ties > button { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-content: center; gap: 1px; width: 100%; height: 74px; padding: 6px 4px; border-radius: 14px; text-align: center; background: var(--tint); box-shadow: inset 0 0 0 1px transparent; transition: background-color .15s, color .15s, box-shadow .15s } .group .ties > button { background: var(--bg) } .ties > button:hover { background: var(--line) }
  .ties svg { width: 21px; height: 21px; opacity: .75 } .ties b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.500px; font-weight: 600 } .ties small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.500px !important; opacity: .75 }
  .ties > .on, .hub .ties > .on, .group .ties > .on { background: color-mix(in srgb, var(--accent) 17%, var(--bg)); box-shadow: inset 0 0 0 1.500px var(--accent) } .ties > .on svg { color: var(--accent); opacity: 1 } .ties > .wait { box-shadow: inset 0 0 0 1.500px color-mix(in srgb, var(--accent) 45%, transparent) }
  .ties i { position: absolute; top: 9px; right: 11px; width: 8px; height: 8px; border-radius: 50%; background: var(--accent) } .ties > button:focus-visible { outline-offset: 1px }
  .tiesnote { padding: 6px 2px 0; font-size: 12px; line-height: 1.450; opacity: .75 } .offer { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 11px; min-height: 56px; padding: 6px 8px 6px 12px; border-radius: 14px; background: color-mix(in srgb, var(--accent) 14%, var(--bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent) } #list > .offer { margin: 0 8px 10px } .lounge > .offer { margin-bottom: 8px } .lounge > .offer:last-child { margin-bottom: 0 }
  .offer .figure { width: 26px; height: 30px } .offer b, .offer small { display: block; white-space: normal; overflow: hidden } .offer b { font-weight: 600 } .offer small { font-size: 12px; opacity: .75 } .offer > div:last-child { display: flex; gap: 4px } .offer button { height: 32px !important; min-width: 32px; padding: 0 12px; border-radius: 10px; font-size: 13px; font-weight: 600; color: var(--bg); background: var(--ink) } .offer button + button { padding: 0; color: var(--ink); background: none } .offer button svg { width: 15px; height: 15px }
  .partyrow { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px 14px 12px !important } .partyrow button { display: flex; align-items: center; gap: 7px; margin: 0 } .partyrow svg { width: 17px; height: 17px }

  /* The line for when something isn't there. It is above everything, in the edge of the window, where nothing else is. */
  #netline { display: block; position: absolute; z-index: 3; left: 0; right: 0; top: 4px; width: fit-content; max-width: calc(100% - 46px); min-width: 0; height: 18px; margin: 0 auto; padding: 0 9px; border-radius: 9px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; font-weight: 600; line-height: 18px; color: var(--ink); background: color-mix(in srgb, var(--accent) 24%, var(--bg)); cursor: default } #netline::before { content: ""; display: inline-block; width: 6px; height: 6px; margin-right: 6px; border-radius: 50%; vertical-align: 1px; background: var(--accent) }
  #netline.leads { cursor: pointer } #netline { transition: opacity .2s, translate .2s, display .2s allow-discrete } #netline[hidden] { display: none; opacity: 0; translate: 0 -8px } @starting-style { #netline { opacity: 0; translate: 0 -8px } } .isbar #netline { display: none !important }
  .compact #netline { top: 2px } .circle #netline { top: 10px; max-width: 118px; text-overflow: clip } .circle #netline:not(:hover) { max-width: 18px; padding: 0 6px } .circle #netline:not(:hover)::before { margin-right: 12px } .isfull #netline { top: 8px; height: 22px; font-size: 12.500px; line-height: 22px; border-radius: 11px }

  /* Reactions. */
  .reacts { position: absolute; inset: 0; z-index: 4; overflow: hidden; border-radius: inherit; pointer-events: none } .circle .reacts { border-radius: 50% } .reacts canvas { position: absolute; inset: 0; width: 100%; height: 100% }
  .rise { position: absolute; left: var(--x); bottom: 0; width: var(--wide); height: var(--wide); margin-left: calc(var(--wide) / -2); animation: react-rise var(--time) linear both } .rise .sway { width: 100%; height: 100%; animation: react-sway 2.300s ease-in-out infinite alternate } .rise .ball { position: relative; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; animation: react-pop var(--time) ease-out both }
  .ball { background: radial-gradient(circle at 32% 24%, #ffffffb0, #ffffff26 32%, transparent 58%), color-mix(in srgb, var(--own) 20%, color-mix(in srgb, var(--bg) 62%, transparent)); box-shadow: inset 0 0 0 1.500px color-mix(in srgb, var(--own) 62%, #ffffff66), inset 0 -8px 14px -8px var(--own), 0 4px 14px #0003 } .ball > * { user-select: none } .ball .sender { position: absolute; right: -4px; bottom: -3px; width: 21px; height: 24px; filter: drop-shadow(0 1px 1.500px #0006) } .ball .name { position: absolute; left: 50%; top: calc(100% + 2px); translate: -50% 0; max-width: 120px; padding: 0 7px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: 8px; font-size: 11px; font-weight: 600; line-height: 16px; background: var(--bg) }
  @keyframes react-rise { from { transform: translateY(var(--wide)) } to { transform: translateY(var(--up)) } } @keyframes react-sway { from { transform: translateX(-9px) rotate(-5deg) } to { transform: translateX(9px) rotate(5deg) } }
  @keyframes react-pop { 0% { transform: scale(.3); opacity: 0 } 7% { transform: scale(1.120); opacity: 1 } 11% { transform: none } 94% { transform: none; opacity: 1 } to { transform: scale(1.350); opacity: 0 } }
  .rise.still, .rise.still .sway { animation: none } .rise.still { bottom: 30% } .rise.still .ball { animation: react-fade var(--time) ease both !important } @keyframes react-fade { 0%, to { opacity: 0 } 12%, 80% { opacity: 1 } } .isbar .rise { bottom: calc(50% - var(--wide) / 2); animation: none } .isbar .ball .name { display: none } .away .rise, .away .rise * { animation-play-state: running }
  .react-face { display: grid; place-items: center; width: 100%; height: 100%; font: calc(var(--wide) * .56)/1 "Segoe UI Emoji", sans-serif } .react-face img { width: 78%; height: 78%; border-radius: 22%; object-fit: contain } .react-face > svg { width: 80%; height: 80%; fill: none; overflow: visible } .react-face.double { position: relative } .react-face.double::after { content: ""; position: absolute; inset: 4%; border: 1.500px dashed color-mix(in srgb, currentColor 40%, transparent); border-radius: 50% } .react-face.gone svg { width: 46%; height: 46%; opacity: .6; fill: none }

  /* Where one is picked. */
  #react { display: none } .meets:not(.compact) #react.may { display: grid } .reactpick { inset: auto; display: none; flex-direction: column; width: min(332px, calc(100vw - 16px)); height: min(400px, calc(100vh - 16px)); margin: 0; padding: 10px 10px 8px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: inherit; box-shadow: 0 6px 24px #0004; cursor: default } .reactpick:popover-open { display: flex }
  .reactpick .top { display: flex; gap: 6px } .reactpick .top input { flex: 1; min-width: 0; height: 34px; padding: 0 12px; border: 0; border-radius: 10px; font: inherit; color: inherit; background: var(--tint) } .reactpick .top button { min-width: 34px; height: 34px; border-radius: 10px } .reactpick .top button svg { width: 18px; height: 18px } .reactpick [aria-pressed=true] { background: var(--ink) !important; color: var(--bg) }
  .reactpick .kinds { display: flex; gap: 4px; padding: 8px 0 6px } .reactpick .kinds button { flex: 1; min-width: 0; height: 32px; border-radius: 9px; opacity: .8 } .reactpick .kinds button:is(:hover, [aria-pressed=true]) { opacity: 1 } .reactpick .kinds svg { width: 19px; height: 19px }
  .reactpick .shelf { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; align-content: start } .reactpick h4 { padding: 7px 4px 4px; font-size: 12px; font-weight: 600; opacity: .7 } .reactpick .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 2px } .reactpick .tiles.big { grid-template-columns: repeat(auto-fill, minmax(70px, 1fr)); gap: 6px } .reactpick .tile { position: relative; min-width: 0; width: 100%; height: auto; aspect-ratio: 1; padding: 0; border-radius: 10px; --wide: 38px } .reactpick .big .tile { --wide: 62px; background: var(--tint) } .reactpick .tile:hover { background: var(--line) }
  .reactpick .tile.liked::before { content: "\\2605"; position: absolute; z-index: 1; right: 3px; top: 1px; font-size: 11px; line-height: 14px; color: var(--accent) } .reactpick .tile:has(small) .double::after { display: none } .reactpick .tile small { position: absolute; left: 2px; right: 2px; bottom: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; text-align: center; opacity: .75 } .reactpick .tile:has(small) .react-face { padding-bottom: 12px } .reactpick .tile .react-face:not(.moves) * { animation-play-state: paused !important } .reactpick .tile:is(:hover, :focus-visible) .react-face * { animation-play-state: running !important }
  .reactpick .holds { position: relative } .reactpick .holds > button:last-child { position: absolute; z-index: 1; right: 2px; top: 2px; min-width: 20px; width: 20px; height: 20px; border-radius: 50%; color: #fff; background: #000a; opacity: 0 } .reactpick .holds:is(:hover, :focus-within) > button:last-child { opacity: 1 } .reactpick .holds > button:last-child svg { width: 10px; height: 10px }
  .reactpick p { padding: 6px 4px 0; font-size: 12px; line-height: 1.400; opacity: .75 } .reactpick .shelf > p { padding: 10px 4px } .reactpick .foot { display: flex; justify-content: space-between; gap: 8px } .reactpick .foot span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .reactpick .foot strong { flex: none; letter-spacing: .2px } .reactpick .gifs { columns: 3; column-gap: 6px } .reactpick .gifs button { display: block; width: 100%; height: auto; min-height: 30px; margin-bottom: 6px; padding: 0; border-radius: 8px; overflow: hidden; break-inside: avoid; background: var(--tint) } .reactpick .gifs img { display: block; width: 100% }
  .compact .reactpick { padding: 6px; border-radius: 12px } .compact .reactpick .kinds { padding: 4px 0 } .compact .reactpick .kinds button, .compact .reactpick .top :is(input, button) { height: 26px } .compact .reactpick .foot { display: none } .circle .reactpick { width: 72vw; height: 72vh; padding: 4px 6px } .circle .reactpick .kinds { gap: 0 }
  /* The numbers on the Social page. */
  .reactsums { display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: 4px 16px; padding: 10px 12px; border-radius: 13px; background: var(--tint) } .reactsums b { font-size: 17px; font-weight: 600; line-height: 22px } .reactsums .most { display: flex; justify-content: end; gap: 3px } .reactsums .most > span, .reactlog > span { position: relative; --wide: 34px; width: 34px; height: 34px } .reactsums .most small { position: absolute; right: -2px; bottom: -3px; padding: 0 4px; border-radius: 7px; font-size: 10px; line-height: 14px; font-weight: 600; opacity: 1; background: var(--bg) } .reactlog { display: flex; gap: 8px; margin-top: 8px; padding: 0 2px 6px; overflow-x: auto; scrollbar-width: none } .reactlog > span { flex: none } .reactlog .figure { position: absolute; right: -4px; bottom: -3px; width: 14px; height: 16px } :is(.reactsums, .reactlog) .react-face * { animation: none !important }
`)

// ---------- what can be sent ----------

// The groups of emoji: the number of each, its name, and more words that it is found by.
const EMOJI = {
  Faces: '1f602 laughing tears joy haha funny,1f923 rolling laughing rofl,1f600 grin happy smile,1f60a happy blush smile,1f609 wink,1f60d heart_eyes love wow,1f970 in_love hearts,1f618 kiss,1f60e cool sunglasses,1f929 star_eyes wow amazing,1f973 party birthday,1f917 hug,1f914 thinking hmm,1fae0 melting,1f643 upside_down silly,1f644 eye_roll,1f62c grimace oops awkward,1f633 flushed shy,1f605 phew sweat,1f62d crying loud sad,1f622 sad tear cry,1f97a please puppy eyes,1f621 angry mad,1f624 huffing proud,1f92f mind_blown,1f631 scream scared,1f634 sleeping tired,1f971 yawn bored tired,1f976 cold freezing,1f975 hot heat,1f974 dizzy woozy,1f60f smirk,1f61c tongue silly crazy,1f92a crazy silly,1f607 angel,1f608 devil,1f921 clown,1f47b ghost boo,1f480 skull dead,1f47d alien,1f916 robot,1f4a9 poop',
  Hands: '1f44d thumbs_up yes good like,1f44e thumbs_down no bad,1f44f clap applause bravo,1f64c hands_up hooray,1f64f thanks please pray,1f44b wave hello bye,1f91d handshake deal,1f4aa strong arm,270c-fe0f peace victory,1f91e fingers_crossed luck,1f44c perfect ok,1f918 rock_horns metal,1f919 call_me,1faf6 heart_hands love,1f483 dancing_woman dance,1f57a dancing_man dance,1f440 eyes look',
  Hearts: '2764-fe0f red_heart love,1f9e1 orange_heart,1f49b yellow_heart,1f49a green_heart,1f499 blue_heart,1f49c purple_heart,1f5a4 black_heart,1f90d white_heart,1f495 two_hearts love,1f496 sparkling_heart love,1f498 heart_arrow cupid,1f494 broken_heart sad,1f48b lips kiss',
  Music: '1f3b5 note music,1f3b6 notes music song,1f3a4 microphone sing,1f3a7 headphones listen,1f3b8 guitar,1f3b9 piano keys,1f941 drum,1f3ba trumpet,1f3bb violin,1f3b7 saxophone,1f4fb radio,1f4bf cd disc,1f50a loud speaker,1f507 quiet mute,1faa9 disco_ball party',
  Animals: '1f431 cat,1f436 dog,1f98a fox,1f43b bear,1f43c panda,1f438 frog,1f435 monkey,1f648 monkey see no evil,1f427 penguin,1f984 unicorn,1f41d bee,1f98b butterfly,1f422 turtle slow,1f419 octopus,1f996 dinosaur t-rex,1f42c dolphin,1f989 owl night,1f40c snail slow',
  'Food and party': '1f389 party_popper hooray,1f38a confetti party,1f388 balloon,1f381 gift present,1f382 cake birthday,1f37b cheers beer,1f942 cheers champagne,1f377 wine,2615 coffee tea,1f355 pizza,1f354 burger,1f37f popcorn movie,1f366 ice_cream,1f353 strawberry,1f349 watermelon,1f951 avocado,1f336-fe0f chili hot',
  Nature: '2600-fe0f sun,1f319 moon night,2b50 star,1f31f glowing_star,2728 sparkles,26a1 lightning fast,1f525 fire hot,1f4a7 drop water,1f327-fe0f rain cloud,2744-fe0f snow cold,1f308 rainbow,1f30a wave sea ocean,1f338 blossom flower,1f339 rose flower,1f33b sunflower,1f340 clover luck,1f335 cactus,1f333 tree',
  'Games and signs': '1f3ae game_controller,1f3b2 dice,265f-fe0f chess_pawn,1f3b1 pool_ball,1f3c6 trophy win,1f947 gold_medal first,1f3af target bullseye,1f680 rocket go,1f6f8 ufo,1f4a5 boom,1f4a3 bomb,1f6a8 alarm,23f0 clock late time,1f4a4 sleeping zzz,1f92b quiet shh,1f4af hundred perfect,2705 yes done check,274c no wrong cross,2753 question,2757 important',
}
const isEmoji = new RegExp('^\\p{RGI_Emoji}$', 'v')

// Small moving pictures, all drawn here. The classes that move something are in the styles below.
const STK_FACE = (x, y, gap = 11, mouth = 5) => `<g class="k-blink"><circle cx="${x - gap}" cy="${y}" r="3.200" fill="#2a2030"/><circle cx="${x + gap}" cy="${y}" r="3.200" fill="#2a2030"/></g><path d="M${x - mouth} ${y + 6}q${mouth} ${mouth * 1.3} ${mouth * 2} 0" fill="none" stroke="#2a2030" stroke-width="2.600" stroke-linecap="round"/><ellipse cx="${x - gap - 5}" cy="${y + 6}" rx="3.600" ry="2.200" fill="#ff7d8d" opacity=".6"/><ellipse cx="${x + gap + 5}" cy="${y + 6}" rx="3.600" ry="2.200" fill="#ff7d8d" opacity=".6"/>`
const STK_NOTE = (x, y, color) => `<path d="M${x} ${y}v-15l10-3v14" fill="none" stroke="${color}" stroke-width="2.800" stroke-linejoin="round"/><ellipse cx="${x - 3}" cy="${y}" rx="4" ry="3.200" fill="${color}"/><ellipse cx="${x + 7}" cy="${y - 4}" rx="4" ry="3.200" fill="${color}"/>`
const STICKERS = {
  tape: ['Dancing tape', 'cassette music dance', `<g class="k-step"><path d="M36 76v13h-7M64 76v13h7" fill="none" stroke="#3d3552" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><g class="k-sway"><path d="M13 55l-9-12M87 55l9-14" stroke="#3d3552" stroke-width="5" stroke-linecap="round"/><rect x="12" y="26" width="76" height="52" rx="8" fill="#ff8a5c"/><rect x="18" y="32" width="64" height="33" rx="5" fill="#fff4e0"/><path d="M18 38h64" stroke="#ffc2a1" stroke-width="5"/><g class="k-spin"><circle cx="34" cy="51" r="8" fill="#3d3552"/><path d="M34 45v12M28 51h12" stroke="#fff4e0" stroke-width="2.500"/></g><g class="k-spin"><circle cx="66" cy="51" r="8" fill="#3d3552"/><path d="M66 45v12M60 51h12" stroke="#fff4e0" stroke-width="2.500"/></g><path d="M44 53q6 7 12 0" fill="none" stroke="#3d3552" stroke-width="3" stroke-linecap="round"/><path d="M34 78l4-8h24l4 8z" fill="#d9633a"/></g>`],
  record: ['Happy record', 'vinyl music spin', `<g class="k-spin slow"><circle cx="50" cy="52" r="40" fill="#25222e"/><circle cx="50" cy="52" r="33" fill="none" stroke="#45405a" stroke-width="1.500"/><circle cx="50" cy="52" r="27" fill="none" stroke="#45405a" stroke-width="1.500"/><path d="M50 16a36 36 0 0 1 25 10L62 40a17 17 0 0 0-12-5zM50 88a36 36 0 0 1-25-10l13-14a17 17 0 0 0 12 5z" fill="#fff" opacity=".13"/></g><circle cx="50" cy="52" r="21" fill="#ffd34d"/>${STK_FACE(50, 49, 8, 5)}<g class="k-rise">${STK_NOTE(84, 26, '#e0529c')}</g>`],
  cat: ['Cat with headphones', 'music nod kitty', `<g class="k-nod"><path d="M24 44l-3-25 18 11zM76 44l3-25-18 11z" fill="#8d7bd8"/><path d="M26 38l-1-12 9 6zM74 38l1-12-9 6z" fill="#ffb3c6"/><ellipse cx="50" cy="56" rx="33" ry="28" fill="#a594ea"/><path d="M50 30v10M42 31l2 8M58 31l-2 8" stroke="#8d7bd8" stroke-width="3.500" stroke-linecap="round"/><g class="k-blink"><ellipse cx="37" cy="54" rx="4" ry="5.500" fill="#2a2030"/><ellipse cx="63" cy="54" rx="4" ry="5.500" fill="#2a2030"/><circle cx="38.500" cy="52" r="1.400" fill="#fff"/><circle cx="64.500" cy="52" r="1.400" fill="#fff"/></g><path d="M47 62h6l-3 3.500zM50 65q-4 6-8 2M50 65q4 6 8 2M24 62l-10-2M24 67l-9 3M76 62l10-2M76 67l9 3" fill="none" stroke="#2a2030" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 56a33 33 0 0 1 66 0" fill="none" stroke="#2fbf9b" stroke-width="5.500"/><rect x="9" y="48" width="13" height="23" rx="6.500" fill="#2fbf9b"/><rect x="78" y="48" width="13" height="23" rx="6.500" fill="#2fbf9b"/></g><g class="k-rise">${STK_NOTE(82, 24, '#ff8a5c')}</g>`],
  heart: ['Jumping heart', 'love', `<ellipse class="k-shadow" cx="50" cy="92" rx="24" ry="4" fill="#000" opacity=".22"/><g class="k-jump"><path d="M50 84C20 64 12 48 12 35a20 20 0 0 1 38-9 20 20 0 0 1 38 9c0 13-8 29-38 49z" fill="#f4476b"/><path d="M22 33a11 11 0 0 1 9-11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>${STK_FACE(50, 44, 13, 7)}</g>`],
  coffee: ['Warm cup', 'coffee tea morning', `<g fill="none" stroke="#b9a7a0" stroke-width="4" stroke-linecap="round"><path class="k-steam" d="M36 30q-6-6 0-12t0-12"/><path class="k-steam late" d="M50 30q-6-6 0-12t0-12"/><path class="k-steam later" d="M64 30q-6-6 0-12t0-12"/></g><g class="k-sway small"><path d="M77 48h5a10 10 0 0 1 0 21h-8" fill="none" stroke="#3f9bd8" stroke-width="6"/><path d="M19 38h62v22a29 29 0 0 1-29 29h-4a29 29 0 0 1-29-29z" fill="#55b4f2"/><ellipse cx="50" cy="39" rx="31" ry="6" fill="#7a4a30"/><path d="M28 51v10a20 20 0 0 0 5 13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>${STK_FACE(51, 58, 11, 6)}</g>`],
  ghost: ['Singing ghost', 'boo halloween', `<ellipse class="k-shadow" cx="50" cy="94" rx="22" ry="3.500" fill="#000" opacity=".2"/><g class="k-float"><path d="M20 84V44a30 30 0 0 1 60 0v40q-5 6-10 0t-10 0-10 0-10 0-10 0-10 0z" fill="#eef0ff" stroke="#b9bdf0" stroke-width="2.500"/><g class="k-blink"><ellipse cx="39" cy="42" rx="4" ry="5.500" fill="#2a2030"/><ellipse cx="61" cy="42" rx="4" ry="5.500" fill="#2a2030"/></g><ellipse class="k-sing" cx="50" cy="57" rx="6" ry="7.500" fill="#4b3a66"/><ellipse cx="31" cy="51" rx="4" ry="2.500" fill="#ff9db0" opacity=".8"/><ellipse cx="69" cy="51" rx="4" ry="2.500" fill="#ff9db0" opacity=".8"/></g><g class="k-rise">${STK_NOTE(86, 34, '#8b5cf6')}</g>`],
  star: ['Cool star', 'sunglasses win', `<g class="k-sway"><path d="M50 8l12.500 26 28.500 4-20.600 20 5 28.400L50 73 24.600 86.400l5-28.400L9 38l28.500-4z" fill="#ffc832" stroke="#f0a416" stroke-width="3" stroke-linejoin="round"/><path d="M42 63q8 7 16 0" fill="none" stroke="#2a2030" stroke-width="3" stroke-linecap="round"/></g><g class="k-glasses"><path d="M27 42h46" stroke="#2a2030" stroke-width="4"/><path d="M29 42h18v5a9 9 0 0 1-18 0zM53 42h18v5a9 9 0 0 1-18 0z" fill="#2a2030"/><path d="M33 46l5-3M57 46l5-3" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".8"/></g>`],
  sun: ['Good morning', 'sun hello', `<g class="k-spin slow"><path d="M50 3v14M50 83v14M3 50h14M83 50h14M16.800 16.800l9.900 9.900M73.300 73.300l9.900 9.900M83.200 16.800l-9.900 9.900M26.700 73.300l-9.900 9.900" stroke="#ffb02e" stroke-width="7" stroke-linecap="round"/></g><g class="k-pulse"><circle cx="50" cy="50" r="27" fill="#ffd34d"/>${STK_FACE(50, 47, 10, 7)}</g>`],
  cloud: ['Rainy day', 'sad rain cloud', `<g stroke="#4aa8f0" stroke-width="5" stroke-linecap="round"><path class="k-rain" d="M30 68v7"/><path class="k-rain late" d="M50 68v7"/><path class="k-rain later" d="M70 68v7"/></g><g class="k-float"><path d="M27 66a17 17 0 0 1-2-34 25 25 0 0 1 48-4 19 19 0 0 1 2 38z" fill="#c9d6ea" stroke="#98abc9" stroke-width="2.500"/><g class="k-blink"><circle cx="39" cy="45" r="3.200" fill="#2a2030"/><circle cx="61" cy="45" r="3.200" fill="#2a2030"/></g><path d="M44 56q6-6 12 0" fill="none" stroke="#2a2030" stroke-width="2.800" stroke-linecap="round"/></g>`],
  rocket: ['Here we go', 'rocket go fast', `<g class="k-shake"><g transform="rotate(35 50 50)"><path class="k-flame" d="M41 74q-3 12 9 22 12-10 9-22z" fill="#ff8a2e"/><path class="k-flame" d="M45 74q-1 7 5 13 6-6 5-13z" fill="#ffe066"/><path d="M34 54L22 72l14-2zM66 54l12 18-14-2z" fill="#e5484d"/><path d="M50 4c15 12 19 32 15 70H35C31 36 35 16 50 4z" fill="#f3f4fb"/><path d="M50 4c7 6 12 13 14 22H36c2-9 7-16 14-22z" fill="#e5484d"/><circle cx="50" cy="43" r="10" fill="#8fd3ff" stroke="#4b6fae" stroke-width="3.500"/><circle cx="47" cy="40" r="2.500" fill="#fff"/></g></g><g fill="#ffd34d"><circle class="k-star" cx="14" cy="24" r="3"/><circle class="k-star late" cx="88" cy="68" r="3"/><circle class="k-star later" cx="28" cy="10" r="2.500"/></g>`],
  cactus: ['Cactus with maracas', 'dance party', `<g class="k-sway"><path d="M35 74V34a15 15 0 0 1 30 0v40z" fill="#4cb56b"/><path d="M36 54H26a8 8 0 0 1-8-8v-5M64 48h10a8 8 0 0 0 8-8v-5" fill="none" stroke="#4cb56b" stroke-width="9" stroke-linecap="round"/><path d="M43 26v6M57 28v6M43 60v6M57 62v6" stroke="#2f8a4c" stroke-width="2.500" stroke-linecap="round"/><path d="M50 20q-9-4-5-10 5 0 5 5 0-5 5-5 4 6-5 10z" fill="#ff6f91"/>${STK_FACE(50, 43, 7, 4)}<g class="k-shaker"><path d="M18 38l-3-10" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/><circle cx="13" cy="21" r="8" fill="#f5772b"/><path d="M6 21h14" stroke="#ffe066" stroke-width="3"/></g><g class="k-shaker"><path d="M82 33l3-10" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/><circle cx="87" cy="16" r="8" fill="#3b82f6"/><path d="M80 16h14" stroke="#ffe066" stroke-width="3"/></g></g><path d="M29 72h42l-5 22H34z" fill="#d9733f"/><path d="M26 69h48v9H26z" fill="#ee8a52"/>`],
  disco: ['Disco', 'ball party dance', `<path d="M50 0v17" stroke="#8a8fa8" stroke-width="3"/><g class="k-glow" fill="#ff5fa2" opacity=".5"><path d="M50 50L4 76l10 16z"/><path d="M50 50l30 46 14-12z" fill="#35c9ff"/><path d="M50 50L2 28l6-14z" fill="#ffd34d"/><path d="M50 50l46-20-6-14z" fill="#8cf078"/></g><circle cx="50" cy="48" r="31" fill="#aab4dd"/><g fill="none" stroke="#6c76a8" stroke-width="1.800"><path d="M19 48h62M23 34h54M23 62h54M50 17v62"/><ellipse cx="50" cy="48" rx="13" ry="31"/><ellipse cx="50" cy="48" rx="24" ry="31"/></g><g fill="#fff"><path class="k-star" d="M30 38h7v8h-7z"/><path class="k-star late" d="M52 24h9v8h-9z"/><path class="k-star later" d="M64 51h7v8h-7z"/><path class="k-star" d="M40 64h8v8h-8z"/></g>`],
  popcorn: ['Popcorn', 'movie watching', `<g fill="#fff3c4" stroke="#eec55a" stroke-width="2"><path class="k-popup" d="M30 36a8 8 0 1 1 4-13 8 8 0 1 1 9 11 8 8 0 0 1-13 2z"/><path class="k-popup late" d="M50 34a8 8 0 1 1 3-14 8 8 0 1 1 10 10 8 8 0 0 1-13 4z"/><path class="k-popup later" d="M62 42a7 7 0 1 1 3-12 7 7 0 1 1 9 9 7 7 0 0 1-12 3z"/></g><path d="M22 42h56l-8 50H30z" fill="#fff"/><path d="M22 42h11l4 50h-7zM45 42h10l-1 50h-8zM67 42h11l-8 50h-7z" fill="#e5484d"/><rect x="33" y="56" width="34" height="22" rx="11" fill="#fff"/>${STK_FACE(50, 64, 8, 4)}`],
  moon: ['Good night', 'moon sleep tired', `<g class="k-sway small"><path d="M62 12a40 40 0 1 0 26 54A34 34 0 0 1 62 12z" fill="#ffe08a" stroke="#f0bd4a" stroke-width="2.500" stroke-linejoin="round"/><path d="M28 50q5 5 10 0M46 54q5 5 10 0" fill="none" stroke="#2a2030" stroke-width="3" stroke-linecap="round"/><ellipse class="k-sing" cx="38" cy="66" rx="4" ry="4.500" fill="#8a5a34"/></g><g fill="#7f8cf0" font-family="Segoe UI, sans-serif" font-weight="800"><text class="k-rise" x="62" y="44" font-size="16">z</text><text class="k-rise late" x="72" y="34" font-size="20">Z</text></g>`],
  octopus: ['Waving octopus', 'hello hi bye', `<g fill="none" stroke="#e0609f" stroke-width="9" stroke-linecap="round"><path class="k-arm" d="M30 62Q10 62 10 40"/><path class="k-arm back" d="M70 62q20 0 20-22"/><path class="k-leg" d="M34 68q-2 14-14 20"/><path class="k-leg late" d="M45 72q0 14-6 20"/><path class="k-leg later" d="M56 72q0 14 6 20"/><path class="k-leg" d="M66 68q2 14 14 20"/></g><g class="k-float"><path d="M22 52a28 32 0 0 1 56 0q0 24-28 24T22 52z" fill="#f47cb5"/><path d="M33 36a16 16 0 0 1 9-9" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" opacity=".6"/>${STK_FACE(50, 50, 12, 7)}</g>`],
  toast: ['Good toast', 'toaster bread breakfast hooray', `<g class="k-toast"><path d="M30 62V34a11 11 0 0 1 4-20h32a11 11 0 0 1 4 20v28z" fill="#f4c27a" stroke="#b9743a" stroke-width="4" stroke-linejoin="round"/>${STK_FACE(50, 32, 9, 5)}</g><path d="M14 56a8 8 0 0 1 8-8h56a8 8 0 0 1 8 8v30a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5z" fill="#9db2c9"/><path d="M24 50h52" stroke="#5b6b80" stroke-width="5" stroke-linecap="round"/><path d="M22 62v16" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/><path class="k-lever" d="M86 62h8" stroke="#e5484d" stroke-width="6" stroke-linecap="round"/><path d="M24 91v4M76 91v4" stroke="#5b6b80" stroke-width="6" stroke-linecap="round"/><circle cx="66" cy="76" r="5" fill="#5b6b80"/>`],
}
MORE.styles.push(`
  .stk * { transform-box: fill-box; transform-origin: center } .stk g[transform] { transform-box: view-box; transform-origin: 0 0 }
  .k-sway { transform-origin: 50% 100% !important; animation: k-sway .55s ease-in-out infinite alternate } .k-sway.small { animation-name: k-tilt; animation-duration: 1.100s } @keyframes k-sway { from { transform: rotate(-9deg) } to { transform: rotate(9deg) } } @keyframes k-tilt { from { transform: rotate(-4deg) } to { transform: rotate(4deg) } }
  .k-step { animation: k-step .55s steps(1) infinite alternate } @keyframes k-step { 50% { transform: translateX(-5px) scaleY(.8) } }
  .k-spin { animation: k-spin 1.600s linear infinite } .k-spin.slow { animation-duration: 6s } @keyframes k-spin { to { transform: rotate(1turn) } }
  .k-nod { transform-origin: 50% 90% !important; animation: k-nod .5s ease-in-out infinite alternate } @keyframes k-nod { from { transform: translateY(-2px) rotate(-3deg) } to { transform: translateY(4px) rotate(4deg) } }
  .k-blink { animation: k-blink 2.800s infinite } @keyframes k-blink { 0%, 90%, to { transform: none } 95% { transform: scaleY(.1) } }
  .k-rise { animation: k-rise 1.800s ease-out infinite } @keyframes k-rise { from { transform: translateY(14px) scale(.6); opacity: 0 } 30% { opacity: 1 } to { transform: translate(5px, -12px) rotate(12deg); opacity: 0 } }
  .k-jump { transform-origin: 50% 100% !important; animation: k-jump .8s ease-in-out infinite } @keyframes k-jump { 0%, to { transform: scale(1.080, .88) } 20% { transform: scale(.96, 1.050) } 50% { transform: translateY(-9px) } 80% { transform: scale(.97, 1.030) } }
  .k-shadow { animation: k-shadow .8s ease-in-out infinite } @keyframes k-shadow { 50% { transform: scaleX(.7); opacity: .12 } }
  .k-steam { animation: k-steam 2s linear infinite } @keyframes k-steam { from { transform: translateY(6px); opacity: 0 } 40% { opacity: .9 } to { transform: translateY(-5px); opacity: 0 } }
  .k-float { animation: k-float 1.400s ease-in-out infinite alternate } @keyframes k-float { from { transform: translateY(3px) } to { transform: translateY(-5px) } } .k-sing { animation: k-sing .7s ease-in-out infinite alternate } @keyframes k-sing { from { transform: scale(.7, .4) } }
  .k-glasses { animation: k-glasses 3s ease-in-out infinite } @keyframes k-glasses { 0%, 12% { transform: translateY(-34px) rotate(-14deg); opacity: 0 } 30%, 94% { transform: none; opacity: 1 } to { transform: none; opacity: 0 } }
  .k-pulse { animation: k-pulse 1s ease-in-out infinite alternate } @keyframes k-pulse { to { transform: scale(1.080) } } .k-rain { animation: k-rain .8s linear infinite } @keyframes k-rain { from { transform: translateY(-4px); opacity: 0 } 25% { opacity: 1 } to { transform: translateY(22px); opacity: 0 } }
  .k-shake { animation: k-shake .22s linear infinite alternate } @keyframes k-shake { from { transform: translate(-1.500px, 1.500px) } to { transform: translate(2px, -2px) } } .k-flame { transform-origin: 50% 0 !important; animation: k-flame .18s linear infinite alternate } @keyframes k-flame { to { transform: scaleY(.65) } }
  .k-star { animation: k-star 1.100s ease-in-out infinite } @keyframes k-star { 0%, to { transform: scale(.4); opacity: .2 } 50% { transform: none; opacity: 1 } } .k-glow { transform-origin: 50% 48% !important; animation: k-nod 1.300s ease-in-out infinite alternate }
  .k-shaker { transform-origin: 50% 100% !important; animation: k-sway .16s linear infinite alternate } .k-popup { animation: k-popup 1.100s ease-in-out infinite } @keyframes k-popup { 0%, 50%, to { transform: none } 25% { transform: translateY(-13px) rotate(25deg) } }
  .k-arm { transform-origin: 100% 100% !important; animation: k-arm .45s ease-in-out infinite alternate } .k-arm.back { transform-origin: 0 100% !important; animation-direction: alternate-reverse } @keyframes k-arm { from { transform: rotate(-16deg) } to { transform: rotate(14deg) } } .k-leg { transform-origin: 50% 0 !important; animation: k-tilt .7s ease-in-out infinite alternate }
  .k-toast { animation: k-toast 1.700s infinite } @keyframes k-toast { 0%, 22%, to { transform: translateY(26px) } 36% { transform: translateY(-9px) rotate(-4deg) } 48%, 84% { transform: none } } .k-lever { animation: k-lever 1.700s infinite } @keyframes k-lever { 0%, 22%, to { transform: translateY(10px) } 30%, 88% { transform: none } }
  .stk .late { animation-delay: -.45s } .stk .later { animation-delay: -.9s }
`)

const emojiOf = code => String.fromCodePoint(...code.split('-').map(part => parseInt(part, 16)))
// What falls, rises or bursts over the whole window: the name, the words it is found by, the emoji that stands for it, and how it moves, see newFestival().
const EFFECTS = {
  hearts: ['Hearts', 'love', '1f496'], confetti: ['Confetti', 'party hooray', '1f38a'], fire: ['Fire', 'hot flames', '1f525'], notes: ['Notes', 'music', '1f3b6'], fireworks: ['Fireworks', 'party new year bang', '2728'],
  stars: ['Falling stars', 'wish sky', '2b50'], balloons: ['Balloons', 'birthday party', '1f388'], snow: ['Snow', 'winter cold', '2744-fe0f'], bubbles: ['Soap bubbles', 'water', '1fae7'],
}
/** What a reaction is called, from its key: 'e:' and an emoji, 's:' a sticker, 'f:' an effect, 'r:' rain of an emoji, 'p:' an own picture, 'g:' one of GIPHY. Nothing if it can't be one. */
function reactionName(key) {
  if (typeof key !== 'string' || key.length > 40) return
  const kind = key.slice(0, 2), value = key.slice(2), word = () => emojiWords.get(value)?.[0] ?? 'Emoji'
  if (kind === 'e:' && isEmoji.test(value)) return word()
  if (kind === 'r:' && isEmoji.test(value)) return `Rain: ${word().toLowerCase()}`
  if (kind === 's:' && Object.hasOwn(STICKERS, value)) return STICKERS[value][0]
  if (kind === 'f:' && Object.hasOwn(EFFECTS, value)) return EFFECTS[value][0]
  if (kind === 'p:' && /^[0-9a-f]{16}$/.test(value)) return 'Picture'
  if (kind === 'g:' && /^[A-Za-z0-9]{5,30}$/.test(value)) return 'GIF'
}
const emojiWords = new Map(Object.values(EMOJI).flatMap(group => group.split(',').map(line => {
  const [code, ...words] = line.split(' ')
  const all = words.join(' ').replaceAll('_', ' ')
  return [emojiOf(code), [words[0].replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase()), all]]
})))

// ---------- what falls, rises and bursts ----------

/** The canvas for EFFECTS. It is there only while something moves. `box` is what it lies in. */
function newFestival(app, box) {
  let canvas, pen, scale, width, height, parts = [], before = 0, asked = 0
  const dice = (from, to) => from + Math.random() * (to - from), pick = list => list[Math.floor(Math.random() * list.length)]
  const BRIGHT = ['#ff5470', '#ffb02e', '#ffe14d', '#4cd07d', '#38bdf8', '#a78bfa', '#ff7ac6']
  const sprites = new Map()
  /** An emoji, or what `draw` draws, as a picture to draw again and again. */
  function sprite(name, size, draw) {
    const key = `${name} ${size}`
    if (!sprites.has(key)) {
      const picture = new OffscreenCanvas(size, size), its = picture.getContext('2d')
      if (draw) draw(its, size)
      else {
        its.font = `${size * .74}px "Segoe UI Emoji"`
        its.textAlign = 'center'
        its.textBaseline = 'middle'
        its.fillText(name, size / 2, size * .54)
      }
      sprites.set(key, picture)
    }
    return sprites.get(key)
  }
  const glow = color => sprite(`glow ${color}`, 48, (its, size) => {
    const light = its.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    light.addColorStop(0, color)
    light.addColorStop(1, `${color}00`)
    its.fillStyle = light
    its.fillRect(0, 0, size, size)
  })
  const ring = () => sprite('bubble', 64, (its, size) => {
    const light = its.createRadialGradient(size * .36, size * .3, 1, size / 2, size / 2, size / 2)
    for (const [at, color] of [[0, '#ffffffc0'], [.18, '#ffffff30'], [.75, '#9fd8ff18'], [.95, '#c9a6ffa0'], [1, '#ffffff00']]) light.addColorStop(at, color)
    its.fillStyle = light
    its.beginPath()
    its.arc(size / 2, size / 2, size / 2, 0, 7)
    its.fill()
  })
  /** One thing that moves: where it starts, its speed in pixels a second, how fast that changes, when it comes and how long it stays. */
  const put = (count, make) => { for (let i = 0; i < count; i++) parts.push({ x: 0, y: 0, vx: 0, vy: 0, pull: 0, drag: 0, sway: 0, size: 24, turn: 0, spin: 0, late: 0, age: 0, life: 3, ...make(i) }) }
  const START = {
    hearts: () => put(26, i => ({ look: sprite(pick(['\u2764\ufe0f', '\u{1F495}', '\u{1F496}', '\u{1F49C}']), 48), x: dice(0, width), y: height + 30, vy: -dice(150, 290), sway: dice(10, 26), size: dice(18, 40), late: i * .06, life: 3.4 })),
    balloons: () => put(13, i => ({ look: sprite('\u{1F388}', 72), x: dice(20, width - 20), y: height + 40, vy: -dice(140, 230), sway: dice(6, 16), size: dice(38, 62), late: i * .14, life: 4.4 })),
    bubbles: () => put(20, i => ({ look: ring(), x: dice(0, width), y: height + 30, vy: -dice(90, 190), sway: dice(8, 26), size: dice(16, 52), late: i * .11, life: 3.6, pops: true })),
    notes: () => put(20, i => ({ look: sprite(pick(['\u{1F3B5}', '\u{1F3B6}']), 48), x: dice(0, width), y: height + 24, vy: -dice(150, 270), sway: dice(20, 46), size: dice(20, 36), late: i * .09, life: 3.4 })),
    snow: () => put(46, i => ({ look: sprite('\u2744\ufe0f', 32), x: dice(-10, width), y: -20, vy: dice(70, 170), vx: dice(-12, 18), sway: dice(6, 22), size: dice(8, 21), spin: dice(-1, 1), late: i * .045, life: 4.6 })),
    stars: () => put(11, i => ({ look: 'streak', color: pick(['#ffe9a3', '#ffffff', '#a8d8ff']), x: dice(width * .1, width * 1.3), y: dice(-60, height * .25), vx: -dice(260, 380), vy: dice(300, 440), size: dice(50, 110), late: i * .22, life: 1.3 })),
    confetti: () => put(80, i => ({ look: 'paper', color: BRIGHT[i % BRIGHT.length], x: i % 2 ? width + 4 : -4, y: height * dice(.45, .7), vx: (i % 2 ? -1 : 1) * dice(.2, 1) * width * 1.3, vy: -dice(.3, 1) * Math.min(900, height * 1.2), pull: 620, drag: 1.5, sway: dice(0, 12), size: dice(6, 11), turn: dice(0, 6), spin: dice(-9, 9), life: 3.6 })),
    fire: () => put(76, i => ({ look: glow(pick(['#ff5a1f', '#ff8a1f', '#ffc23d', '#ff3d1f'])), x: dice(-10, width + 10), y: height + dice(0, 26), vy: -dice(70, 260), sway: dice(4, 14), size: dice(44, 104), late: dice(0, 2), life: dice(.8, 1.5), shrinks: true, isLight: true })),
    fireworks: () => { for (let burst = 0; burst < 4; burst++) {
      const x = width * dice(.18, .82), y = height * dice(.16, .5), color = BRIGHT[(burst * 2 + Math.floor(dice(0, 7))) % 7], reach = Math.min(width, height) * dice(.55, .95)
      put(26, i => ({ look: 'spark', color, x, y, vx: Math.cos(i / 26 * 6.283) * reach * dice(.7, 1), vy: Math.sin(i / 26 * 6.283) * reach * dice(.7, 1), pull: 90, drag: 2.3, size: 2.600, late: burst * .55, life: 1.5 }))
    } },
  }
  function rain(emoji) {
    const look = sprite(emoji, 56)
    put(32, i => ({ look, x: dice(0, width), y: -40, vy: dice(190, 360), pull: 120, size: dice(20, 42), turn: dice(-.4, .4), spin: dice(-1.4, 1.4), late: i * .07, life: 4 }))
  }
  function draw(now) {
    asked = 0
    const seconds = Math.min(.1, (now - before) / 1000)
    if (document.hidden) return end()
    if (now - before < 1000 / [15, 30, 60][app.option('trayFps')] - 4) return again()
    before = now
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, canvas.width, canvas.height)
    let isLight = false
    for (const part of parts) {
      if (part.late > 0) { part.late -= seconds; continue }
      part.age += seconds
      const slow = 1 - Math.min(1, part.drag * seconds)
      part.vx *= slow
      part.vy = part.vy * slow + part.pull * seconds
      part.x += part.vx * seconds
      part.y += part.vy * seconds
      part.turn += part.spin * seconds
      const { look, age, life, color } = part, left = life - age
      if (left <= 0) continue
      const x = part.x + Math.sin(age * 2.6 + part.sway) * part.sway, grown = part.pops ? Math.min(1, age * 3) * (left < .12 ? 1.5 : 1) : Math.min(1, .4 + age * 3), size = part.size * (part.shrinks ? left / life : grown)
      pen.globalAlpha = Math.min(1, left * (part.shrinks ? 1.4 : 2.5))
      if (Boolean(part.isLight) !== isLight) pen.globalCompositeOperation = (isLight = Boolean(part.isLight)) ? 'lighter' : 'source-over'
      if (look === 'streak' || look === 'spark') {
        const long = look === 'streak' ? part.size / Math.hypot(part.vx, part.vy) : .07
        pen.setTransform(scale, 0, 0, scale, 0, 0)
        pen.strokeStyle = color
        pen.lineWidth = 2.4
        pen.lineCap = 'round'
        pen.beginPath()
        pen.moveTo(x, part.y)
        pen.lineTo(x - part.vx * long, part.y - part.vy * long)
        pen.stroke()
        continue
      }
      const cos = Math.cos(part.turn) * scale, sin = Math.sin(part.turn) * scale
      if (look === 'paper') {
        const flat = Math.cos(age * 7 + part.sway) // it tumbles
        pen.setTransform(cos, sin, -sin * flat, cos * flat, x * scale, part.y * scale)
        pen.fillStyle = color
        pen.fillRect(-size / 2, -size * .8, size, size * 1.6)
        continue
      }
      pen.setTransform(cos, sin, -sin, cos, x * scale, part.y * scale)
      pen.drawImage(look, -size / 2, -size / 2, size, size)
    }
    pen.globalCompositeOperation = 'source-over'
    pen.globalAlpha = 1
    parts = parts.filter(({ age, life }) => age < life)
    api.spent += performance.now() - now
    api.pictures++
    if (parts.length) again()
    else end()
  }
  const again = () => { asked ||= requestAnimationFrame(draw) }
  function end() {
    cancelAnimationFrame(asked)
    asked = 0
    parts = []
    canvas?.remove()
    canvas = undefined
    sprites.clear()
  }
  const api = {
    spent: 0, pictures: 0,
    get isOn() { return Boolean(canvas) },
    /** `name` is one of EFFECTS, or an emoji that rains. */
    start(name) {
      if (!canvas) {
        canvas = document.createElement('canvas')
        box.prepend(canvas)
        width = box.clientWidth
        height = box.clientHeight
        scale = Math.min(1, Math.sqrt(420000 / Math.max(1, width * height))) // the whole screen is drawn smaller
        canvas.width = width * scale
        canvas.height = height * scale
        pen = canvas.getContext('2d')
        before = performance.now()
      }
      if (parts.length > 160) parts = parts.slice(-80)
      if (Object.hasOwn(START, name)) START[name]()
      else rain(name)
      again()
    },
    end,
  }
  return api
}

// ---------- own pictures ----------

const MOST_BYTES = 150000, PIECE = 18000, PICTURE_TYPES = ['image/gif', 'image/png', 'image/webp']
/** What these bytes are, by their start: { type, width, height, moves }. Nothing if it isn't one of PICTURE_TYPES. */
function pictureOf(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), says = (at, words) => [...words].every((letter, i) => bytes[at + i] === letter.charCodeAt())
  if (bytes.length < 40) return
  if (says(0, 'GIF87a') || says(0, 'GIF89a')) {
    // The pictures in it can be larger than what its start says, and the browser makes room for the largest.
    let width = view.getUint16(6, true), height = view.getUint16(8, true), count = 0
    const colors = flags => flags & 128 ? 6 << (flags & 7) : 0
    for (let at = 13 + colors(bytes[10]); at < bytes.length && bytes[at] !== 0x3b;) {
      const kind = bytes[at]
      if (!kind) { at++; continue } // some programs leave zeros there
      if (kind === 0x2c) {
        if (at + 10 >= bytes.length) break
        count++
        width = Math.max(width, view.getUint16(at + 1, true) + view.getUint16(at + 5, true))
        height = Math.max(height, view.getUint16(at + 3, true) + view.getUint16(at + 7, true))
        at += 11 + colors(bytes[at + 9])
      } else if (kind === 0x21) at += 2
      else return
      while (bytes[at]) at += bytes[at] + 1
      at++
    }
    return count ? { type: 'image/gif', width, height, moves: true } : undefined
  }
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && says(12, 'IHDR')) return { type: 'image/png', width: view.getUint32(16), height: view.getUint32(20), moves: false }
  if (!says(0, 'RIFF') || !says(8, 'WEBP')) return
  const three = at => bytes[at] | bytes[at + 1] << 8 | bytes[at + 2] << 16
  if (says(12, 'VP8X')) return { type: 'image/webp', width: three(24) + 1, height: three(27) + 1, moves: Boolean(bytes[20] & 2) }
  if (says(12, 'VP8 ')) return { type: 'image/webp', width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff, moves: false }
  if (says(12, 'VP8L')) return { type: 'image/webp', width: (view.getUint16(21, true) & 0x3fff) + 1, height: (view.getUint32(21, true) >> 14 & 0x3fff) + 1, moves: false }
}
const isSmall = picture => Boolean(picture && picture.width > 0 && picture.height > 0 && picture.width <= 1024 && picture.height <= 1024)

/** The pictures on this PC: the user's own and the ones that came from friends. */
function newPictures(app) {
  let opened
  const open = () => opened ??= new Promise((done, failed) => {
    const asked = indexedDB.open(`trayPictures-${app.me}`, 1)
    asked.onupgradeneeded = () => asked.result.createObjectStore('pictures', { keyPath: 'id' })
    asked.onsuccess = () => done(asked.result)
    asked.onerror = () => { opened = undefined; failed(asked.error) }
  })
  const ask = async (mode, work) => {
    const store = (await open()).transaction('pictures', mode).objectStore('pictures'), asked = work(store)
    return new Promise((done, failed) => { asked.onsuccess = () => done(asked.result); asked.onerror = () => failed(asked.error) })
  }
  const urls = new Map() // of what is shown, the last few
  const get = id => ask('readonly', store => store.get(id)).catch(() => undefined)
  const nameOf = async bytes => app.hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 8))
  return {
    get, nameOf,
    all: async () => (await ask('readonly', store => store.getAll()).catch(() => [])).sort((a, b) => b.at - a.at),
    async keep(bytes, isMine) {
      const id = await nameOf(bytes), old = await get(id)
      await ask('readwrite', store => store.put({ id, bytes: bytes.slice().buffer, isMine: isMine || Boolean(old?.isMine), at: Date.now() }))
      // Of the ones that came, only the last 30 stay.
      const came = (await this.all()).filter(({ isMine }) => !isMine).slice(30)
      for (const { id } of came) await ask('readwrite', store => store.delete(id))
      return id
    },
    async drop(id) { await ask('readwrite', store => store.delete(id)) },
    /** An address for an <img>, or nothing if it isn't here. */
    async url(id) {
      if (urls.has(id)) return urls.get(id)
      const found = await get(id), bytes = found && new Uint8Array(found.bytes), picture = bytes && pictureOf(bytes)
      if (!isSmall(picture)) return
      if (urls.has(id)) return urls.get(id)
      urls.set(id, URL.createObjectURL(new Blob([bytes], { type: picture.type })))
      if (urls.size > 60) {
        const [oldest, url] = urls.entries().next().value
        urls.delete(oldest)
        URL.revokeObjectURL(url)
      }
      return urls.get(id)
    },
    /** Makes a file of the user small enough, and keeps it. Returns its id, or throws an error that says why it can't be used. */
    async add(file) {
      const bytes = new Uint8Array(await file.slice(0, 20e6).arrayBuffer()), picture = pictureOf(bytes)
      if (isSmall(picture) && bytes.length <= MOST_BYTES) {
        const url = URL.createObjectURL(new Blob([bytes], { type: picture.type })), image = new Image()
        image.src = url
        try { await image.decode() } catch { throw new Error(`"${file.name}" can't be read as a picture.`) } finally { URL.revokeObjectURL(url) }
        return this.keep(bytes, true)
      }
      if (picture?.moves) throw new Error(`"${file.name}" is too large. A moving picture can have ${MOST_BYTES / 1000} kB and 1024 pixels a side. Try a smaller or shorter one.`)
      // One that stands still is made smaller here.
      let image
      try { image = await createImageBitmap(file) } catch { throw new Error(`"${file.name}" can't be read as a picture.`) }
      const part = Math.min(1, 320 / Math.max(image.width, image.height)), canvas = new OffscreenCanvas(Math.max(1, Math.round(image.width * part)), Math.max(1, Math.round(image.height * part))), pen = canvas.getContext('2d')
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(image, 0, 0, canvas.width, canvas.height)
      return this.keep(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality: .85 })).arrayBuffer()), true)
    },
  }
}

// ---------- reactions ----------

const REACT_SINCE = '0.9.9' // the first version that knows them
function newReactions(app) {
  const { $, make, option, textButton } = app, MOST_FLOATS = 5, WINDOW = 10000, MOST_SENT = 6, MOST_GOT = 9
  const button = (icon, label, action, cls = '') => Object.assign(make('button', '', cls), { type: 'button', innerHTML: app.ICONS[icon], title: label, ariaLabel: label, onclick: action })
  const pictures = newPictures(app)

  // ---------- numbers ----------

  /** What is saved: how often each was sent and came, with whom, the last ones, the favorites, and a short history. */
  const all = (() => {
    const saved = Object(readSaved('trayReacts', {})), isCount = value => Number.isFinite(value) && value > 0
    const counts = value => Object.fromEntries(Object.entries(Object(value)).filter(([key, count]) => reactionName(key) && isCount(count)))
    const keys = value => (Array.isArray(value) ? value : []).filter(reactionName)
    return {
      sent: counts(saved.sent), got: counts(saved.got), last: keys(saved.last), liked: keys(saved.liked), sums: [0, 1].map(i => isCount(saved.sums?.[i]) ? saved.sums[i] : 0),
      people: Object.fromEntries(Object.entries(Object(saved.people)).filter(([, one]) => Array.isArray(one) && one.length === 2 && one.every(Number.isFinite))),
      log: (Array.isArray(saved.log) ? saved.log : []).filter(one => one && reactionName(one.key) && typeof one.who === 'string' && typeof one.name === 'string' && Number.isFinite(one.at)),
    }
  })()
  let saving
  const keep = () => { saving ??= setTimeout(() => { saving = undefined; save('trayReacts', all) }, 400) }
  app.on('signout', () => { // the favorites stay, like the settings
    Object.assign(all, { sent: {}, got: {}, last: [], sums: [0, 0], people: {}, log: [] })
    save('trayReacts', all)
  })
  function count(key, who, isMine) {
    const counts = isMine ? all.sent : all.got, person = all.people[who.id] ??= [0, 0]
    if (isMine && !counts[key]) app.count('react.kinds', Object.keys(all.sent).length + 1)
    counts[key] = (counts[key] ?? 0) + 1
    const names = Object.keys(counts)
    if (names.length > 250) delete counts[names.filter(name => name !== key).reduce((least, name) => counts[name] < counts[least] ? name : least)]
    all.sums[isMine ? 0 : 1]++
    person[isMine ? 0 : 1]++
    all.log = [{ key, who: isMine ? app.me : who.id, name: who.name, at: Date.now() }, ...all.log].slice(0, 24)
    if (isMine) {
      all.last = [key, ...all.last.filter(other => other !== key)].slice(0, 24)
      app.count('react.sent', 1)
    }
    keep()
    app.emit('reactions')
  }

  // ---------- what one looks like ----------

  const giphy = (id, size) => `https://media.giphy.com/media/${id}/${size}.webp` // GIPHY's own address, made here from the id alone
  const showsGifs = () => option('trayGiphySee') > 0
  /** The picture of a reaction. Its stickers move on their own only with `moves`. */
  function face(key, moves = false, isGifFine = showsGifs()) {
    const box = make('span', '', `react-face${moves ? ' moves' : ''}`), kind = key[0], value = key.slice(2)
    const gone = name => { box.classList.add('gone'); box.innerHTML = app.ICONS[name] }
    const image = src => {
      const picture = Object.assign(new Image(), { alt: '', draggable: false, src })
      picture.onerror = () => {
        if (kind === 'g' && src.endsWith('.webp')) return void (picture.src = src = src.replace(/webp$/, 'gif'))
        gone(kind === 'g' ? 'gif' : 'photo')
      }
      box.replaceChildren(picture)
    }
    if (kind === 'e' || kind === 'r') box.textContent = value
    else if (kind === 'f') box.textContent = emojiOf(EFFECTS[value][2])
    else if (kind === 's') box.innerHTML = `<svg class="stk" viewBox="0 0 100 100" aria-hidden="true">${STICKERS[value][2]}</svg>`
    else if (kind === 'g') isGifFine ? image(giphy(value, moves ? '200w' : '100w')) : gone('gif')
    else pictures.url(value).then(url => url ? image(url) : gone('photo'))
    if (kind === 'r' || kind === 'f') box.classList.add('double')
    return box
  }

  // ---------- on the screen ----------

  let layer, festival
  const floats = [], spoken = make('p', '', 'reactsays')
  spoken.role = 'status'
  Object.assign(spoken.style, { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' })
  let missed = [] // came while the window was closed
  let isGifOffered = false // once until the app is closed
  function tidy() {
    if (floats.length || festival?.isOn) return
    layer?.remove()
    layer = undefined
  }
  function show(key, who, isMine, isAurora = isMine && app.badges?.isAurora()) {
    if (!isMine && !option('trayReact')) return
    if (document.hidden) return void (missed = [...missed, [key, who, Date.now(), isAurora]].slice(-3))
    const isClosed = key[0] === 'g' && !isMine && !showsGifs(), isCalm = app.calm.matches || isClosed
    if (isClosed && !isGifOffered) {
      isGifOffered = true
      app.toast(`${who.name} sent a GIF. It would come from GIPHY, which then sees the address of your PC.`, 15000, ['Show GIFs', () => { app.setOption('trayGiphySee', 1); show(key, who, isMine, isAurora) }])
    }
    while (floats.length >= (isCalm ? 1 : MOST_FLOATS)) floats[0].end()
    if (!layer) {
      layer = make('div', '', 'reacts')
      layer.ariaHidden = 'true'
      document.body.append(layer)
      festival = newFestival(app, layer)
    }
    const isBar = app.form === 'bar', isEffect = key[0] === 'f' || key[0] === 'r', { clientWidth: width, clientHeight: height } = layer
    if (isEffect && !isCalm && !isBar) {
      festival.start(key.slice(2))
      if (isMine) return void setTimeout(tidy, 6000)
    }
    const wide = isBar ? 42 : Math.round(Math.max(54, Math.min(96, Math.min(width, height) * .26))), { color } = app.avatarOf(isMine ? app.me : who.id), time = isCalm ? 3200 : 4600
    const rise = make('div', '', `rise${isCalm ? ' still' : ''}`), sway = make('div', '', 'sway'), ball = make('div', '', isAurora ? 'ball aurora' : 'ball') // a reward for a medal, see badges.js
    const from = app.shape() === 2 ? .3 : .15, far = Math.random() * .28
    for (const [name, value] of [['--x', `${100 * (isMine ? 1 - from - far : from + far)}%`], ['--wide', `${wide}px`], ['--time', `${time}ms`], ['--up', `${-Math.max(0, Math.min(height - wide, height * (.55 + Math.random() * .2)))}px`], ['--own', color]]) rise.style.setProperty(name, value)
    const small = figure(app.avatarOf(isMine ? app.me : who.id))
    small.classList.add('sender')
    ball.append(face(key, true, isMine || showsGifs()), small) // whoever sends one has asked GIPHY for it already
    if (!isMine && who.id !== app.room?.partner?.id) ball.append(make('span', who.name, 'name'))
    sway.append(ball)
    rise.append(sway)
    layer.append(rise)
    const one = { end() {
      clearTimeout(timer)
      floats.splice(floats.indexOf(one), 1)
      rise.remove()
      tidy()
    } }, timer = setTimeout(() => one.end(), time)
    floats.push(one)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      festival?.end()
      while (floats.length) floats[0].end()
      return
    }
    const now = missed.filter(([, , at]) => Date.now() - at < 600000)
    missed = []
    now.forEach(([key, who, , isAurora], i) => setTimeout(show, 600 + i * 900, key, who, false, isAurora))
  })

  // ---------- sending and hearing ----------

  let sentAt = []
  const gotAt = new Map(), offered = new Map(), wanted = new Map(), sending = new Set()
  /** The ways to someone: `send` returns nothing. */
  const inRoom = () => app.room?.partner && { id: app.room.partner.id, name: app.nameOfPerson(app.room.partner), send: data => app.toRoom('react', data) }
  const asFriend = friend => ({ id: friend.id, name: friend.name, friend, send: data => app.toFriend(friend, 'react', data) })
  const stillThere = to => to.friend ? app.friends.includes(to.friend) && app.isOnline(to.friend) : app.room?.partner?.id === to.id && !app.room.lostAt
  /** Returns whether it went out. */
  function send(key, to) {
    if (!stillThere(to)) return void app.toast(`${to.name} can't be reached right now`)
    sentAt = sentAt.filter(at => performance.now() - at < WINDOW)
    if (sentAt.length >= MOST_SENT) return void app.toast('That was a lot at once. Wait a few seconds.')
    sentAt.push(performance.now())
    if (key[0] === 'p') offered.set(`${to.id} ${key.slice(2)}`, performance.now())
    to.send({ what: key, aurora: app.badges?.isAurora() || undefined })
    count(key, to, true)
    show(key, to, true)
    return true
  }
  /** Sends an own picture in pieces, slowly, because the relays take only so much. */
  async function sendPieces(id, to, only) {
    const name = `${to.id} ${id}`
    if (sending.has(name) || sending.size > 1 || !(performance.now() - offered.get(name) < 120000)) return
    sending.add(name)
    const found = await pictures.get(id), bytes = found && new Uint8Array(found.bytes), of = bytes && Math.ceil(bytes.length / PIECE)
    for (let i = 0; i < of && stillThere(to); i++) {
      if (only && !only.includes(i)) continue
      to.send({ pic: id, i, of, data: btoa(String.fromCharCode(...bytes.subarray(i * PIECE, (i + 1) * PIECE))) })
      await new Promise(done => setTimeout(done, 550))
    }
    sending.delete(name)
  }
  /** A friend's picture that isn't here yet: asks for it, and again for the pieces that got lost. */
  function want(id, who) {
    if (wanted.has(id) || wanted.size >= 3) return
    const one = { who, parts: [], left: 4 }
    wanted.set(id, one)
    const ask = () => {
      if (!one.left-- || wanted.get(id) !== one) return void wanted.delete(id)
      const missing = one.of ? Array.from({ length: one.of }, (_, i) => i).filter(i => !one.parts[i]) : undefined
      who.send({ want: id, only: missing })
      one.timer = setTimeout(ask, 7000)
    }
    one.wait = () => { clearTimeout(one.timer); one.timer = setTimeout(ask, 3500) }
    ask()
  }
  async function take({ pic: id, i, of, data }, who) {
    const one = wanted.get(id), isWhole = value => Number.isInteger(value) && value >= 0
    if (!one || one.who.id !== who.id || !isWhole(i) || !isWhole(of) || of < 1 || of > Math.ceil(MOST_BYTES / PIECE) || i >= of || one.of && one.of !== of) return
    if (typeof data !== 'string' || data.length > PIECE * 1.34 + 4 || !/^[\w+/]+={0,2}$/.test(data)) return
    one.of = of
    try { one.parts[i] = Uint8Array.from(atob(data), letter => letter.charCodeAt()) } catch { return }
    one.wait()
    for (let n = 0; n < of; n++) if (!one.parts[n]) return
    clearTimeout(one.timer)
    wanted.delete(id)
    const bytes = new Uint8Array(one.parts.reduce((sum, part) => sum + part.length, 0))
    one.parts.reduce((at, part) => { bytes.set(part, at); return at + part.length }, 0)
    if (bytes.length > MOST_BYTES || !isSmall(pictureOf(bytes)) || await pictures.nameOf(bytes) !== id) return
    try { await pictures.keep(bytes, false) } catch { return }
    show(`p:${id}`, who, false)
    app.emit('reactions')
  }
  async function hear(data, who) {
    if (!data || typeof data !== 'object') return
    const isPicture = id => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id)
    if (isPicture(data.want)) return sendPieces(data.want, who, Array.isArray(data.only) ? data.only.slice(0, 20) : undefined)
    if (isPicture(data.pic)) return take(data, who)
    const key = data.what, now = performance.now(), times = (gotAt.get(who.id) ?? []).filter(at => now - at < WINDOW), name = reactionName(key)
    if (!name || times.length >= MOST_GOT) return
    gotAt.set(who.id, [...times, now])
    count(key, who, false)
    if (option('trayReact')) spoken.textContent = `${who.name}: ${name}`
    if (key[0] === 'p' && !await pictures.url(key.slice(2))) return option('trayReact') ? want(key.slice(2), who) : undefined
    show(key, who, false, data.aurora === true)
  }
  app.onRoom('react', data => hear(data, inRoom()))
  app.onFriend('react', (friend, data) => hear(data, asFriend(friend)))
  document.body.append(spoken)

  // ---------- the picker ----------

  let picker
  const KINDS = { last: ['Favorites and last used', 'star'], emoji: ['Emoji', 'smile'], stickers: ['Stickers', 'sticker'], effects: ['Effects', 'sparkles'], pictures: ['My pictures', 'photo'], gifs: ['GIFs', 'gif'] }
  const giphyKey = () => localStorage.trayGiphyKey || GIPHY_KEY
  /** Opens the picker beside `anchor`, for whoever is in the room, or for the friend `to`. */
  function open(anchor, to = inRoom()) {
    picker?.remove()
    picker = undefined
    const home = anchor?.ownerDocument ?? document, view = home.defaultView
    if (!to) {
      const online = app.friends.filter(friend => app.isOnline(friend) && app.knows(friend, REACT_SINCE))
      if (!online.length) return app.toast('Reactions go to someone in a room with you, or to a friend who is online')
      if (online.length > 1) return app.openMenu(anchor ?? middle(), online.map(friend => [friend.name, () => open(anchor, asFriend(friend))]))
      to = asFriend(online[0])
    }
    const box = picker = make('div', '', 'reactpick'), top = make('div', '', 'top'), kinds = make('div', '', 'kinds'), shelf = make('div', '', 'shelf'), foot = make('p', '', 'foot'), hint = make('span'), by = make('strong')
    const field = Object.assign(make('input'), { type: 'search', placeholder: 'Search', ariaLabel: 'Search reactions', autocomplete: 'off', maxLength: 50 })
    let kind = Object.hasOwn(KINDS, localStorage.trayReactKind) ? localStorage.trayReactKind : all.last.length || all.liked.length ? 'last' : 'emoji', isMarking = false, searching = 0, soon
    if (kind === 'gifs' && !giphyKey()) kind = 'emoji'
    const mark = button('star', 'Choose favorites', () => {
      isMarking = !isMarking
      mark.ariaPressed = isMarking
      say()
    })
    mark.ariaPressed = false
    const close = button('close', 'Close', () => box.hidePopover())
    top.append(field, mark, close)
    const say = () => {
      hint.textContent = isMarking ? 'A click adds a favorite, or takes it away' : `To ${to.name}. Right click: favorite`
      by.textContent = kind === 'gifs' ? 'Powered by GIPHY' : ''
    }
    function like(key, tile) {
      const was = all.liked.includes(key)
      all.liked = was ? all.liked.filter(other => other !== key) : [key, ...all.liked].slice(0, 40)
      for (const other of shelf.querySelectorAll('.tile')) if (other.dataset.key === key) other.classList.toggle('liked', !was)
      tile.title = tile.ariaLabel = `${reactionName(key)}${was ? '' : ', a favorite'}`
      keep()
    }
    function tileOf(key, label, picture = face(key)) {
      const tile = Object.assign(make('button', '', `tile${all.liked.includes(key) ? ' liked' : ''}`), { type: 'button', title: reactionName(key), ariaLabel: reactionName(key) })
      tile.dataset.key = key
      tile.append(picture)
      if (label) tile.append(make('small', label))
      tile.onclick = () => {
        if (isMarking) return like(key, tile)
        if (send(key, to) && !app.calm.matches) tile.animate([{}, { scale: 1.35 }, {}], 220)
      }
      tile.oncontextmenu = event => { event.preventDefault(); like(key, tile) }
      return tile
    }
    const tiles = (keys, isBig, label) => {
      const grid = make('div', '', `tiles${isBig ? ' big' : ''}`)
      grid.append(...keys.map(key => tileOf(key, label?.(key))))
      return grid
    }
    const part = (title, ...rest) => [make('h4', title), ...rest]
    const emojiKeys = group => EMOJI[group].split(',').map(line => `e:${emojiOf(line.split(' ')[0])}`)
    const rains = () => [...new Set([...all.liked, ...all.last].filter(key => key[0] === 'e').map(key => `r:${key.slice(2)}`).concat(['\u{1F602}', '\u{1F44F}', '\u{1F355}', '\u{1F98B}', '\u{1F338}', '\u2B50'].map(emoji => `r:${emoji}`)))].slice(0, 8)
    async function drawPictures(mine) {
      const own = (await pictures.all()).filter(({ isMine }) => isMine)
      if (mine !== searching) return
      const grid = make('div', '', 'tiles big'), input = Object.assign(make('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true })
      const add = button('plus', 'Add a picture from this PC', () => input.click(), 'tile')
      input.onchange = async () => {
        for (const file of [...input.files].slice(0, 10)) {
          if ((await pictures.all()).filter(({ isMine }) => isMine).length >= 40) return app.toast('There is room for 40 pictures. Take one out first.')
          await app.attempt(() => pictures.add(file))
        }
        if (kind === 'pictures') draw()
      }
      grid.append(add, ...own.map(({ id }) => {
        const holds = make('div', '', 'holds')
        holds.append(tileOf(`p:${id}`), button('close', 'Take this picture out', async () => {
          await pictures.drop(id)
          all.liked = all.liked.filter(key => key !== `p:${id}`)
          keep()
          holds.remove()
        }))
        return holds
      }))
      shelf.replaceChildren(grid, input, make('p', `GIF, PNG or WebP, moving ones up to ${MOST_BYTES / 1000} kB. ${to.name} gets a copy when you send one.${giphyKey() ? '' : ' With a GIPHY key in the settings, you can also search for GIFs.'}`))
    }
    async function drawGifs(mine, query) {
      shelf.replaceChildren(make('p', 'Loading\u2026'))
      try {
        const asked = new URLSearchParams({ api_key: giphyKey(), limit: 24, rating: 'pg', ...query && { q: query } })
        const answer = await fetch(`https://api.giphy.com/v1/gifs/${query ? 'search' : 'trending'}?${asked}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000) })
        if (mine !== searching) return
        if (!answer.ok) throw new Error(answer.status === 401 || answer.status === 403 ? "GIPHY doesn't accept the key in the settings." : answer.status === 429 ? 'That was a lot for GIPHY. Try again in an hour.' : `GIPHY answered with error ${answer.status}.`)
        const ids = ((await answer.json()).data ?? []).map(({ id }) => `g:${id}`).filter(reactionName), grid = make('div', '', 'gifs')
        if (mine !== searching) return
        grid.append(...ids.map(key => {
          const image = Object.assign(new Image(), { alt: '', loading: 'lazy', src: giphy(key.slice(2), '100w') })
          image.onerror = () => { image.onerror = null; image.src = giphy(key.slice(2), '100w').replace(/webp$/, 'gif') }
          return tileOf(key, '', image)
        }))
        shelf.replaceChildren(ids.length ? grid : make('p', 'Nothing found.'))
      } catch (error) {
        if (mine === searching) shelf.replaceChildren(make('p', error instanceof TypeError || error.name === 'TimeoutError' ? "GIPHY can't be reached right now. Everything else here still works." : error.message))
      }
    }
    function draw() {
      const mine = ++searching, query = field.value.trim().toLowerCase()
      for (const other of kinds.children) other.ariaPressed = other.dataset.kind === kind && (!query || kind === 'gifs')
      field.placeholder = kind === 'gifs' ? 'Search GIPHY' : 'Search'
      say()
      shelf.scrollTop = 0
      if (kind === 'gifs') {
        clearTimeout(soon)
        return void (soon = setTimeout(() => drawGifs(mine, query), query ? 500 : 0))
      }
      if (query) {
        const fits = words => query.split(/\s+/).every(part => words.toLowerCase().split(/[\s-]/).some(word => word.startsWith(part)))
        const emoji = [...emojiWords].filter(([, [, words]]) => fits(words)).map(([value]) => `e:${value}`), stickers = Object.keys(STICKERS).filter(name => fits(STICKERS[name].slice(0, 2).join(' '))).map(name => `s:${name}`)
        const effects = Object.keys(EFFECTS).filter(name => fits(EFFECTS[name].slice(0, 2).join(' '))).map(name => `f:${name}`), rain = emoji.slice(0, 4).map(key => `r:${key.slice(2)}`)
        return shelf.replaceChildren(...emoji.length ? part('Emoji', tiles(emoji)) : [], ...stickers.length ? part('Stickers', tiles(stickers, true)) : [], ...effects.length + rain.length ? part('Effects', tiles([...effects, ...rain], true, reactionName)) : [],
          ...emoji.length + stickers.length + effects.length ? [] : [make('p', 'Nothing found. Try a simple English word, like "love" or "cat".')])
      }
      if (kind === 'emoji') shelf.replaceChildren(...Object.keys(EMOJI).flatMap(group => part(group, tiles(emojiKeys(group)))))
      else if (kind === 'stickers') shelf.replaceChildren(tiles(Object.keys(STICKERS).map(name => `s:${name}`), true))
      else if (kind === 'effects') shelf.replaceChildren(...part('Over the whole window', tiles(Object.keys(EFFECTS).map(name => `f:${name}`), true, reactionName)), ...part('Rain of an emoji. Search for others', tiles(rains(), true)))
      else if (kind === 'pictures') drawPictures(mine)
      else {
        const split = keys => [keys.filter(key => key[0] === 'e'), keys.filter(key => key[0] !== 'e')], both = (title, [small, big]) => small.length + big.length ? part(title, ...small.length ? [tiles(small)] : [], ...big.length ? [tiles(big, true)] : []) : []
        shelf.replaceChildren(...both('Favorites', split(all.liked)), ...both('Last used', split(all.last)), ...all.liked.length + all.last.length ? [] : [make('p', 'What you send shows up here. The star at the top chooses favorites.')])
      }
    }
    kinds.append(...Object.entries(KINDS).filter(([name]) => name !== 'gifs' || giphyKey()).map(([name, [label, icon]]) => {
      const tab = button(icon, label, () => {
        if (name !== 'gifs' && kind !== 'gifs') field.value = ''
        localStorage.trayReactKind = kind = name
        draw()
      })
      tab.dataset.kind = name
      return tab
    }))
    field.oninput = draw
    field.onkeydown = event => {
      if (event.key === 'ArrowDown' || event.key === 'Enter') { event.preventDefault(); shelf.querySelector('.tile')?.focus() }
    }
    shelf.onkeydown = event => {
      const every = [...shelf.querySelectorAll('.tile')], at = every.indexOf(home.activeElement)
      if (at < 0 || !event.key.startsWith('Arrow')) return
      event.preventDefault()
      const here = every[at].getBoundingClientRect(), sideways = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (sideways) return every[at + sideways]?.focus()
      const down = event.key === 'ArrowDown' ? 1 : -1, near = every.map(tile => [tile, tile.getBoundingClientRect()]).filter(([, box]) => (box.y - here.y) * down > 4)
      const [next] = near.sort(([, a], [, b]) => Math.abs(a.y - here.y) - Math.abs(b.y - here.y) || Math.abs(a.x - here.x) - Math.abs(b.x - here.x))
      if (next) next[0].focus()
      else if (down < 0) field.focus()
    }
    foot.append(hint, by)
    box.append(top, kinds, shelf, foot)
    Object.assign(box, { popover: 'auto', role: 'dialog', ariaLabel: `Send a reaction to ${to.name}` })
    box.addEventListener('pointerdown', event => event.stopPropagation()) // it would move the window
    box.addEventListener('toggle', event => {
      if (event.newState === 'open') return
      box.remove()
      if (picker === box) picker = undefined
    })
    home.body.append(box)
    draw()
    box.showPopover()
    const at = anchor?.checkVisibility?.() && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : middle().getBoundingClientRect(), { offsetWidth, offsetHeight } = box
    if (view === window && app.form === 'bar') {
      box.style.height = '288px'
      placeIn(box, at)
    } else {
      const isRound = app.shape() === 2 && view === window, below = at.bottom + 6 + offsetHeight < view.innerHeight - 8
      box.style.left = `${isRound ? (view.innerWidth - offsetWidth) / 2 : Math.max(8, Math.min(view.innerWidth - 8 - offsetWidth, at.right - offsetWidth))}px`
      box.style.top = `${isRound ? (view.innerHeight - offsetHeight) / 2 : Math.max(8, below ? at.bottom + 6 : Math.min(view.innerHeight - 8 - offsetHeight, at.top - 6 - offsetHeight))}px`
    }
    field.focus({ focusVisible: false })
  }
  const middle = () => ({ getBoundingClientRect: () => new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0) })

  // ---------- the numbers on the Social page ----------

  const tally = id => ({ sent: all.people[id]?.[0] ?? 0, got: all.people[id]?.[1] ?? 0 })
  function numbers() {
    const both = {}, sums = make('div', '', 'reactsums'), log = make('div', '', 'reactlog')
    for (const counts of [all.sent, all.got]) for (const [key, times] of Object.entries(counts)) both[key] = (both[key] ?? 0) + times
    const best = Object.entries(both).sort(([, a], [, b]) => b - a).slice(0, 5)
    if (!best.length) return []
    const sum = (value, label) => {
      const box = make('div')
      box.append(make('b', value.toLocaleString('en')), make('small', label))
      return box
    }
    const most = make('div', '', 'most')
    most.append(...best.map(([key, times]) => {
      const one = make('span')
      one.title = `${reactionName(key)}: ${times} ${times === 1 ? 'time' : 'times'}`
      one.append(face(key), make('small', times))
      return one
    }))
    sums.append(sum(all.sums[0], 'sent'), sum(all.sums[1], 'received'), most)
    const ago = at => { const minutes = Math.round((Date.now() - at) / 60000); return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.round(minutes / 60)} h ago` : new Date(at).toLocaleDateString('en', { month: 'short', day: 'numeric' }) }
    log.append(...all.log.slice(0, 12).map(({ key, who, name, at }) => {
      const one = make('span'), isMine = who === app.me
      one.title = `${reactionName(key)}, ${isMine ? `you to ${name}` : `from ${name}`}, ${ago(at)}`
      one.append(face(key), figure(app.avatarOf(who, name), isMine ? 'You' : name))
      return one
    }))
    return [make('h3', 'Reactions'), sums, log]
  }
  return { open, send, numbers, tally, hear, show, asFriend, inRoom, pictures, all, get festival() { return festival }, get floats() { return floats.length }, get picker() { return picker } }
}

// ---------- what two people share, and what is gone ----------

function newSocial(app) {
  const { $, make, option, textButton } = app
  const reactions = newReactions(app)

  // ---------- the figures ----------

  const myColor = () => safeColor(localStorage.trayFigure) ?? colorFor(app.me)
  /** How someone looks: { color, letter, name, picture? }. `name` helps for someone who isn't known any more. */
  app.avatarOf = (id, name) => {
    const friend = app.friends.find(friend => friend.id === id), partner = app.room?.partner?.id === id ? app.room.partner : undefined, isMe = id === app.me
    const known = isMe ? app.accountName || 'Guest' : friend?.name ?? partner?.name ?? name ?? '?'
    return { color: isMe ? myColor() : partner?.color ?? friend?.color ?? colorFor(id), letter: [...known][0].toUpperCase(), name: known, picture: isMe ? app.myFace().picture : friend?.face?.picture }
  }
  const refresh = () => {
    for (const old of $('list').querySelectorAll('.figure[data-of]')) {
      const fresh = app.figureOf(old.dataset.of, old.querySelector('title')?.textContent)
      old.replaceWith(fresh)
    }
    app.emit('figure')
  }
  app.figureOf = (id, title) => {
    const shape = figure(app.avatarOf(id), title)
    shape.dataset.of = id
    return shape
  }
  let telling
  function setColor(color) {
    localStorage.trayFigure = color
    refresh()
    clearTimeout(telling)
    telling = setTimeout(() => { // not for each step in a color field
      app.toRoom('color', myColor())
      app.tellFriends()
    }, 600)
  }
  app.onRoom('color', color => {
    if (!safeColor(color) || !app.room?.partner) return
    app.room.partner.color = safeColor(color)
    refresh()
    app.emit('together')
  })
  /** The colors to choose from, with the figure before them. */
  function colors() {
    const row = make('div', '', 'swatches'), own = app.colorField('Another color', color => { setColor(color); draw() })
    const draw = () => {
      const now = myColor()
      row.firstChild.replaceWith(figure(app.avatarOf(app.me), 'You'))
      for (const swatch of row.querySelectorAll('button[data-color]')) swatch.ariaPressed = swatch.dataset.color === now
      own.value = now
    }
    row.append(make('i'), ...FIGURE_COLORS.map((color, i) => {
      const swatch = Object.assign(make('button'), { type: 'button', ariaLabel: `Color ${i + 1}`, title: ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink'][i], onclick: () => { setColor(color); draw() } })
      swatch.ariaLabel = swatch.title
      swatch.dataset.color = color
      swatch.style.setProperty('--own', color)
      return swatch
    }), own)
    draw()
    return row
  }

  // ---------- music, ambient sounds and games ----------

  const partnerName = () => app.room?.partner ? app.nameOfPerson(app.room.partner) : ''
  const boxes = new Map()
  /** The three buttons for what both share. `place` is the page it is on: each has its own, which stays and is kept right. */
  function ties(place) {
    if (!boxes.has(place)) {
      const box = make('div', '', 'ties')
      box.role = 'group'
      box.ariaLabel = 'What you share'
      box.append(...[['note', 'Music, radio', () => toggleMusic()], ['leaf', 'Ambient', () => app.ambient?.share(!app.ambient.isShared())], ['games', 'Game', () => app.games?.running() ? app.games.running().open() : app.openPage('Games')]].map(([icon, label, action]) => {
        const button = Object.assign(make('button'), { type: 'button', innerHTML: app.ICONS[icon] ?? app.ICONS.grid, onclick: action })
        button.append(make('b', label), make('small'))
        return button
      }))
      boxes.set(place, box)
    }
    drawTies()
    return boxes.get(place)
  }
  function drawTies() {
    const { room } = app
    if (!room?.partner) return
    const name = partnerName(), isLost = Boolean(room.lostAt), both = room.music && room.partner.music
    const music = isLost ? ['Reconnecting', 'Each goes on alone until you are connected again.'] : both ? ['Together', `You and ${name} hear the same music or station. Click to hear your own, each with a queue of their own.`]
      : room.music ? [`${name}: own`, `${name} listens to their own music for now. You hear the same again as soon as they switch it on.`] : ['Your own', `You hear your own music${room.partner.music ? '' : `, and ${name} too`}. Click to hear the same as ${name}${room.host ? '' : ". Your queue waits until you switch it off"}.`]
    const isShared = Boolean(app.ambient?.isShared()), match = app.games?.running()
    const sounds = isShared ? ['Together', `You both hear the same ambient sounds, and either of you can change them. Click to have your own.`] : ['Your own', `Each has their own ambient sounds. Click to hear the same as ${name}.`]
    const game = match ? [match.label, match.isMine ? 'It is your turn. Click to go to the match.' : 'A match is going on. Click to go there.'] : ['No match', `Click to choose a game to play with ${name}.`]
    for (const box of boxes.values()) [[music, both && !isLost, room.music && !both], [sounds, isShared], [game, Boolean(match)]].forEach(([[state, title], isOn, isWaiting], i) => {
      const button = box.children[i], label = button.querySelector('b').textContent
      button.classList.toggle('on', Boolean(isOn))
      button.classList.toggle('wait', Boolean(isWaiting))
      button.querySelector('small').textContent = state
      button.title = title
      button.ariaLabel = `${label}: ${state}. ${title}`
      if (i < 2) button.ariaPressed = i ? isShared : Boolean(room.music)
      button.querySelector('i')?.remove()
      if (i === 2 && match?.isMine) button.append(make('i'))
    })
  }
  function toggleMusic() {
    if (!app.room?.partner) return app.toast('This is for a room with someone')
    app.setMusic(!app.room.music)
  }

  /** A card that leads back to the last room, or says that the other person is gone for the moment. Nothing if neither is so. */
  function offer() {
    const { room } = app, saved = !room && app.savedRoom(), card = make('div', '', 'offer'), names = make('div'), buttons = make('div')
    if (room?.partner && room.lostAt) {
      names.append(make('b', `Reconnecting with ${partnerName()}`), make('small', 'The music goes on here meanwhile.'))
      buttons.append(Object.assign(textButton('Go on alone', () => app.leaveRoom({ isAlone: true })), { title: 'Leave the room, and keep the queue' }))
    } else if (saved) {
      const no = Object.assign(make('button'), { type: 'button', title: "Don't ask again", ariaLabel: "Don't go back to this room", innerHTML: app.ICONS.close, onclick: app.forgetRoom })
      names.append(make('b', `You were in a room with ${saved.partner.name}`), make('small', saved.host ? 'Go back with the same queue' : 'Their music waits for you'))
      buttons.append(textButton('Go back', () => app.goBack()), no)
    } else return
    card.append(app.figureOf(room?.partner.id ?? saved.partner.id, partnerName() || saved.partner?.name), names, buttons)
    if (saved) card.firstChild.replaceWith(figure(app.avatarOf(saved.partner.id, saved.partner.name)))
    return card
  }

  // ---------- the button in the player ----------

  const quick = Object.assign(make('button', '', 'soft'), { type: 'button', id: 'react', title: 'Send a reaction', ariaLabel: 'Send a reaction', innerHTML: app.ICONS.smile, onclick: () => reactions.open(quick) })
  $('compact').before(quick)
  function drawQuick() {
    document.documentElement.classList.toggle('meets', Boolean(app.room?.partner))
    quick.classList.toggle('may', option('trayReactButton') === 1)
    document.documentElement.classList.toggle('figure-right', option('trayFigurePlace') === 1)
  }

  // ---------- the quiet line ----------

  const line = Object.assign(make('button'), { type: 'button', id: 'netline', hidden: true })
  line.setAttribute('role', 'status')
  document.body.append(line)
  let isStalled = false, downAt, downSoon, told
  function problem() {
    const { room } = app
    if (network.isOff) return ['No internet. Your files, sounds and games go on.']
    if (room?.partner && room.lostAt) return [`Reconnecting with ${partnerName()}\u2026`, () => app.profile('Friends', 'My friends')]
    const isDown = Boolean(room?.wasOnline && !room.isOnline())
    if (!isDown) downAt = undefined
    else if (!downAt) {
      downAt = app.steady()
      clearTimeout(downSoon)
      downSoon = setTimeout(drawLine, 8100)
    } else if (app.steady() - downAt > 8000) return ['The way to your room is gone. Trying again\u2026', () => app.profile('Friends', 'My friends')]
    if (isStalled) return ["The station doesn't answer. Trying again\u2026"]
  }
  function drawLine() {
    const [words, action] = problem() ?? []
    line.hidden = !words
    if (!words) return void (told = undefined)
    if (line.textContent !== words) line.textContent = line.title = words
    line.classList.toggle('leads', Boolean(action))
    line.tabIndex = action ? 0 : -1
    line.onclick = action ?? null
    if (app.form === 'bar' && told !== words) app.toast(words) // no room for a line there
    told = words
  }
  /** Something needs the internet that isn't there. Returns whether the line already says so: then it only moves a little. */
  function saysNoNet() {
    if (!network.isOff || app.form === 'bar') return false
    drawLine()
    if (!app.calm.matches) line.animate([{}, { scale: 1.08 }, {}], 260)
    return true
  }
  network.onChange = isOn => {
    drawLine()
    app.emit('net', isOn)
  }
  addEventListener('offline', () => network.check())
  addEventListener('online', async () => { if (await network.check()) app.emit('net', true) })

  let watching
  /** Looks after what loads for long: whether there is a network at all, and whether a station still answers. */
  function watch() {
    clearTimeout(watching)
    const track = app.current(), isLoading = track && !app.ad && (app.state === 3 || app.state === -1), isRadio = track?.id.startsWith('radio:')
    if (isStalled && !isLoading) {
      isStalled = false
      drawLine()
    }
    if (!isLoading || !isRadio && /:/.test(track.id)) return // a file of this PC needs no network
    watching = setTimeout(async () => {
      const isOn = await network.check()
      if (app.current() !== track || app.state !== 3 && app.state !== -1) return
      if (isRadio) {
        isStalled = true
        drawLine()
      } else if (!isOn) app.hang()
      watch()
    }, isStalled ? 30000 : 12000)
  }
  app.on('state', watch)
  app.on('song', watch)

  // ---------- what friends see ----------

  /** What to tell them beside the song: the ambient sounds, and the game on the screen or in the room. */
  function life() {
    const match = app.games?.running(), own = app.page === 'Games' ? app.games?.match() : undefined
    return { ambient: String(app.ambient?.now() ?? '').slice(0, 60), game: String(match?.label ?? (own && !own.result ? MORE.games[own.game]?.label : '') ?? '').slice(0, 30) }
  }
  let lifeSoon, lifeAt = -Infinity
  /** At most every 15 seconds, and the last change always goes out. */
  function lifeChanged() {
    if (!app.friends.length || lifeSoon) return
    lifeSoon = setTimeout(() => {
      lifeSoon = undefined
      lifeAt = performance.now()
      app.songChanged()
    }, Math.max(1500, lifeAt + 15000 - performance.now()))
  }

  for (const event of ['together', 'room', 'ambient', 'games', 'figure']) app.on(event, drawTies)
  for (const event of ['together', 'room', 'layout']) app.on(event, drawLine)
  for (const event of ['room', 'options']) app.on(event, drawQuick)
  for (const event of ['ambient', 'games', 'page']) app.on(event, lifeChanged)
  drawQuick()

  return {
    ties, offer, colors, toggleMusic, reactions, life, saysNoNet, myColor,
    react: (anchor = quick, friend) => reactions.open(anchor, friend && reactions.asFriend(friend)),
    numbers: reactions.numbers, tally: reactions.tally,
    /** The station broke off, and the app tries it again. */
    stalls() { isStalled = true; drawLine(); watch() },
  }
}
MORE.parts.push(app => { app.social = newSocial(app) })

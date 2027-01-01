// The shapes of the window beside the full and the compact player: the bar, the whole screen, and a second window. panel.js
// has the switch between them (setForm), main.rs puts the windows in their places.
Object.assign(MORE.icons, {
  window: 'M7 3h10v18H7zM10 7h4v4h-4zM10 15h4',
  bar: 'M3 9h18v6H3zM6 12h.01M10 12h8',
  standing: 'M9 3h6v18H9zM12 6h.01M12 10v8',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  smaller: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  beside: 'M3 5h7v14H3zM13 3h8v18h-8zM16 7h2M16 11h2',
  turn: 'M5 8h9a5 5 0 0 1 5 5v6M8 5L5 8l3 3M16 16l3 3 3-3',
})
Object.assign(MORE.settings['Compact player'] ??= {}, {
  trayEffectStays: ['Keep the background effect visible', 0],
  trayStill: ['CD and vinyl stand still', 0],
})
MORE.settings.Bar = {
  trayBarStands: ['Direction', 0, ['Lying', 'Standing']],
  trayBarZoom: ['Size (%)', 100, 75, 200],
  trayBarRubber: ['Soft edges', 1],
}
Object.assign(MORE.hints, {
  trayLayout: 'Or hold the button for the compact player, at the top of the window',
  trayEffectStays: 'While the text and the buttons fade. The cover lets it through',
  trayStill: 'They show the cover, and nothing turns',
  Bar: 'The small player to put anywhere on the screen. Hold the button for the compact player to see all layouts.',
  trayBarStands: 'Its button with the arrow turns it too',
  trayBarRubber: 'The edges give way while you pull it, and it sticks to the top and bottom of the screen with a bounce',
})
Object.assign(MORE.needs, {
  trayEffectStays: () => Number(localStorage.trayScene ?? 0) > 0 && Number(localStorage.trayFade ?? 60) > 0,
  trayStill: () => Number(localStorage.trayCompactShape ?? 0) > 2,
  trayBarRubber: () => localStorage.trayCalm !== '1',
})
const LAYOUTS = {
  window: { label: 'Window', icon: 'window', keys: 'Ctrl+Digit1' },
  compact: { label: 'Compact player', icon: 'compact', keys: 'Ctrl+Digit2' },
  bar: { label: 'Bar', icon: 'bar', keys: 'Ctrl+Digit3' },
  full: { label: 'Full screen', icon: 'full', keys: 'F11' },
  side: { label: 'Side window', icon: 'beside', keys: 'Ctrl+Digit4' },
}
/** The demo in the landing page leaves some out, because that has no room for them. */
const hasLayout = name => !window.layoutsLeftOut?.includes(name)
for (const [name, { label, keys }] of Object.entries(LAYOUTS)) {
  MORE.actions[`layout.${name}`] = { label, group: 'Layouts', keys, run: app => hasLayout(name) && switchLayout(app, name) }
}
/** Goes to a layout, or back from one that is on and covers or adds something. */
function switchLayout(app, name) {
  if (name === 'full' && app.form === 'full') app.$('compact').click()
  else if (name === 'side' && isBeside('library')) closeBeside('library')
  else app.setLayout(name)
}
const isLayoutOn = name => name === layoutApp.form || name === 'side' && isBeside('library')
MORE.fields.trayLayout = app => {
  const box = app.make('div', '', 'layoutrow'), names = Object.keys(LAYOUTS).filter(hasLayout)
  box.append(...names.map(name => {
    const { label, icon } = LAYOUTS[name], button = app.textButton('', () => switchLayout(app, name))
    Object.assign(button, { innerHTML: app.ICONS[icon], title: label, ariaLabel: label })
    button.dataset.layout = name
    button.append(app.make('span', label.replace(' player', '')))
    return button
  }))
  box.role = 'group'
  box.redraw = () => { for (const [i, button] of [...box.children].entries()) button.ariaPressed = isLayoutOn(names[i]) }
  box.redraw()
  return box
}
/** The round menu with all layouts. */
function openLayouts(anchor) {
  const app = layoutApp, now = app.form
  const entries = Object.entries(LAYOUTS).filter(([name]) => hasLayout(name)).map(([name, { label, icon }]) => ({
    label: name === 'side' && isBeside('library') ? 'Close the side window' : label.replace(' player', ''), icon, isNow: isLayoutOn(name), action: () => switchLayout(app, name),
  }))
  if (now === 'bar') entries.push({ label: app.option('trayBarStands') ? 'Lay it down' : 'Stand it up', icon: 'turn', action: turnBar }, { label: 'Close to tray', icon: 'close', action: () => app.$('close').click() })
  return openBubbles(app, anchor, entries, { title: 'Layout' })
}

MORE.styles.push(`
  .option:has(> .layoutrow) { flex-wrap: wrap; gap: 0 } .layoutrow { display: flex; gap: 5px; width: 100%; max-width: 480px; padding: 4px 0 12px } .group .layoutrow button { flex: 1; min-width: 0; display: grid; align-content: center; justify-items: center; gap: 3px; height: 54px; padding: 0 1px; border-radius: 12px; font-size: 11px; line-height: 1.1; text-align: center } .layoutrow svg { width: 20px; height: 20px } .group .layoutrow [aria-pressed=true] { box-shadow: inset 0 0 0 2px var(--accent) } .chess .group .layoutrow button { border-radius: 5px } .chess .layoutrow button::before { display: none }
  /* The player and the lists at the same time. */
  .apart #swap { display: none } .apart #above, :root.aside #above { display: flex; align-items: center; gap: 8px; min-height: 36px; margin: 6px 10px 2px } #place { flex: 1; font-size: 22px; font-weight: 600 } .chess #place { font-family: "Sitka Heading", Georgia, serif }
  .apart #title:empty::before { content: "Nothing playing yet"; opacity: .7 } .apart #art:not([src]) { visibility: hidden }
  :root.aside body { border: 0; border-radius: 0; padding-top: 6px } :root.aside { --round: 0px }
  /* Where there is room for it, the pages are in a rail with their names. */
  #browse.railed, .aside body > #browse.railed { display: grid; grid-template: repeat(5, auto) minmax(0, 1fr) / 176px minmax(0, 1fr); column-gap: 14px; align-content: stretch } .railed > * { grid-column: 2 } .railed > #list { grid-row: 6 } .railed > #go { grid-area: 1 / 1 / -1 / 2; flex-direction: column; justify-content: start; gap: 3px; margin: 8px 0 12px; overflow-y: auto; scrollbar-width: none }
  .railed > #go button { flex: none; width: 100%; max-width: none; height: 40px; padding: 0 12px; grid-template-columns: 22px minmax(0, 1fr); gap: 11px; place-items: center start; border-radius: 12px; font-weight: 500 } .railed > #go .news { padding-right: 24px } .railed > #go .news::after { top: 16px; right: 10px } .railed > #go button::before { order: 1; content: attr(data-name); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13.500px } .chess .railed > #go button { border-radius: 5px }
  .railed > #find { max-width: 720px } .railed > nav { justify-content: start } .railed #list > .group { max-width: 760px } .railed #list > .note { max-width: 760px }
  .railed .starts, .railed .stars { max-width: 760px } .railed .two { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)) }
  .railed .grid:has(> :is(.item, .row)) { grid-template-columns: repeat(auto-fill, 150px); justify-content: space-between; gap: 6px } .railed .grid > :is(.item, .row), .railed .grid > .item > .row { width: 150px; height: 200px; contain-intrinsic-height: 200px } .railed .grid:has(.tally) > .item, .railed .grid:has(.tally) > .item > .row { height: 234px }
  /* The whole screen. */
  :root.isfull { --round: 0px } .isfull body { display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) minmax(380px, 36%); border: 0 } .isfull main { animation: none }
  .isfull header { grid-area: 1 / 2; padding: 22px 30px 8px; cursor: default } .isfull :is(#pin, #shape) { display: none !important } .isfull body > #browse { display: flex; grid-area: 1 / 1 / 3 / 2; padding: 18px 8px 0 20px } .isfull body > #browse.railed { display: grid } .isfull body > #player { display: flex; grid-area: 2 / 2; padding: 0 44px 34px } .isfull #player > :is(.names, .controls) { max-width: 560px } .isfull h2 { font-size: 28px } .isfull .artist { font-size: 17px } .isfull #disc { zoom: var(--disc, 1) }
  /* Both of these are drawn small and then enlarged, so that they cost what they cost in the window. */
  .isfull :is(#scene, #visual) { position: fixed; inset: 0 auto auto 0; width: calc(100vw / var(--big, 1)); height: calc(100vh / var(--big, 1)); border-radius: 0; transform: scale(var(--big, 1)); transform-origin: 0 0 } .isfull #visual { z-index: -1; zoom: calc(1 / var(--disc, 1)); transition: none }
  .isfull #cover { scale: none !important; z-index: auto !important } .isfull #cover > :is(#pictures, #match) { z-index: 1 } .isfull.ad #cover iframe { z-index: 2 } .chess.isfull:not(.ad) #disc.match #visual:not([hidden]) ~ #match { display: block !important } .isfull #disc:has(#words:not([hidden])) #cover { opacity: 1 !important } .isfull #cover:has(#visual:not([hidden])) ~ #words, .isfull #disc:has(#visual:not([hidden])) #words { border-radius: 16px; background: color-mix(in srgb, var(--bg) 60%, transparent) } .isfull #disc #words:not([hidden]) ~ #cover img, .isfull #disc:has(#words:not([hidden])) #cover img { visibility: hidden !important } .isfull #cover:has(#visual:not([hidden])) img { visibility: visible } .isfull body:has(#visual:not([hidden])) > #browse { background: color-mix(in srgb, var(--bg) 84%, transparent) } .isfull body:has(#visual:not([hidden])) #player > :not(#disc) { filter: drop-shadow(0 0 3px var(--bg)) drop-shadow(0 0 9px var(--bg)) }
  /* A dark picture behind the player in the light theme, or the other way round: what stands on it takes the colors of the other theme. */
  .isfull body:has(#visual:not([hidden])) :is(header, #player > :not(#disc)) { color: var(--ink) } .isfull.overdark body:has(#visual:not([hidden])) :is(header, #player > :not(#disc)) { color-scheme: dark } .isfull.overlight body:has(#visual:not([hidden])) :is(header, #player > :not(#disc)) { color-scheme: light }
  @media (max-aspect-ratio: 1) { /* a screen on its side */
    .isfull body { grid-template: auto 45% minmax(0, 1fr) / minmax(0, 1fr) } .isfull header { grid-area: 1 / 1 } .isfull body > #player { grid-area: 2 / 1; padding: 0 30px 14px } .isfull body > #browse { grid-area: 3 / 1; padding: 0 18px } .isfull body:has(#visual:not([hidden])) > #browse { border-top: 1px solid var(--line) }
  }
  /* The compact player, whose cover lets the effect behind it through while the buttons are faded. */
  .effect-stays.compact:not(.ad, .disc, .isbar) body:not(:hover, :has(:focus-visible)) #cover { --seen: calc(var(--fade) * .25) }
  /* The bar. Its window is larger, see main.rs, and the body is what can be seen of it. */
  :is(.isfull, .aside) #toast { left: 0; right: 0; width: fit-content; max-width: min(520px, calc(100% - 32px)); margin-inline: auto }
  #turn, #rubber { display: none } :root.isbar { --round: 20px; --long: 420px; --high: 56px } :root.isbar.stands { --long: 56px; --high: 420px }
  .isbar body, .isbar body.playing { position: absolute; left: calc(50% - var(--long) / 2); top: calc(50% - var(--high) / 2); width: var(--long); height: var(--high); display: flex; flex-direction: row; align-items: center; gap: 1px; padding: 0 9px 9px 7px; border: 0; background: none; overflow: visible }
  .isbar #rubber { display: block; z-index: -1; background: var(--window, var(--bg)); background-color: var(--bg) } .isbar :is(#rubber, #scene) { position: absolute; inset: -12px; width: calc(100% + 24px); height: calc(100% + 24px); border-radius: 0 } #rubber svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none } #rubber path { stroke: var(--line); stroke-width: 2.400 }
  .isbar :is(header, #disc), .isbar body.playing #player { display: contents } .isbar :is(h1, #close, #shape, #pin, #grid, #swap, #shuffle, #dislike, #record, #like, #repeat, #queue, #times, #wave, #match) { display: none !important }
  .isbar :is(header, .names, .controls > *, #ring, #cover) { filter: none !important } .isbar :is(header, .controls) button { flex: none; min-width: 0; width: 32px; height: 34px !important; padding: 0; opacity: .85 } .isbar :is(header, .controls) button:hover { opacity: 1 } .isbar :is(header, .controls) button svg { width: 19px; height: 19px }
  .isbar .names { order: 1; flex: 1; width: auto; min-width: 0; margin: 0 4px 0 50px; text-align: left } .isbar h2, .chess.isbar h2 { font-size: 13.500px; line-height: 19px } .isbar #artist { display: block; margin: 0 0 0 -5px; max-width: 100%; height: 16px; padding: 0 5px; font-size: 11.500px; line-height: 16px }
  .isbar #previous { order: 2 } .isbar #play { order: 3; width: 38px; height: 38px !important; margin: 0 2px; opacity: 1 } .isbar #play svg { width: 20px; height: 20px } .isbar #next { order: 4 } .isbar #volume { order: 5; margin-left: 3px } .isbar #compact { order: 6 } .isbar #turn { display: grid; order: 7; width: 24px; opacity: .6 } .isbar #turn svg { width: 15px; height: 15px }
  .isbar #cover, .isbar #cover:has(#visual:not([hidden])) { inset: 7px auto auto 7px; width: 42px; height: 42px; z-index: auto; border-radius: 13px; opacity: 1 !important; box-shadow: 0 0 0 1px var(--line) }
  .isbar #ring { position: absolute; inset: auto auto -3px 56px; width: 342px; height: 20px; background: none !important; box-shadow: none !important; transform: none } .isbar #ring :is(.track, .played) { stroke-width: 3 !important; transform: none !important; stroke-linecap: round !important; opacity: 1 !important } .isbar #ring .played { stroke: var(--accent) !important } .isbar #ring .track { display: block !important } .isbar #ring .hit { stroke-width: 15 !important; transform: none !important } .isbar:not(.radio) #ring circle { display: block !important; r: 5px } .isbar #ring .piece { display: none !important }
  .isbar.stands body, .isbar.stands body.playing { flex-direction: column; padding: 7px 9px 9px 0 } .stands .names { writing-mode: vertical-rl; margin: 50px 0 4px 0; width: 36px; min-height: 0 } .stands #artist { margin: -5px 0 0 0; padding: 5px 0; width: 16px; height: auto; max-width: none; max-height: 100% } .stands :is(h2, .artist) { max-height: 100% } .stands #play { margin: 2px 0 } .stands #volume { margin: 3px 0 0 } .stands #turn { height: 24px !important }
  .stands #cover, .stands #cover:has(#visual:not([hidden])) { inset: 7px auto auto 7px } .stands #ring { inset: 56px -3px auto auto; width: 20px; height: 342px }
  /* What opens, opens on the side of the bar that has more of the screen. */
  .isbar :is(#toast, #tip, #at) { position: fixed } .isbar :is(#menu, #sound) { max-height: 300px } .isbar #toast { inset: auto auto calc(50% + 36px) calc(50% - 170px); width: 340px } .isbar[data-room=down] #toast { inset: calc(50% + 36px) auto auto calc(50% - 170px) }
  .stands[data-room=left] #toast { inset: 90px calc(50% + 36px) auto auto; width: 260px } .stands[data-room=right] #toast { inset: 90px auto auto calc(50% + 36px); width: 260px }
  .isbar #ask { max-height: 300px; overflow-y: auto } .isbar[data-room=up] #ask { margin: auto auto calc(50vh + 36px) } .isbar[data-room=down] #ask { margin: calc(50vh + 36px) auto auto } .isbar[data-room=left] #ask { margin: auto calc(50vw + 36px) auto auto } .isbar[data-room=right] #ask { margin: auto auto auto calc(50vw + 36px) } .isbar #ask::backdrop { background: none }
  .isbar.ad #disc #cover { inset: auto auto calc(100% + 8px) 32px; width: 356px; height: 200px; border-radius: 12px; z-index: 1 } .isbar.ad[data-room=down] #disc #cover { inset: calc(100% + 8px) auto auto 32px } .stands.ad[data-room=left] #disc #cover { inset: 60px calc(100% + 8px) auto auto; width: 300px } .stands.ad[data-room=right] #disc #cover { inset: 60px auto auto calc(100% + 8px); width: 300px }
`)

let layoutApp // `app`, once it has started
MORE.parts.push(app => {
  layoutApp = app
  const { $ } = app, root = document.documentElement, looks = root.classList
  onHold($('compact'), () => openLayouts($('compact')))
  const turn = Object.assign(app.make('button', '', 'soft'), { type: 'button', id: 'turn', title: 'Turn the bar', ariaLabel: 'Turn the bar', innerHTML: app.ICONS.turn, onclick: turnBar })
  $('compact').after(turn)

  // ---------- the whole screen ----------

  /** How much the cover and the moving pictures are enlarged there. */
  function measure() {
    if (app.form !== 'full') return
    const isOnSide = innerWidth < innerHeight, width = isOnSide ? innerWidth - 60 : Math.max(380, innerWidth * .36) - 88, height = isOnSide ? innerHeight * .45 - 270 : innerHeight - 400
    root.style.setProperty('--disc', Math.max(.6, Math.min(2.2, Math.min(width, height) / 304)).toFixed(3))
    root.style.setProperty('--big', Math.max(1, Math.sqrt(innerWidth * innerHeight / 27e4)).toFixed(3))
  }
  const rail = new ResizeObserver(measureRail)
  addEventListener('resize', () => { measure(); drawCuts() })

  // ---------- the bar ----------

  let wasBar = false, barLook = '', ends
  const seen = new MutationObserver(() => drawCuts())
  function drawBar() {
    const isBar = looks.contains('isbar'), now = isBar ? `${app.option('trayBarStands')} ${app.option('trayBarZoom')}` : ''
    if (isBar !== wasBar) {
      wasBar = isBar
      if (isBar) {
        if (!document.getElementById('rubber')) document.body.prepend(Object.assign(app.make('div'), { id: 'rubber', innerHTML: '<svg><path/></svg>' }))
        ends = new AbortController()
        const { signal } = ends
        for (const event of ['beforetoggle', 'toggle']) document.addEventListener(event, ({ newState }) => newState === 'open' ? drawCuts() : setTimeout(drawCuts, 260), { capture: true, signal })
        for (const id of ['toast', 'tip', 'at']) seen.observe($(id), { attributes: true, attributeFilter: ['hidden'] })
        document.body.addEventListener('wheel', event => {
          if (!event.deltaY || event.target.closest(':popover-open, dialog')) return
          app.setVolume(app.volume - Math.sign(event.deltaY) * app.option('trayStep'))
        }, { passive: true, signal })
        // The cover and the edges move the bar, and lie outside of what has this menu otherwise.
        document.body.addEventListener('contextmenu', event => { if (!event.target.closest('#player, :popover-open, dialog')) $('player').oncontextmenu(event) }, { signal })
      } else {
        ends.abort()
        seen.disconnect()
        for (const id of ['rubber', 'scene']) document.getElementById(id).style.clipPath = ''
        delete root.dataset.room
      }
    } else if (isBar && barLook !== now) placeBar(barLook, now) // by its button, or by the settings in the side window
    barLook = now
    if (isBar) {
      shapeBar()
      drawCuts()
    }
  }
  const draw = () => {
    looks.toggle('effect-stays', app.option('trayEffectStays') === 1)
    drawBar()
    measure()
  }
  app.on('options', draw)
  app.on('layout', () => {
    // They stand beside something that is elsewhere now. The others have to put away more than themselves, and do it on their own.
    for (const open of document.querySelectorAll(':popover-open')) if (open.popover !== 'manual') open.hidePopover()
    const isApart = looks.contains('apart')
    rail.disconnect()
    if (isApart && !isBeside('library')) rail.observe($('browse'))
    if (!isApart) $('browse').classList.remove('railed')
    draw()
    $('list').querySelector('.layoutrow')?.redraw()
    app.count(`layout.${app.layout}`)
  })
  draw()
})
/** The pages get a rail when the lists are wide enough for one. */
function measureRail() {
  const browse = layoutApp.$('browse')
  browse.classList.toggle('railed', browse.clientWidth >= 640)
}

// ---------- the bar ----------

const BAR_ROOM = 320, BAR_PAD = 12, BAR_ROUND = 20 // the room beside it, as in main.rs, the room for its edges to give way, and its corners
const barStands = () => document.documentElement.classList.contains('stands')
let unturned // the place of the bar before it was turned, with its look there, for as long as nobody moves it
function turnBar() {
  localStorage.trayBarStands = Number(!layoutApp.option('trayBarStands'))
  layoutApp.applyOptions()
}
/** The bar has another direction or size, from `old` to `now`. It changes around its middle, as far as there is room, and main.rs
 *  tells where that leads to. Turned again, it goes back to where it was. */
function placeBar(old, now) {
  const back = unturned?.look === now ? unturned.place : undefined
  unturned = back || old.split(' ')[1] !== now.split(' ')[1] ? undefined : { place: localStorage.trayBarPlace, look: old }
  delete localStorage.trayBarPlace
  layoutApp.applyPin()
  if (back) layoutApp.applyPin(back)
}
/** The side of the bar with more of the screen, which is where things open, and the room there. */
function barRoom() {
  const stands = barStands(), zoom = layoutApp.option('trayBarZoom') / 100
  const isPast = stands ? screenX + innerWidth * zoom / 2 > (screen.availLeft ?? 0) + screen.availWidth / 2 : screenY + innerHeight * zoom / 2 > (screen.availTop ?? 0) + screen.availHeight / 2
  const side = stands ? isPast ? 'left' : 'right' : isPast ? 'up' : 'down', { dataset } = document.documentElement
  if (dataset.room !== side) dataset.room = side
  const near = BAR_ROOM - 6, far = innerHeight - near, right = innerWidth - near
  const room = { up: [0, 0, innerWidth, near], down: [0, far, innerWidth, near], left: [0, 0, near, innerHeight], right: [right, 0, near, innerHeight] }[side]
  return { side, x: room[0], y: room[1], width: room[2], height: room[3] }
}
/** Where something may open in this window: anywhere, or beside the bar. */
const roomIn = view => view === window && document.documentElement.classList.contains('isbar') ? barRoom() : { x: 0, y: 0, width: view.innerWidth, height: view.innerHeight }
/** Puts an open menu beside the bar, next to the button with this box. */
function placeIn(element, box) {
  const { side, x, y, width, height } = barRoom(), { offsetWidth, offsetHeight } = element
  const keep = (at, from, length, size) => Math.max(from + 4, Math.min(from + length - size - 4, at))
  const left = side === 'left' ? x + width - offsetWidth : side === 'right' ? x : keep(box.x + box.width / 2 - offsetWidth / 2, x, width, offsetWidth)
  const top = side === 'up' ? y + height - offsetHeight : side === 'down' ? y : keep(box.y + box.height / 2 - offsetHeight / 2, y, height, offsetHeight)
  Object.assign(element.style, { left: `${left}px`, top: `${top}px` })
}
let toldCuts
/** Tells the app which parts of the bar's window can be seen now. Clicks on the others go to what is behind them. */
function drawCuts() {
  if (!layoutApp || !document.documentElement.classList.contains('isbar')) return void (toldCuts = undefined)
  const { side, x, y, width, height } = barRoom(), cuts = [], box = document.body.getBoundingClientRect(), { $ } = layoutApp
  const isOpen = [...document.querySelectorAll(':popover-open, dialog[open]')].some(element => element.ownerDocument === document)
  if (bend.isOn) cuts.push([box.x - BAR_PAD, box.y - BAR_PAD, box.width + 2 * BAR_PAD, box.height + 2 * BAR_PAD, BAR_ROUND + 6])
  if (isOpen) cuts.push([x, y, width, height, 0])
  else {
    for (const id of ['toast', 'tip']) {
      const element = document.getElementById(id), { offsetWidth, offsetHeight } = element
      if (element.hidden || !offsetWidth) continue
      const at = element.getBoundingClientRect()
      cuts.push([at.x - 2, at.y - 10, at.width + 4, at.height + 20, 12]) // it slides a little
    }
    if (!$('at').hidden) cuts.push(barStands() ? [side === 'left' ? box.x - 70 : box.right, box.y, 70, box.height, 0] : [box.x, side === 'up' ? box.y - 34 : box.bottom, box.width, 34, 0])
    if (layoutApp.ad) {
      const at = $('cover').getBoundingClientRect()
      cuts.push([at.x, at.y, at.width, at.height, 12])
    }
  }
  const all = cuts.map(cut => cut.map(Math.round)).join(';')
  if (all !== toldCuts) layoutApp.tellApp('cut', toldCuts = all)
}

// Its edges are like rubber: they give way to where it is pulled, and spring back.
const bend = { isOn: false, x: 0, y: 0, speedX: 0, speedY: 0, at: .5 }
/** The outline of the bar. `at` is how far along it the mouse holds it, which is where it gives way the most. */
function shapeBar() {
  const rubber = document.getElementById('rubber')
  if (!rubber) return
  const stands = barStands(), long = stands ? 56 : 420, high = stands ? 420 : 56, r = BAR_ROUND, x = BAR_PAD, y = BAR_PAD, number = value => value.toFixed(1)
  const middle = (length, at) => Math.max(r + 8, Math.min(length - r - 8, at * length)), across = middle(long, stands ? .5 : bend.at), down = middle(high, stands ? bend.at : .5)
  // A side from one corner to the next, pushed outwards or inwards by `by` at `peak`.
  const flat = (from, to, peak, by, line) => { const a = from + (peak - from) * .45, b = from + (peak - from) * .6, c = peak + (to - peak) * .4, d = peak + (to - peak) * .55; return `C${line(a, 0)} ${line(b, by)} ${line(peak, by)}C${line(c, by)} ${line(d, 0)} ${line(to, 0)}` }
  const top = (u, v) => `${number(x + u)} ${number(y + v)}`, right = (u, v) => `${number(x + long + v)} ${number(y + u)}`, bottom = (u, v) => `${number(x + u)} ${number(y + high + v)}`, left = (u, v) => `${number(x + v)} ${number(y + u)}`
  const path = `M${top(r, 0)}${flat(r, long - r, across, bend.y, top)}Q${number(x + long)} ${number(y)} ${right(r, 0)}${flat(r, high - r, down, bend.x, right)}Q${number(x + long)} ${number(y + high)} ${bottom(long - r, 0)}${flat(long - r, r, across, bend.y, bottom)}Q${number(x)} ${number(y + high)} ${left(high - r, 0)}${flat(high - r, r, down, bend.x, left)}Q${number(x)} ${number(y)} ${top(r, 0)}Z`
  rubber.style.clipPath = document.getElementById('scene').style.clipPath = `path("${path}")`
  rubber.querySelector('path').setAttribute('d', path)
}
/** The user takes hold of the bar. */
function stretchBar(event) {
  const app = layoutApp, box = document.body.getBoundingClientRect()
  unturned = undefined
  bend.at = barStands() ? (event.clientY - box.y) / box.height : (event.clientX - box.x) / box.width
  moveBar(app, true)
}
function moveBar(app, held) {
  if (!app || !app.option('trayBarRubber') || app.calm.matches) return
  bend.held = held
  if (bend.isOn) return
  Object.assign(bend, { isOn: true, x: 0, y: 0, speedX: 0, speedY: 0, left: screenX, top: screenY, time: performance.now() })
  drawCuts()
  const step = () => {
    const now = performance.now(), seconds = Math.min(.05, (now - bend.time) / 1000), most = 11
    const pulledX = screenX - bend.left, pulledY = screenY - bend.top
    Object.assign(bend, { left: screenX, top: screenY, time: now })
    for (let n = 0; n < 4; n++) { // in small steps, or the spring would fly off
      for (const [way, speed, pulled] of [['x', 'speedX', pulledX], ['y', 'speedY', pulledY]]) {
        bend[speed] += (-420 * bend[way] - 11 * bend[speed]) * seconds / 4 + pulled * 7 / 4
        bend[way] += bend[speed] * seconds / 4
        if (Math.abs(bend[way]) > most) { bend[way] = most * Math.sign(bend[way]); bend[speed] *= .5 }
      }
    }
    const isStill = !bend.held && Math.hypot(bend.x, bend.y) < .15 && Math.hypot(bend.speedX, bend.speedY) < 4
    if (isStill || !document.documentElement.classList.contains('isbar')) {
      Object.assign(bend, { isOn: false, x: 0, y: 0 })
      if (document.documentElement.classList.contains('isbar')) {
        shapeBar()
        drawCuts()
      }
      return
    }
    if (Math.hypot(bend.x, bend.y) > .05 || bend.wasBent) shapeBar()
    bend.wasBent = Math.hypot(bend.x, bend.y) > .05
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
/** It was let go. `edges` are those of the screen that it sticks to: the sum of 1 left, 2 right, 4 top and 8 bottom. */
function landBar(edges) {
  const app = layoutApp
  bend.held = false
  setTimeout(() => barRoom(), 400) // it may have gone to the other half of the screen
  if (!edges) return
  setTimeout(() => {
    moveBar(app, false)
    if (bend.isOn) Object.assign(bend, { speedX: bend.speedX + ((edges & 2 && 1) - (edges & 1 && 1)) * 170, speedY: bend.speedY + ((edges & 8 && 1) - (edges & 4 && 1)) * 170 })
  }, 90)
}

// ---------- windows beside the player ----------
// A part of the page moves into a window of its own, and goes on working there because it still belongs to this script. While
// one is open, `document` looks for elements in all of them, and what a script opens, opens in the window that was used last.

const beside = new Map() // by name: { view, element, spot, title, onClose, stop }
let used // the window that was used last, if it is one of them
const isBeside = name => beside.has(name)
const isUsedBeside = () => [...beside.values()].some(({ view }) => view.document.hasFocus() || view.document.body?.matches(':hover'))
const usedDocument = () => used && !used.closed ? used.document : document

/** Opens a window with `element` in it, which comes back when it closes. With `name`, of small letters, it finds its place again.
 *  Returns { view, close() }, or undefined if that can't be. */
function openBeside(name, element, { title = 'YTM Tray', width = 480, height = 640, onClose } = {}) {
  if (beside.has(name)) {
    raiseBeside(name)
    return beside.get(name)
  }
  const place = readSaved('trayBeside', {})?.[name], asked = new URLSearchParams({ name, key: KEY, title, width, height, place: Array.isArray(place) ? place.join() : '' })
  const view = window.open(`about:blank?${asked}`, '', `popup,width=${width},height=${height}`)
  if (!view) {
    layoutApp.toast("The window couldn't be opened. Try again.")
    return
  }
  const end = new AbortController(), { signal } = end, lists = scrolled(element), spot = element.parentNode ? document.createComment(name) : undefined
  const entry = { name, view, element, title, spot, onClose, end, close: () => closeBeside(name) }
  if (spot) element.before(spot)
  if (!beside.size) bridge()
  beside.set(name, entry)
  dress(entry)
  view.document.body.append(element)
  for (const [list, top] of lists) list.scrollTop = top
  forward(view, signal)
  view.addEventListener('pagehide', () => closeBeside(name), { signal })
  entry.looks = new MutationObserver(() => dress(entry))
  entry.looks.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
  entry.looks.observe(document.body, { attributes: true, attributeFilter: ['class'] })
  entry.looks.observe(document.head, { childList: true, subtree: true, characterData: true })
  return entry
}
/** Moving an element lets its lists start at the top again. */
const scrolled = element => [element, ...element.querySelectorAll('#list')].filter(list => list.scrollTop).map(list => [list, list.scrollTop])

/** The window exists now, and can be shown. */
function besideOpened(name) {
  const entry = beside.get(name)
  if (!entry) return layoutApp.tellApp('side', `${name},close`) // closed in the meantime
  entry.isShown = true
  entry.told = ''
  dress(entry)
  layoutApp.tellApp('side', `${name},show`)
}
function closeBeside(name) {
  const entry = beside.get(name)
  if (!entry) return
  const { view, element, spot, onClose, end, looks } = entry, lists = scrolled(element)
  beside.delete(name)
  end.abort()
  looks?.disconnect()
  if (used === view) used = undefined
  if (spot) spot.replaceWith(element)
  else element.remove()
  for (const [list, top] of lists) list.scrollTop = top
  for (const left of [...view.document.body?.children ?? []]) document.body.append(left) // menus and the like
  arrivals.takeRecords() // all of that stays here, and doesn't go on to another window that is open
  if (!beside.size) unbridge()
  onClose?.()
  layoutApp.tellApp('side', `${name},close`)
  setTimeout(() => { if (!view.closed) view.close() }, 800) // in a browser
}
/** Brings it to the front. `softly`: only if the user is in the window of the player. */
function raiseBeside(name, softly) {
  const entry = beside.get(name)
  if (!entry || softly && !Document.prototype.hasFocus.call(document)) return
  if (entry.isShown) layoutApp.tellApp('side', `${name},show`)
  else entry.view.focus()
}
function movedBeside(name, ...place) {
  save('trayBeside', { ...readSaved('trayBeside', {}), [name]: place })
}
/** The library, the settings, the games and so on in a window of their own. */
function openBrowse() {
  const app = layoutApp
  if (app.form === 'full') app.setLayout('window')
  const entry = openBeside('library', app.$('browse'), { title: 'YTM Tray', width: 940, height: 720, onClose() {
    this.rail?.disconnect()
    app.$('browse').classList.remove('railed')
    app.drawApart(true)
    app.emit('layout')
  } })
  if (!entry) return
  entry.onClose = entry.onClose.bind(entry)
  entry.rail = new entry.view.ResizeObserver(measureRail)
  entry.rail.observe(app.$('browse'))
  app.drawApart()
  app.emit('layout')
}

const ONLY_PLAYER = ['compact', 'isbar', 'stands', 'tile', 'circle', 'disc', 'cd', 'vinyl', 'glass', 'isfull', 'ad', 'wavy', 'effect-stays']
/** Gives the other window the looks of this one. */
function dress(entry) {
  const { view, title, name } = entry, page = view.document, root = page.documentElement, own = document.documentElement
  const styles = [...document.head.querySelectorAll('style, link[rel=stylesheet]')], key = styles.map(style => style.textContent.length + (style.href ?? '')).join()
  if (entry.styles !== key) {
    entry.styles = key
    page.head.replaceChildren(Object.assign(page.createElement('title'), { textContent: title }), ...styles.map(style => page.importNode(style, true)))
  }
  const classes = [...own.classList].filter(each => each !== 'apart' && !ONLY_PLAYER.includes(each))
  if (layoutApp.option('trayStyle') === 2 && !classes.includes('chess')) classes.push('chess') // a disc has no style
  root.className = [...classes, 'apart', 'aside'].join(' ')
  root.lang = 'en'
  root.style.cssText = own.style.cssText
  page.body.className = [...document.body.classList].filter(each => each !== 'playing').join(' ')
  if (!entry.isShown) return
  const probe = page.createElement('i')
  probe.style.cssText = 'background: var(--bg); color: var(--ink)'
  page.body.append(probe)
  const { backgroundColor, color } = view.getComputedStyle(probe), hex = value => (value.match(/\d+/g) ?? []).slice(0, 3).map(part => Number(part).toString(16).padStart(2, '0')).join('')
  const colors = [layoutApp.option('trayDark'), hex(backgroundColor), hex(color)].join(), zoom = parseInt(layoutApp.OPTIONS.trayScale[2][layoutApp.option('trayScale')])
  probe.remove()
  if (entry.told === colors + zoom) return
  entry.told = colors + zoom
  layoutApp.tellApp('side', `${name},colors,${colors}`)
  layoutApp.tellApp('side', `${name},zoom,${zoom}`)
}

const FORWARDED = ['keydown', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu', 'paste', 'dragenter', 'dragover', 'dragleave', 'drop']
/** What happens in the other window is heard by this one's listeners too, as if it were a part of it. */
function forward(view, signal) {
  layoutApp.keys?.hear(view, signal)
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'focus']) view.addEventListener(type, () => { used = view }, { capture: true, passive: true, signal })
  for (const type of FORWARDED) view.addEventListener(type, event => {
    const copy = new window[event.constructor.name](type, event)
    Object.defineProperties(copy, { target: { value: event.target }, beside: { value: true }, composedPath: { value: () => event.composedPath() } })
    if (event.defaultPrevented) copy.preventDefault()
    document.dispatchEvent(copy)
    if (copy.defaultPrevented) event.preventDefault()
  }, { passive: type.startsWith('pointer'), signal })
  view.addEventListener('resize', () => {
    dispatchEvent(new Event('resize'))
    requestAnimationFrame(() => {}) // sizes are only looked at when this page draws
  }, { signal })
}

const bridged = []
const STAYS = '#rubber, #hud, .reacts, .files-drop' // parts of the player. What else is added to the page opens where the user is
let arrivals
/** Lets the functions that every script uses see all windows. Only while there is another one. */
function bridge() {
  const others = () => [...beside.values()].map(({ view }) => view.document).filter(Boolean), { prototype } = Document
  const replace = (object, name, change) => {
    const old = Object.getOwnPropertyDescriptor(object, name)
    bridged.push(() => old ? Object.defineProperty(object, name, old) : delete object[name])
    Object.defineProperty(object, name, { configurable: true, ...change })
  }
  const first = (name, what) => prototype[name].call(document, what) ?? others().reduce((found, page) => found ?? page[name](what), null)
  for (const name of ['getElementById', 'querySelector']) replace(document, name, { value: what => first(name, what) })
  replace(document, 'querySelectorAll', { value: what => [document, ...others()].flatMap(page => [...prototype.querySelectorAll.call(page, what)]) })
  for (const name of ['elementFromPoint', 'elementsFromPoint']) replace(document, name, { value: (x, y) => prototype[name].call(usedDocument(), x, y) })
  const active = Object.getOwnPropertyDescriptor(prototype, 'activeElement').get
  replace(document, 'activeElement', { get: () => active.call(usedDocument()) })
  replace(document, 'hasFocus', { value: () => [document, ...others()].some(page => prototype.hasFocus.call(page)) })
  for (const name of ['innerWidth', 'innerHeight']) {
    const { get } = Object.getOwnPropertyDescriptor(window, name)
    replace(window, name, { get: () => used && !used.closed ? used[name] : get.call(window) })
  }
  // What needs a click or the focus has to ask in the window that has it.
  const inUse = () => usedDocument().defaultView, { showOpenFilePicker } = window
  if (showOpenFilePicker) replace(window, 'showOpenFilePicker', { value: async what => inUse() === window ? showOpenFilePicker(what) : (await inUse().showOpenFilePicker(what)).map(handle => structuredClone(handle)) })
  replace(navigator.clipboard, 'writeText', { value: text => inUse() === window ? Clipboard.prototype.writeText.call(navigator.clipboard, text) : inUse().navigator.clipboard.writeText(text) })
  replace(HTMLInputElement.prototype, 'click', { writable: true, value() {
    if (this.type === 'file' && !this.isConnected) usedDocument().adoptNode(this)
    HTMLElement.prototype.click.call(this)
  } })
  const bring = element => {
    const page = usedDocument()
    if (element.ownerDocument !== page && element.parentNode === element.ownerDocument.body) page.body.append(element)
  }
  for (const [{ prototype }, name] of [[HTMLElement, 'showPopover'], [HTMLDialogElement, 'showModal']]) {
    const original = prototype[name]
    replace(prototype, name, { writable: true, value(...what) { bring(this); return original.apply(this, what) } })
  }
  arrivals = new MutationObserver(changes => { if (used) for (const { addedNodes } of changes) for (const node of addedNodes) if (node.nodeType === 1 && node.parentNode === document.body && !node.matches(STAYS)) bring(node) })
  arrivals.observe(document.body, { childList: true })
  const back = new AbortController()
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'focus']) addEventListener(type, event => { if (!event.beside) used = undefined }, { capture: true, passive: true, signal: back.signal })
  bridged.push(() => back.abort(), () => arrivals.disconnect())
}
function unbridge() {
  for (const undo of bridged.splice(0).reverse()) undo()
  used = undefined
}

// The queue, links, the timer and the other small things about listening.

// The groups of the settings in the order of the page, each with its picture. One that isn't here comes before the last
// three, with the picture of its own name in MORE.icons, of the page with that name, or the one of all settings.
const SETTING_GROUPS = {
  Account: 'profile', Appearance: 'palette', Colors: 'palette', Background: 'cloud', Visualizer: 'visualizer', Player: 'album', 'Queue and mixes': 'queue', 'Files on this PC': 'file', Audiobooks: 'book', 'Sleep timer': 'moon', Sound: 'volume', 'Ambient sounds': 'leaf',
  'Compact player': 'compact', Bar: 'bar', 'Mini-player': 'strip', Hub: 'home', 'Listen together': 'together', Reactions: 'smile', Radio: 'radio', Games: 'games', Achievements: 'medal', 'Performance display': 'gauge', Motion: 'motion', Monitors: 'screens', 'Keys and mouse': 'keyboard', Startup: 'power', About: 'about',
}
const LAST_GROUPS = ['Motion', 'Monitors', 'Keys and mouse', 'Startup', 'About']

Object.assign(MORE.icons, {
  palette: 'M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.600-2.200-.6-1.800.6-2.800 2.200-2.800h1.700a3 3 0 0 0 3-3.200C20.300 7.300 16.700 3.500 12 3.500zM7.700 12.500h.01M9.500 8.300h.01M14.500 8h.01',
  cloud: 'M7.500 18a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.600 1.200A3.500 3.500 0 0 1 17 18z',
  strip: 'M3 6h18v12H3zM3 14.500h18M12.500 16.300h5',
  motion: 'M3.500 9c3-4 5.500-4 8.500 0s5.500 4 8.500 0M3.500 16c3-4 5.500-4 8.500 0s5.500 4 8.500 0',
  screens: 'M3 5h18v11H3zM9 20h6M12 16v4',
  power: 'M12 3.500v8M7.300 6.500a7.500 7.500 0 1 0 9.400 0',
  about: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.800h.01',
  leaf: 'M5 19c0-9 5-14 14-14 0 9-5 14-14 14zM5 19L13 11',
  gauge: 'M4.500 18a9 9 0 1 1 15 0M12 14l4-5',
  moon: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z',
  back10: 'M5.300 9.200A7.800 7.800 0 1 1 4.200 13M5 4.800v4.600h4.600M9.700 11.200l1.300-.9v5.400M14.700 10.300c1 0 1.500.8 1.500 1.700v2c0 .9-.5 1.700-1.500 1.700s-1.500-.8-1.500-1.700v-2c0-.9.5-1.700 1.500-1.700z',
  ahead10: 'M18.700 9.200A7.800 7.800 0 1 0 19.800 13M19 4.800v4.600h-4.600M8.700 11.200l1.300-.9v5.400M13.700 10.300c1 0 1.500.8 1.500 1.700v2c0 .9-.5 1.700-1.500 1.700s-1.500-.8-1.500-1.700v-2c0-.9.5-1.700 1.500-1.700z',
  soon: 'M4 6h16M4 12h7M4 18h7M15 11v7l5.500-3.500z',
  mute: 'M4 9v6h4l5 4V5L8 9zM16.500 9.500l5 5M21.500 9.500l-5 5',
})

const COVER_WAYS = ['Slide to the side', 'Top to bottom', 'Bottom to top', 'Left to right', 'Right to left', 'Fade', 'None', 'Morph', 'Flip sideways', 'Flip over']
const coverWay = app => COVER_WAYS[app.option('traySwap')] ?? COVER_WAYS[0]
const FRESH_DAYS = [1, 7, 30] // of trayFreshDays

MORE.settings.Player = {
  traySwap: ['Cover change', 0, COVER_WAYS],
  traySwapTime: ['Length of the cover change (milliseconds)', 350, 100, 1500],
  traySkips: ['Buttons to jump 10 seconds', 1],
  trayTips: ['Show the song that Previous and Next lead to', 1],
  trayTipRest: ['Wait before it shows (milliseconds)', 500, 0, 5000],
}
MORE.settings['Queue and mixes'] = {
  trayKeepQueue: ['Keep the queue when I click a song', 0],
  trayHold: ['Hold or drag a song to a playlist', 1],
  trayFresh: ['Leave out songs played lately', 0],
  trayFreshDays: ['How far back', 1, ['Today', 'Last 7 days', 'Last 30 days']],
}
MORE.settings['Sleep timer'] = {
  trayNap: ['Timer'],
  trayNapThen: ['When the time is up', 0, ['Pause the music', 'Close the app']],
  trayNapFade: ['Fade out at the end', 1],
  trayNapFadeTime: ['Length of the fade (seconds)', 20, 3, 120],
}
Object.assign(MORE.settings.Appearance ??= {}, { trayKeepPlace: ['Come back to the same place in the settings', 1] })
Object.assign(MORE.hints, {
  Player: 'For the window, the compact player and the full screen.',
  traySwap: 'From one song to the next. On a CD or a record, covers fade instead of sliding. Not with Reduce motion',
  traySwapTime: '1000 is one second',
  traySkips: 'Beside the time. The wide compact player has them in its menu, with a right click',
  trayTips: 'When the mouse rests on them. Also on the mini-player',
  trayTipRest: '1000 is one second',
  'Queue and mixes': 'The queue has a menu of its own, beside the arrow at its top.',
  trayKeepQueue: 'The song plays at once, and then the queue goes on. If off, the list that the song is in takes its place',
  trayHold: 'A round menu with your playlists opens. In lists that you can sort, hold the song without moving',
  trayFresh: 'In mixes, radios and when you remix the queue',
  'Sleep timer': 'Stops the music after a while, or when a song ends. Also in the menu of the song that plays.',
  trayNapFade: 'Your volume stays as it is for the next time',
  trayKeepPlace: 'If off, they always open at the top',
})
Object.assign(MORE.needs, { // also called without the settings on screen
  traySwapTime: () => Number(localStorage.traySwap ?? 0) !== COVER_WAYS.indexOf('None'),
  trayFreshDays: () => localStorage.trayFresh === '1',
  trayNapFadeTime: () => localStorage.trayNapFade !== '0',
})
MORE.fields.trayNap = app => app.textButton('Set\u2026', ({ currentTarget }) => app.openTimer(currentTarget))

MORE.styles.push(`
  /* The bar with a button for each group of the settings. */
  .jump { position: relative; flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(25px, 1fr)); gap: 2px 1px } .jump button { min-width: 0; height: 28px; padding: 0; border-radius: 9px; background: none; opacity: .65 } .jump svg { width: 18px; height: 18px }
  .jump button:hover { background: var(--tint); opacity: 1 } .jump [aria-current] { opacity: 1; color: var(--accent); background: var(--tint) } .crystal .jump button { box-shadow: none } .chess .jump button { border-radius: 4px } .jump :focus-visible { outline-offset: -2px }
  .jump span { position: absolute; z-index: 3; padding: 4px 10px; border-radius: 9px; font-size: 12px; font-weight: 600; white-space: nowrap; pointer-events: none; color: var(--bg); background: var(--ink) } .jump span::before { content: ""; position: absolute; left: calc(var(--tail) - 4px); top: -3px; width: 8px; height: 8px; rotate: 45deg; background: inherit }
  nav:has(.jump) { align-items: start; position: relative; z-index: 1 } nav:has(.jump) > button { flex: none; min-width: 30px; height: 28px; padding: 0 }
  /* The covers while they change, see newCoverChange(). */
  #pictures canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover } .disc #pictures canvas { border-radius: 50% }
  /* 10 seconds back or ahead, beside the time. */
  .moments { display: flex; align-items: center; justify-content: center; gap: 6px } .moments > #back10, .moments > #ahead10 { min-width: 34px; height: 34px } .moments svg { width: 23px; height: 23px; stroke-width: 1.500 !important }
  :is(.radio, .ad) :is(#back10, #ahead10), :root:not(.tile, .circle).compact :is(#back10, #ahead10), :root:not(.skips) :is(#back10, #ahead10) { display: none !important }
  .compact .moments { display: contents } .compact :is(#back10, #ahead10) { transition: filter .15s, background-color .15s, opacity .15s } .compact:not(.ad) body:not(:hover, :has(:focus-visible)) :is(#back10, #ahead10) { filter: opacity(calc(1 - var(--fade))); transition: filter .4s .3s }
  .tile :is(#back10, #ahead10) { grid-area: 2 / 1 / 3 / -1; place-self: center; opacity: 1 } .tile #back10 { margin-right: 206px } .tile #ahead10 { margin-left: 206px }
  .circle :is(#back10, #ahead10) { position: absolute; top: 207px; left: calc(50% - 106px); min-width: 34px; opacity: 1 } .circle #ahead10 { left: calc(50% + 72px) }
  :is(.tile, .circle) :is(#back10, #ahead10) svg { filter: drop-shadow(0 0 2px var(--bg)) drop-shadow(0 0 5px var(--bg)) }
  /* A song of a list. */
  .item > .soon { display: none; flex: none; min-width: 28px; height: 28px } .soon svg { width: 18px; height: 18px } .item:is(:hover, :focus-within) > .soon { display: grid } .item:has(> .soon):is(:hover, :focus-within) > .row > small:last-child:not(.tally) { display: none }
  .grid > .item > .soon { position: absolute; z-index: 2; top: 41px; right: 9px; background: var(--bg) } .hub .item > .soon { text-align: center }
  #menu { max-height: min(430px, 100vh - 24px) } .both { display: flex } #menu .both > :last-child { flex: none; width: 36px; padding: 0; display: grid } .both svg { width: 17px; height: 17px } .both [aria-pressed=false] { opacity: .5 } .both [aria-pressed=true] { color: var(--accent) }
  #toast:has(button) { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-block: 8px; text-align: left; pointer-events: auto } #toast button { flex: none; height: 30px; padding: 0 12px; font-weight: 600; color: inherit; background: color-mix(in srgb, var(--bg) 18%, transparent) }
  .circle #toast:has(button) { padding-inline: 10px; font-size: 12px }
  .fresh { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 34px; margin: 0 2px 8px; padding: 0 8px; font-size: 12.500px; opacity: .85 } .fresh input { flex: none; width: 17px; height: 17px; accent-color: var(--accent) }
  nav .recently svg { width: 15px; height: 15px } nav .recently { padding: 0 7px; min-width: 30px } nav .recently[aria-pressed=false] { opacity: .6 }
  /* What a pasted link leads to. */
  #linked { position: relative; margin: 0 8px 8px; padding: 10px; border-radius: 16px; background: var(--tint) } .crystal #linked { box-shadow: var(--edge) } .chess #linked { border-radius: 6px }
  .linked-song { display: grid; grid-template-columns: 56px minmax(0, 1fr) 30px; gap: 12px; align-items: center } .linked-song > :is(img, i) { width: 56px; height: 56px; border-radius: 10px; object-fit: cover; background: var(--tint) } .chess .linked-song > img { border-radius: 4px }
  .linked-song :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .linked-song b { font-weight: 600 } .linked-song small { opacity: .7 } .linked-song > button { align-self: start; min-width: 30px; height: 30px } .linked-song button svg { width: 16px; height: 16px }
  .linked-ways { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px } .linked-ways button { height: 30px; padding: 0 11px; font-size: 12.500px; background: var(--bg) } .linked-ways svg { width: 14px; height: 14px } .linked-ways button:has(svg) { grid-auto-flow: column; gap: 5px }
  #linked p { padding: 4px 4px 2px; line-height: 1.5 } #linked:has(p) .linked-ways { margin-top: 6px }
  /* The sleep timer. */
  #nap { inset: auto; margin: 0; width: 272px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; scrollbar-width: thin; padding: 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: inherit; box-shadow: 0 6px 24px #0004; transition: opacity .18s, translate .18s, display .18s allow-discrete, overlay .18s allow-discrete }
  #nap:not(:popover-open) { opacity: 0; translate: 0 8px; pointer-events: none } @starting-style { #nap:popover-open { opacity: 0; translate: 0 8px } } .crystal #nap { box-shadow: var(--edge), 0 6px 24px #0004 } .chess #nap { border-radius: 6px } .circle #nap { width: 226px; max-height: 226px }
  #nap h3 { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; font-size: 14px; font-weight: 600 } #nap h3 small { font-size: 12px; font-weight: 400; opacity: .7 }
  #nap .times { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px } #nap .times + .times { grid-template-columns: 1fr 1fr } #nap button { height: 34px; padding: 0 8px; font-size: 13px; background: var(--tint) } #nap button:disabled { opacity: .4; cursor: default } #nap .times + .times, #nap form { margin-top: 6px }
  #nap form { display: flex; align-items: center; gap: 8px; font-size: 13px } #nap input[type=number] { width: 64px; height: 34px; padding: 0 8px; border: 0; border-radius: 10px; background: var(--tint); font: inherit; color: inherit } #nap form button { margin-left: auto; min-width: 84px }
  #nap .option { min-height: 38px; padding: 0; gap: 10px; font-size: 13px } #nap .option select { background: var(--tint); max-width: 132px } #nap .option:first-of-type { margin-top: 8px }
  #napping { flex: none; display: flex; align-items: center; gap: 4px; min-width: 0; padding: 0 9px; height: 28px; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--accent) } #napping svg { width: 15px; height: 15px } .compact #napping { padding: 0 5px }
  .isbar #napping { display: none }
  .circle #napping { --at: 79deg; flex-direction: column; justify-content: center; gap: 0; padding: 0; font-size: 10px; line-height: 11px; text-shadow: 0 0 3px var(--bg), 0 0 8px var(--bg) } .circle #napping svg { width: 14px; height: 14px }
  /* Top artists. */
  .ranks .place { grid-template-columns: 24px 40px minmax(0, 1fr) auto; height: 54px !important } .ranks .place > :is(img, i) { width: 40px; height: 40px; border-radius: 50% !important; display: grid; place-items: center; font-style: normal; font-size: 16px } .ranks .place u { left: 92px; width: calc((100% - 100px) * var(--part)) }
`)

// ---------- settings: the bar with the groups ----------

/** Puts the groups in the order of SETTING_GROUPS. Each element has its name in dataset.title. */
function orderGroups(groups) {
  const names = Object.keys(SETTING_GROUPS), last = LAST_GROUPS.length
  const place = ({ dataset: { title } }) => LAST_GROUPS.includes(title) ? names.length + 1 + LAST_GROUPS.indexOf(title) : names.includes(title) ? names.indexOf(title) : names.length - last - .5
  return groups.map((group, i) => [place(group), i, group]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , group]) => group)
}
/** The bar at the top of the settings. `show(groups, name)` puts it there and goes to the group, or to where the user was the last time. */
function newGroupBar(app) {
  const { $, make, ICONS } = app, list = $('list'), bar = make('div', '', 'jump'), balloon = make('span')
  const saved = readSaved('trayOptionsAt', undefined)
  let buttons = new Map(), led, keepSoon // led: the group that a click just went to, which counts as the one in view even if it can't get to the top
  let place = typeof saved?.title === 'string' && Number.isFinite(saved.far) ? saved : undefined
  bar.role = 'navigation'
  bar.ariaLabel = 'Groups of settings'

  const iconOf = title => ICONS[SETTING_GROUPS[title]] ?? ICONS[title.toLowerCase()] ?? ICONS[MORE.pages[title]?.icon] ?? ICONS.options
  const topOf = group => group.getBoundingClientRect().top - list.getBoundingClientRect().top
  function say(button) {
    balloon.hidden = !button
    if (!button) return
    balloon.textContent = button.ariaLabel
    const middle = button.offsetLeft + button.offsetWidth / 2, left = Math.max(-34, Math.min(bar.offsetWidth - balloon.offsetWidth, middle - balloon.offsetWidth / 2))
    balloon.style.left = `${left}px`
    balloon.style.top = `${button.offsetTop + button.offsetHeight + 5}px`
    balloon.style.setProperty('--tail', `${middle - left}px`)
  }
  /** Marks the group in view, and remembers the place. */
  function look() {
    const shown = [...buttons.keys()].filter(group => !group.hidden)
    if (!bar.isConnected || !shown.length || !shown[0].isConnected) return
    const at = shown.findLast(group => topOf(group) <= 24) ?? shown[0], now = shown.includes(led) ? led : at
    for (const [group, button] of buttons) {
      if (group === now) button.ariaCurrent = 'true'
      else button.ariaCurrent = null
    }
    place = { title: at.dataset.title, far: Math.round(-topOf(at)) }
    clearTimeout(keepSoon)
    keepSoon = setTimeout(() => save('trayOptionsAt', place), 400)
  }
  function goTo(group) {
    group.open = true
    led = group
    const top = list.scrollTop + topOf(group)
    list.scrollTo({ top: Math.max(0, top - 2), behavior: app.calm.matches ? 'auto' : 'smooth' })
    look()
    group.querySelector('summary')?.focus({ preventScroll: true })
  }
  list.addEventListener('scroll', look, { passive: true })
  for (const event of ['wheel', 'pointerdown', 'keydown']) list.addEventListener(event, () => {
    if (!led) return
    led = undefined
    look()
  }, { passive: true })
  return {
    show(groups, name) {
      buttons = new Map(groups.map(group => {
        const { title } = group.dataset, button = make('button')
        Object.assign(button, { type: 'button', innerHTML: iconOf(title), ariaLabel: title, hidden: group.hidden, onclick: () => goTo(group) })
        button.onpointerenter = () => say(button)
        button.onpointerleave = () => say()
        button.onfocus = () => { if (button.matches(':focus-visible')) say(button) }
        button.onblur = () => say()
        return [group, button]
      }))
      led = undefined
      say()
      bar.replaceChildren(...buttons.values(), balloon)
      $('tabs').append(bar)
      const wanted = name && groups.find(group => group.dataset.title === name), before = app.option('trayKeepPlace') && place, old = before && groups.find(group => group.dataset.title === before.title && !group.hidden)
      if (wanted) {
        wanted.open = true
        led = wanted
      }
      if (wanted || old) list.scrollTop += topOf(wanted || old) + (wanted ? -2 : Math.min(before.far, old.offsetHeight)) // it may have been longer then
      look()
    },
    /** After a group showed up or went away. */
    refresh() { for (const [group, button] of buttons) button.hidden = group.hidden },
  }
}

// ---------- the change from one cover to the next ----------

/** `before(isBack, isCover)` is for right before the names and the picture change, and `loaded()` for when the new picture is there. */
function newCoverChange(app) {
  const { $ } = app, art = $('art'), pictures = $('pictures'), cover = $('cover')
  const WAYS = { 'Top to bottom': [0, 1], 'Bottom to top': [0, -1], 'Left to right': [1, 0], 'Right to left': [-1, 0] }
  let waiting // what is done with the old cover once the new one is there: { old, kind, way, small }
  let tidy = [] // ends what still moves, when the next change comes sooner
  const time = () => Math.min(1500, Math.max(100, app.option('traySwapTime') || 350))
  const settle = () => { for (const end of tidy.splice(0)) end() }
  const run = (element, frames, options, done) => {
    const animation = element.animate(frames, options)
    let isDone = false
    const end = () => {
      if (isDone) return
      isDone = true
      animation.cancel()
      done?.()
    }
    animation.onfinish = end
    tidy.push(end)
  }
  /** A small copy of a cover, whose pixels can be read. Nothing if the site doesn't allow that. */
  const smallOf = async address => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    return new Promise(done => Object.assign(image, { onload: () => done(image), onerror: () => done(), src: app.sized(address, 120) }))
  }

  function before(isBack, isCover) {
    const kind = coverWay(app), duration = time(), names = $('title').parentElement
    const way = WAYS[kind] ?? (kind === 'Slide to the side' ? [isBack ? 1 : -1, 0] : undefined), turn = isBack ? 1 : -1
    if (!waiting) settle()
    if (kind === 'None') return
    if (!names.nextElementSibling?.classList.contains('leaving')) { // or the last ones are still on their way out
      const old = names.cloneNode(true), [x, y] = way ?? (kind === 'Flip sideways' ? [turn, 0] : [0, 0]), isOver = app.compact && app.form !== 'bar', wide = isOver ? 120 : app.compact ? 24 : 70, far = `${x * wide}px ${y * 26}px`, from = `${-x * wide}px ${-y * 26}px`
      const running = names.querySelector('.belt')?.getAnimations()[0], box = [names.offsetLeft, names.offsetTop, names.offsetWidth], options = { duration, easing: 'ease-out' }
      old.inert = true
      old.classList.add('leaving')
      for (const element of old.querySelectorAll('[id]')) element.ariaHidden = true
      Object.assign(old.style, { position: 'absolute', gridArea: 'auto', margin: 0, left: `${box[0]}px`, top: `${box[1]}px`, width: `${box[2]}px` })
      names.after(old)
      const [is, was] = [old, names].map(element => element.getBoundingClientRect()) // offsetLeft is rounded, and may or may not count the border
      if (Math.hypot(was.x - is.x, was.y - is.y) < 3) Object.assign(old.style, { left: `${box[0] + was.x - is.x}px`, top: `${box[1] + was.y - is.y}px` })
      if (running) { const belt = old.querySelector('.belt').getAnimations()[0]; if (belt) belt.currentTime = running.currentTime }
      // Apart from the small window they would be read through each other, so the one is gone before the other comes.
      const gap = { offset: .45, opacity: 0 }
      run(old, [{}, ...isOver ? [] : [{ ...gap, translate: far }], { opacity: 0, translate: far }], options, () => old.remove())
      run(names, [{ opacity: 0, translate: from }, ...isOver ? [] : [{ ...gap, translate: from }], {}], options)
    }
    if (waiting) return // the one on screen is still an older one
    if (!isCover || !art.complete || !art.naturalWidth || !art.checkVisibility({ visibilityProperty: true })) return
    const old = art.cloneNode()
    old.removeAttribute('id')
    Object.assign(old.style, { position: 'absolute', inset: 0 })
    art.after(old)
    waiting = { old, kind, way, turn, small: kind === 'Morph' ? smallOf(art.src) : undefined }
  }

  const EFFECTS = {
    /** Side by side in one element that moves: moving them one by one opens a gap between them. */
    slide({ old, way: [x, y] }, options) {
      old.style.translate = `calc(${x * 100}% - ${x}px) calc(${y * 100}% - ${y}px)` // or the edges leave a line
      run(pictures, [{ translate: `${-x * 100}% ${-y * 100}%` }, {}], options)
      const isFaint = app.compact
      if (isFaint) run(art, [{ opacity: 0 }, {}], options)
      run(old, isFaint ? [{}, { opacity: 0 }] : [{}, {}], options, () => old.remove())
    },
    fade({ old }, options) { run(old, [{}, { opacity: 0 }], options, () => old.remove()) },
    /** The whole cover turns like a coin. Nobody sees its edge, and there the pictures change. */
    flip({ old, turn, kind }, { duration }) {
      const axis = kind === 'Flip over' ? 'rotateX' : 'rotateY', at = angle => `perspective(${Math.round(cover.offsetWidth * 2.6)}px) ${axis}(${angle}deg)`
      run(old, [{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0, offset: .5 }, { opacity: 0 }], { duration }, () => old.remove())
      run(cover, [{ transform: at(0), easing: 'ease-in' }, { transform: at(90 * turn), offset: .5, easing: 'step-end' }, { transform: at(-90 * turn), offset: .5, easing: 'ease-out' }, { transform: at(0) }], { duration })
      if (app.disc() === 'vinyl') run($('arm'), [{}, { opacity: 0, offset: .15 }, { opacity: 0, offset: .85 }, {}], { duration })
    },
    morph({ old, small, next }, options) {
      const canvas = document.createElement('canvas'), { offsetWidth, offsetHeight } = pictures
      const draw = newMorph(canvas, small, next, offsetWidth, offsetHeight, getComputedStyle(art).objectFit === 'contain')
      if (!draw) return EFFECTS.fade({ old }, options)
      const { duration } = options, start = performance.now()
      let picture
      const step = () => {
        const part = Math.min(1, (performance.now() - start) / duration)
        draw(part)
        if (part < 1) picture = requestAnimationFrame(step)
      }
      old.after(canvas)
      step()
      // The sharp covers are seen at both ends of it.
      run(old, [{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0, offset: .4 }, { opacity: 0 }], { duration }, () => old.remove())
      run(canvas, [{ opacity: 0 }, { opacity: 1, offset: .14 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration }, () => { cancelAnimationFrame(picture); canvas.remove() })
    },
  }
  async function loaded() {
    if (!waiting) return
    const change = waiting, { old, kind } = change, options = { duration: time(), easing: 'ease-out' }
    if (document.hidden || !art.naturalWidth) {
      waiting = undefined
      return old.remove()
    }
    if (kind === 'Morph') {
      // For both of them it is the small picture that sendCover() loads too.
      const late = new Promise(done => setTimeout(done, 500)), address = art.src
      ;[change.small, change.next] = await Promise.race([Promise.all([change.small, smallOf(address)]), late.then(() => [])])
      if (waiting !== change) return
      if (art.src !== address) return // the next one is on its way, and has its own loaded()
    }
    waiting = undefined
    if (kind === 'Morph') EFFECTS[change.small && change.next ? 'morph' : 'fade'](change, options)
    else if (kind.startsWith('Flip')) EFFECTS.flip(change, options)
    else EFFECTS[change.way && !app.disc() ? 'slide' : 'fade'](change, options) // the picture on a disc turns, so it can't move aside
  }
  return { before, loaded, get isWaiting() { return Boolean(waiting) } }
}

/** Turns one picture into another: looks for what is alike in both, bright and dark parts that are near each other, and moves the one over to
 *  the other while their colors mix. Returns draw(part), or nothing if the pixels can't be read. */
function newMorph(canvas, from, to, wide, high, isWhole) {
  const longest = 132, width = canvas.width = Math.max(16, Math.round(wide >= high ? longest : longest * wide / high)), height = canvas.height = Math.max(16, Math.round(wide >= high ? longest * high / wide : longest))
  const pen = canvas.getContext('2d', { willReadFrequently: true }), N = 32
  const pixelsOf = image => {
    const { naturalWidth: w, naturalHeight: h } = image, scale = (isWhole ? Math.min : Math.max)(width / w, height / h)
    pen.clearRect(0, 0, width, height)
    pen.drawImage(image, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale)
    return pen.getImageData(0, 0, width, height).data
  }
  let a, b
  try { [a, b] = [pixelsOf(from), pixelsOf(to)] } catch { return }

  /** How bright each of N x N parts is, compared with the rest of the picture. */
  const grayOf = pixels => {
    const gray = new Float32Array(N * N), count = new Float32Array(N * N)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const cell = (y * N / height | 0) * N + (x * N / width | 0), i = (y * width + x) * 4
      gray[cell] += pixels[i] * .3 + pixels[i + 1] * .59 + pixels[i + 2] * .11
      count[cell]++
    }
    let mean = 0, spread = 0
    for (let i = 0; i < gray.length; i++) mean += (gray[i] /= count[i] || 1) / gray.length
    for (const value of gray) spread += (value - mean) ** 2 / gray.length
    return gray.map(value => (value - mean) / (Math.sqrt(spread) + 4))
  }
  const at = (field, size, x, y) => {
    x = Math.max(0, Math.min(size - 1.001, x))
    y = Math.max(0, Math.min(size - 1.001, y))
    const left = x | 0, top = y | 0, right = x - left, down = y - top, i = top * size + left
    return (field[i] * (1 - right) + field[i + 1] * right) * (1 - down) + (field[i + size] * (1 - right) + field[i + size + 1] * right) * down
  }
  const resized = (field, size, to, scale = 1) => Float32Array.from({ length: to * to }, (_, i) => at(field, size, (i % to + .5) * size / to - .5, ((i / to | 0) + .5) * size / to - .5) * scale)
  // Horn and Schunck's optical flow, from coarse to fine.
  const first = grayOf(a), second = grayOf(b)
  let u = new Float32Array(64), v = new Float32Array(64)
  for (const size of [8, 16, 32]) {
    if (size > 8) [u, v] = [u, v].map(field => resized(field, size / 2, size, 2))
    const one = resized(first, N, size), two = resized(second, N, size), U = u.slice(), V = v.slice()
    const moved = Float32Array.from(two, (_, i) => at(two, size, i % size + u[i], (i / size | 0) + v[i]))
    const dx = new Float32Array(size * size), dy = new Float32Array(size * size)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, l = Math.max(0, x - 1), r = Math.min(size - 1, x + 1), t = Math.max(0, y - 1), d = Math.min(size - 1, y + 1)
      dx[i] = (moved[y * size + r] - moved[y * size + l] + one[y * size + r] - one[y * size + l]) / 4
      dy[i] = (moved[d * size + x] - moved[t * size + x] + one[d * size + x] - one[t * size + x]) / 4
    }
    for (let round = 0; round < 40; round++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, l = x ? i - 1 : i, r = x < size - 1 ? i + 1 : i, t = y ? i - size : i, d = y < size - 1 ? i + size : i
      const mu = (u[l] + u[r] + u[t] + u[d]) / 4, mv = (v[l] + v[r] + v[t] + v[d]) / 4
      const wrong = (dx[i] * (mu - U[i]) + dy[i] * (mv - V[i]) + moved[i] - one[i]) / (.06 + dx[i] ** 2 + dy[i] ** 2)
      u[i] = mu - dx[i] * wrong
      v[i] = mv - dy[i] * wrong
    }
  }
  const most = N / 4, moveX = new Float32Array(width * height), moveY = new Float32Array(width * height)
  for (let i = 0; i < u.length; i++) {
    const length = Math.hypot(u[i], v[i]), less = length > most ? most / length : 1
    u[i] *= less
    v[i] *= less
  }
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    const X = (x + .5) * N / width - .5, Y = (y + .5) * N / height - .5
    moveX[i] = at(u, N, X, Y) * width / N
    moveY[i] = at(v, N, X, Y) * height / N
  }
  const picture = pen.createImageData(width, height), out = picture.data
  return part => {
    const t = part * part * (3 - 2 * part), swell = Math.sin(Math.PI * part) * width * .035, wave = 2 * Math.PI / height * 1.5, A = (1 - t) * 256 | 0, B = 256 - A
    for (let y = 0, i = 0; y < height; y++) {
      const sway = Math.sin(y * wave + part * 5) * swell
      for (let x = 0; x < width; x++, i++) {
        const lift = Math.sin(x * wave + part * 4) * swell, k = i * 4
        let ax = x - t * moveX[i] + sway, ay = y - t * moveY[i] + lift, bx = x + (1 - t) * moveX[i] + sway, by = y + (1 - t) * moveY[i] + lift
        ax = ax < 0 ? 0 : ax > width - 1.01 ? width - 1.01 : ax; ay = ay < 0 ? 0 : ay > height - 1.01 ? height - 1.01 : ay
        bx = bx < 0 ? 0 : bx > width - 1.01 ? width - 1.01 : bx; by = by < 0 ? 0 : by > height - 1.01 ? height - 1.01 : by
        const al = ax | 0, at = ay | 0, bl = bx | 0, bt = by | 0, ar = (ax - al) * 16 | 0, ad = (ay - at) * 16 | 0, br = (bx - bl) * 16 | 0, bd = (by - bt) * 16 | 0
        const p = (at * width + al) * 4, q = (bt * width + bl) * 4, line = width * 4
        const a1 = (16 - ar) * (16 - ad), a2 = ar * (16 - ad), a3 = (16 - ar) * ad, a4 = ar * ad, b1 = (16 - br) * (16 - bd), b2 = br * (16 - bd), b3 = (16 - br) * bd, b4 = br * bd
        for (let c = 0; c < 4; c++) out[k + c] = (A * (a[p + c] * a1 + a[p + 4 + c] * a2 + a[p + line + c] * a3 + a[p + line + 4 + c] * a4) + B * (b[q + c] * b1 + b[q + 4 + c] * b2 + b[q + line + c] * b3 + b[q + line + 4 + c] * b4)) / 65536
      }
    }
    pen.putImageData(picture, 0, 0)
  }
}

// ---------- leaving out what was played lately ----------

/** A small switch for menus and for the bar of a page, with a picture of a clock. */
const freshWords = app => `Leave out songs played ${['today', 'in the last 7 days', 'in the last 30 days'][app.option('trayFreshDays')] ?? 'lately'}`
function freshButton(app, changed) {
  const button = app.textButton('', () => {
    app.setOption('trayFresh', Number(!app.option('trayFresh')))
    draw()
    changed?.()
  }, 'recently')
  const draw = () => {
    const isOn = app.option('trayFresh') === 1
    button.ariaPressed = isOn
    button.ariaLabel = freshWords(app)
    button.title = `${freshWords(app)}: ${isOn ? 'on' : 'off'}`
  }
  button.innerHTML = app.ICONS.recent
  draw()
  return button
}
/** The same as a line with its words, for the hub. */
function freshLine(app) {
  const element = app.make('label', '', 'fresh'), box = Object.assign(app.make('input'), { type: 'checkbox', checked: app.option('trayFresh') === 1 })
  box.onchange = () => app.setOption('trayFresh', Number(box.checked))
  element.append(app.make('span', freshWords(app)), box)
  return element
}

// ---------- a pasted link ----------

/** The card below the search field for the link of a song. It plays nothing until the user chooses something. */
function newLinkCard(app) {
  const { $, make, textButton } = app, card = make('section')
  let asked = 0
  card.id = 'linked'
  card.ariaLabel = 'Song of the link'
  function close() {
    asked++
    if (!card.isConnected) return
    if ($('query').value === card.typed) $('query').value = ''
    if (card.contains(document.activeElement)) $('query').focus({ preventScroll: true })
    card.remove()
  }
  const cross = () => Object.assign(textButton('', close), { innerHTML: app.ICONS.close, title: 'Close', ariaLabel: 'Close' })
  const put = (top, ...ways) => {
    const row = make('div', '', 'linked-ways')
    row.append(...ways)
    card.replaceChildren(top, ...ways.length ? [row] : [])
  }
  const head = (picture, title, sub) => {
    const element = make('div', '', 'linked-song'), names = make('div')
    names.append(make('b', title), make('small', sub))
    element.append(picture ? Object.assign(new Image(), { src: app.sized(picture, 120), alt: '' }) : make('i'), names, cross())
    return element
  }
  async function open({ video, list }) {
    if (card.isConnected && card.video === video) return card.querySelector('.strong')?.focus()
    if (app.page === 'player') app.show('browse')
    const mine = ++asked
    Object.assign(card, { video, typed: $('query').value })
    put(head('', 'Looking for the song\u2026', ''))
    $('tabs').before(card)
    app.appear(card, '0 -6px')
    let song
    try {
      song = await app.songAt(video)
      if (mine !== asked) return
      if (!song) throw new Error('YouTube Music can\'t play this one, or the link is wrong.')
    } catch (error) {
      if (mine !== asked) return
      card.video = undefined
      const element = head('', 'This didn\'t work', '')
      put(element, textButton('Try again', () => open({ video, list })))
      element.after(make('p', error.message))
      return
    }
    app.count('link.open')
    const way = (label, icon, action, cls = '') => {
      const button = textButton(label, () => action(button), cls)
      if (icon) button.insertAdjacentHTML('afterbegin', app.ICONS[icon])
      return button
    }
    // Several things can be done with the same song, so the card stays for those that leave the page as it is.
    put(head(song.thumb, song.title, [song.artist, song.length].filter(Boolean).join(' \u2022 ')),
      way('Play', 'play', () => { close(); app.playLink(song) }, 'strong'),
      way('Play next', 'soon', () => app.addNext(song)),
      way('Add to queue', 'plus', () => app.add(song)),
      way('Add to playlist', 'playlist', button => app.addSomewhere(button, song)),
      ...app.books.isOn() && !app.books.bookOf(song) ? [way('This is an audiobook', 'book', () => app.books.mark(song))] : [],
      way('Start radio', 'radar', () => { close(); app.startRadio(song) }),
      way('Go to artist', 'mic', button => app.goTo(song, false, button)),
      way('Go to album', 'album', button => app.goTo(song, true, button)),
      ...list && !/^RD(?!CLAK)/.test(list) ? [way('Open the playlist', 'queue', () => { close(); app.openLink({ list }) })] : [])
  }
  $('query').addEventListener('input', () => { if (card.isConnected) close() })
  card.onkeydown = event => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    close()
  }
  return { open, close, get isOpen() { return card.isConnected } }
}

// ---------- the sleep timer ----------

function newSleepTimer(app) {
  const { $, make, textButton } = app, sign = textButton('', () => open(sign)), box = make('section')
  let ends // when, by steady(), or 'song' for the end of the one that plays
  let next, drawn = ''
  sign.id = 'napping'
  sign.hidden = true
  $('compact').before(sign)
  box.id = 'nap'
  box.popover = 'auto'
  box.role = 'dialog'
  box.ariaLabel = 'Sleep timer'
  document.body.append(box)

  const canEnd = () => Boolean(app.current()) && !isStation(app.current())
  /** In seconds. For the end of a song it isn't known while the song is paused or loads. */
  const left = () => ends === undefined ? Infinity : ends !== 'song' ? (ends - app.steady()) / 1000 : app.isPlaying() && canEnd() && app.duration && !app.ad ? Math.max(0, app.duration - app.time) : Infinity
  const minutes = seconds => seconds < 60 ? '<1 min' : seconds < 3600 ? `${Math.ceil(seconds / 60 - .01)} min` : `${Math.floor(Math.ceil(seconds / 60 - .01) / 60)}:${String(Math.ceil(seconds / 60 - .01) % 60).padStart(2, '0')} h`
  const then = () => app.option('trayNapThen') === 1 ? 'closes the app' : 'pauses the music'

  function draw() {
    const seconds = left(), words = ends === undefined ? '' : ends === 'song' && seconds === Infinity ? 'End' : (app.shape() === 2 || app.page !== 'player') && seconds < 3600 ? minutes(seconds).replace(' min', '') : minutes(seconds)
    sign.hidden = ends === undefined
    if (words === drawn) return
    drawn = words
    sign.innerHTML = app.ICONS.moon
    sign.append(words)
    sign.title = sign.ariaLabel = ends === undefined ? '' : ends === 'song' ? `The sleep timer ${then()} when this song ends` : `The sleep timer ${then()} in ${minutes(seconds).replace('<1', 'less than 1')}`
    if (box.matches(':popover-open')) fill()
  }
  /** Goes by the clock, because timers are slow while the window is closed. */
  function tick() {
    clearTimeout(next)
    if (ends === undefined) return
    const seconds = left(), fade = app.option('trayNapFade') ? Math.min(120, Math.max(3, app.option('trayNapFadeTime') || 20)) : 0
    if (ends !== 'song' && seconds <= 0) return fire()
    const isFading = app.isPlaying() && seconds < fade
    app.setFade(isFading ? Math.max(0, seconds / fade) ** 1.5 : 1)
    draw()
    const wait = isFading ? .2 : Math.min(seconds - fade, ends === 'song' ? 2 : 15, seconds)
    next = setTimeout(tick, Math.max(100, wait * 1000))
  }
  function start(what) {
    ends = what === 'song' ? what : app.steady() + what * 60000
    app.count('timer.used')
    drawn = ''
    tick()
    app.toast(what === 'song' ? `The timer ${then()} when this song ends` : `The timer ${then()} in ${what === 60 ? '1 hour' : `${what} ${what === 1 ? 'minute' : 'minutes'}`}`)
  }
  function cancel() {
    ends = undefined
    clearTimeout(next)
    app.setFade(1)
    draw()
  }
  function longer() {
    if (ends === undefined) return
    const seconds = left()
    ends = ends === 'song' ? app.steady() + (seconds === Infinity ? 0 : seconds * 1000) + 600000 : Math.max(ends, app.steady()) + 600000
    drawn = ''
    tick()
  }
  /** The time is up. `isOver`: the song ended just now, and the app waits after it. */
  function fire(isOver) {
    ends = undefined
    clearTimeout(next)
    draw()
    if (app.isGuest()) app.leaveRoom() // the other person may still be awake
    const hadMusic = app.isPlaying(), hadSounds = !hadMusic && !isOver && app.option('trayAmbientNap') === 1 && app.ambient?.isOn()
    if (!isOver && hadMusic) {
      app.setFade(0)
      app.toggle()
    } else if (hadSounds) app.ambient.toggle() // nothing else was to be heard
    setTimeout(() => app.setFade(1), 1200) // it is quiet by then
    if (app.option('trayNapThen') === 1) setTimeout(() => app.tellApp('quit'), 400) // what was heard is saved by then
    else app.toast(isOver || hadMusic ? 'The sleep timer paused the music' : hadSounds ? 'The sleep timer ended the ambient sounds' : 'The sleep timer is over', 8000)
  }

  function fill() {
    const focused = box.contains(document.activeElement) ? document.activeElement.dataset.way : undefined, seconds = left()
    const way = (label, name, action) => {
      const button = textButton(label, () => { box.hidePopover(); action() })
      button.dataset.way = name
      return button
    }
    const head = make('h3', 'Sleep timer'), parts = [head]
    if (ends !== undefined) {
      head.append(make('small', ends === 'song' ? 'Stops when this song ends' : `Until ${new Date(Date.now() + seconds * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`))
      const row = make('div', '', 'times')
      row.append(textButton('+10 minutes', () => { longer(); fill() }), way('Cancel it', 'cancel', () => { cancel(); app.toast('The sleep timer is off') }))
      row.style.gridTemplateColumns = '1fr 1fr'
      parts.push(row)
    } else {
      const row = make('div', '', 'times'), ending = make('div', '', 'times'), form = make('form'), own = Object.assign(make('input'), { type: 'number', min: 1, max: 720, value: Math.min(720, Math.max(1, Number(localStorage.trayNapOwn) || 45)), ariaLabel: 'Minutes', required: true })
      row.append(...[[15, '15 min'], [30, '30 min'], [60, '1 hour']].map(([time, label]) => way(label, String(time), () => start(time))))
      const song = way('When this song ends', 'song', () => start('song'))
      song.disabled = !canEnd()
      song.style.gridColumn = '1 / -1'
      ending.append(song)
      form.append(own, make('span', 'minutes'), Object.assign(make('button', 'Start'), { type: 'submit' }))
      form.onsubmit = event => {
        event.preventDefault()
        const time = Math.min(720, Math.max(1, Math.round(Number(own.value))))
        localStorage.trayNapOwn = time
        box.hidePopover()
        start(time)
      }
      parts.push(row, ending, form)
    }
    const field = (name, label) => {
      const input = app.optionField(name), change = input.onchange
      input.ariaLabel = label
      input.addEventListener('change', () => { drawn = ''; tick() })
      input.onchange = change
      return app.line(label, input)
    }
    parts.push(field('trayNapThen', 'Then'), field('trayNapFade', 'Fade out at the end'))
    box.replaceChildren(...parts)
    if (focused) box.querySelector(`[data-way="${focused}"]`)?.focus()
  }
  function open(anchor) {
    if (box.matches(':popover-open')) return box.hidePopover()
    fill()
    box.showPopover()
    const at = anchor?.checkVisibility?.() && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0), isRound = app.shape() === 2
    const below = at.bottom + 6 + box.offsetHeight < innerHeight - 8
    if (app.form === 'bar') placeIn(box, at)
    else box.style.left = `${isRound ? (innerWidth - box.offsetWidth) / 2 : Math.max(8, Math.min(innerWidth - 8 - box.offsetWidth, at.right - box.offsetWidth))}px`
    if (app.form !== 'bar') box.style.top = `${isRound ? (innerHeight - box.offsetHeight) / 2 : Math.max(8, below ? at.bottom + 6 : Math.min(innerHeight - 8 - box.offsetHeight, at.top - 6 - box.offsetHeight))}px`
    box.querySelector('button')?.focus()
  }
  const isSong = () => ends === 'song'
  app.on('state', () => { if (ends !== undefined) tick() })
  for (const event of ['layout', 'page']) app.on(event, () => { drawn = ''; draw() })
  app.on('options', () => { if (ends !== undefined) { drawn = ''; tick() } })
  app.on('song', () => {
    if (isSong() && app.isGuest() && guestSong && guestSong !== app.current()?.id && app.time < 5) fire() // the host went on to the next one before this side heard the end
    guestSong = app.current()?.id
  })
  let guestSong
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ends !== undefined) tick() })
  return {
    open, start, cancel, longer, get left() { return left() }, get isOn() { return ends !== undefined },
    /** A song ended. Returns whether the music stops here. */
    ended() {
      if (!isSong()) return false
      fire(true)
      return true
    },
  }
}

// ---------- holding or dragging a song to a playlist ----------

function newSongHold(app) {
  const { $ } = app, KEEP = 600000 // how long the list of playlists is used again
  let lists, listsAt = -Infinity, isDown = false
  const songOf = target => {
    const item = target.closest?.('.item, .place'), song = item?.track
    return song?.id && song.title && !/^(VL|UC|MPRE|MPLA|radio:|file:)/.test(song.id) && !target.closest('.add, .more, .soon, input') ? song : undefined
  }
  async function load(track) {
    if (!app.loginKey()) return []
    if (lists && performance.now() - listsAt < KEEP) return lists
    listsAt = performance.now()
    lists = app.playlistsFor(track).then(async found => {
      const pictures = new Map(), page = await Promise.race([app.api('browse', { browseId: 'FEmusic_liked_playlists' }).catch(() => undefined), new Promise(done => setTimeout(done, 700))])
      for (const item of app.find(page, 'musicTwoRowItemRenderer')) pictures.set(app.find(item, 'browseId')[0]?.replace(/^VL/, ''), app.thumb(item.thumbnailRenderer))
      return found.map(list => ({ ...list, picture: pictures.get(list.id.replace(/^VL/, '')) }))
    })
    const mine = lists
    mine.catch(() => { if (lists === mine) lists = undefined })
    return mine
  }
  async function open(event, track) {
    const anchor = { x: event.clientX, y: event.clientY }, title = 'Add to a playlist'
    if (!app.loginKey()) {
      if (!app.friends.length) return app.toast('Sign in to add songs to your playlists')
      return void openBubbles(app, anchor, app.friends.map(friend => ({ label: `For ${friend.name}`, picture: friend.face?.picture, words: [...friend.name][0]?.toUpperCase(), action: () => app.addForFriend(friend, track) })), { title: 'Add to a playlist for', held: isDown })
    }
    let found
    try { found = await load(track) } catch (error) { return app.toast(`Couldn't load your playlists. ${error.message}`) }
    openBubbles(app, anchor, [
      ...found.map(({ name, id, picture }) => /^(VL)?(LM|LL)$/.test(id) ? { label: name, icon: 'like', action: () => app.addToPlaylist({ name, id }, track) }
        : { label: name, picture: picture && app.sized(picture, 120), words: picture ? undefined : [...name][0]?.toUpperCase(), action: () => app.addToPlaylist({ name, id }, track) }),
      { label: 'New playlist', icon: 'plus', action: () => { listsAt = -Infinity; app.newPlaylist(track) } },
    ], { title, held: isDown })
  }
  const isOn = () => app.option('trayHold') === 1
  for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, ({ target }) => { if (end !== 'blur' || target === window) isDown = false }, { capture: true }) // other blurs are of a button
  let ahead
  /** The list is asked for while the button is still down, so that it is there in time. */
  function prepare(track) {
    isDown = true
    clearTimeout(ahead)
    ahead = setTimeout(() => { if (isDown) load(track).catch(() => {}) }, 160)
  }
  const starts = (event, track) => {
    if (!isOn() || !isOnYouTube(track)) return false
    prepare(track)
    return true
  }
  let held
  onHold($('list'), event => {
    $('list').onpointerup?.() // no dragging of the row from here on
    open(event, held)
  }, { also: event => starts(event, held = songOf(event.target)) })
  for (const element of [$('pictures'), $('title').parentElement]) onHold(element, event => open(event, app.current()), { also: event => !app.compact && app.page === 'player' && starts(event, app.current()) })
  $('list').addEventListener('pointerdown', event => {
    const track = !app.sorting && event.pointerType === 'mouse' && !event.button && isOn() && songOf(event.target)
    if (!track) return
    const done = new AbortController(), { signal } = done
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => done.abort(), { capture: true, signal })
    addEventListener('pointermove', move => {
      if (!move.buttons || $('list').classList.contains('dragging')) return done.abort()
      if (Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) < 9) return
      done.abort()
      open(move, track)
    }, { capture: true, passive: true, signal })
  })
  return { open, forget() { listsAt = -Infinity } }
}

// ---------- what can have a key ----------

Object.assign(MORE.actions, {
  play: { label: 'Play or pause', group: 'Playback', keys: 'Space', run: app => app.toggle() },
  next: { label: 'Next song', group: 'Playback', keys: 'Ctrl+ArrowRight', run: app => app.next() },
  previous: { label: 'Previous song', group: 'Playback', keys: 'Ctrl+ArrowLeft', run: app => app.previous() },
  back10: { label: '10 seconds back', group: 'Playback', keys: 'KeyJ', run: app => app.skip(-10) },
  ahead10: { label: '10 seconds ahead', group: 'Playback', keys: 'KeyL', run: app => app.skip(10) },
  louder: { label: 'Louder', group: 'Playback', keys: 'Ctrl+ArrowUp', run: app => app.setVolume(app.volume + 5) },
  quieter: { label: 'Quieter', group: 'Playback', keys: 'Ctrl+ArrowDown', run: app => app.setVolume(app.volume - 5) },
  mute: { label: 'Sound off or on', group: 'Playback', keys: 'KeyM', run: app => app.mute() },
  like: { label: 'Like this song', group: 'Playback', keys: 'Ctrl+KeyL', run: app => { if (app.current()) app.$('like').click() } },
  shuffle: { label: 'Shuffle', group: 'Playback', keys: 'Ctrl+KeyS', run: app => app.$('shuffle').click() },
  repeat: { label: 'Repeat', group: 'Playback', keys: 'Ctrl+KeyR', run: app => app.$('repeat').click() },
  timer: { label: 'Sleep timer', group: 'Playback', keys: 'Ctrl+KeyT', run: app => app.openTimer() },
  lyrics: { label: 'Lyrics', group: 'Pages', keys: 'Ctrl+KeyY', run: app => {
    if (!app.current()) return
    app.setCompact(false)
    app.show('player')
    app.$('lyrics').click()
  } },
  visualizer: { label: 'Visualizer on or off', group: 'Visualizer and background', keys: 'Shift+KeyV', run: app => {
    if (!app.current()) return
    if (app.page !== 'player') app.show('player')
    app.$('visualizer').click()
  } },
  nextVisual: { label: 'Next visualizer style', group: 'Visualizer and background', keys: 'Ctrl+Shift+KeyV', run: app => { if (!app.$('visual').hidden) app.$('visual').click() } },
  queue: { label: 'Queue', group: 'Pages', keys: 'Ctrl+KeyQ', run: app => app.$('queue').click() },
  search: { label: 'Search', group: 'Pages', keys: 'Ctrl+KeyF', run: app => {
    if (app.page === 'player') app.show('browse')
    app.$('query').focus()
    app.$('query').select()
  } },
  settings: { label: 'Settings', group: 'Pages', keys: 'Ctrl+Comma', run: app => app.$('options').click() },
  hub: { label: 'Hub', group: 'Pages', keys: 'Ctrl+KeyH', run: app => app.library() },
  radio: { label: 'Live radio', group: 'Pages', keys: 'Ctrl+KeyD', run: app => app.$('radio').click() },
})

MORE.parts.push(app => {
  const { $ } = app
  app.timer = newSleepTimer(app)
  app.songHold = newSongHold(app)

  // A link that is pasted anywhere counts, not only in the search field.
  document.addEventListener('paste', event => {
    if (app.compact || event.defaultPrevented || event.target.closest?.('input, textarea, [contenteditable]')) return
    const text = event.clipboardData?.getData('text').trim() ?? ''
    if (!app.readLink(text)) return
    if (app.page === 'player') app.show('browse')
    app.searchFor(text)
  })

  // The buttons beside the time.
  const row = app.make('div', '', 'moments'), skips = [['back10', -10, '10 seconds back'], ['ahead10', 10, '10 seconds ahead']].map(([id, by, title]) => Object.assign(app.textButton('', () => app.skip(by), 'soft'), { id, title, ariaLabel: title, innerHTML: app.ICONS[id] }))
  const times = $('times')
  times.replaceWith(row)
  row.append(skips[0], times, skips[1])
  const draw = () => document.documentElement.classList.toggle('skips', app.option('traySkips') === 1)
  app.on('options', draw)
  app.on('options', app.shareQueue) // the host may have stopped or started to share it
  draw()
})

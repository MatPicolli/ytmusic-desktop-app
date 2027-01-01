// Round menus that float up around a button, like the one for the layouts and the one for the playlists. They are made
// after the Popit menu of LittleBigPlanet: a soft bubble that grows out of the button, with a round entry for each choice.
MORE.styles.push(`
  .popit { inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; background: none; color: var(--ink); cursor: default; touch-action: none }
  .popit > * { position: absolute } .popit .skins { border-radius: 50% }
  /* Two shapes that are not quite round turn against each other, which looks like one that wobbles, and costs next to nothing. */
  .popit .skin { position: absolute; inset: 0; border-radius: 46% 54% 52% 48% / 53% 47% 54% 46%; background: color-mix(in srgb, var(--bg) 93%, var(--accent)); box-shadow: 0 6px 22px #0006, inset 0 0 0 1.500px color-mix(in srgb, var(--accent) 55%, transparent); animation: popit-turn 11s linear infinite }
  .popit .skin + .skin { inset: 3px; border-radius: 53% 47% 47% 53% / 46% 52% 48% 54%; background: color-mix(in srgb, var(--bg) 82%, var(--accent)); box-shadow: none; opacity: .6; animation-direction: reverse; animation-duration: 8s }
  .popit .shine { position: absolute; left: 21%; top: 6.500%; width: 30%; height: 11%; border-radius: 50%; rotate: -22deg; background: linear-gradient(#ffffff80, #fff0); pointer-events: none }
  @keyframes popit-turn { to { rotate: 1turn } }
  .popit .drop-let { border-radius: 50%; background: color-mix(in srgb, var(--bg) 88%, var(--accent)); box-shadow: 0 2px 6px #0005, inset 0 0 0 1.500px color-mix(in srgb, var(--accent) 55%, transparent); pointer-events: none }
  .popit .orb { position: absolute; width: var(--size); height: var(--size); min-width: 0; padding: 0; border-radius: 50%; color: var(--ink); background: var(--bg); box-shadow: 0 2px 7px #0005, inset 0 0 0 1px var(--line), inset 0 2px 2px light-dark(#fff, #ffffff40); transition: scale .18s cubic-bezier(.3, 1.700, .6, 1), background-color .15s, color .15s; animation: popit-float 3.400s ease-in-out infinite alternate; animation-delay: var(--late) }
  @keyframes popit-float { from { translate: 0 -1.500px } to { translate: 0 2px } }
  .popit .orb:is(:hover, :focus-visible, .over) { scale: 1.16; z-index: 1; color: var(--bg); background: var(--own, var(--accent)) } .popit.held .orb:hover:not(.over) { scale: none }
  .popit .orb:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px } .popit .orb svg { width: 46%; height: 46% }
  .popit .orb > i { display: grid; place-items: center; width: 100%; height: 100%; font-style: normal; font-weight: 600; font-size: calc(var(--size) * .44); line-height: 1; white-space: nowrap } .popit .orb > i.long { font-size: calc(var(--size) * .26) }
  .popit .orb > img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; box-shadow: inset 0 0 0 1px var(--line) } .popit .orb:is(:hover, :focus-visible, .over) > img { box-shadow: 0 0 0 3px var(--own, var(--accent)) }
  .popit .orb[aria-current=true]::before { content: ""; position: absolute; inset: -4px; border: 2px solid var(--own, var(--accent)); border-radius: 50% } .popit .orb[style*='--own'] svg { color: color-mix(in srgb, var(--own) 75%, var(--ink)) } .popit .orb:is(:hover, :focus-visible, .over) svg { color: inherit }
  .popit .orb > small { position: absolute; top: calc(100% + 3px); left: 50%; translate: -50% 0; max-width: var(--wide); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.500px; font-weight: 600; line-height: 13px; color: var(--ink); pointer-events: none }
  .popit .middle { display: grid; place-content: center; justify-items: center; gap: 4px; text-align: center; pointer-events: none } .popit .middle b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; max-width: 100%; overflow: hidden; overflow-wrap: anywhere; font-size: 13px; font-weight: 600; line-height: 1.250 } .popit .tight b { font-size: 11px; -webkit-line-clamp: 2 }
  .popit .turns { display: flex; align-items: center; font-size: 11px; font-variant-numeric: tabular-nums; pointer-events: auto } .popit .turns button { min-width: 24px; height: 24px; border-radius: 50%; color: var(--ink) } .popit .turns button:is(:hover, .over) { background: var(--accent); color: var(--bg) } .popit .turns svg { width: 14px; height: 14px }
`)

const HOLD = 450 // milliseconds until it counts as holding
let isHolding = false // from then until the mouse button is let go
let closeBubbles // the one that is open

/** Calls `action(event)` when `element` is held with the mouse or a finger, without moving, and swallows the click that would follow.
 *  `also(event)` can look at the start of it and return whether it counts, for example where in a list it was.
 *  A button answers to the right mouse button and the menu key too. */
function onHold(element, action, { also } = {}) {
  element.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || also && !also(event)) return
    const view = element.ownerDocument.defaultView, done = new AbortController(), { signal } = done, { clientX, clientY } = event
    let isHeld = false
    const swallow = click => { click.preventDefault(); click.stopImmediatePropagation() }
    const timer = setTimeout(() => {
      if (!element.isConnected) return done.abort()
      isHeld = isHolding = true
      view.addEventListener('click', swallow, { capture: true, signal })
      action(event)
    }, HOLD)
    const stop = () => {
      clearTimeout(timer)
      if (isHeld) setTimeout(() => { isHolding = false; done.abort() }) // the click comes right after this
      else done.abort()
    }
    view.addEventListener('pointermove', move => { if (!isHeld && Math.hypot(move.clientX - clientX, move.clientY - clientY) > 6) stop() }, { capture: true, passive: true, signal })
    for (const end of ['pointerup', 'pointercancel']) view.addEventListener(end, stop, { capture: true, signal })
    view.addEventListener('blur', stop, { signal }) // only of the window, not of what had the focus in it
  })
  if (element.matches('button')) element.addEventListener('contextmenu', event => {
    event.preventDefault()
    if (!isHolding && (!also || also(event))) action(event)
  })
}

/** Opens a round menu beside `anchor`, an element or { x, y }. `entries` are { label, icon (a name in ICONS) | picture (an address) |
 *  words (an emoji or letters), action, isNow, color }. `size` is how large the entries are, where there is room for that.
 *  `held` says that the mouse button is still down: letting go over an entry then chooses it. Returns { close() }. */
function openBubbles(app, anchor, entries, { title = '', size = 48, held = isHolding, onClose } = {}) {
  closeBubbles?.()
  const home = anchor.ownerDocument ?? document, view = home.defaultView, make = (kind, className) => Object.assign(home.createElement(kind), { className })
  const before = home.activeElement, done = new AbortController(), { signal } = done
  const root = make('div', 'popit'), skins = make('div', 'skins'), middle = make('div', 'middle'), words = make('b', ''), turns = make('div', 'turns'), number = make('span', '')
  const box = anchor.getBoundingClientRect?.(), rides = anchor.ownerDocument && anchor !== home.body
  let page = -1, pages = 1, orbs = [], drops = [], round // where the bubble is: { x, y, far } and how the entries fit in
  let isClosed = false, over, turnSoon

  root.popover = 'manual' // the others close when the mouse button that opened this one is let go
  root.role = 'menu'
  root.ariaLabel = title || 'Menu'
  skins.append(make('i', 'skin'), make('i', 'skin'), make('i', 'shine'))
  const arrow = (name, step) => {
    const button = Object.assign(make('button', ''), { type: 'button', title: step > 0 ? 'More' : 'Back', ariaLabel: step > 0 ? 'More' : 'Back', innerHTML: app.ICONS[name], onclick: () => turn(step) })
    button.step = step
    return button
  }
  turns.append(arrow('back', -1), number, arrow('ahead', 1))
  middle.append(words, turns)
  root.append(skins, middle)

  /** Finds the largest bubble that this window has room for, and puts it beside the anchor. */
  function measure() {
    const { x: left, y: top, width, height } = roomIn(view), isRound = home.documentElement.classList.contains('circle')
    const most = Math.min(width, height) - (isRound ? 34 : 10)
    if (most < 130) return // the bar makes room for it in a moment
    const fits = Math.min(size, Math.max(34, most * .2)), named = most >= 262 && entries.length > 0
    const count = reach => Math.max(3, Math.floor(2 * Math.PI * reach / (fits + (named ? 24 : 9))))
    const edge = fits / 2 + (named ? 20 : 10), largest = most / 2 - edge
    const needed = Math.max(46 + fits / 2, Math.min(8, entries.length) * (fits + (named ? 24 : 9)) / (2 * Math.PI)), reach = Math.min(largest, needed), far = reach + edge
    const from = rides && anchor.isConnected ? anchor.getBoundingClientRect() : box ?? new DOMRect(anchor.x, anchor.y)
    const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }, middleX = left + width / 2, middleY = top + height / 2
    // A step from the anchor towards the middle of the window, as far as that still is inside.
    const way = Math.hypot(middleX - start.x, middleY - start.y) || 1, step = Math.min(way, far + from.height / 2 + 14)
    const keep = (at, from, length) => Math.max(from + far + 5, Math.min(from + length - far - 5, at))
    const x = isRound ? middleX : keep(start.x + (middleX - start.x) / way * step, left, width), y = isRound ? middleY : keep(start.y + (middleY - start.y) / way * step, top, height)
    return { x, y, far, reach, start, size: fits, named, most: Math.min(8, count(reach)) }
  }
  function put(element, x, y, length, high = length) {
    Object.assign(element.style, { left: `${x - length / 2}px`, top: `${y - high / 2}px`, width: `${length}px`, height: `${high}px` })
  }
  const say = entry => { words.textContent = entry?.label ?? title }
  const calm = () => app.calm.matches

  function orbFor(entry, i, count) {
    const orb = Object.assign(make('button', 'orb'), { type: 'button', role: 'menuitem', ariaLabel: entry.label, title: entry.label })
    if (entry.isNow) orb.ariaCurrent = 'true'
    if (entry.color) orb.style.setProperty('--own', entry.color)
    orb.style.setProperty('--late', `${-i * .9}s`)
    if (entry.picture) {
      const picture = Object.assign(make('img', ''), { alt: '', draggable: false, onerror() { this.replaceWith(letters(entry.label.slice(0, 1))) } })
      picture.src = entry.picture
      orb.append(picture)
    } else if (entry.icon) orb.innerHTML = app.ICONS[entry.icon] ?? ''
    else orb.append(letters(entry.words ?? entry.label.slice(0, 1)))
    if (round.named) orb.append(Object.assign(make('small', ''), { textContent: entry.label }))
    const angle = 2 * Math.PI * i / count, x = Math.sin(angle) * round.reach, y = -Math.cos(angle) * round.reach - (round.named ? 6 : 0)
    put(orb, round.x + x, round.y + y, round.size)
    orb.away = [x, y]
    orb.entry = entry
    orb.onclick = () => choose(orb)
    orb.onpointerenter = orb.onfocus = () => say(entry)
    orb.onpointerleave = () => say(orbs.find(orb => orb === home.activeElement && orb.matches(':focus-visible'))?.entry)
    return orb
  }
  const letters = value => Object.assign(make('i', [...value].length > 2 ? 'long' : ''), { textContent: value })

  function draw(way = 1) {
    const at = page * round.most, shown = entries.slice(at, at + round.most), focused = orbs.includes(home.activeElement)
    for (const orb of orbs) orb.remove()
    orbs = shown.map((entry, i) => orbFor(entry, i, Math.max(shown.length, pages > 1 ? round.most : 0)))
    middle.before(...orbs)
    over = undefined
    say()
    number.textContent = `${page + 1}/${pages}`
    turns.hidden = pages < 2
    root.style.setProperty('--size', `${round.size}px`)
    root.style.setProperty('--wide', `${Math.min(104, 2 * round.reach * Math.sin(Math.PI / Math.max(3, orbs.length)) - 4)}px`) // as far as the next one
    if (focused) orbs[0].focus()
    if (!calm()) orbs.forEach((orb, i) => orb.animate([{ opacity: 0, transform: `translate(${-orb.away[0]}px, ${-orb.away[1]}px) rotate(${-50 * way}deg) scale(.2)` }, {}], { duration: 420, delay: 40 + i * 24, easing: 'cubic-bezier(.3, 1.600, .55, 1)', fill: 'backwards' }))
  }
  function turn(step) {
    if (pages < 2) return
    page = (page + step + pages) % pages
    draw(step)
  }
  function place() {
    const now = measure(), isFirst = !round
    root.style.visibility = now ? '' : 'hidden'
    if (!now || !isFirst && ['x', 'y', 'far'].every(key => now[key] === round[key])) return
    round = now
    const { x, y, far, start } = round, inner = 2 * (round.reach - round.size / 2 - 7)
    put(skins, x, y, 2 * far)
    put(middle, x, y, inner * .92)
    middle.classList.toggle('tight', inner < 92)
    // Smaller and smaller ones lead back to the button.
    for (const drop of drops) drop.remove()
    const gap = Math.hypot(x - start.x, y - start.y) - far
    drops = (gap < 12 ? [] : [[.72, 9], [.36, 6], [.08, 4]].filter(([, length]) => gap > length * 2)).map(([part, length]) => {
      const drop = make('i', 'drop-let'), to = gap * part / (gap + far)
      put(drop, start.x + (x - start.x) * to, start.y + (y - start.y) * to, length * 1.6)
      return drop
    })
    skins.before(...drops)
    pages = Math.ceil(entries.length / round.most) || 1
    page = Math.max(0, Math.floor(Math.max(0, entries.findIndex(({ isNow }) => isNow)) / round.most))
    draw()
    if (isFirst && !calm()) {
      skins.animate([{ transform: `translate(${start.x - x}px, ${start.y - y}px) scale(.08)`, opacity: .4 }, { transform: 'scale(1.060, .96)', opacity: 1, offset: .55 }, { transform: 'scale(.975, 1.030)', offset: .78 }, {}], { duration: 460, easing: 'ease-out' })
      drops.forEach((drop, i) => drop.animate([{ opacity: 0, scale: .1 }, {}], { duration: 260, delay: (drops.length - i) * 50, easing: 'cubic-bezier(.3, 1.700, .6, 1)', fill: 'backwards' }))
    }
    if (isFirst && !held) (orbs.find(orb => orb.ariaCurrent) ?? orbs[0])?.focus({ focusVisible: before?.matches(':focus-visible') ?? false })
  }

  function choose(orb) {
    close(orb)
    orb.entry.action?.(orb.entry)
  }
  /** It pops: the skin bursts outwards and a few drops fly off. */
  function close(chosen) {
    if (isClosed) return
    isClosed = true
    done.abort()
    clearTimeout(turnSoon)
    if (closeBubbles === close) closeBubbles = undefined
    if (root.contains(home.activeElement)) before?.focus({ preventScroll: true })
    onClose?.()
    root.inert = true
    if (!round || calm() || home.hidden) return root.remove()
    const { x, y, far } = round, options = { duration: 190, easing: 'ease-out', fill: 'forwards' }
    skins.animate([{}, { transform: 'scale(1.140)', opacity: 0 }], options)
    for (const element of [middle, ...drops]) element.animate([{}, { opacity: 0 }], { ...options, duration: 90 })
    for (const orb of orbs) orb.animate([{}, orb === chosen ? { transform: 'scale(1.500)', opacity: 0 } : { transform: `translate(${orb.away[0] * .3}px, ${orb.away[1] * .3}px) scale(.3)`, opacity: 0 }], { ...options, duration: orb === chosen ? 190 : 140 })
    for (let i = 0; i < 9; i++) {
      const drop = make('i', 'drop-let'), angle = i * 2 * Math.PI / 9 + .2
      put(drop, x + Math.cos(angle) * far * .94, y + Math.sin(angle) * far * .94, 5 + i % 3 * 3)
      root.append(drop)
      drop.animate([{}, { transform: `translate(${Math.cos(angle) * 22}px, ${Math.sin(angle) * 22 + 6}px) scale(.2)`, opacity: 0 }], { ...options, duration: 240 })
    }
    setTimeout(() => root.remove(), 250)
  }

  /** What is below the mouse while its button is still down: an entry, or an arrow, which turns the page after a moment. */
  function pointAt(x, y) {
    const now = home.elementFromPoint(x, y)?.closest('.popit .orb, .popit .turns button')
    if (now === over) return
    over?.classList.remove('over')
    now?.classList.add('over')
    over = now
    clearTimeout(turnSoon)
    if (now?.step) turnSoon = setTimeout(function again() { turn(now.step); turnSoon = setTimeout(again, 900) }, 450)
    say(now?.entry)
  }
  const listen = (event, action, options) => view.addEventListener(event, action, { signal, ...options })
  if (held) {
    root.classList.add('held')
    listen('pointermove', event => pointAt(event.clientX, event.clientY), { capture: true, passive: true })
    for (const event of ['pointerup', 'pointercancel']) listen(event, ({ clientX, clientY, type }) => {
      if (!held) return
      held = false
      root.classList.remove('held')
      clearTimeout(turnSoon)
      if (type === 'pointerup') pointAt(clientX, clientY)
      over?.classList.remove('over')
      if (type === 'pointerup' && over?.entry) choose(over)
    }, { capture: true })
  }
  root.onpointerdown = event => {
    event.stopPropagation() // it moves the window otherwise
    if (!event.target.closest('button, .skins, .middle')) close()
  }
  let wheelSum = 0, wheelAt = 0
  root.onwheel = ({ deltaY, deltaMode, timeStamp }) => { // a touchpad sends many small steps, as in keys.js
    if (wheelSum * deltaY < 0 || timeStamp - wheelAt > 300) wheelSum = 0
    wheelAt = timeStamp
    wheelSum += deltaMode ? deltaY * 40 : deltaY
    if (Math.abs(wheelSum) < 50) return
    turn(Math.sign(wheelSum))
    wheelSum = 0
  }
  root.oncontextmenu = event => event.preventDefault()
  listen('resize', place)
  listen('blur', () => { if (!held) close() })
  listen('keydown', event => {
    const at = orbs.indexOf(home.activeElement), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Tab: event.shiftKey ? -1 : 1 }[event.key]
    if (event.key === 'Escape') close()
    else if (event.key === 'PageDown' || event.key === 'PageUp') { turn(event.key === 'PageDown' ? 1 : -1); orbs[0].focus() }
    else if (event.key === 'Home' || event.key === 'End') orbs.at(event.key === 'End' ? -1 : 0)?.focus()
    else if (step) {
      const next = at < 0 ? step > 0 ? 0 : orbs.length - 1 : at + step
      if (orbs[next]) orbs[next].focus()
      else if (pages > 1) { turn(step); orbs.at(step > 0 ? 0 : -1).focus() }
      else orbs.at(step > 0 ? 0 : -1)?.focus()
    } else {
      if (event.key === 'Enter' || event.key === ' ') event.stopImmediatePropagation() // the button itself hears of it, and no shortcut
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
  }, { capture: true })

  home.body.append(root)
  root.showPopover()
  closeBubbles = close
  place()
  return { close: () => close() }
}

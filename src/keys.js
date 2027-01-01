// The keys and mouse buttons for everything that has one: what they do, the list in the settings, and the overview.

const KEY_GROUPS = ['Playback', 'Layouts', 'Visualizer and background', 'Ambient sounds', 'Games', 'Pages'] // in this order, and then any others
const TYPED_IN = 'textarea, [contenteditable], input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=button], [type=submit])'
const KEY_WORDS = {
  Space: 'Space', ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Enter: 'Enter', NumpadEnter: 'Num Enter', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'Page up', PageDown: 'Page down',
  CapsLock: 'Caps Lock', ScrollLock: 'Scroll Lock', PrintScreen: 'Print', Pause: 'Pause', NumLock: 'Num Lock', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,', ContextMenu: 'Menu key',
  Mouse0: 'Click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Back button', Mouse4: 'Forward button', WheelUp: 'Wheel up', WheelDown: 'Wheel down', '?': '?',
}
const KEY_SIGNS = { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=', IntlBackslash: '<', IntlRo: '/' } // as on an American keyboard, if the one of the user isn't known

/** What the other files don't have. A letter alone is only for what does no harm if someone just types: nothing that makes a sound or changes a look. */
Object.assign(MORE.actions, {
  dislike: { label: "Don't like this song", group: 'Playback', keys: '', run: app => { if (app.current()) app.$('dislike').click() } },
  toPlaylist: { label: 'Add this song to a playlist', group: 'Playback', keys: 'Ctrl+KeyP', run: app => { if (isOnYouTube(app.current())) app.addSomewhere(app.$('play'), app.current()) } },
  likeThis: { label: 'Radio with songs like this one', group: 'Playback', keys: '', run: app => { if (isOnYouTube(app.current())) app.startRadio(app.current()) } },
  'window.pin': { label: 'Detach the window, or put it back', group: 'Layouts', keys: '', run: app => { if (!['bar', 'full'].includes(app.form)) app.$('pin').click() } },
  'window.shape': { label: 'Next shape of the compact player', group: 'Layouts', keys: 'Shift+Digit2', run(app) {
    if (app.form !== 'compact') return app.setLayout('compact')
    app.setOption('trayCompactShape', (app.option('trayCompactShape') + 1) % app.OPTIONS.trayCompactShape[2].length)
    app.applyPin()
  } },
  'window.dark': { label: 'Dark or light', group: 'Layouts', keys: '', run: app => setChoice(app, 'trayDark', Number(!app.option('trayDark'))) },
  'window.close': { label: 'Close to the tray', group: 'Layouts', keys: '', run: app => app.$('close').click() },
  visualBefore: { label: 'Visualizer style before', group: 'Visualizer and background', keys: '', run: app => onVisual(app, () => {
    const i = (app.option('trayVisualStyle') + STYLES.length - 1) % STYLES.length
    setStyle(i)
    app.redrawVisual()
    app.toast(STYLES[i], 700)
  }) },
  visualColors: { label: 'Next colors of the visualizer', group: 'Visualizer and background', keys: 'Shift+KeyC', run: app => onVisual(app, () => nextChoice(app, 'trayVisualColors', 'Colors')) },
  visualMoves: { label: 'Next color movement of the visualizer', group: 'Visualizer and background', keys: 'Ctrl+Shift+KeyC', run: app => onVisual(app, () => nextChoice(app, 'trayVisualChange', 'Color movement')) },
  visualByItself: { label: 'Change the visualizer style by itself, on or off', group: 'Visualizer and background', keys: '', run(app) {
    const on = Number(!app.option('trayVisualCycle'))
    setChoice(app, 'trayVisualCycle', on)
    app.toast(on ? 'The style of the visualizer changes by itself' : 'The style of the visualizer stays', 1500)
  } },
  background: { label: 'Background effect on or off', group: 'Visualizer and background', keys: 'Shift+KeyB', run(app) {
    const now = app.option('trayScene'), last = Number(localStorage.trayLastScene)
    if (now) localStorage.trayLastScene = now
    const next = now ? 0 : SCENES[last] ? last || 1 : 1
    setChoice(app, 'trayScene', next)
    app.toast(now ? 'Background effect off' : `Background: ${SCENES[next]}`, 900)
  } },
  backgroundNext: { label: 'Next background effect', group: 'Visualizer and background', keys: 'Ctrl+Shift+KeyB', run(app) {
    const next = app.option('trayScene') % (SCENES.length - 1) + 1
    setChoice(app, 'trayScene', next)
    app.toast(`Background: ${SCENES[next]}`, 900)
  } },
  'game.back': { label: 'Back to the match', group: 'Games', keys: 'Shift+KeyG', run: app => { if (!app.games.goOn()) app.openPage('Games') } },
  'game.flip': { label: 'Turn the board around', group: 'Games', keys: 'KeyT', run: app => app.games.flip() },
  'game.signal': { label: 'Next kind of signal', group: 'Games', keys: '', run: app => nextChoice(app, 'trayGamePing', 'Signal') },
  recent: { label: 'Recently played', group: 'Pages', keys: '', run: app => app.$('recent').click() },
  profile: { label: 'Social', group: 'Pages', keys: '', run: app => app.$('profile').click() },
  player: { label: 'Player or library', group: 'Pages', keys: 'KeyP', run: app => { if (app.current() && !app.compact) app.$('swap').click() } },
  keys: { label: 'All keys at a glance', group: 'Pages', keys: '?', run: app => app.keys.show() },
})
const LATE_ACTIONS = Object.keys(MORE.actions) // listed after the more usual ones of the files that come later
const PAGE_KEYS = { Games: 'KeyG', Ambient: 'Ctrl+KeyE' } // at first, for pages that other files added. Each of these gets an action
/** Changes a setting, also where it is on screen. */
function setChoice(app, name, value) {
  app.setOption(name, value)
  for (const field of document.querySelectorAll(`#list select[name=${name}]`)) field.value = value
}
function nextChoice(app, name, words) {
  const names = app.OPTIONS[name][2], next = (app.option(name) + 1) % names.length
  setChoice(app, name, next)
  app.toast(`${words}: ${names[next]}`, 900)
}
function onVisual(app, action) {
  if (app.$('visual').hidden) app.toast('Switch the visualizer on first', 2000)
  else action()
}

MORE.settings['Keys and mouse'] = { trayKeyList: ['Keys in the app'] }
Object.assign(MORE.hints, {
  'Keys and mouse': 'Press ? anywhere to see all of them at a glance.',
  trayKeyList: 'While the window is in front. Click a key to change it: press another one, a mouse button (not the left one alone), or turn the wheel with Ctrl, Alt or Shift',
})
Object.assign(MORE.icons, {
  keyboard: 'M3 6.500h18v11H3zM6.500 10h.01M10 10h.01M14 10h.01M17.500 10h.01M8 14h8',
  keyBack: 'M8.500 13.500L4.500 9.500l4-4M4.500 9.500H14a5 5 0 0 1 0 10h-3',
  keyOff: 'M7 7l10 10M17 7L7 17',
})
MORE.styles.push(`
  .option:has(> .keylist) { flex-wrap: wrap; gap: 8px 0; padding-top: 10px } .keylist { width: 100%; padding-bottom: 10px } .keyfind { display: flex; gap: 6px } .option .keyfind input { flex: 1; min-width: 0; width: 0 !important; height: 32px; padding: 0 10px; border: 0; border-radius: 10px; background: var(--bg); text-align: left; cursor: text; user-select: text; font: inherit; color: inherit } .keyfind button { flex: none }
  .keylist > div + div { margin-top: 6px } .group .keylist .foldpart { padding: 0 } .keyrow { display: flex; align-items: center; gap: 2px; min-height: 36px } .keyrow + .keyrow { border-top: 1px solid var(--line) } .keyrow > span { flex: 1; min-width: 0; padding-right: 8px; font-size: 13px; line-height: 1.25 }
  .group .keyrow button { flex: none; min-width: 24px; height: 26px; padding: 0 } .group .keyrow .keychip { max-width: 148px; min-width: 52px; padding: 0 9px; border-radius: 8px; font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; text-align: center; box-shadow: inset 0 0 0 1px var(--line), 0 1px 0 var(--line) } .keyrow .keychip.none { font-weight: 400; opacity: .6 }
  .keyrow .keychip.waits { color: var(--bg) !important; background: var(--accent) !important; opacity: 1 } .keyrow .mini { background: none !important; box-shadow: none !important; opacity: .55 } .keyrow .mini:is(:hover, :focus-visible) { opacity: 1 } .keyrow .mini svg { width: 15px; height: 15px } .keyrow .mini.gone { visibility: hidden } .keychip + .mini { margin-left: 2px } .keyrow .mini.gone:has(+ .keychip) { display: none }
  .keyclash { margin: 0 0 8px; padding: 9px 11px !important; border-radius: 11px; background: color-mix(in srgb, var(--accent) 18%, var(--bg)); font-size: 12.500px; line-height: 1.4 } .keyclash div { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px } .group .keyclash button { height: 28px; padding: 0 11px; font-size: 12px } .chess :is(.keyclash, .keychip, .keyfind input) { border-radius: 4px !important } .chess .keyrow button::before { display: none }
  .keysheet { margin: auto; width: min(640px, 100vw - 24px); max-height: calc(100vh - 24px); padding: 0; border: 1px solid var(--line); border-radius: 18px; overflow: hidden; background: var(--bg); color: inherit; box-shadow: 0 10px 34px #0005; outline: none } .keysheet[open] { display: flex; flex-direction: column } .keysheet::backdrop { background: #0006; border-radius: var(--round, 34px) } .crystal .keysheet { box-shadow: var(--edge), 0 10px 34px #0005 } .chess .keysheet { border-radius: 6px }
  .keysheet > div:first-child { flex: none; display: flex; align-items: center; gap: 6px; padding: 10px 10px 8px 18px } .keysheet h2 { flex: 1; font-size: 16px; font-weight: 600 } .keysheet > div:first-child button { height: 32px; padding: 0 12px } .keysheet > div:first-child button:not(.soft) { background: var(--tint) }
  .keysheet section { min-width: 0; break-inside: avoid; padding-bottom: 12px } .keysheet h3 { padding-bottom: 3px; font-size: 12px; font-weight: 600; opacity: .7 } .keyall { overflow-y: auto; scrollbar-width: thin; padding: 0 18px 6px; columns: 250px; column-gap: 28px; outline-offset: -2px } .keyall p { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 27px; font-size: 13px; line-height: 1.25 }
  .keysheet kbd { flex: none; padding: 2px 7px; border-radius: 6px; font: inherit; font-size: 11.500px; font-weight: 600; background: var(--tint); box-shadow: inset 0 0 0 1px var(--line) }
  .circle .keysheet { width: 232px; max-height: 214px } .circle .keyall { padding: 0 12px 6px } .circle .keysheet > div:first-child { padding: 6px 6px 4px 12px } .circle .keysheet h2 { font-size: 13px }
  .isbar .keysheet::backdrop { background: none } .isbar .keysheet { max-height: 300px; max-width: 420px } .isbar[data-room=up] .keysheet { margin: auto auto calc(50vh + 36px) } .isbar[data-room=down] .keysheet { margin: calc(50vh + 36px) auto auto } .isbar[data-room=left] .keysheet { margin: auto calc(50vw + 36px) auto auto } .isbar[data-room=right] .keysheet { margin: auto auto auto calc(50vw + 36px) } .stands .keysheet { width: 290px }
`)

let keyLayout // what is printed on the keys, by their code. Undefined until the browser has told it
/** How a key reads that is saved as 'Ctrl+KeyM': for this keyboard, 'Ctrl + M'. */
function keyName(keys) {
  if (!keys) return ''
  const parts = keys.split('+'), code = parts.pop(), number = /^Numpad(\d)$/.exec(code)?.[1]
  const printed = KEY_WORDS[code] ?? (number ? `Num ${number}` : keyLayout?.get(code)?.toUpperCase() ?? KEY_SIGNS[code] ?? code.replace(/^(Key|Digit)/, ''))
  return [...parts, printed].join(' + ')
}
/** What an event is called in the settings. '?' is one of its own, because it is on another key on each keyboard. */
function keysOf(event) {
  const isWheel = event.type === 'wheel', isKey = !isWheel && event.code !== undefined, { ctrlKey, altKey, shiftKey, metaKey } = event
  if (isKey && event.key === '?' && !ctrlKey && !altKey) return '?'
  const what = isWheel ? (event.deltaY || event.deltaX) < 0 ? 'WheelUp' : 'WheelDown' : isKey ? event.code : `Mouse${event.button}`
  return what && [ctrlKey && 'Ctrl', altKey && 'Alt', shiftKey && 'Shift', metaKey && 'Meta', what].filter(Boolean).join('+')
}
/** Why something can't be a key for the app, or undefined if it can. */
function whyNot(keys) {
  const parts = keys.split('+'), code = parts.pop(), isPlain = !parts.length || parts.join() === 'Shift'
  if (parts.includes('Meta')) return 'Keys together with the Windows key belong to Windows.'
  if (['Escape', 'Tab'].includes(code) || keys === 'Alt+F4' || keys === 'Alt+Space') return `${keyName(keys)} always does the same, so it can't be changed.`
  if (isPlain && /^(Enter|NumpadEnter|Arrow\w+|Home|End|Page\w+|Backspace|Delete)$/.test(code)) return 'This key is for moving around in lists, menus and games. Hold Ctrl or Alt as well.'
  if (/^Ctrl\+Key[ACVX]$/.test(keys)) return 'These keys are for copying and pasting.'
  if (keys === 'Mouse0' || keys === 'Mouse2') return 'The left and the right button alone are for clicking. Hold Ctrl, Alt or Shift as well.'
  if (/^Wheel/.test(code) && !parts.length) return 'The wheel alone is for scrolling. Hold Ctrl, Alt or Shift as well.'
}

/** Keeps which key does what, listens for them in all windows, and has the list and the overview. */
function newKeys(app) {
  const { $, make, textButton, ICONS } = app, actions = MORE.actions
  let ofAction, ofKeys, count // by the name of the action and by the keys, and how many actions there were then

  // ---------- which key does what ----------

  const ownKeys = () => {
    const saved = readSaved('trayActionKeys', {})
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? Object.fromEntries(Object.entries(saved).filter(([name, keys]) => name in actions && typeof keys === 'string' && (!keys || /^(Ctrl\+)?(Alt\+)?(Shift\+)?(\w+|\?)$/.test(keys) && !whyNot(keys)))) : {}
  }
  const firstKeys = name => actions[name].keys ?? ''
  /** What the user chose comes first. Of two that want the same, the later one gets none. */
  function learn() {
    const all = Object.keys(actions)
    if (ofAction && count === all.length) return
    count = all.length
    ofAction = {}
    ofKeys = new Map()
    const own = ownKeys(), give = (name, keys) => {
      ofAction[name] = keys && !ofKeys.has(keys) ? keys : ''
      if (ofAction[name]) ofKeys.set(keys, name)
    }
    for (const name of all) if (name in own) give(name, own[name])
    for (const name of all) if (!(name in own)) give(name, firstKeys(name))
    listenWheel()
  }
  const keyOf = name => { learn(); return ofAction[name] ?? '' }
  const holderOf = keys => { learn(); return ofKeys.get(keys) }
  /** `keys` is '' for none, and undefined for the ones at first. */
  function setKeys(name, keys) {
    const own = ownKeys(), holder = holderOf(keys ??= firstKeys(name))
    const put = (name, keys) => { if (keys === firstKeys(name)) delete own[name]; else own[name] = keys }
    if (keys && holder && holder !== name) put(holder, '')
    put(name, keys)
    save('trayActionKeys', own)
    ofAction = undefined
    learn()
    app.count('keys.changed')
    app.emit('keys')
  }
  function resetKeys() {
    delete localStorage.trayActionKeys
    ofAction = undefined
    learn()
    app.emit('keys')
  }

  // ---------- listening ----------

  const views = new Map() // the windows, each with the signal for when it closes
  let isKeyed = true // the keyboard was used last to move around, not the mouse
  let asking // while the settings wait for a key: what to do with it
  let swallowing = false // the rest of a mouse click that did something
  let wheelEnds, wheelSum = 0, wheelAt = 0
  const isRealApp = location.hostname === 'music.youtube.com'

  function run(name, event) {
    if (event.type !== 'pointerdown') event.preventDefault()
    if (event.repeat && !actions[name].repeats && !/^(louder|quieter|back10|ahead10)$/.test(name)) return
    try { actions[name].run(app) } catch (error) { console.error(error) }
  }
  /** Whether the place where the keyboard is wants this key for itself. */
  function isTaken(event, name) {
    const { target, code, ctrlKey, altKey } = event, isPlain = !ctrlKey && !altKey, isHigh = /^F\d+$/.test(code)
    if (document.querySelector('dialog[open]')) return true
    if (!target.closest) return false
    if (target.closest(TYPED_IN)) return !isHigh && (isPlain || event.getModifierState('AltGraph') || /^(Arrow\w+|Home|End|Backspace|Delete|Key[ACVXYZ])$/.test(code))
    if (isHigh || !isPlain) return false
    if (target.closest('[popover]')) return true
    if (code === 'Space') return Boolean(target.closest('input, select, .match') || isKeyed && target.closest('button, summary, a[href], [role=button], [role=radio], [role=slider]:not(#ring)'))
    return Boolean(target.closest('select')) || app.page === 'Games' && /^Digit[1-5]$/.test(code) && name !== 'game.ping' // the dice
  }
  /** The browser inside of the app would load the page again, go back a page, or open a window to print, and the music would stop. */
  const isOfBrowser = ({ code, ctrlKey, altKey, shiftKey }) => /^(F3|F5|F7)$/.test(code) || altKey && !ctrlKey && /^Arrow(Left|Right)$/.test(code) || ctrlKey && !altKey && (/^Key[FGJOPRSU]$/.test(code) && !(shiftKey && code !== 'KeyR'))
  const isModifier = ({ key }) => ['Control', 'Shift', 'Alt', 'AltGraph', 'Meta'].includes(key)
  function pressed(event) {
    if (event.beside || asking) return
    if (!event.defaultPrevented && !event.isComposing && !isModifier(event)) {
      const keys = keysOf(event), name = holderOf(keys)
      if (name && !isTaken(event, name)) run(name, event)
    }
    if (isRealApp && isOfBrowser(event)) event.preventDefault()
  }
  /** Before anyone else hears of it. */
  function pressing(event) {
    if (event.beside) return
    swallowing = false
    if (/^(Tab|Arrow\w+)$/.test(event.key)) isKeyed = true
    if (!asking) return
    if (event.key === 'Tab') return asking.stop()
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.key === 'Escape') return asking.stop(true)
    if (isModifier(event) || event.repeat) return
    const keys = keysOf(event)
    if (!keys) return asking.say('This key has no name, so it can\'t be used.')
    const { altKey, ctrlKey, shiftKey, keyCode } = event, [sum, code] = app.option('trayHotkey') ? (localStorage.trayKeys ?? '3,77').split(',').map(Number) : []
    if (sum === altKey * 1 + ctrlKey * 2 + shiftKey * 4 && code === keyCode) return asking.say('These keys open and close the window from any program. Choose others, or change that one first.')
    asking.take(keys)
  }
  function clicked(event) {
    if (event.beside) return
    isKeyed = swallowing = false
    const isOwn = event.button === 1 || event.button > 2 || event.ctrlKey || event.altKey || event.shiftKey, keys = keysOf(event)
    if (asking) {
      if (!isOwn) return asking.chip.contains(event.target) ? undefined : asking.stop()
      swallow(event)
      return asking.take(keys)
    }
    const name = isOwn && event.pointerType !== 'touch' && holderOf(keys)
    if (!name || document.querySelector('dialog[open]')) return
    if (name === 'game.ping') { // only on a board
      if (!app.games?.view()?.box.contains(event.target)) return
    } else if (event.target.closest?.(TYPED_IN)) return
    swallow(event)
    run(name, event)
  }
  /** Not preventDefault(): then there would be no 'mouseup' to stop, with which the browser goes back a page. */
  function swallow(event) {
    event.stopImmediatePropagation()
    swallowing = true
  }
  function rest(event) {
    if (event.beside) return
    if (swallowing) {
      event.preventDefault()
      event.stopImmediatePropagation()
    } else if (isRealApp && event.button > 2) event.preventDefault() // the browser would go back or forward a page
  }
  function wheeled(event) {
    if (!event.ctrlKey && !event.altKey && !event.shiftKey) return
    const keys = keysOf(event), name = asking ? undefined : holderOf(keys), far = event.deltaY || event.deltaX
    if (!far || !asking && !name || name === 'game.ping' && !app.games?.view()?.box.contains(event.target)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (asking) return asking.take(keys)
    // A touchpad sends many small steps.
    if (wheelSum * far < 0 || event.timeStamp - wheelAt > 300) wheelSum = 0
    wheelAt = event.timeStamp
    wheelSum += event.deltaMode ? far * 40 : far
    if (Math.abs(wheelSum) < 50) return
    wheelSum = 0
    run(name, event)
  }
  /** A page that listens to the wheel scrolls less smoothly, so this is only on while it has something to do. */
  function listenWheel() {
    const isNeeded = Boolean(asking) || [...ofKeys?.keys() ?? []].some(keys => keys.includes('Wheel'))
    if (isNeeded === Boolean(wheelEnds)) return
    wheelEnds?.abort()
    wheelEnds = isNeeded ? new AbortController() : undefined
    if (isNeeded) for (const [view, signal] of views) view.addEventListener('wheel', wheeled, { capture: true, passive: false, signal: AbortSignal.any([wheelEnds.signal, ...signal ? [signal] : []]) })
  }
  /** Listens in a window until `signal`. The ones beside the player are told by layouts.js. */
  function hear(view, signal) {
    views.set(view, signal)
    signal?.addEventListener('abort', () => views.delete(view))
    const on = (type, action, more) => view.addEventListener(type, action, { signal, ...more })
    on('keydown', pressing, { capture: true })
    on('keydown', pressed)
    on('pointerdown', clicked, { capture: true })
    for (const type of ['mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu']) on(type, rest, { capture: true })
    on('pointerup', () => { if (swallowing) setTimeout(() => { swallowing = false }, 80) }, { capture: true })
    on('pointerover', nameKeys, { passive: true })
    if (wheelEnds) view.addEventListener('wheel', wheeled, { capture: true, passive: false, signal: AbortSignal.any([wheelEnds.signal, ...signal ? [signal] : []]) })
  }

  // ---------- keys in the titles of the buttons ----------

  const BUTTONS = { play: 'play', next: 'next', previous: 'previous', back10: 'back10', ahead10: 'ahead10', like: 'like', dislike: 'dislike', shuffle: 'shuffle', repeat: 'repeat', lyrics: 'lyrics', queue: 'queue', visualizer: 'visualizer', swap: 'player', home: 'hub', radio: 'radio', profile: 'profile', recent: 'recent', options: 'settings', pin: 'window.pin', shape: 'window.shape', close: 'window.close' }
  const pageAction = new Map() // by the name of a page: one that another file made, or else one from here
  const actionOf = ({ id, dataset }) => id === 'compact' ? `layout.${{ window: 'compact', full: 'full' }[app.form] ?? 'window'}` : dataset.page ? pageAction.get(dataset.page) : dataset.layout ? `layout.${dataset.layout}` : BUTTONS[id]
  /** Only written when the mouse comes, because the titles change all the time. "Hold for ..." comes after the key. */
  function nameKeys({ target }) {
    const button = target.closest?.('button[title]'), name = button && actionOf(button)
    if (!name || !button.title) return
    const plain = button.keyTitle ? button.title.replace(button.keyTitle, '') : button.title, keys = keyName(keyOf(name))
    button.keyTitle = keys && ` (${keys})`
    const title = plain.replace(/(?=\. Hold )|$/, () => button.keyTitle)
    if (button.title !== title) button.title = title
  }

  // ---------- the list in the settings ----------

  /** The actions in their groups, as [title, [names]]. */
  function grouped() {
    const all = Object.keys(actions).filter(name => !name.startsWith('layout.') || hasLayout(name.slice(7))).sort((a, b) => LATE_ACTIONS.includes(a) - LATE_ACTIONS.includes(b)), titles = [...new Set([...KEY_GROUPS, ...all.map(name => actions[name].group ?? 'Others')])]
    return titles.map(title => [title, all.filter(name => (actions[name].group ?? 'Others') === title)]).filter(([, names]) => names.length)
  }
  const small = (icon, label, action) => Object.assign(textButton('', action, 'mini'), { innerHTML: ICONS[icon], title: label, ariaLabel: label })
  function list() {
    const box = make('div', '', 'keylist'), find = Object.assign(make('input'), { type: 'search', placeholder: 'Find an action', ariaLabel: 'Find an action or a key' }), all = make('div')
    const none = make('p', 'Nothing has this name or key.'), reset = textButton('Reset all', async () => {
      if (!await app.ask('Give every action its first key again?', 'Reset all')) return
      resetKeys()
    }), rows = new Map()
    const top = make('div', '', 'keyfind')
    top.append(find, textButton('See all', () => show()), reset)
    box.setAttribute('role', 'group')
    for (const [title, names] of grouped()) {
      all.append(app.foldAway(`keys ${title}`, title, ...names.map(name => {
        const { label } = actions[name], row = make('div', '', 'keyrow'), chip = textButton('', () => asking?.chip === chip ? asking.stop() : wait(name, row, chip), 'keychip')
        const back = small('keyBack', `First key again for: ${label}`, () => change(name, firstKeys(name), row, chip)), off = small('keyOff', `No key for: ${label}`, () => { setKeys(name, ''); chip.focus() })
        row.append(make('span', label), back, chip, off)
        rows.set(name, { row, chip, back, off, label })
        return row
      })))
    }
    const draw = () => {
      for (const [name, { chip, back, off, label }] of rows) {
        const keys = keyOf(name), words = keyName(keys)
        if (asking?.chip !== chip) chip.textContent = words || 'None'
        chip.classList.toggle('none', !words)
        chip.title = words ? `${words}. Click to change it` : 'Click to give it a key'
        chip.ariaLabel = `${label}: ${words || 'no key'}. Change it`
        back.classList.toggle('gone', keys === firstKeys(name))
        back.title = `Back to ${keyName(firstKeys(name)) || 'no key'}`
        off.classList.toggle('gone', !keys)
      }
      reset.disabled = !Object.keys(ownKeys()).length
    }
    find.oninput = () => {
      const words = find.value.trim().toLowerCase(), close = text => text.toLowerCase().replace(/\s/g, ''), bare = close(words)
      for (const [title, names] of grouped()) for (const name of names) {
        const { row, label } = rows.get(name)
        row.hidden = Boolean(words) && !label.toLowerCase().includes(words) && !title.toLowerCase().includes(words) && !close(keyName(keyOf(name))).includes(bare)
      }
      for (const section of all.children) {
        section.hidden = ![...section.querySelectorAll('.keyrow')].some(row => !row.hidden)
        if (words) section.open = true
        else section.rest()
      }
      none.hidden = [...all.children].some(section => !section.hidden)
    }
    none.hidden = true
    box.append(top, all, none)
    draw()
    return Object.assign(box, { redraw: draw })
  }
  app.on('keys', () => $('list').querySelector('.keylist')?.redraw()) // one for all, or it would keep each list that ever was
  function wait(name, row, chip) {
    asking?.stop()
    row.parentNode.querySelector('.keyclash')?.remove()
    chip.textContent = 'Press a key\u2026'
    chip.classList.add('waits')
    const mine = asking = {
      chip,
      stop(hasFocus) {
        if (asking !== mine) return
        asking = undefined
        chip.classList.remove('waits')
        chip.textContent = keyName(keyOf(name)) || 'None'
        chip.onblur = null
        listenWheel()
        if (hasFocus) chip.focus()
      },
      say: words => app.toast(words, 6000),
      take(keys) {
        const reason = whyNot(keys)
        if (reason) return app.toast(reason, 6000) // and goes on waiting
        mine.stop(true)
        change(name, keys, row, chip)
      },
    }
    chip.onblur = () => setTimeout(() => { if (row.ownerDocument.activeElement !== chip) mine.stop() })
    chip.focus()
    learn()
    listenWheel()
  }
  /** Gives the action these keys. If another one has them, the user chooses. */
  function change(name, keys, row, chip) {
    row.parentNode.querySelector('.keyclash')?.remove()
    const holder = keys && holderOf(keys)
    if (holder === name) return
    if (!holder) {
      setKeys(name, keys)
      return chip.focus()
    }
    const note = make('div', `${keyName(keys)} is already the key for "${actions[holder].label}".`, 'keyclash'), ways = make('div'), close = () => { note.remove(); chip.focus() }
    note.setAttribute('role', 'alert')
    ways.append(textButton('Use it here instead', () => { setKeys(name, keys); close() }, 'strong'), textButton('Choose another', () => { note.remove(); wait(name, row, chip) }), textButton('Cancel', close))
    note.append(ways)
    note.onkeydown = event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    row.after(note)
    note.scrollIntoView({ block: 'nearest' })
    ways.firstChild.focus()
  }

  // ---------- all keys at a glance ----------

  function show() {
    document.querySelector('.keysheet')?.remove()
    const sheet = make('dialog', '', 'keysheet'), top = make('div'), all = make('div', '', 'keyall'), title = make('h2', 'Keys')
    const line = (label, keys) => {
      const row = make('p')
      row.append(make('span', label), make('kbd', keys))
      return row
    }
    const part = (title, rows) => {
      const section = make('section')
      section.append(make('h3', title), ...rows)
      return section
    }
    const close = Object.assign(textButton('', () => sheet.close(), 'soft'), { title: 'Close', ariaLabel: 'Close', innerHTML: ICONS.keyOff })
    top.append(title, textButton('Change', () => {
      sheet.close()
      app.settings('Keys and mouse')
    }), close)
    for (const [title, names] of grouped()) {
      const rows = names.filter(keyOf).map(name => line(actions[name].label, keyName(keyOf(name))))
      if (rows.length) all.append(part(title, rows))
    }
    const hotkey = app.option('trayHotkey') ? [line('Open or close the window from any program', (localStorage.trayKeys ?? '3,77,Ctrl + Alt + M').split(',').slice(2).join(','))] : []
    all.append(part('Always the same', [...hotkey, line('Close what is open, then the window', 'Esc'), line('5 seconds back or ahead, on the line of the song', '\u2190 \u2192'), line('Press the button that is marked', 'Enter'), line('From one button to the next', 'Tab')]))
    all.tabIndex = 0
    sheet.ariaLabel = 'Keys'
    sheet.append(top, all)
    sheet.onclose = () => sheet.remove()
    sheet.onclick = event => { if (event.target === sheet) sheet.close() } // beside it
    sheet.onkeydown = event => {
      if (event.key !== '?') return
      event.preventDefault()
      sheet.close()
    }
    document.body.append(sheet)
    roomIn(window) // where the bar has room for it
    sheet.showModal()
    drawCuts()
    close.focus()
    app.appear(sheet)
  }

  Object.assign(app, { keyOf, keyName })
  app.keys = {
    actions, show, list, hear, setKeys, resetKeys, learn,
    /** The label of what has the keys of this event, for the shortcut that works in every program. */
    holder: event => actions[holderOf(keysOf(event))]?.label,
  }
  for (const [name, { label }] of Object.entries(MORE.pages)) {
    const own = Object.keys(actions).find(other => actions[other].label === label)
    pageAction.set(name, own ?? `page.${name}`)
    if (!own) actions[`page.${name}`] = { label, group: 'Pages', keys: PAGE_KEYS[name] ?? '', run: () => app.openPage(name) }
  }
  hear(window)
  learn()
  navigator.keyboard?.getLayoutMap?.().then(map => {
    if (!map.size) return
    keyLayout = map
    app.emit('keys')
  }, () => {}) // then they read as on an American keyboard
}
MORE.fields.trayKeyList = app => app.keys.list()
MORE.parts.push(newKeys)

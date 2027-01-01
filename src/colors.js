// The color picker, the small buttons that explain a choice, and the mouse pointers of the app.

// ---------- colors as numbers ----------

/** Red, green and blue (0 to 255) from '#rrggbb', '#rgb', the same without the #, or 'rgb(1, 2, 3)'. Undefined if it is none of them. */
function readAnyColor(text) {
  const words = String(text).trim(), [, digits] = /^#?([\da-f]{6}|[\da-f]{3})$/i.exec(words) ?? []
  if (digits) return (digits.length === 3 ? [...digits].map(digit => digit + digit) : digits.match(/../g)).map(pair => parseInt(pair, 16))
  const [, ...parts] = /^(?:rgb\()?\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)?$/i.exec(words) ?? []
  return parts.length && parts.every(part => part <= 255) ? parts.map(Number) : undefined
}
const hexOfColor = parts => `#${parts.map(part => Math.max(0, Math.min(255, Math.round(part))).toString(16).padStart(2, '0')).join('')}`
/** Hue from 0 to 360, saturation and lightness from 0 to 100. */
function hslOfColor([red, green, blue]) {
  const most = Math.max(red, green, blue) / 255, least = Math.min(red, green, blue) / 255, light = (most + least) / 2, wide = most - least
  if (!wide) return [0, 0, light * 100]
  const [r, g, b] = [red / 255, green / 255, blue / 255], hue = most === r ? (g - b) / wide : most === g ? (b - r) / wide + 2 : (r - g) / wide + 4
  return [(hue * 60 + 360) % 360, wide / (1 - Math.abs(2 * light - 1)) * 100, light * 100]
}
function colorOfHsl(hue, strong, light) {
  const bright = light / 100, far = strong / 100 * Math.min(bright, 1 - bright)
  return [0, 8, 4].map(n => {
    const at = (n + hue / 30) % 12
    return 255 * (bright - far * Math.max(-1, Math.min(at - 3, 9 - at, 1)))
  })
}
const inkOn = ([red, green, blue]) => red * .3 + green * .59 + blue * .11 > 140 ? '#000' : '#fff'
const HUE_NAMES = [[12, 'red'], [42, 'orange'], [68, 'yellow'], [95, 'lime'], [158, 'green'], [190, 'turquoise'], [255, 'blue'], [290, 'purple'], [335, 'pink'], [361, 'red']]
/** What people would call it, for those who can't see or compare it. */
function nameOfColor(hue, strong, light) {
  if (light < 5) return 'Black'
  if (light > 96) return 'White'
  const isGray = strong < 9, shade = light < 32 ? 'Dark ' : light > 72 ? 'Light ' : ''
  const name = isGray ? 'gray' : HUE_NAMES.find(([end]) => hue < end)[1] === 'orange' && light < 42 ? 'brown' : HUE_NAMES.find(([end]) => hue < end)[1]
  return shade ? shade + name : name[0].toUpperCase() + name.slice(1)
}

// ---------- the picker ----------

const MOST_SAVED = 24, MOST_USED = 9
const colorsKept = name => { const all = readSaved(name, []); return Array.isArray(all) ? all.filter(color => /^#[\da-f]{6}$/.test(color)).slice(0, MOST_SAVED) : [] }
MORE.icons.pipette = 'M13.500 7l3.500 3.500M15 8.500l2.300-2.300a2.100 2.100 0 0 1 3 3L18 11.500M14.300 7.800l2 2-8.800 8.800-3.300 1 1-3.300zM4.200 19.600L3 21'
MORE.styles.push(`
  .picker, .explained { position: fixed; inset: auto; margin: 0; border: 1px solid var(--line); border-radius: 18px; background: var(--bg); color: var(--ink); box-shadow: 0 8px 30px #0005; scrollbar-width: thin; outline: none }
  .picker { width: 308px; max-width: calc(100vw - 8px); max-height: calc(100vh - 8px); overflow-y: auto; padding: 12px 14px 14px; font-size: 13px } .crystal :is(.picker, .explained) { box-shadow: var(--edge), 0 8px 30px #0005 } .chess :is(.picker, .explained) { border-radius: 6px }
  .picker h3 { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 9px; font-size: 14px; font-weight: 600 } .picker h3 small { flex: none; font-size: 12px; font-weight: 400; opacity: .7 }
  .pick-field { position: relative; height: 138px; border-radius: 11px; touch-action: none; cursor: crosshair; background: linear-gradient(#fff, #fff0 50%, #0000 50%, #000), linear-gradient(90deg, gray, hsl(var(--hue) 100% 50%)); box-shadow: inset 0 0 0 1px var(--line) }
  .pick-field i, .pick-hue i { position: absolute; width: 18px; height: 18px; margin: -9px; border: 2.500px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px #0009, inset 0 0 0 1px #0006; pointer-events: none } .pick-field i { background: var(--now) }
  .pick-row { display: flex; align-items: center; gap: 10px; margin: 11px 0 } .pick-both { flex: none; display: flex; width: 72px; height: 34px; border-radius: 10px; overflow: hidden; box-shadow: 0 0 0 1px var(--line) } .pick-both > * { flex: 1; min-width: 0 !important; height: 34px !important; border-radius: 0 !important; display: grid; place-items: center; font-size: 10px; font-weight: 600 }
  .pick-hue { position: relative; flex: 1; height: 16px; border-radius: 8px; touch-action: none; cursor: pointer; background: linear-gradient(90deg, red, #ff0, lime, cyan, blue, magenta, red); box-shadow: inset 0 0 0 1px var(--line) } .pick-hue i { top: 50%; background: hsl(var(--hue) 100% 50%) }
  .pick-row > button { flex: none; min-width: 34px; width: 34px; height: 34px; border-radius: 10px; background: var(--tint) } .pick-row > button svg { width: 19px; height: 19px }
  .pick-numbers { display: grid; grid-template-columns: 34px repeat(3, minmax(0, 1fr)); align-items: center; gap: 6px } .pick-numbers span { font-size: 12px; opacity: .75 } .pick-numbers input { width: 100%; height: 28px; margin: 0; padding: 0 8px; border: 0; border-radius: 9px; background: var(--tint); font: inherit; font-variant-numeric: tabular-nums; color: inherit; user-select: text; cursor: text } .pick-numbers input:first-of-type:not([type=number]) { grid-column: 2 / -1 }
  .pick-numbers [aria-invalid=true] { outline: 2px solid #d92638; outline-offset: -2px } .chess .pick-numbers input, .chess :is(.pick-field, .pick-both) { border-radius: 4px }
  .pick-kept { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px } .pick-kept b { width: 100%; font-size: 12px; font-weight: 600; opacity: .75 } .pick-kept span { position: relative; display: grid } .pick-kept button { min-width: 0; width: 25.500px; height: 25.500px; border-radius: 50% !important; box-shadow: inset 0 0 0 1px var(--line) !important } .pick-kept .plus { border: 1.500px dashed var(--ink); box-shadow: none !important; opacity: .7; font-size: 16px; line-height: 1 } .pick-kept .plus:disabled { opacity: .3; cursor: default }
  .pick-kept span button + button { position: absolute; top: -6px; right: -6px; width: 15px; height: 15px; font-size: 11px; line-height: 1; color: var(--bg); background: var(--ink); opacity: 0 } .pick-kept span:is(:hover, :focus-within) button + button { opacity: 1 }
  .pick-end { display: flex; justify-content: end; gap: 8px; margin-top: 12px } .pick-end button { height: 32px; padding: 0 16px; background: var(--tint) } .picker :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px } .pick-both :focus-visible { outline-offset: -3px }
  .option input[type=color][aria-expanded=true] { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 50% }
`)

/** Puts something that is open beside the element it belongs to, inside of the window or next to the bar. */
function placeNear(element, anchor) {
  const view = anchor.ownerDocument.defaultView, room = roomIn(view), box = anchor.getBoundingClientRect(), { offsetWidth, offsetHeight } = element
  if (room.side) return placeIn(element, box)
  const below = box.bottom + 8, above = box.top - 8 - offsetHeight, fits = below + offsetHeight <= room.height - 4
  Object.assign(element.style, {
    left: `${Math.max(4, Math.min(room.width - 4 - offsetWidth, box.right + 6 - offsetWidth))}px`,
    top: `${fits ? below : above >= 4 ? above : Math.max(4, room.height - 4 - offsetHeight)}px`,
  })
}

let picker // the open one: { field, close(keeps) }
/** Opens our own picker for a field of type color. The field hears 'input' while the color changes and 'change' at the end, as with the browser's. */
function openPicker(app, field) {
  if (picker) {
    const isSame = picker.field === field
    picker.close(true)
    if (isSame) return
  }
  const { make, textButton } = app, page = field.ownerDocument, view = page.defaultView, before = field.value, done = new AbortController(), { signal } = done
  const label = field.ariaLabel || field.title || field.closest('label')?.textContent.trim() || 'Color'
  const root = make('div', '', 'picker'), name = make('small'), title = make('h3', label), area = make('div', '', 'pick-field'), hue = make('div', '', 'pick-hue'), both = make('div', '', 'pick-both'), now = make('div', 'New'), old = textButton('Old', () => set(readAnyColor(before)))
  const numbers = make('div', '', 'pick-numbers'), saved = make('div', '', 'pick-kept'), used = make('div', '', 'pick-kept'), row = make('div', '', 'pick-row'), end = make('div', '', 'pick-end')
  const takeBack = field.beforePicking?.() // for a field whose color at first is none: how to have none again
  let [h, s, l] = hslOfColor(readAnyColor(before) ?? [0, 0, 0]), told = before, isWaiting = false, isClosed = false, toldAt = 0
  const hex = () => hexOfColor(colorOfHsl(h, s, l))

  const number = (words, most, change) => {
    const input = Object.assign(make('input'), { type: 'number', min: 0, max: most, step: 1, ariaLabel: words, title: words })
    input.oninput = () => {
      const value = input.valueAsNumber
      input.ariaInvalid = !(value >= 0 && value <= most)
      if (value >= 0 && value <= most) change(value, input)
    }
    return input
  }
  const code = Object.assign(make('input'), { type: 'text', maxLength: 24, spellcheck: false, autocomplete: 'off', ariaLabel: 'Hex, like #ff8800', title: 'Hex, like #ff8800' })
  code.oninput = () => {
    const color = readAnyColor(code.value)
    code.ariaInvalid = !color
    if (color) set(color, code)
  }
  const rgb = ['Red', 'Green', 'Blue'].map((words, i) => number(words, 255, (value, input) => set(rgb.map((other, n) => n === i ? value : Number(other.value) || 0), input)))
  const hsl = [['Hue', 360], ['Saturation (%)', 100], ['Lightness (%)', 100]].map(([words, most], i) => number(words, most, (value, input) => {
    [h, s, l] = [h, s, l].map((other, n) => n === i ? value : other)
    draw(input)
  }))
  numbers.append(make('span', 'Hex'), code, make('span', 'RGB'), ...rgb, make('span', 'HSL'), ...hsl)
  numbers.addEventListener('focusout', () => draw())

  /** Takes a color. The hue and the saturation stay when it has none, or the knobs would jump on the way through gray, black and white. */
  function set(color, from) {
    const [newHue, newStrong, newLight] = hslOfColor(color)
    if (newStrong > .01) h = newHue
    if (newLight > .01 && newLight < 99.99) s = newStrong
    l = newLight
    draw(from)
  }
  /** `from` is the field that the user types in, which stays as it is. */
  function draw(from) {
    const color = hex(), words = nameOfColor(h, s, l), parts = readAnyColor(color)
    root.style.setProperty('--hue', h)
    root.style.setProperty('--now', color)
    Object.assign(area.firstChild.style, { left: `${s}%`, top: `${100 - l}%` })
    hue.firstChild.style.left = `${h / 3.6}%`
    Object.assign(now.style, { background: color, color: inkOn(parts) })
    name.textContent = words
    area.ariaValueText = `Saturation ${Math.round(s)} %, lightness ${Math.round(l)} %, ${words}`
    area.ariaValueNow = Math.round(s)
    hue.ariaValueNow = Math.round(h)
    hue.ariaValueText = `${Math.round(h)}, ${nameOfColor(h, 100, 50)}`
    const shown = [[code, color], ...rgb.map((input, i) => [input, parts[i]]), ...hsl.map((input, i) => [input, Math.round([h, s, l][i])])]
    for (const [input, value] of shown) if (input !== from) {
      input.value = value
      input.ariaInvalid = false
    }
    if (isWaiting || isClosed) return
    isWaiting = true // the picker follows the mouse at once, and the page behind it up to 20 times a second: it may have to draw everything anew
    view.setTimeout(() => {
      isWaiting = false
      if (!isClosed) tell(hex())
    }, Math.max(0, toldAt + 50 - performance.now()))
  }
  function tell(color) {
    if (color === told) return
    field.value = told = color
    toldAt = performance.now()
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  function close(keeps) {
    if (isClosed) return
    if (!field.isConnected) keeps = true
    tell(keeps ? hex() : before)
    if (!keeps) takeBack?.()
    isClosed = true
    picker = undefined
    done.abort()
    const hadFocus = root.contains(page.activeElement)
    root.remove()
    field.ariaExpanded = false
    if (told !== before) {
      field.dispatchEvent(new Event('change', { bubbles: true }))
      save('trayColorsUsed', [told, ...colorsKept('trayColorsUsed').filter(color => color !== told)].slice(0, MOST_USED))
    }
    if (hadFocus && field.isConnected) field.focus({ preventScroll: true })
  }

  /** Lets the mouse and the arrow keys move a knob. `move` gets where the mouse is from 0 to 1, `step` how far to go. */
  function slider(element, words, move, step) {
    element.append(make('i'))
    Object.assign(element, { tabIndex: 0, role: 'slider', ariaLabel: words, title: words })
    element.onpointerdown = element.onpointermove = event => {
      if (event.type === 'pointerdown') {
        if (event.button) return
        element.setPointerCapture(event.pointerId)
      } else if (!element.hasPointerCapture(event.pointerId)) return
      const box = element.getBoundingClientRect(), part = value => Math.max(0, Math.min(1, value))
      move(part((event.clientX - box.left) / box.width), part((event.clientY - box.top) / box.height))
      draw()
    }
    element.onkeydown = event => {
      const far = event.shiftKey ? 10 : 1, way = { ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, far], ArrowDown: [0, -far], PageUp: [0, 10], PageDown: [0, -10], Home: [-1000, 0], End: [1000, 0] }[event.key]
      if (!way || event.ctrlKey || event.altKey) return
      event.preventDefault()
      step(...way)
      draw()
    }
  }
  const limit = (value, most) => Math.max(0, Math.min(most, value))
  slider(area, 'Saturation and lightness', (x, y) => { s = x * 100; l = 100 - y * 100 }, (x, y) => { s = limit(s + x, 100); l = limit(l + y, 100) })
  slider(hue, 'Hue', x => { h = x * 360 }, (x, y) => { h = limit(h + x + y, 360) })
  area.ariaRoleDescription = 'field for two values'
  Object.assign(hue, { ariaValueMin: 0, ariaValueMax: 360 })
  Object.assign(area, { ariaValueMin: 0, ariaValueMax: 100 })

  old.title = old.ariaLabel = `Back to the color from before, ${before}`
  Object.assign(old.style, { background: before, color: inkOn(readAnyColor(before) ?? [0, 0, 0]) })
  now.title = 'The new color'
  both.append(old, now)
  row.append(both, hue)
  if (view.EyeDropper && !sessionStorage.trayNoPipette) {
    const pipette = Object.assign(textButton('', async () => {
      const since = performance.now()
      try {
        const { sRGBHex } = await new view.EyeDropper().open({ signal })
        if (!isClosed) set(readAnyColor(sRGBHex) ?? readAnyColor(hex()))
      } catch (error) {
        // Where it isn't there, it says at once that the user has canceled it.
        if (isClosed || error.name === 'AbortError' && performance.now() - since > 400) return
        pipette.remove()
        sessionStorage.trayNoPipette = 1
        area.focus()
        app.toast("Colors can't be taken from the screen on this PC.")
      }
    }), { title: 'Take a color from the screen', ariaLabel: 'Take a color from the screen', innerHTML: app.ICONS.pipette })
    row.append(pipette)
  }

  const swatch = color => Object.assign(textButton('', () => set(readAnyColor(color))), { title: color, ariaLabel: `${nameOfColor(...hslOfColor(readAnyColor(color)))}, ${color}`, style: `background: ${color}` })
  function drawSaved() {
    const all = colorsKept('trayColors'), plus = textButton('+', () => {
      save('trayColors', [...all, hex()])
      app.count('color.saved')
      drawSaved()
      saved.querySelector('.plus').focus()
    }, 'plus')
    plus.disabled = all.length >= MOST_SAVED
    plus.title = plus.ariaLabel = plus.disabled ? `${MOST_SAVED} colors are saved, which is the most` : 'Save this color'
    plus.onpointerenter = plus.onfocus = () => { if (!plus.disabled && colorsKept('trayColors').includes(hex())) plus.title = 'This color is saved already' }
    const add = plus.onclick
    plus.onclick = () => { if (!colorsKept('trayColors').includes(hex())) add() }
    saved.replaceChildren(make('b', 'Saved colors'), ...all.map((color, i) => {
      const box = make('span'), pick = swatch(color), remove = () => {
        save('trayColors', all.filter((_, n) => n !== i))
        drawSaved()
        ;(saved.querySelectorAll('span > button:first-child')[Math.min(i, all.length - 2)] ?? saved.querySelector('.plus')).focus()
      }
      pick.title = `${color}. Delete takes it out`
      pick.onkeydown = event => { if (event.key === 'Delete') remove() }
      box.append(pick, Object.assign(textButton('\u00d7', remove), { title: 'Take it out', ariaLabel: `Take out ${color}`, tabIndex: -1 }))
      return box
    }), plus)
  }
  function drawUsed() {
    const all = colorsKept('trayColorsUsed')
    used.hidden = !all.length
    used.replaceChildren(make('b', 'Used lately'), ...all.map(swatch))
  }
  drawSaved()
  drawUsed()
  end.append(textButton('Cancel', () => close(false)), textButton('Done', () => close(true), 'strong'))
  title.append(name)
  Object.assign(root, { popover: 'manual', role: 'dialog', ariaLabel: `Color: ${label}`, tabIndex: -1 })
  root.append(title, area, row, numbers, saved, used, end)
  root.onkeydown = event => {
    const { key } = event
    if (key === 'Escape') close(false)
    else if (key === 'Enter' && event.target.matches('input, .pick-field, .pick-hue')) close(true)
    else if (key === 'Tab') {
      const all = [...root.querySelectorAll('button:not(:disabled, [tabindex="-1"]), input, [tabindex="0"]')], at = all.indexOf(page.activeElement)
      if (event.shiftKey ? at > 0 : at >= 0 && at < all.length - 1) return
      all.at(event.shiftKey ? -1 : 0).focus()
    } else return
    event.preventDefault()
    event.stopPropagation()
  }
  ;(field.closest('dialog') ?? page.body).append(root)
  root.showPopover()
  draw()
  placeNear(root, field)
  if (!app.calm.matches) app.appear(root, '0 6px')
  field.ariaExpanded = true
  area.focus({ preventScroll: true })
  const outside = ({ target }) => { if (!root.contains(target) && target !== field) close(true) }
  for (const each of new Set([page, document])) each.addEventListener('pointerdown', outside, { capture: true, signal })
  view.addEventListener('resize', () => placeNear(root, field), { signal })
  // The page with the field may go meanwhile, or move to the side window.
  const looks = setInterval(() => { if (!field.isConnected || field.ownerDocument !== page) close(true) }, 200)
  signal.addEventListener('abort', () => clearInterval(looks))
  picker = { field, close }
}

// ---------- what a choice means ----------

MORE.icons.info = 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 11v5M12 7.800h.01'
MORE.styles.push(`
  .info { display: inline-grid !important; place-items: center; vertical-align: -5px; min-width: 22px !important; width: 22px; height: 22px !important; padding: 0 !important; border-radius: 50% !important; background: none !important; box-shadow: none !important; opacity: .7 } .info:is(:hover, [aria-expanded=true]) { opacity: 1; color: var(--accent) } .info svg { width: 17px; height: 17px } .chess .info::before { display: none }
  .explained { width: 316px; max-width: calc(100vw - 8px); max-height: min(560px, 100vh - 8px); overflow-y: auto; padding: 12px 14px; font-size: 13px; line-height: 1.4 } .explained h3 { margin-bottom: 4px; font-size: 14px; font-weight: 600 }
  .explained dl { display: grid; gap: 2px } .explained dl > div { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 11px; align-items: center; margin: 0 -6px; padding: 6px; border-radius: 10px } .explained .now { background: var(--tint) } .explained .now dt::after { content: " \\2022  now"; font-weight: 400; color: var(--accent) }
  .explained dt { grid-column: 2; font-weight: 600 } .explained dd { grid-column: 2; margin: 0; opacity: .8 } .explained canvas { grid-row: 1 / 3; width: 76px; height: 38px; border-radius: 7px; image-rendering: pixelated; box-shadow: 0 0 0 1px var(--line) }
`)
/** A small round button that explains the choices of a setting. `entries` are { label: text }, or a list of { label, text, picture (an element) }.
 *  `now()` returns the label of the one that is chosen, and `onOpen(box)` is called when it is there and may return what to do when it closes.
 *  For a setting, put a function that makes it into MORE.info: it then stands beside the name. */
function infoButton(app, title, entries, { now, onOpen } = {}) {
  const button = app.textButton('', open, 'info')
  Object.assign(button, { title, ariaLabel: title, innerHTML: app.ICONS.info, ariaExpanded: false, ariaHasPopup: 'dialog' })
  let box, closedAt = 0
  function open(event) {
    event.preventDefault() // it may be inside of a label
    event.stopPropagation()
    if (box || Date.now() - closedAt < 250) return box?.hidePopover() // this click has just closed it
    const { make } = app, list = make('dl'), all = Array.isArray(entries) ? entries : Object.entries(entries).map(([label, text]) => ({ label, text })), chosen = now?.()
    const mine = box = make('div', '', 'explained')
    let stop
    Object.assign(mine, { popover: 'auto', role: 'dialog', ariaLabel: title, tabIndex: -1 })
    list.append(...all.map(({ label, text, picture }) => {
      const part = make('div', '', label === chosen ? 'now' : '')
      part.append(...picture ? [typeof picture === 'function' ? picture() : picture] : [], make('dt', label), make('dd', text))
      return part
    }))
    mine.append(make('h3', title), list)
    ;(button.closest('dialog') ?? button.ownerDocument.body).append(mine)
    mine.ontoggle = ({ newState }) => {
      if (newState === 'open') return
      closedAt = Date.now()
      box = undefined
      stop?.()
      button.ariaExpanded = false
      const hadFocus = mine.contains(document.activeElement)
      mine.remove()
      if (hadFocus && button.isConnected) button.focus({ preventScroll: true })
    }
    mine.showPopover()
    placeNear(mine, button)
    mine.focus({ preventScroll: true })
    button.ariaExpanded = true
    if (!app.calm.matches) app.appear(mine, '0 6px')
    stop = onOpen?.(mine)
    mine.querySelector('.now')?.scrollIntoView({ block: 'nearest' })
  }
  return button
}
/** One for the color modes: each is shown by the visualizer's own colors on a few bars with made-up music. */
function colorModeInfo(app, name, palette) {
  const wide = 32, high = 16
  const entries = CHANGES.map(label => ({ label, text: CHANGE_HELP[label], picture: () => Object.assign(document.createElement('canvas'), { width: wide, height: high, ariaHidden: true }) }))
  return infoButton(app, 'What the colors can do', entries, { now: () => CHANGES[app.option(name)], onOpen(box) {
    const colors = palette(), isStill = app.calm.matches, view = box.ownerDocument.defaultView
    const all = [...box.querySelectorAll('canvas')].map((canvas, i) => ({ change: CHANGES[i], pen: canvas.getContext('2d'), colors: newColors() }))
    const image = new ImageData(wide, high), pixels = new Uint32Array(image.data.buffer), jumps = new Float32Array(BANDS), loud = new Float32Array(BANDS)
    let time = 0, timer
    function step(seconds) {
      time += seconds
      // Four beats each from the bass and from the treble in turns, so that the modes that listen show what they listen to.
      const isLow = time % 4 < 2, beat = time * 2 % 1, kick = Math.exp(-beat * 5) * (isLow ? 1 : .15), hat = Math.exp(-(time * 4 % 1) * 4) * (isLow ? .15 : 1)
      for (let band = 0; band < BANDS; band++) {
        const low = Math.max(0, 1 - band / 11), treble = Math.max(0, (band - 15) / 17)
        jumps[band] = low * kick + treble * hat
        loud[band] = Math.min(1, .34 + .12 * Math.sin(band * 1.7 + time * 3) + .55 * jumps[band])
      }
      const ear = { low: .15 + .6 * kick, high: .15 + .6 * hat, loud: .35 + .5 * Math.max(kick, hat), beat: beat < seconds * 2 && isLow ? .9 : 0, hiss: hat * .9, drop: false }
      for (const each of all) each.colors.update(ear, jumps, colors, each.change, 4, seconds)
    }
    function draw() {
      for (const { pen, colors: { numbers } } of all) {
        for (let band = 0; band < wide; band++) for (let y = 0; y < high; y++) {
          const up = (high - y) / high
          pixels[y * wide + band] = numbers[band * 256 + (up <= loud[band] ? 70 + Math.min(185, up * 210) | 0 : 0)]
        }
        pen.putImageData(image, 0, 0)
      }
    }
    for (let i = 0; i < (isStill ? 41 : 1); i++) step(.05)
    draw()
    if (!isStill) timer = view.setInterval(() => {
      if (view.document.hidden) return
      step(.08)
      draw()
    }, 80)
    return () => view.clearInterval(timer)
  } })
}
Object.assign(MORE.info, {
  trayVisualChange: app => colorModeInfo(app, 'trayVisualChange', () => visualPalette(styleNow(), app.myColors(), app.coverColors)),
  trayFractalChange: app => colorModeInfo(app, 'trayFractalChange', () => {
    const name = Object.keys(PALETTES)[app.option('trayFractalColors')]
    return name === 'My colors' ? ownFractal() : name === 'Cover of the song' ? app.coverColors ?? app.myColors() : name === 'Highlight color' || !PALETTES[name] ? app.myColors() : PALETTES[name]
  }),
  trayVisualMorph: app => infoButton(app, 'How one style turns into the next', MORPH_HELP, { now: () => MORPHS[app.option('trayVisualMorph')] }),
})
// The same in words for other settings whose choices don't say it all.
for (const [name, title, choices, texts] of [
  ['trayVisualTurn', 'How the galaxy can turn', GALAXY_TURNS, ['All stars go around like on a wheel', 'Like a real galaxy: the stars near the middle overtake the others and pass through the arms', 'The arms slowly wind up around the middle and open again', 'It hardly turns by itself, and each strong beat gives it a push', 'Like a wheel too, but the other way around']],
  ['trayVisualDropFall', 'How the drops can fall', DROP_FALLS, ['Down, as without wind', 'All to the same side, as far as you choose below', 'Each drop has an angle of its own', 'Bass pushes them one way and treble the other', 'Gusts come and go, and the bass makes them stronger']],
  ['trayFallAngle', 'How rain and snow can fall', ANGLES, ['The harder the weather, the more they lean', 'All in one direction, which you choose below', 'Each one has an angle of its own', 'They swing to the other side with each beat', 'Gusts come and go, as strong as you choose below']],
  ['trayAmbientFocus', 'What to hear more of', ['Even', 'Music', 'Ambient', 'Own'], ['Both as loud as you have set them', 'The sounds get quieter while music plays', 'The music gets quieter while the sounds play', 'You choose below how loud each of them is']],
]) {
  MORE.info[name] = app => infoButton(app, title, Object.fromEntries(choices.map((choice, i) => [choice, texts[i] ?? ''])), { now: () => choices[app.option(name)] })
}

// ---------- mouse pointers ----------

const POINTERS = ["Windows' own", 'Soft round', 'Neon', 'Pixel', 'Vinyl', 'Chess knight', 'Music note', 'Big and clear', 'Highlight color'] // saved by their place
MORE.settings.Appearance = { ...MORE.settings.Appearance, trayPointer: ['Mouse pointer', 0, POINTERS] }
MORE.hints.trayPointer = 'For the whole app, also in the games. Rest the mouse on one to try it'

// What each pointer looks like, on 32 x 32, and the point that it points with.
const POINTER_SHAPES = {
  arrow: { path: 'M4 4l7.200 20.200L15 15.400l8.800-3.700z', spot: [3, 3] },
  hand: { path: 'M9.200 5a2.300 2.300 0 0 1 4.600 0v7c.7-1.300 3.600-1.100 3.900.6.8-1.100 3.500-.8 3.700.8.9-.9 3.200-.5 3.200 1.700V20c0 5.200-3 8.600-7.700 8.600-3.700 0-5.700-1.600-7.300-4.600l-3.700-6.300c-1.100-2 1.300-3.500 2.700-2l.6.7z', lines: 'M13.800 12v4.300M17.700 12.700v3.800M21.400 13.500v3.300', spot: [11, 3] },
  grab: { path: 'M8 15.500V8.700a2 2 0 0 1 4 0V6.500a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2.700a2 2 0 0 1 4 0V19c0 5.700-3 9.300-7.800 9.300-4 0-6-1.800-7.800-4.900l-3.700-5.300c-1.100-1.900 1.300-3.400 2.600-2z', lines: 'M12 8.700v6M16 7.500v7M20 10.200v4.500', spot: [15, 16] },
  grabbing: { path: 'M8 16v-2.400a2 2 0 0 1 4-.7 2 2 0 0 1 4-.5 2 2 0 0 1 4 .5 2 2 0 0 1 4 1.300V20c0 5-3 8.300-7.800 8.300-4 0-5.800-1.500-7.400-4.200l-2.600-4c-1-1.800.3-3.400 1.800-4.100z', lines: 'M12 13v3M16 12.400v3.400M20 13v3', spot: [15, 18] },
  text: { lines: 'M11.500 6c2.500 0 3.800.7 4.500 2 .7-1.300 2-2 4.500-2M16 8v16M11.500 26c2.500 0 3.800-.7 4.500-2 .7 1.300 2 2 4.500 2', isLine: true, spot: [16, 16] },
  cross: { lines: 'M16 4.500v7.500M16 20v7.500M4.500 16H12M20 16h7.500M16 16h.01', isLine: true, spot: [16, 16] },
  move: { path: 'M16 3.500l4.500 5h-3v6h6v-3l5 4.500-5 4.500v-3h-6v6h3l-4.500 5-4.500-5h3v-6h-6v3l-5-4.500 5-4.500v3h6v-6h-3z', spot: [16, 16] },
  ew: { path: 'M3.500 16L9.500 10v4h13v-4l6 6-6 6v-4h-13v4z', spot: [16, 16] },
}
for (const [kind, turn] of Object.entries({ ns: 90, nwse: 45, nesw: -45 })) POINTER_SHAPES[kind] = { ...POINTER_SHAPES.ew, turn }
// The same as small squares, two pixels wide each. The edge around them is added.
const POINTER_PIXELS = {
  arrow: [[1, 1], '#', '##', '###', '####', '#####', '######', '#######', '########', '#####', '## ##', '#  ##', '    ##', '    ##'],
  hand: [[5, 1], '   ##', '   ##', '   ##', '   ##', '   ##.##', '   ##.##.##', '## ##.##.##', '##.########', ' ##########', '  #########', '  ########', '   #######', '   ######'],
  grab: [[7, 7], '     ##', '  ##.##.##', '  ##.##.##', '  ##.##.##.##', '  ##.##.##.##', '  ##.##.##.##', '## ##########', '#############', ' ############', '  ###########', '  ##########', '   ########', '   #######'],
  grabbing: [[7, 7], '', '', '', '', '   ##.##.##', '  ##.##.##.##', '  ##.##.##.##', ' ############', ' ############', ' ############', '  ##########', '   ########', '   #######'],
  text: [[7, 7], '    ## ##', '      #', '      #', '      #', '      #', '      #', '      #', '      #', '      #', '      #', '      #', '      #', '    ## ##'],
  cross: [[7, 7], '      #', '      #', '      #', '      #', '', '', '####  #  ####', '', '', '      #', '      #', '      #', '      #'],
  move: [[7, 7], '      #', '     ###', '    #####', '      #', '  #   #   #', ' ##   #   ##', '#############', ' ##   #   ##', '  #   #   #', '      #', '    #####', '     ###', '      #'],
  ew: [[7, 7], '', '', '', '   #     #', '  ##     ##', ' ###     ###', '#############', ' ###     ###', '  ##     ##', '   #     #'],
  ns: [[7, 7], '      #', '     ###', '    #####', '   #######', '      #', '      #', '      #', '      #', '      #', '   #######', '    #####', '     ###', '      #'],
  nwse: [[7, 7], '#####', '####', '###', '## #', '#   #', '     #', '      #', '       #', '        #   #', '         # ##', '          ###', '         ####', '        #####'],
  nesw: [[7, 7], '        #####', '         ####', '          ###', '         # ##', '        #   #', '       #', '      #', '     #', '#   #', '## #', '###', '####', '#####'],
}
const SMALL_ARROW = 'M3.500 3.500l4.600 13L11 11l5.700-2.500z'
/** Looks by the name of the theme: the color inside, the edge, how wide that is, and for some what stands beside the arrow. `hand` is what changes over buttons. */
const POINTER_LOOKS = {
  'Soft round': { fill: '#fff', edge: '#26262b', hand: { fill: '#ffd9a8' } },
  Neon: { fill: '#120a33', edge: '#ff3ddb', glow: '#ff3ddb', hand: { edge: '#41f5ff', glow: '#41f5ff' } },
  Pixel: { fill: '#17171a', edge: '#fff', isPixel: true, hand: { fill: '#2b55e6' } },
  Vinyl: { fill: '#fff', edge: '#17171a', beside: isHand => `<g transform="translate(20.500 20.500)"><circle r="10" fill="#17171a" stroke="#fff"/><circle r="7.600" fill="none" stroke="#56565e" stroke-width=".8"/><circle r="5.600" fill="none" stroke="#56565e" stroke-width=".8"/><circle r="${isHand ? 4.600 : 3.600}" fill="${isHand ? '#ffb01f' : '#e5484d'}"/><circle r="1" fill="#fff"/></g>` },
  'Chess knight': { fill: '#fff6e4', edge: '#2a1509', beside: isHand => `<path transform="translate(8.500 8.800) scale(.98)" d="${PIECES.knight}" fill="${isHand ? '#f2b13c' : '#fff6e4'}" stroke="#2a1509" stroke-width="1.900" paint-order="stroke" stroke-linejoin="round"/>` },
  'Music note': { fill: '#fff', edge: '#2b2140', beside: isHand => `<path transform="translate(11 10)" d="${isHand ? 'M5.500 15.500V3.500l12-2.500v12.500M5.500 15.500a3 2.500 0 1 1-2.500-2.400 3.400 2.500 0 0 1 2.500 1.400M17.500 13.500a3 2.500 0 1 1-2.500-2.400 3.400 2.500 0 0 1 2.500 1.400M5.500 6.500l12-2.500' : 'M9 15V2c1 3.500 5.500 3.500 5.500 8M9 15a3.400 2.700 0 1 1-3.400-2.700A3.800 2.700 0 0 1 9 14'}" fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path transform="translate(11 10)" d="${isHand ? 'M5.500 15.500V3.500l12-2.500v12.500M5.500 6.500l12-2.500' : 'M9 15V2c1 3.500 5.500 3.500 5.500 8'}" fill="none" stroke="${isHand ? '#e0457b' : '#7a4dff'}" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/>${(isHand ? [[3, 15.5, 3], [15, 13.5, 3]] : [[5.8, 15, 3.5]]).map(([x, y, r]) => `<ellipse cx="${x + 11}" cy="${y + 10}" rx="${r}" ry="${r * .8}" fill="${isHand ? '#e0457b' : '#7a4dff'}"/>`).join('')}` },
  'Big and clear': { fill: '#000', edge: '#fff', wide: 2.600, outer: '#000', size: 1.240, hand: { fill: '#0a4fd6' } },
  'Highlight color': { edge: '#fff', isAccent: true },
}
/** The pointer of a theme as the address of a picture, with its spot. */
function pointerOf(theme, kind, accent = '#f59e42') {
  const look = { ...POINTER_LOOKS[theme], ...kind === 'hand' && POINTER_LOOKS[theme].hand }
  if (look.isAccent) {
    const [, , light] = hslOfColor(readAnyColor(accent) ?? [245, 158, 66])
    Object.assign(look, { fill: accent, edge: light > 62 ? '#1c1c1e' : '#fff', outer: light > 62 ? undefined : '#0008' })
  }
  let { spot, path = '', lines = '', isLine, turn } = POINTER_SHAPES[kind], inside
  const { fill, edge, glow, outer, wide = 1.700, size = 1 } = look, hasBeside = look.beside && (kind === 'arrow' || kind === 'hand')
  if (look.isPixel) {
    const [[x, y], ...rows] = POINTER_PIXELS[kind], squares = rows.map(row => [...row].map(sign => sign === '#'))
    const draw = (isIn, color) => {
      let d = ''
      for (let row = -1; row <= rows.length; row++) for (let column = -1; column < 15; column++) if (isIn(row, column)) d += `M${(column + 1) * 2} ${(row + 1) * 2}h2v2h-2z`
      return `<path d="${d}" fill="${color}"/>`
    }
    const has = (row, column) => squares[row]?.[column]
    inside = draw((row, column) => [-1, 0, 1].some(down => [-1, 0, 1].some(right => has(row + down, column + right))), edge) + draw(has, fill)
    spot = [x * 2, y * 2 + 1]
  } else {
    if (hasBeside) [path, lines, spot] = [SMALL_ARROW, '', [3, 3]]
    const stroke = (d, color, width, more = '') => d && `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${more}/>`, under = path || lines, thin = isLine ? 2.200 : 0
    const shape = [glow && stroke(under, glow, wide * 2 + 3.500 + thin, 'opacity=".38"'), outer && stroke(under, outer, wide * 2 + 1.800 + thin), stroke(under, glow ? fill : edge, wide * 2 + thin),
      path ? `<path d="${path}" fill="${fill}"/>${glow ? stroke(path, edge, 1.800) : ''}${stroke(lines, edge, 1.300)}` : stroke(lines, glow ? edge : fill, 2.200)].filter(Boolean).join('')
    inside = `${hasBeside ? look.beside(kind === 'hand') : ''}<g stroke-linejoin="round" stroke-linecap="round"${turn ? ` transform="rotate(${turn} 16 16)"` : ''}>${shape}</g>`
    if (size !== 1) {
      const isCentral = spot[0] === 16 && spot[1] === 16, by = isCentral ? 1.080 : kind === 'arrow' ? size : 1.060, [x, y] = isCentral ? [16, 16] : kind === 'arrow' ? [2, 2] : [14, 2]
      inside = `<g transform="translate(${x} ${y}) scale(${by}) translate(${-x} ${-y})">${inside}</g>`
      spot = [x + (spot[0] - x) * by, y + (spot[1] - y) * by]
    }
  }
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"${look.isPixel ? ' shape-rendering="crispEdges"' : ''}>${inside}</svg>`
  return { address: `data:image/svg+xml,${encodeURIComponent(text).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%2F/g, '/').replace(/%3A/g, ':').replace(/%22/g, "'")}`, spot: spot.map(Math.round) }
}
const POINTER_KINDS = { default: 'arrow', pointer: 'hand', text: 'text', grab: 'grab', grabbing: 'grabbing', move: 'move', crosshair: 'cross', 'ew-resize': 'ew', 'col-resize': 'ew', 'ns-resize': 'ns', 'row-resize': 'ns', 'nwse-resize': 'nwse', 'nesw-resize': 'nesw' }
const pointerCss = (theme, usual, accent) => { const { address, spot } = pointerOf(theme, POINTER_KINDS[usual], accent); return `url("${address}") ${spot.join(' ')}, ${usual}` }

/** The pointers of a theme for the whole app. Each rule that sets a pointer anywhere is repeated with the one of the theme, so
 *  every place keeps the kind of pointer that it has without a theme. */
function newPointers(app) {
  let sheet, rules, drawn = '', watch, turn = 0
  const asVar = usual => `var(--pointer-${POINTER_KINDS[usual]})`
  function repeat(list) {
    let text = ''
    for (const rule of list) {
      const usual = rule.style?.cursor, inner = rule.cssRules?.length ? repeat(rule.cssRules) : ''
      const own = usual && (usual in POINTER_KINDS || usual === 'auto') ? `cursor:${asVar(usual !== 'auto' ? usual : /input|textarea/.test(rule.selectorText) ? 'text' : 'default')}${rule.style.getPropertyPriority('cursor') && '!important'};` : ''
      if (own || inner) text += `${rule.selectorText ?? rule.cssText.slice(0, rule.cssText.indexOf('{'))}{${own}${inner}}\n`
    }
    return text
  }
  const DIALS = '[type=checkbox],[type=radio],[type=range],[type=color],[type=button],[type=submit],[type=reset],[type=file]'
  /** What the browser does by itself, and what scripts write into the element. */
  const usualRules = `:root{cursor:${asVar('default')}}
:where(button,select,label,input:is(${DIALS})){cursor:${asVar('default')}}
:where(a[href]){cursor:${asVar('pointer')}}
:where(input:not(${DIALS}),textarea,[contenteditable]){cursor:${asVar('text')}}\n`
  const written = ['default', 'pointer', 'move', 'crosshair', 'grab', 'grabbing', 'ew-resize', 'ns-resize', 'nwse-resize', 'nesw-resize'].map(usual => `[style*="cursor: ${usual}"]{cursor:${asVar(usual)}!important}`).join('\n')
  const accentNow = () => hexOfColor((getComputedStyle(app.$('visual')).color.match(/[\d.]+/g) ?? [245, 158, 66]).slice(0, 3).map(Number))
  function draw() {
    const theme = POINTERS[app.option('trayPointer')], look = POINTER_LOOKS[theme]
    if (!look) {
      watch?.disconnect()
      watch = undefined
      sheet?.remove()
      sheet = rules = undefined
      drawn = ''
      return
    }
    const accent = look.isAccent ? accentNow() : ''
    if (look.isAccent && !watch) {
      watch = new MutationObserver(draw) // the color can change at any time
      watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
    } else if (!look.isAccent && watch) {
      watch.disconnect()
      watch = undefined
    }
    if (drawn === theme + accent) return
    drawn = theme + accent
    rules ??= usualRules + [...document.styleSheets].filter(({ ownerNode }) => ownerNode?.localName === 'style').map(each => repeat(each.cssRules)).join('') + written
    if (!sheet) document.head.append(sheet = Object.assign(document.createElement('style'), { id: 'pointers' }))
    turn = (turn + 1) % 9 // a window beside this one sees by the length that something has changed
    sheet.textContent = `/*${'-'.repeat(turn)}*/:root{${[...new Set(Object.values(POINTER_KINDS))].map(kind => `--pointer-${kind}:${pointerCss(theme, Object.keys(POINTER_KINDS).find(usual => POINTER_KINDS[usual] === kind), accent)}`).join(';')}}\n${rules}`
  }
  app.on('options', draw)
  draw()
  return accentNow
}
MORE.fields.trayPointer = app => {
  const box = Object.assign(app.make('div', '', 'pointers'), { role: 'radiogroup' }), accent = app.pointerColor()
  const all = POINTERS.map((name, i) => {
    const tile = app.textButton('', () => choose(i)), pictures = app.make('i')
    Object.assign(tile, { title: name, ariaLabel: name, role: 'radio' })
    if (POINTER_LOOKS[name]) {
      pictures.append(...['arrow', 'hand'].map(kind => Object.assign(new Image(32, 32), { src: pointerOf(name, kind, accent).address, alt: '', draggable: false })))
      tile.style.cursor = pointerCss(name, 'pointer', accent)
      tile.onpointerenter = () => { tile.style.cursor = pointerCss(name, 'default', accent); clearTimeout(tile.soon); tile.soon = setTimeout(() => { tile.style.cursor = pointerCss(name, 'pointer', accent) }, 700) } // both of them, one after the other
    } else {
      pictures.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 5v18l4.200-4 2.900 6.600 2.700-1.200-2.900-6.400h5.900z" fill="#fff" stroke="#000" stroke-width="1.100"/></svg>'
      tile.style.cursor = 'auto'
    }
    tile.append(pictures, app.make('span', name))
    return tile
  })
  function mark() {
    const now = POINTERS[app.option('trayPointer')] ? app.option('trayPointer') : 0
    for (const [i, tile] of all.entries()) {
      tile.ariaChecked = i === now
      tile.tabIndex = i === now ? 0 : -1
    }
  }
  function choose(i) {
    if (i !== app.option('trayPointer')) app.count('cursor.chosen')
    app.setOption('trayPointer', i)
    mark()
  }
  box.onkeydown = event => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[event.key], at = all.indexOf(event.target)
    if (!step || at < 0) return
    event.preventDefault()
    const next = (at + step + all.length) % all.length
    all[next].focus()
    choose(next)
  }
  box.append(...all)
  mark()
  return box
}
MORE.styles.push(`
  .option:has(> .pointers) { flex-wrap: wrap; padding-top: 8px } .pointers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; width: 100%; padding: 6px 0 12px }
  .group .pointers button { display: grid; gap: 1px; min-width: 0; height: 66px; padding: 4px 2px; border-radius: 12px; font-size: 11.500px } .pointers button:hover { background: var(--tint) } .pointers i { display: flex; align-items: center; justify-content: center; height: 36px } .pointers i svg { width: 32px; height: 32px } .pointers span { max-width: 100%; text-align: center }
  .pointers i { margin: 0 auto; padding: 0 6px; border-radius: 9px; background: linear-gradient(100deg, #8a8a9026 50%, #2a2a2e40 50%) } .pointers button[aria-checked=true] { box-shadow: inset 0 0 0 2px var(--accent) !important } .chess .group .pointers button { border-radius: 5px } .chess .pointers button::before { display: none }
`)

MORE.parts.push(app => {
  app.infoButton = (title, entries, more) => infoButton(app, title, entries, more)
  app.pickColor = field => openPicker(app, field)
  app.pointerColor = newPointers(app)
  // Every field for a color opens our own picker, whoever made it.
  addEventListener('click', event => {
    if (event.defaultPrevented || !event.target.matches?.('input[type=color]')) return
    event.preventDefault()
    if (!event.target.disabled) openPicker(app, event.target)
  })
})

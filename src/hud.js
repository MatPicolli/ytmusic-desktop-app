// How many pictures per second are drawn, and how much memory the app uses.
MORE.settings['Performance display'] = {
  trayHudPictures: ['Pictures per second', 0],
  trayHudMemory: ['Memory', 0],
  trayHudPlace: ['Corner', 1, ['Top left', 'Top right', 'Bottom left', 'Bottom right']],
  trayHudStrength: ['Opacity (%)', 70, 10, 100],
}
Object.assign(MORE.hints, {
  'Performance display': 'Small numbers in a corner of every layout. Off, they cost nothing.',
  trayHudPictures: 'How many the visualizer and the background draw, and how many this window can show',
  trayHudMemory: 'Of the whole app, as the Task Manager counts it',
})
const isHudOn = () => localStorage.trayHudPictures === '1' || localStorage.trayHudMemory === '1'
Object.assign(MORE.needs, { trayHudPlace: isHudOn, trayHudStrength: isHudOn })
MORE.actions['view.numbers'] = {
  label: 'Show or hide the performance display', group: 'Layouts', keys: '',
  run(app) {
    const on = Number(!isHudOn())
    for (const name of ['trayHudPictures', 'trayHudMemory']) localStorage[name] = on
    app.applyOptions()
  },
}
MORE.styles.push(`
  #hud { position: absolute; z-index: 3; display: flex; gap: 7px; padding: 1px 7px; border-radius: 8px; font-size: 10.500px; line-height: 15px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; pointer-events: none; color: var(--ink); background: var(--bg); box-shadow: 0 0 0 1px var(--line) }
  #hud span:empty { display: none } #hud[data-place='0'] { top: 7px; left: 24px } #hud[data-place='1'] { top: 7px; right: 24px } #hud[data-place='2'] { bottom: 5px; left: 24px } #hud[data-place='3'] { bottom: 5px; right: 24px }
  .compact #hud { padding: 0 5px; gap: 5px; font-size: 9.500px; line-height: 13px } .compact:not(.tile, .circle, .isbar) #hud:is([data-place='0'], [data-place='1']) { top: 3px } .compact:not(.tile, .circle, .isbar) #hud:is([data-place='2'], [data-place='3']) { bottom: 2px }
  /* A circle has no corners: these are as far out as it is wide enough. */
  .circle #hud { left: 50% !important; right: auto !important; translate: -50% 0 } .circle #hud:is([data-place='0'], [data-place='1']) { top: 5px } .circle #hud:is([data-place='2'], [data-place='3']) { bottom: 5px }
  .isbar #hud:is([data-place='0'], [data-place='1']) { top: 1px } .isbar #hud:is([data-place='2'], [data-place='3']) { bottom: 0 } .stands #hud { left: 50% !important; right: auto !important; translate: -50% 0; flex-direction: column; gap: 0; align-items: center } .stands #hud:is([data-place='0'], [data-place='1']) { top: 52px }
`)

const drawn = { visual: 0, scene: 0 } // how many pictures were drawn since the last look, counted in panel.js
let showMemory = () => {}
MORE.parts.push(app => {
  const { option } = app
  let box, pictures, memory, timer, turn = 0, lastAt = 0, hasAnswer = false
  function start() {
    box = Object.assign(app.make('div'), { id: 'hud', ariaHidden: 'true' })
    pictures = app.make('span')
    memory = app.make('span')
    box.append(pictures, memory)
    document.body.append(box)
    Object.assign(drawn, { visual: 0, scene: 0 })
    lastAt = performance.now()
    turn = 0
    timer = setInterval(look, 1000)
    look()
  }
  function stop() {
    clearInterval(timer)
    timer = undefined
    box?.remove()
    box = undefined
  }
  /** The pictures that this window can show in a second, from the time between a few of them. */
  const pace = () => new Promise(tell => {
    let count = 0, from
    const next = now => {
      from ??= now
      if (count++ < 10 && !document.hidden) requestAnimationFrame(next)
      else tell(now > from ? Math.round((count - 1) * 1000 / (now - from)) : 0)
    }
    requestAnimationFrame(next)
  })
  async function look() {
    const now = performance.now(), seconds = (now - lastAt) / 1000, { visual, scene } = drawn, mine = box
    if (seconds > .5) {
      lastAt = now
      drawn.visual = drawn.scene = 0
    }
    if (option('trayHudMemory') && turn++ % 2 === 0) {
      app.tellApp('memory')
      if (!hasAnswer) setTimeout(() => { if (!hasAnswer) showMemory(0) }, 1500) // there is no Windows around a web page
    }
    if (!option('trayHudMemory')) memory.textContent = ''
    if (!option('trayHudPictures')) return void (pictures.textContent = '')
    const page = await pace()
    if (mine !== box) return
    const rate = seconds > .5 ? Math.round(Math.max(visual, scene) / seconds) : 0
    pictures.textContent = visual || scene ? `${rate} of ${page} fps` : `${page} fps`
  }
  showMemory = bytes => {
    hasAnswer ||= bytes > 0
    if (box && option('trayHudMemory')) memory.textContent = bytes > 0 ? `${Math.round(bytes / 1048576)} MB` : 'Memory: not available'
  }
  function draw() {
    const on = isHudOn() && !document.hidden
    if (on !== Boolean(timer)) on ? start() : stop()
    if (!on) return
    box.dataset.place = option('trayHudPlace')
    box.style.opacity = option('trayHudStrength') / 100
  }
  app.on('options', draw)
  document.addEventListener('visibilitychange', draw)
  draw()
})

// Audiobooks: where each one stopped, its bookmarks, and how fast it is read. Only what the user marks as one (or asks to
// remember) keeps its place. All of it is in trayBookList on this PC.
MORE.settings.Audiobooks = {
  trayBooks: ['Audiobooks', 0],
  trayBookShelf: ['Show "Continue listening" in the hub', 1],
}
Object.assign(MORE.hints, {
  Audiobooks: 'For long things like books, lectures and podcasts, from YouTube or from files on this PC.',
  trayBooks: 'Adds "This is an audiobook" to the menu of a song. Those go on where you stopped, and get bookmarks and a speed from 0.75 to 2. While you listen together, the speed is always 1',
  trayBookShelf: 'The Social page shows it too',
})
MORE.needs.trayBookShelf = () => localStorage.trayBooks === '1'
Object.assign(MORE.icons, {
  book: 'M12 6.500c-2-1.600-4.800-2-8-1.800v13.600c3.200-.2 6 .2 8 1.800 2-1.600 4.800-2 8-1.800V4.700c-3.200-.2-6 .2-8 1.800zM12 6.500v13.600',
  mark: 'M7 4h10v16l-5-4-5 4z',
  pen: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
})
MORE.styles.push(`
  #bookmark, #napper, #bookspeed { display: none } .book:not(.compact, .ad) :is(#bookmark, #napper, #bookspeed) { display: grid }
  .moments > :is(#bookmark, #napper) { min-width: 34px; height: 34px } .moments > :is(#bookmark, #napper) svg { width: 20px; height: 20px } .moments > #bookspeed { min-width: 46px; height: 28px; padding: 0 6px; font-size: 13px; font-weight: 600 } .moments > #bookspeed.on { color: var(--accent) }
  .book:not(.compact) .moments { gap: 2px }
  #bookbox { inset: auto; margin: 0; width: 290px; max-width: calc(100vw - 16px); max-height: min(420px, 100vh - 16px); overflow-y: auto; scrollbar-width: thin; padding: 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: inherit; box-shadow: 0 6px 24px #0004 }
  .crystal #bookbox { box-shadow: var(--edge), 0 6px 24px #0004 } .chess #bookbox { border-radius: 6px } .circle #bookbox { width: 230px; max-height: 230px }
  #bookbox h3 { margin-bottom: 10px; font-size: 14px; font-weight: 600 } #bookbox p { font-size: 13px; line-height: 1.45; opacity: .75 }
  #bookbox .speeds { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px } #bookbox .speeds button { height: 34px; padding: 0; font-size: 13px; background: var(--tint) } #bookbox .speeds [aria-pressed=true] { background: var(--ink); color: var(--bg) }
  #bookbox > .strong { width: 100%; height: 36px; margin-bottom: 8px } .marks { margin: 0; padding: 0 } .marks li { display: flex; align-items: center; gap: 2px; list-style: none } .marks button { height: 34px } .marks .go { flex: 1; min-width: 0; display: flex; align-items: baseline; justify-content: start; gap: 10px; padding: 0 8px; text-align: left; line-height: 34px }
  .marks .go b { flex: none; font-weight: 600; font-variant-numeric: tabular-nums } .marks .go span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .8 } .marks .side { flex: none; display: grid; place-items: center; min-width: 30px; padding: 0 } .marks .side svg { width: 15px; height: 15px }
  .shelf { margin-bottom: 14px } .shelf .reading { position: relative; display: flex; align-items: center; gap: 2px; margin-bottom: 4px } .reading > .soft { flex: none; min-width: 32px; height: 40px; padding: 0 }
  .hub .reading > .open { flex: 1; min-width: 0; display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 12px; place-items: center stretch; height: auto; padding: 5px 6px; text-align: left; border-radius: 12px } .reading img { width: 52px; height: 52px; border-radius: 9px; object-fit: cover } .chess .reading img { border-radius: 3px }
  .reading u { display: block; height: 4px; margin-top: 6px; border-radius: 2px; background: var(--line); overflow: hidden } .reading u i { display: block; height: 100%; border-radius: 2px; background: var(--accent) }
`)

const SPEEDS = [.75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2]
const MOST_BOOKS = 60, MOST_MARKS = 100

MORE.parts.push(app => {
  const { $, make, textButton, toast, clock, option } = app
  const number = (value, otherwise = 0) => Number.isFinite(value) && value >= 0 ? value : otherwise
  const words = value => typeof value === 'string' ? value : ''
  /** What was saved, without what is broken. The newest first. */
  const books = [readSaved('trayBookList', [])].flat().filter(book => book && typeof book.id === 'string' && typeof book.title === 'string').slice(0, MOST_BOOKS).map(book => ({
    ...book, at: number(book.at), total: number(book.total), saved: number(book.saved), speed: SPEEDS.includes(book.speed) ? book.speed : 1,
    artist: words(book.artist), length: words(book.length), thumb: words(book.thumb) || undefined, links: Array.isArray(book.links) ? book.links.filter(Array.isArray) : undefined,
    marks: [book.marks ?? []].flat().filter(mark => Number.isFinite(mark?.at)).map(mark => ({ at: mark.at, name: words(mark.name).slice(0, 80) })),
  }))
  const keep = () => {
    save('trayBookList', books)
    if (nowBook()) keepNow()
  }
  /** The one that plays, also in the base of files.js. That is on the disk at once: localStorage can lose the last minute when Windows shuts down. */
  const keepNow = (at = nowBook().at) => inBase('readwrite', store => store.put({ id: 'book', book: { ...nowBook(), at }, when: Date.now() })).catch(() => {})
  let isCaughtUp = false
  async function catchUp() {
    if (isCaughtUp || !isOn()) return
    isCaughtUp = true
    const last = await inBase('readonly', store => store.get('book')).catch(() => {}), book = books.find(({ id }) => id === last?.book?.id)
    if (!book || book.isDone || !(last.when > book.saved) || book === nowBook()) return
    Object.assign(book, last.book)
    keep()
    drawShelves()
  }
  const isOn = () => option('trayBooks') > 0
  const bookOf = track => isOn() && track ? books.find(({ id }) => id === track.id) : undefined
  const canBe = track => isOn() && track && !isStation(track) && isHere(track)
  const nowBook = () => bookOf(app.current())

  // ---- marking ----

  /** `isPinned`: it only keeps its place, and is no audiobook. */
  function mark(track, isPinned = false) {
    const { id, title, artist, length, thumb, links } = track, old = books.find(book => book.id === id)
    if (old) Object.assign(old, { isPinned, saved: Date.now() })
    else {
      // One that the user can't see and remove any more makes room: one that is finished, or else one whose file is gone. Without any file, the list may not be there yet, or is switched off.
      const isGone = book => !isHere(book) && app.files.size > 0, old = books.length < MOST_BOOKS ? undefined : books.findLast(({ isDone }) => isDone) ?? books.findLast(isGone)
      if (old) books.splice(books.indexOf(old), 1)
      if (books.length >= MOST_BOOKS) return toast(`There is room for ${MOST_BOOKS}. Remove one from "Continue listening" first.`)
      books.unshift({ id, title, artist, length, thumb, links, at: 0, total: 0, saved: Date.now(), speed: 1, marks: [], isPinned })
    }
    if (app.current()?.id === id) keepPlace()
    keep()
    follow()
    toast(isPinned ? `"${title}" goes on where you stop from now on` : `"${title}" is an audiobook now. It goes on where you stop.`)
  }
  function forget(book) {
    const place = books.indexOf(book)
    if (place < 0) return
    books.splice(place, 1)
    keep()
    follow()
    toast(`"${book.title}" no longer keeps its place${book.marks.length ? ', and its bookmarks are gone' : ''}`, 8000, ['Undo', () => {
      books.splice(place, 0, book)
      keep()
      follow()
    }])
  }
  MORE.song.push((_, track, isPlayer) => {
    if (!canBe(track)) return []
    const book = bookOf(track), isBook = book && !book.isPinned
    return [
      ...isPlayer && isBook && app.compact ? [['Bookmarks\u2026', () => openBox('marks', $('more'))], ['Speed\u2026', () => openBox('speed', $('more'))]] : [],
      isBook ? ["This isn't an audiobook", () => forget(book)] : ['This is an audiobook', () => mark(track)],
      ...isBook ? [] : [book ? ["Don't remember where I stop", () => forget(book)] : ['Remember where I stop', () => mark(track, true)]],
    ]
  })

  // ---- the place ----

  let ticks, since = 0, heard = 0, heardAt = 0
  let wish // where a click wants to go, in a track that isn't loaded yet
  let finished // the one that plays, if the user said that it is finished: its place no longer counts
  const isNearEnd = ({ at, total }) => total > 0 && total - at < Math.min(20, total * .02)
  /** Writes down where the one that plays is. Not in its first two seconds, when the player may still be on its way there. */
  function keepPlace() {
    const book = nowBook(), { time, duration } = app
    if (!book || !(duration > 0) || app.ad || !since || Date.now() - since < 2000 || book === finished) return
    const was = book.at
    Object.assign(book, { at: Math.min(time, duration), total: duration, saved: Date.now() })
    if (isNearEnd(book)) {
      if (!book.isDone) app.count('book.finished')
      Object.assign(book, { at: 0, isDone: true })
    } else {
      book.isDone = false
      if (was - book.at > 300 && book.at < 30) toast(`You were at ${clock(was)}`, 15000, ['Go back there', () => goTo(book, was)])
    }
    if (books[0] !== book) books.unshift(...books.splice(books.indexOf(book), 1))
    keep()
  }
  function countTime() {
    if (heardAt) heard += (Date.now() - heardAt) / 1000
    heardAt = app.isPlaying() && nowBook() && !nowBook().isPinned ? Date.now() : 0
    if (heard < 60) return
    app.count('book.seconds', Math.round(heard))
    heard = 0
  }
  /** After the sound starts or stops, and after another song. */
  function onState() {
    const isRunning = app.isPlaying() && Boolean(nowBook())
    clearInterval(ticks)
    if (app.isPlaying()) since ||= Date.now()
    if (isRunning) {
      let count = 0
      // The whole list every ten seconds, and in between only the place.
      ticks = setInterval(() => {
        if (++count % 5 === 0) {
          keepPlace()
          countTime()
        } else if (!app.ad && since && Date.now() - since > 2000 && !nowBook()?.isDone) keepNow(app.time)
      }, 2000)
    } else {
      keepPlace()
      drawShelves()
    }
    countTime()
    applySpeed(isRunning)
    if (isRunning && wish?.id === app.current().id && app.duration) { // the host didn't know about the place
      const { at } = wish
      wish = undefined
      jump(at)
    }
  }
  function jump(at) {
    app.moveDot(Math.min(1, at / app.duration))
    app.seek()
  }
  function goTo(book, at = book.at) {
    finished = undefined
    if (app.current()?.id === book.id && app.duration) {
      jump(at)
      if (!app.isPlaying()) app.toggle()
      return
    }
    const { id, title, artist, length, thumb, links } = book
    wish = { id, at }
    app.playSong([{ id, title, artist, length, thumb, links, like: 'INDIFFERENT' }], 0, 'Audiobooks')
  }

  // ---- the speed ----

  let speed = 1
  const wantedSpeed = () => {
    const book = nowBook()
    return book && !book.isPinned && !app.room?.partner ? book.speed : 1
  }
  /** `again`: YouTube's player may have started anew, and then has forgotten it. */
  function applySpeed(again) {
    const wanted = wantedSpeed()
    if (wanted !== speed || again && wanted !== 1) app.setSpeed(speed = wanted)
    bar.speed.textContent = `${wanted}\u00d7`
    bar.speed.title = bar.speed.ariaLabel = app.room?.partner ? 'The speed is always 1 while you listen together' : `Speed: ${wanted}`
    bar.speed.classList.toggle('on', wanted !== 1)
  }
  function setSpeed(value) {
    const book = nowBook()
    if (!book || book.isPinned) return toast('Only audiobooks have a speed. Mark this one in its menu first.')
    if (app.room?.partner) return toast('The speed is always 1 while you listen together')
    keepPlace()
    book.speed = value
    keep()
    applySpeed()
  }
  const step = by => setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(nowBook()?.speed ?? 1) + by))])

  // ---- bookmarks ----

  function setMark() {
    const book = nowBook()
    if (!book) return toast('Only audiobooks have bookmarks. Mark this one in its menu first.')
    if (!app.duration) return
    const at = Math.floor(app.time)
    if (book.marks.some(mark => Math.abs(mark.at - at) < 2)) return toast(`There is a bookmark at ${clock(at)} already`)
    if (book.marks.length >= MOST_MARKS) return toast(`There is room for ${MOST_MARKS} bookmarks. Remove one first.`)
    const mark = { at, name: '' }
    book.marks.push(mark)
    book.marks.sort((a, b) => a.at - b.at)
    keep()
    app.count('book.bookmark')
    toast(`Bookmark at ${clock(at)}`, 8000, ['Name it', () => nameMark(mark)])
    return mark
  }
  async function nameMark(mark) {
    const name = await app.ask(`Name of the bookmark at ${clock(mark.at)}`, 'Save', mark.name)
    if (!name) return
    mark.name = name.slice(0, 80)
    keep()
  }

  // ---- the buttons beside the time, and what they open ----

  const box = make('section')
  Object.assign(box, { id: 'bookbox', popover: 'auto' })
  document.body.append(box)
  const button = (id, icon, title, action) => Object.assign(textButton('', () => action(), 'soft'), { id, title, ariaLabel: title, innerHTML: icon ? app.ICONS[icon] : '' })
  const bar = {
    mark: button('bookmark', 'mark', 'Bookmarks', () => openBox('marks', bar.mark)),
    nap: button('napper', 'moon', 'Sleep timer', () => app.openTimer(bar.nap)),
    speed: button('bookspeed', '', 'Speed', () => openBox('speed', bar.speed)),
  }
  const row = $('times').parentElement
  row.prepend(bar.nap, bar.mark)
  row.append(bar.speed)

  function openBox(what, anchor) {
    if (box.matches(':popover-open')) return box.hidePopover()
    what === 'speed' ? drawSpeeds() : drawMarks()
    box.ariaLabel = what === 'speed' ? 'Speed' : 'Bookmarks'
    box.showPopover()
    const at = anchor.checkVisibility() ? anchor.getBoundingClientRect() : new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0)
    if (app.form === 'bar') placeIn(box, at)
    else {
      const below = at.bottom + 6 + box.offsetHeight < innerHeight - 8, left = app.shape() === 2 ? (innerWidth - box.offsetWidth) / 2 : at.x + at.width / 2 - box.offsetWidth / 2
      box.style.left = `${Math.max(8, Math.min(innerWidth - 8 - box.offsetWidth, left))}px`
      box.style.top = `${Math.max(8, below ? at.bottom + 6 : Math.min(innerHeight - 8 - box.offsetHeight, at.top - 6 - box.offsetHeight))}px`
    }
    box.querySelector('[aria-pressed=true], button')?.focus()
  }
  function drawSpeeds() {
    const all = make('div', '', 'speeds'), isTogether = Boolean(app.room?.partner)
    all.append(...SPEEDS.map(value => {
      const one = textButton(`${value}\u00d7`, () => { setSpeed(value); box.hidePopover() })
      one.ariaPressed = value === wantedSpeed()
      one.disabled = isTogether
      return one
    }))
    box.replaceChildren(make('h3', 'Speed'), isTogether ? make('p', 'The speed is always 1 while you listen together.') : all)
  }
  function drawMarks() {
    const book = nowBook(), list = make('ul', '', 'marks')
    const add = textButton(`Set a bookmark at ${clock(app.time)}`, () => { box.hidePopover(); setMark() }, 'strong')
    list.append(...(book?.marks ?? []).map(mark => {
      const line = make('li'), go = textButton('', () => { box.hidePopover(); goTo(book, mark.at) }, 'go')
      const side = (icon, title, action) => Object.assign(textButton('', action, 'side soft'), { innerHTML: app.ICONS[icon], title, ariaLabel: `${title}: ${mark.name || clock(mark.at)}` })
      go.append(make('b', clock(mark.at)), make('span', mark.name))
      go.title = `Go to ${clock(mark.at)}`
      line.append(go, side('pen', 'Name', () => { box.hidePopover(); nameMark(mark) }), side('close', 'Remove', () => {
        book.marks.splice(book.marks.indexOf(mark), 1)
        keep()
        drawMarks()
        box.querySelector('button').focus()
      }))
      return line
    }))
    box.replaceChildren(make('h3', 'Bookmarks'), add, list.childElementCount ? list : make('p', 'None in this one yet. They lead you back to this place later.'))
  }

  // ---- the shelf ----

  const shelves = new Set() // the ones on screen
  const inReach = book => !book.isDone && isHere(book)
  const left = ({ at, total, length }) => {
    const all = total || (length ?? '').split(':').reduce((sum, part) => sum * 60 + Number(part), 0) || 0
    return !all ? 'Not started yet' : at < 5 && all >= 60 ? `${app.span(all)} long` : all - at < 60 ? 'Less than a minute left' : `${app.span(all - at)} left`
  }
  function reading(book) {
    const line = make('div', '', 'reading'), names = make('div'), track = make('u'), part = make('i'), isNow = book === nowBook()
    const open = textButton('', () => { if (!isNow || !app.isPlaying()) goTo(book); app.show('player') }, 'open')
    part.style.width = `${book.total ? Math.max(book.at > 5 ? 2 : 0, Math.min(100, book.at / book.total * 100)) : 0}%`
    track.append(part)
    names.append(make('b', book.title), make('small', [left(book), book.artist].filter(Boolean).join(' \u2022 ')), track)
    open.append(Object.assign(new Image(), { alt: '', loading: 'lazy', src: app.sized(book.thumb, 120) ?? '' }), names)
    open.title = `Go on with ${book.title}`
    const more = Object.assign(textButton('', () => app.openMenu(more, [
      ['Go on', () => open.click()],
      ['Start from the beginning', () => { goTo(book, 0); app.show('player') }],
      ['Mark as finished', () => finish(book)],
      ['Remove', () => forget(book)],
    ]), 'soft'), { innerHTML: app.ICONS.more, title: 'More', ariaLabel: `More for ${book.title}` })
    line.append(open, more)
    return line
  }
  function finish(book) {
    const before = book.at
    if (book === nowBook()) finished = book
    Object.assign(book, { isDone: true, at: 0, saved: Date.now() })
    keep()
    app.count('book.finished')
    drawShelves()
    toast(`"${book.title}" is finished`, 8000, ['Undo', () => {
      finished = undefined
      Object.assign(book, { isDone: false, at: before, saved: Date.now() })
      keep()
      drawShelves()
    }])
  }
  function drawShelf(shelf) {
    const all = books.filter(inReach), some = shelf.isWhole ? all : all.slice(0, 3)
    shelf.hidden = !all.length
    shelf.replaceChildren(make('h3', 'Continue listening'), ...some.map(reading), ...all.length > some.length ? [textButton(`See all ${all.length}`, () => { shelf.isWhole = true; drawShelf(shelf) }, 'all')] : [])
  }
  function drawShelves() {
    for (const shelf of shelves) shelf.isConnected ? drawShelf(shelf) : shelves.delete(shelf)
  }
  /** "Continue listening" for a page, as a list of elements: empty if there is no use for it. */
  function shelf(isHub) {
    if (!isOn() || isHub && !option('trayBookShelf')) return []
    keepPlace()
    const element = make('section', '', 'shelf')
    drawShelf(element)
    for (const old of shelves) if (!old.isConnected) shelves.delete(old) // from pages that are gone
    shelves.add(element)
    return [element]
  }

  /** What depends on whether a book plays. */
  function follow() {
    const book = nowBook(), isBook = Boolean(book) && !book.isPinned, root = document.documentElement
    root.classList.toggle('book', isBook)
    root.classList.toggle('skips', isBook || option('traySkips') === 1)
    if (!isBook && box.matches(':popover-open')) box.hidePopover()
    onState()
    drawShelves()
  }
  app.on('leave', () => { keepPlace(); since = 0; finished = undefined }) // another song is about to start
  app.on('song', follow)
  app.on('state', onState)
  app.on('room', () => applySpeed())
  app.on('options', () => { catchUp(); follow() })
  catchUp()
  document.addEventListener('visibilitychange', keepPlace)
  addEventListener('pagehide', keepPlace)
  app.on('signout', waits => {
    books.length = 0
    follow()
    save('trayBookList', books)
    waits.push(inBase('readwrite', store => store.delete('book')))
  })
  app.books = {
    isOn, mark, shelf, setMark, step, bookOf,
    /** Where a track starts, for play() of panel.js. */
    startOf(track) {
      if (wish?.id === track.id && !app.isGuest()) {
        const { at } = wish
        wish = undefined
        return at
      }
      return app.isGuest() ? 0 : bookOf(track)?.at ?? 0
    },
  }
})
Object.assign(MORE.actions, {
  bookmark: { label: 'Set a bookmark in the audiobook', group: 'Playback', keys: '', run: app => { if (app.books.isOn()) app.books.setMark() } },
  slower: { label: 'Read the audiobook slower', group: 'Playback', keys: '', run: app => { if (app.books.isOn()) app.books.step(-1) } },
  faster: { label: 'Read the audiobook faster', group: 'Playback', keys: '', run: app => { if (app.books.isOn()) app.books.step(1) } },
})

// The whole interface. It replaces music.youtube.com/robots.txt, an almost empty page on YouTube Music's own
// address, so library requests carry the user's normal login and no cookie ever leaves the webview.
(() => {
  const HOME = 'https://music.youtube.com/robots.txt'
  if (window !== top) return
  if (location.href !== HOME) {
    // Sign-in ends on the full site: come back to the panel instead of loading it.
    const passing = location.pathname === '/signin'
    if (['music.youtube.com', 'www.youtube.com'].includes(location.hostname) && !passing) location.replace(HOME)
    return
  }

  const SIGN_IN = 'https://accounts.google.com/ServiceLogin?service=youtube&passive=true&continue=' +
    encodeURIComponent('https://www.youtube.com/signin?action_handle_signin=true&app=desktop&next=' + encodeURIComponent(HOME))

  const icon = (path, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}><path d="${path}"/></svg>`
  const LINE = 'class="line"'
  const ICONS = {
    close: icon('M6 6l12 12M18 6L6 18', LINE),
    back: icon('M15 5l-7 7 7 7', LINE),
    library: icon('M4 5v14M9 5v14M14 5.5l5 13.5', LINE),
    note: icon('M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', LINE),
    dislike: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8', LINE),
    previous: icon('M4 4h3v16H4zM21 4v16L8 12z'),
    next: icon('M17 4h3v16h-3zM3 4v16l13-8z'),
    play: icon('M7 4v16l13-8z'),
    pause: icon('M6 4h4v16H6zM14 4h4v16h-4z'),
    like: icon('M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z'),
    shuffle: icon('M3 7h4l9 10h5M3 17h4l3-3.300M13 10.300L16 7h5M18 4l3 3-3 3M18 14l3 3-3 3', LINE),
    queue: icon('M4 6h1M4 12h1M4 18h1M9 6h11M9 12h11M9 18h11', LINE),
    volume: icon('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', LINE),
    repeat: icon('M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5', LINE),
  }
  const button = (id, label, cls = '') => `<button id="${id}" class="${cls}" aria-label="${label}" title="${label}">${ICONS[id] ?? ''}</button>`

  const PAGE = `
<head><title>YouTube Music</title><style>
  :root { --accent: #b45309; color-scheme: light }
  * { box-sizing: border-box; margin: 0 }
  html, body { height: 100%; overflow: hidden }
  /* Any background here keeps the body's one inside its rounded corners. */
  html { background: linear-gradient(transparent, transparent) }
  body { display: flex; flex-direction: column; border: 1px solid #0002; border-radius: 28px; color: #1c1c1e; user-select: none;
    font: 14px "Segoe UI Variable Text", "Segoe UI", sans-serif; background: #fff }
  button { all: unset; box-sizing: border-box; cursor: pointer; display: grid; place-items: center; min-width: 36px; height: 36px; border-radius: 18px }
  button:hover { background: #0000000f }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
  svg { width: 22px; height: 22px; fill: currentColor }
  svg.line { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round }
  header { display: flex; align-items: center; gap: 8px; padding: 22px 22px 8px }
  header h1 { flex: 1; font-size: 15px; font-weight: 600; text-align: center }
  h1, h2, .artist, .row b, .row small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  main { flex: 1; min-height: 0; display: none; flex-direction: column }
  body.playing #player, body:not(.playing) #browse { display: flex }

  #player { align-items: center; justify-content: space-evenly; padding: 0 24px 20px }
  .names { width: 100%; text-align: center }
  h2 { font-size: 21px; font-weight: 600; line-height: 1.4 }
  .artist { font-size: 15px; opacity: .7 }
  #times { font-size: 13px; opacity: .9; font-variant-numeric: tabular-nums }
  #times span { color: var(--accent) }
  #disc { position: relative; width: 304px; height: 304px; flex: none }
  #ring { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke-width: 4; stroke-linecap: round; touch-action: none; cursor: pointer; outline: none }
  #ring .track { stroke: #0000001f } #ring .played { stroke: var(--accent) } #ring circle { fill: var(--accent) }
  #ring .hit { stroke: transparent; stroke-width: 26 }
  #ring:focus-visible circle { stroke: #1c1c1e }
  #cover { position: absolute; inset: 24px; overflow: hidden; border-radius: 50%; background: #0000000f }
  /* YouTube's player makes the sound. It stays behind the cover, at the smallest size YouTube supports. */
  #cover iframe { position: absolute; width: 200px; height: 200px; border: 0; visibility: hidden }
  #cover img { width: 100%; height: 100%; object-fit: cover }
  .controls { display: flex; align-items: center; justify-content: space-between; width: 100% }
  #play { width: 68px; height: 68px; border-radius: 50%; background: #1c1c1e; color: #fff }
  #play:hover { background: #3a3a3c }
  #play svg { width: 32px; height: 32px }
  #previous svg, #next svg { width: 28px; height: 28px }
  .soft { opacity: .65 } .on { color: var(--accent); opacity: 1 }
  #repeat { position: relative } #repeat.one::after { content: "1"; position: absolute; font-size: 9px; font-weight: 700 }
  input[type=range] { width: 100%; accent-color: var(--accent) }

  #browse { padding: 0 12px }
  #query { width: calc(100% - 16px); margin: 4px 8px 6px; height: 38px; padding: 0 16px; border: 0; border-radius: 19px; background: #0000000d; font: inherit; color: inherit }
  nav { display: flex; align-items: center; gap: 6px; padding: 4px 8px 10px }
  nav button { padding: 0 11px; height: 30px; font-size: 13px; background: #0000000d }
  nav button[aria-pressed=true] { background: #1c1c1e; color: #fff }
  #list { flex: 1; overflow-y: auto; padding-bottom: 14px; scrollbar-width: thin; scrollbar-color: #0003 transparent }
  .row { width: 100%; height: 56px; display: grid; grid-template-columns: 44px 1fr auto; gap: 12px; padding: 0 10px; border-radius: 12px;
    place-items: center start; content-visibility: auto; contain-intrinsic-height: 56px }
  .row img, .row i { width: 44px; height: 44px; border-radius: 8px; object-fit: cover; background: #0000000f }
  .row div { min-width: 0; width: 100%; display: grid } .row b { font-weight: 500 } .row small { opacity: .7 }
  .row[aria-current=true] b { color: var(--accent) }
  .note { padding: 40px 24px; text-align: center; line-height: 1.5 }
  .note button { margin: 18px auto 0; padding: 0 20px; background: #1c1c1e; color: #fff; font-weight: 600 }
  #toast { position: absolute; left: 20px; right: 20px; bottom: 20px; padding: 12px 16px; border-radius: 12px; background: #1c1c1e; color: #fff; text-align: center }
  [hidden] { display: none !important }
</style></head>
<body>
  <header>${button('close', 'Close to tray')}<h1 id="heading">Library</h1>${button('swap', 'Library')}</header>
  <main id="player">
    <div class="names"><h2 id="title"></h2><p class="artist" id="artist"></p></div>
    <p id="times"></p>
    <div id="disc">
      <div id="cover"><img id="art" alt=""></div>
      <svg id="ring" viewBox="0 0 320 320" role="slider" tabindex="0" aria-label="Position in song" aria-valuemin="0">
        <path class="track"/><path class="played" pathLength="1" stroke-dasharray="1 2"/><path class="hit"/><circle r="8"/></svg>
    </div>
    <div class="controls">${button('dislike', 'Dislike', 'soft')}${button('previous', 'Previous')}${button('play', 'Play')}${button('next', 'Next')}${button('like', 'Like', 'soft')}</div>
    <input id="level" type="range" min="0" max="100" aria-label="Volume" hidden>
    <div class="controls">${button('shuffle', 'Shuffle', 'soft')}${button('queue', 'Queue', 'soft')}${button('volume', 'Volume', 'soft')}${button('repeat', 'Repeat', 'soft')}</div>
  </main>
  <main id="browse"><form id="find"><input id="query" type="search" placeholder="Search songs" aria-label="Search songs" autocomplete="off"></form><nav id="tabs"></nav><div id="list"></div></main>
  <p id="toast" role="status" hidden></p>
</body>`

  // ---------- YouTube Music's own data requests ----------
  // shortcut: private, undocumented API. If the library stops loading, compare with what the real site sends.

  const cookie = name => document.cookie.split('; ').find(c => c.startsWith(name + '='))?.slice(name.length + 1)
  const loginKey = () => cookie('SAPISID') ?? cookie('__Secure-3PAPISID')

  const SIGNED_OUT = new Error('Google no longer accepts this login. Please sign in again.')

  async function api(path, body, query = '') {
    const headers = { 'content-type': 'application/json', 'x-goog-authuser': '0' }
    const key = loginKey()
    if (key) {
      const now = Math.floor(Date.now() / 1000)
      const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`${now} ${key} ${location.origin}`))
      headers.authorization = `SAPISIDHASH ${now}_${[...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('')}`
    }
    const clientVersion = `1.${new Date().toISOString().slice(0, 10).replaceAll('-', '')}.01.00`
    const context = { client: { clientName: 'WEB_REMIX', clientVersion, hl: 'en' } }
    const response = await fetch(`/youtubei/v1/${path}?prettyPrint=false${query}`, { method: 'POST', headers, body: JSON.stringify({ context, ...body }) })
    if (key && response.status === 401) throw SIGNED_OUT
    if (!response.ok) throw new Error(`YouTube Music answered with error ${response.status}`)
    const answer = await response.json()
    // An expired login is not an error there: the library just comes back empty.
    if (key && find(answer.responseContext, 'params').flat().some(p => p.key === 'logged_in' && p.value === '0')) throw SIGNED_OUT
    return answer
  }

  /** Every value stored under `key`, at any depth. */
  function find(node, key, found = []) {
    if (node && typeof node === 'object') {
      if (node[key]) found.push(node[key])
      for (const child of Object.values(node)) find(child, key, found)
    }
    return found
  }
  const text = t => t?.runs?.map(run => run.text).join('') ?? ''
  const thumb = node => find(node, 'thumbnails')[0]?.at(-1)?.url
  const sized = (url, px) => url?.replace(/=w\d+-h\d+/, `=w${px}-h${px}`)

  const ONLY_SONGS = 'EgWKAQIIAWoKEAkQBRAKEAMQBA==' // the "Songs" filter of the site's own search

  /** Calls `onPage(items, header)` for each page of a playlist, album or library tab, or once for `{ query }`. */
  async function browse(source, onPage) {
    let page = source.query ? await api('search', { query: source.query, params: ONLY_SONGS }) : await api('browse', { browseId: source })
    const header = find(page, 'musicResponsiveHeaderRenderer')[0]
    // Only the list itself: what follows it on the page is YouTube's suggestions.
    let box = ['musicPlaylistShelfRenderer', 'musicShelfRenderer', 'gridRenderer'].map(key => find(page, key)[0]).find(Boolean)
    if (!box) onPage([], header)
    while (box) {
      onPage([...find(box, 'musicResponsiveListItemRenderer'), ...find(box, 'musicTwoRowItemRenderer')], header)
      const token = find(find(box, 'continuationItemRenderer'), 'token')[0]
      const older = encodeURIComponent(find(box, 'nextContinuationData')[0]?.continuation ?? '')
      // shortcut: a search shows its first 20 songs, page through it if that turns out too few.
      if (source.query || (!token && !older)) break
      page = token ? await api('browse', { continuation: token }) : await api('browse', {}, `&ctoken=${older}&continuation=${older}&type=next`)
      box = page.onResponseReceivedActions ?? page.continuationContents
    }
  }

  function toTrack(item, header) {
    const column = n => text(item.flexColumns?.[n]?.musicResponsiveListItemFlexColumnRenderer.text)
    const details = column(1).split(' • ') // search results put "artist • album • length" in one column
    return {
      id: item.playlistItemData?.videoId,
      title: column(0),
      artist: details[0] || text(header?.straplineTextOne),
      length: text(item.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer.text) || (details[1] ? details.at(-1) : ''),
      thumb: thumb(item.thumbnail) ?? thumb(header?.thumbnail),
      like: find(item.menu, 'likeStatus')[0] ?? 'INDIFFERENT',
    }
  }
  const toCard = item => ({
    id: item.navigationEndpoint?.browseEndpoint?.browseId,
    title: text(item.title) || text(item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer.text),
    sub: text(item.subtitle) || text(item.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer.text),
    thumb: thumb(item.thumbnailRenderer ?? item.thumbnail),
  })

  function shuffled(items) {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  const clock = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  // The ring runs clockwise from 33 degrees right of the top to 33 degrees left of it.
  const GAP = 33, SWEEP = 360 - 2 * GAP
  const ringPoint = f => {
    const a = (GAP + f * SWEEP) * Math.PI / 180
    return [160 + 150 * Math.sin(a), 160 - 150 * Math.cos(a)]
  }
  const ringFraction = (dx, dy) => {
    const a = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360
    return Math.min(1, Math.max(0, (a - GAP) / SWEEP))
  }

  function start() {
    document.documentElement.innerHTML = PAGE
    document.documentElement.lang = 'en'
    const $ = id => document.getElementById(id)

    // ---------- playback ----------

    let list = [], queue = [], at = -1, from = ''
    let shuffle = false, repeat = 'off', failures = 0
    let frame, ready = false, state = -1, time = 0, duration = 0
    let holdUntil = 0 // the player's own position is ignored until then, so it can't move the dot being dragged
    let volume = Number(localStorage.trayVolume ?? 60)
    const current = () => queue[at]

    const post = message => frame?.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...message }), 'https://www.youtube.com')
    const player = (func, ...args) => post({ event: 'command', func, args })

    function load(id) {
      if (ready) return player('loadVideoById', id)
      // A new frame each time until one answers: a reused one can answer for the page it is leaving.
      frame?.remove()
      const mine = frame = document.createElement('iframe')
      frame.allow = 'autoplay; encrypted-media'
      frame.title = 'YouTube player'
      const greet = setInterval(() => ready || frame !== mine ? clearInterval(greet) : post({ event: 'listening' }), 250)
      $('cover').prepend(frame)
      frame.src = `https://www.youtube.com/embed/${id}?enablejsapi=1&autoplay=1&controls=0&playsinline=1&rel=0&origin=${location.origin}`
    }

    addEventListener('message', event => {
      if (!frame || event.source !== frame.contentWindow || event.origin !== 'https://www.youtube.com') return
      let data
      try { data = JSON.parse(event.data) } catch { return }
      if (!ready) {
        ready = true
        player('addEventListener', 'onError')
        player('setVolume', volume)
      }
      if (data.event === 'onError') return failed()
      const info = data.info
      if (!info || typeof info !== 'object') return
      if (Date.now() > holdUntil) time = info.currentTime ?? time
      duration = info.duration ?? duration
      if (info.playerState !== undefined && info.playerState !== state) {
        state = info.playerState
        if (state === 1) failures = 0
        if (state === 0 && holdUntil !== Infinity) ended() // not while the dot is held: letting go seeks back
        // The app reads this for the taskbar buttons. -1 is the short gap between songs.
        if (state >= 0) document.title = isPlaying() ? 'playing' : 'paused'
      }
      drawProgress()
    })

    function play(index) {
      at = index
      time = duration = 0
      state = -1
      load(current().id)
      drawTrack()
    }
    function playFrom(tracks, index, name) {
      list = tracks
      from = name
      queue = shuffle ? [tracks[index], ...shuffled(tracks.filter((_, i) => i !== index))] : tracks
      failures = 0
      play(shuffle ? 0 : index)
      show('player')
    }
    const isPlaying = () => state === 1 || state === 3
    function toggle() {
      if (!current()) return
      if (!duration && !isPlaying()) load(current().id) // it never loaded, for example because the network was down
      else player(isPlaying() ? 'pauseVideo' : 'playVideo')
    }
    addEventListener('online', () => { if (current() && !duration && state !== 2) load(current().id) })
    /** Returns whether there was a next song. */
    function next() {
      if (at + 1 < queue.length) play(at + 1)
      else if (repeat !== 'off' && queue.length) play(0)
      else return false
      return true
    }
    function previous() {
      if (time > 4 || at < 1) player('seekTo', 0, true)
      else play(at - 1)
    }
    function ended() {
      if (repeat === 'one') play(at)
      else next()
    }
    function failed() {
      toast(`"${current().title}" can't be played outside YouTube Music`)
      // Stop after a few in a row, so a lost connection doesn't run through the whole playlist.
      if (++failures >= 5 || !next()) document.title = 'paused'
    }
    async function rate(wanted) {
      const track = current(), before = track.like
      track.like = before === wanted ? 'INDIFFERENT' : wanted
      drawTrack()
      const path = { LIKE: 'like/like', DISLIKE: 'like/dislike', INDIFFERENT: 'like/removelike' }[track.like]
      try {
        await api(path, { target: { videoId: track.id } })
      } catch (error) {
        track.like = before
        drawTrack()
        toast(error.message)
      }
    }

    // The tray menu calls these.
    window.panel = { toggle, next, previous }

    // ---------- player view ----------

    const [startX, startY] = ringPoint(0), [endX, endY] = ringPoint(1)
    for (const path of $('ring').querySelectorAll('path')) path.setAttribute('d', `M${startX} ${startY}A150 150 0 1 1 ${endX} ${endY}`)

    function drawProgress() {
      if (document.hidden) return
      const f = duration ? Math.min(1, time / duration) : 0
      const [x, y] = ringPoint(f)
      $('ring').querySelector('.played').setAttribute('stroke-dashoffset', 1 - f)
      $('ring').querySelector('circle').setAttribute('cx', x)
      $('ring').querySelector('circle').setAttribute('cy', y)
      $('ring').setAttribute('aria-valuemax', Math.round(duration))
      $('ring').setAttribute('aria-valuenow', Math.round(time))
      $('ring').setAttribute('aria-valuetext', `${clock(time)} of ${clock(duration)}`)
      const left = document.createElement('span')
      left.textContent = clock(Math.max(0, duration - time))
      $('times').replaceChildren(clock(time), '  |  ', left)
      const label = isPlaying() ? 'Pause' : 'Play'
      if ($('play').title !== label || !$('play').dataset.drawn) {
        $('play').dataset.drawn = true
        $('play').innerHTML = isPlaying() ? ICONS.pause : ICONS.play
        $('play').title = label
        $('play').setAttribute('aria-label', label)
      }
    }

    function drawTrack() {
      const track = current()
      if (!track) return
      $('title').textContent = track.title
      $('artist').textContent = track.artist
      if ($('art').dataset.id !== track.id) {
        $('art').dataset.id = track.id
        $('art').src = sized(track.thumb, 544) ?? ''
      }
      for (const [id, status] of [['like', 'LIKE'], ['dislike', 'DISLIKE']]) press(id, track.like === status)
      if (document.body.classList.contains('playing')) $('heading').textContent = from
      for (const row of $('list').children) row.setAttribute('aria-current', row.dataset.id === track.id)
      drawProgress()
    }
    const press = (id, on) => {
      $(id).classList.toggle('on', on)
      $(id).setAttribute('aria-pressed', on)
    }

    const moveDot = f => { time = f * duration; drawProgress() }
    const seek = () => {
      player('seekTo', time, true)
      holdUntil = Date.now() + 700 // it still reports the old position for a moment
    }
    $('ring').onpointerdown = event => {
      if (!duration) return
      const box = $('ring').getBoundingClientRect()
      const move = e => moveDot(ringFraction(e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height / 2))
      $('ring').setPointerCapture(event.pointerId)
      holdUntil = Infinity
      $('ring').onpointermove = move
      $('ring').onpointerup = $('ring').onpointercancel = () => {
        $('ring').onpointermove = $('ring').onpointerup = $('ring').onpointercancel = null
        seek()
        if (state === 0 && time > duration - 1) ended() // it ran out while held, and was let go at the end
      }
      move(event)
    }
    $('ring').onkeydown = event => {
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[event.key]
      if (!step || !duration) return
      event.preventDefault()
      moveDot(Math.min(1, Math.max(0, (time + step) / duration)))
      seek()
    }

    $('play').onclick = toggle
    $('next').onclick = next
    $('previous').onclick = previous
    $('like').onclick = () => rate('LIKE')
    $('dislike').onclick = () => rate('DISLIKE')
    $('volume').onclick = () => { $('level').hidden = !$('level').hidden }
    $('level').value = volume
    $('level').oninput = () => {
      localStorage.trayVolume = volume = Number($('level').value)
      player('setVolume', volume)
    }
    $('shuffle').onclick = () => {
      shuffle = !shuffle
      press('shuffle', shuffle)
      const track = current()
      queue = shuffle ? [track, ...shuffled(list.filter(other => other !== track))] : list
      at = queue.indexOf(track)
    }
    $('repeat').onclick = () => {
      repeat = { off: 'all', all: 'one', one: 'off' }[repeat]
      press('repeat', repeat !== 'off')
      $('repeat').classList.toggle('one', repeat === 'one')
      $('repeat').title = { off: 'Repeat', all: 'Repeating all', one: 'Repeating this song' }[repeat]
      $('repeat').setAttribute('aria-label', $('repeat').title)
    }
    $('queue').onclick = () => {
      viewing = {}
      show('browse', 'Queue')
      backTo(() => show('player'))
      $('list').replaceChildren(...queue.map((track, i) => trackRow(track, () => { play(i); show('player') })))
    }

    // ---------- library view ----------

    const TABS = { Playlists: 'FEmusic_liked_playlists', Songs: 'FEmusic_liked_videos', Albums: 'FEmusic_liked_albums', Artists: 'FEmusic_library_corpus_track_artists' }
    let viewing // marks the list on screen, so a slow answer for an older one is not drawn over it
    let heading = 'Library'

    function show(view, name = heading) {
      const playing = view === 'player'
      if (!playing) heading = name
      document.body.classList.toggle('playing', playing)
      $('heading').textContent = playing ? from : heading
      $('swap').innerHTML = playing ? ICONS.library : ICONS.note
      $('swap').title = playing ? 'Library' : 'Now playing'
      $('swap').setAttribute('aria-label', $('swap').title)
      $('swap').style.visibility = playing || current() ? '' : 'hidden'
    }

    function row(item, sub, extra, action) {
      const element = document.createElement('button')
      element.className = 'row'
      element.onclick = action
      const image = document.createElement(item.thumb ? 'img' : 'i')
      if (item.thumb) Object.assign(image, { loading: 'lazy', alt: '', src: sized(item.thumb, 120) })
      const names = document.createElement('div'), title = document.createElement('b'), small = document.createElement('small'), end = document.createElement('small')
      title.textContent = item.title
      small.textContent = sub
      end.textContent = extra
      names.append(title, small)
      element.append(image, names, end)
      return element
    }
    function trackRow(track, action) {
      const element = row(track, track.artist, track.length, action)
      element.dataset.id = track.id
      element.setAttribute('aria-current', track.id === current()?.id)
      return element
    }
    function note(message, label, action) {
      const element = document.createElement('div')
      element.className = 'note'
      element.append(message)
      if (label) {
        const act = document.createElement('button')
        act.textContent = label
        act.onclick = action
        element.append(act)
      }
      $('list').replaceChildren(element)
    }
    function backTo(action) {
      const back = document.createElement('button')
      back.innerHTML = ICONS.back
      back.title = 'Back'
      back.setAttribute('aria-label', 'Back')
      back.onclick = action
      $('tabs').replaceChildren(back)
    }

    /** Draws a list page by page. `add` turns a page of raw items into rows. */
    async function fill(id, empty, add) {
      const mine = viewing = {}
      note('Loading…')
      let drawn = 0
      try {
        await browse(id, (items, header) => {
          const rows = add(items, header)
          if (viewing !== mine) return
          if (!drawn && rows.length) $('list').replaceChildren()
          drawn += rows.length
          $('list').append(...rows)
        })
        if (viewing === mine && !drawn) note(empty)
      } catch (error) {
        if (viewing !== mine) return
        if (error === SIGNED_OUT) return askSignIn(error.message)
        if (drawn) toast(`Couldn't load the whole list. ${error.message}`)
        else note(`Couldn't load this. ${error.message}`, 'Try again', () => fill(id, empty, add))
      }
    }

    function trackPages(name) {
      const tracks = []
      return (items, header) => {
        const fresh = items.map(item => toTrack(item, header)).filter(track => track.id)
        const offset = tracks.length
        tracks.push(...fresh)
        if (list === tracks && queue !== list) queue.push(...shuffled(fresh))
        return fresh.map((track, i) => trackRow(track, () => playFrom(tracks, offset + i, name)))
      }
    }
    function open(id, name, back) {
      show('browse', name)
      backTo(back)
      return fill(id, 'Nothing playable in here.', trackPages(name))
    }

    const askSignIn = message => note(message, 'Sign in with Google', () => { location.href = SIGN_IN })

    function library(tab = 'Playlists') {
      show('browse', 'Library')
      if (!loginKey()) {
        $('tabs').replaceChildren()
        viewing = {}
        return askSignIn('Sign in to see your playlists and saved music.')
      }
      $('tabs').replaceChildren(...Object.keys(TABS).map(name => {
        const chip = document.createElement('button')
        chip.textContent = name
        chip.setAttribute('aria-pressed', name === tab)
        chip.onclick = () => library(name)
        return chip
      }))
      const empty = `No saved ${tab.toLowerCase()} yet.`
      if (tab === 'Songs') return fill(TABS.Songs, empty, trackPages('Saved songs'))
      return fill(TABS[tab], empty, items => items.map(toCard).filter(card => card.id)
        .map(card => row(card, card.sub, '', () => open(card.id, card.title, () => library(tab)))))
    }

    $('find').onsubmit = event => {
      event.preventDefault()
      const query = $('query').value.trim()
      if (!query) return
      show('browse', 'Search')
      backTo(() => library())
      fill({ query }, 'No songs found.', trackPages(`Search: ${query}`))
    }

    let hideToast
    function toast(message) {
      $('toast').textContent = message
      $('toast').hidden = false
      clearTimeout(hideToast)
      hideToast = setTimeout(() => { $('toast').hidden = true }, 5000)
    }

    $('swap').onclick = () => {
      if (!document.body.classList.contains('playing')) return show('player')
      if (heading === 'Queue') return library()
      show('browse')
    }
    const close = () => { location.href = 'ytmtray:hide' }
    $('close').onclick = close
    addEventListener('keydown', event => { if (event.key === 'Escape' && event.target !== $('query')) close() })
    document.addEventListener('visibilitychange', drawProgress)
    document.addEventListener('contextmenu', event => event.preventDefault())

    window.panel.open = open
    library()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
})()

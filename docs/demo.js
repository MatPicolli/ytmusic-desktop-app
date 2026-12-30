// Runs the app's real interface, src/panel.js, in a web page. That script expects YouTube Music around it, Windows
// behind it and a player from YouTube. Here all three are stand-ins: made-up answers, the page that this one sits in
// (index.html has the window and the taskbar), and the player in music.js. Nothing is sent anywhere or kept.
(async () => {
  const host = window === parent ? undefined : parent.desktop // what stands in for Windows
  const system = (what, value = '') => host?.told(what, String(value))
  const isSignedOut = location.search === '?signedout'

  // ---------- the browser around the app ----------

  // In place of the settings on the PC. The page keeps them, because this frame starts again after signing in or out.
  const isBack = Boolean(host?.kept), kept = host?.kept ?? Object.create(null)
  if (host) host.kept = kept
  delete kept.trayFriends // the made-up ones come anew each time
  const storage = new Proxy(kept, { set: (all, name, value) => { all[name] = String(value); return true } })
  Object.defineProperty(window, 'localStorage', { value: storage })
  Object.defineProperty(window, 'sessionStorage', { value: new Proxy(Object.create(null), {}) })
  sessionStorage.trayChecked = 1 // no question about updates at the start
  Object.defineProperty(document, 'cookie', { get: () => isSignedOut ? '' : 'SAPISID=demo', set() {} })
  Object.defineProperty(document, 'title', { get: () => '', set: title => host?.titled(title) })

  let isClosed = false
  const reallyHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get
  Object.defineProperty(document, 'hidden', { get: () => isClosed || reallyHidden.call(document) })
  function setClosed(closed) {
    if (isClosed === closed) return
    isClosed = closed
    document.dispatchEvent(new Event('visibilitychange'))
  }

  // Only Edge and Chrome have this. Without it, the app goes by the key's code.
  if (!navigator.keyboard) Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: async () => new Map() } })

  // Listening together needs a second person with the app.
  window.WebSocket = class { readyState = 0; send() {} close() {} }

  // ---------- the player ----------

  const YOUTUBE = 'https://www.youtube.com'
  const create = document.createElement.bind(document)
  let isFirst = true // that one waits until someone presses play
  let player
  document.createElement = (name, ...rest) => {
    if (name !== 'iframe') return create(name, ...rest)
    const element = create('div'), line = new MessageChannel().port1
    const send = data => dispatchEvent(new MessageEvent('message', { data, origin: YOUTUBE, source: line }))
    player ??= newPlayer(message => send(JSON.stringify(message)))
    line.postMessage = message => {
      const { sound, event, func, args = [] } = JSON.parse(message)
      if (sound) {
        const heard = player.hear()
        if (heard) send(heard)
      } else if (event === 'listening') player.tell()
      else if (func === 'loadVideoById') player.load(...args)
      else if (func === 'playVideo') player.play()
      else if (func === 'pauseVideo') player.pause()
      else if (func === 'seekTo') player.seek(args[0])
      else if (func === 'setVolume') player.loud(args[0])
    }
    Object.defineProperty(element, 'contentWindow', { value: line })
    Object.defineProperty(element, 'src', { set(address) {
      const { pathname, searchParams } = new URL(address), paused = isFirst
      isFirst = false
      setTimeout(() => player.load(pathname.split('/').pop(), paused ? 38 : Number(searchParams.get('start')), paused))
    } })
    return element
  }

  // ---------- the library ----------

  const { list, albums, artists } = SONGS
  const byId = id => list.find(song => song.id === id)
  const covers = Object.fromEntries(Object.entries(albums).map(([id, album]) => [id, coverOf(album)]))
  const liked = new Set(['nightbus', 'orbit', 'north', 'ferry', 'platform'])
  let places = 0
  const playlist = (title, ...ids) => ({ title, songs: ids.map(id => ({ id, place: `p${places++}` })) })
  const own = new Map(Object.entries({
    VLtrains: playlist('Late trains', 'nightbus', 'platform', 'hours', 'north', 'switchboard'),
    VLsunday: playlist('Slow Sunday', 'lanterns', 'ferry', 'lowtide', 'blinds', 'orbit', 'copper'),
    VLheads: playlist('Heads down', 'garden', 'bloom', 'switchboard', 'north', 'lowtide', 'orbit'),
    VLkitchen: playlist('Kitchen dancing', 'bloom', 'garden', 'parade', 'copper'),
  }))
  /** Playlists that others made. Which songs are in them follows from the name. */
  const others = {
    VLRDdusk: ['Indie & alternative for dusk', 'Oslo Kites, Juno Field and more'], VLRDbeats: ['Hip-hop beats to unpack to', 'Oslo Kites and more'], VLRDsynth: ['Dance & electronic: night drive', 'Ivory Tide, Juno Field and more'],
    VLRDfolk: ['Folk & acoustic mornings', 'The Quiet Harbor and more'], VLRDTMAKone: ['My mix', 'The Quiet Harbor, Marlow & Finch and more'], VLRDrain: ['Rain on the window', 'Velvet Compass and more'],
    VLtop: ['Top 100 songs', 'Chart'], VLtrending: ['Trending', 'Chart'],
  }
  const songsOf = id => [...list].sort((a, b) => weigh(a.id + id) - weigh(b.id + id)).slice(0, 9)
  const weigh = words => [...words].reduce((sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261)

  // The same shapes as YouTube Music's own answers, as far as panel.js looks at them.
  const runs = (...parts) => ({ runs: parts.map(part => typeof part === 'string' ? { text: part } : { text: part[0], navigationEndpoint: { browseEndpoint: { browseId: part[1] } } }) })
  const picture = address => ({ thumbnails: [{ url: address }] })
  const artistLink = name => [name, artists[name]], albumLink = id => [albums[id].title, id]
  const column = text => ({ musicResponsiveListItemFlexColumnRenderer: { text } })
  const songItem = (song, place) => ({ musicResponsiveListItemRenderer: {
    playlistItemData: { videoId: song.id, playlistSetVideoId: place },
    flexColumns: [column(runs(song.title)), column(runs(artistLink(song.artist))), column(runs(albumLink(song.album)))],
    fixedColumns: [{ musicResponsiveListItemFixedColumnRenderer: { text: runs(song.length) } }],
    thumbnail: picture(covers[song.album]),
    menu: { likeStatus: liked.has(song.id) ? 'LIKE' : 'INDIFFERENT' },
  } })
  const card = (id, title, sub, address) => ({ musicTwoRowItemRenderer: { title: runs(title), subtitle: runs(sub), navigationEndpoint: { browseEndpoint: { browseId: id } }, thumbnailRenderer: picture(address) } })
  const albumCard = id => card(id, albums[id].title, `Album \u2022 ${albums[id].artist} \u2022 ${albums[id].year}`, covers[id])
  /** The first song of an artist that no album is called like, on its own. */
  const singleOf = name => list.find(song => song.artist === name && !Object.values(albums).some(({ title }) => title === song.title))
  const singleCard = song => card(`MPREbOne-${song.id}`, song.title, `Single \u2022 ${albums[song.album].year}`, covers[song.album])
  const ownCard = ([id, { title, songs }]) => card(id, title, `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`, songs.length ? covers[byId(songs[0].id).album] : covers.MPREbNorth)
  const otherCard = id => card(id, ...others[id], covers[songsOf(id)[0].album])
  const albumsBy = name => Object.keys(albums).filter(id => albums[id].artist === name)
  const artistItem = name => ({ musicResponsiveListItemRenderer: {
    flexColumns: [column(runs(name)), column(runs('Artist'))], thumbnail: picture(covers[albumsBy(name)[0]]), navigationEndpoint: { browseEndpoint: { browseId: artists[name] } },
  } })
  const grid = items => ({ gridRenderer: { items } })
  const carousel = (title, contents) => ({ musicCarouselShelfRenderer: { header: { musicCarouselShelfBasicHeaderRenderer: { title: runs(title) } }, contents } })
  const panelItem = song => ({ playlistPanelVideoRenderer: {
    videoId: song.id, title: runs(song.title), shortBylineText: runs(song.artist), longBylineText: runs(artistLink(song.artist), ' \u2022 ', albumLink(song.album)),
    lengthText: runs(song.length), thumbnail: picture(covers[song.album]), menu: { likeEndpoint: { status: liked.has(song.id) ? 'INDIFFERENT' : 'LIKE' } },
  } })
  const GENRES = ['Rock', 'Indie & alternative', 'Dance & electronic', 'Hip-hop', 'Pop', 'R&B & soul', 'Jazz', 'Folk & acoustic', 'Classical', 'Metal', 'Blues', 'Reggae & caribbean', 'Latin', 'Country & Americana', 'K-Pop', 'J-Pop', 'African', 'Brazilian pop', 'Samba & pagode', 'Decades', 'Soundtracks & musicals']

  const LYRICS = {
    nightbus: 'Last stop, two lights on\nThe driver hums along\nI know the words by now\nI never knew the song\n\nNight bus home\nCount the corner stores\nNight bus home\nNobody on the floors\n\nRain writes on the glass\nA name I almost read\nWe pull away too fast\nIt\u2019s dry inside my head',
    lanterns: 'Fold the paper, light the wick\nHold it till it pulls\nEvery year we let one go\nEvery year it\u2019s full\n\nOut across the harbor wall\nThirty little suns\nNobody can tell me which\nWas the leaving one',
    north: 'Forty miles of nothing\nAnd the needle on the line\nYou said call when you get there\nI said there is hard to find\n\nNorthbound, northbound\nHeater and the hum\nNorthbound, northbound\nTell them that I\u2019ve come',
    hours: 'It\u2019s small, the hour\nIt fits inside a cup\nThe kettle and the streetlight\nAre the only ones still up',
    parade: 'One drum, one shoe, one street\nI wave to me, I wave to me\nThe windows keep the beat\nI wave to me',
    orbit: 'Round you go and round go I\nNever near and never by\n\nOne slow turn, another year\nI can see your light from here',
    garden: 'Everything we planted here was clear\nEverything we planted here was clear\nMind the leaves\nMind the leaves',
    copper: 'Rain came down like pocket change\nOn the roof of the arcade\nNobody was rich that night\nEverybody stayed',
    lowtide: 'The sea has left its keys again\nAmong the rope and stones\nIt always comes to look for them\nIt never comes alone',
    bloom: 'Between the stations\nSomething opens\nBetween the stations\nSomething grows',
    platform: 'Platform nine, no rush\nThe clock has had its lunch\nYou bring the crossword\nI\u2019ll bring a hunch',
    switchboard: 'Hold the line, I\u2019ll put you through\nTo someone who remembers you\nHold the line, hold the line\nHalf the voices here are mine',
    ferry: 'Hat on tight, it\u2019s ferry weather\nCoffee going cold together\nSay it louder than the gulls\nOr save it for the other side',
    blinds: 'Seven lines across the floor\nSix, and then the day is four\nI could get up\nI could count more',
  }

  function answer(path, body) {
    if (path === 'search') return search(body)
    if (path === 'music/get_search_suggestions') {
      const typed = body.input.toLowerCase(), names = [...new Set([...Object.keys(artists), ...list.map(({ title }) => title), ...Object.values(albums).map(({ title }) => title)].map(name => name.toLowerCase()))]
      return names.filter(name => ` ${name}`.includes(` ${typed}`)).map(name => {
        const at = ` ${name}`.indexOf(` ${typed}`), runs = [{ text: name.slice(0, at) }, { text: name.slice(at, at + typed.length), bold: true }, { text: name.slice(at + typed.length) }]
        return { searchSuggestionRenderer: { suggestion: { runs: runs.filter(({ text }) => text) } } }
      })
    }
    if (path === 'browse') return browse(body.browseId ?? '', body)
    if (path === 'next') {
      const { videoId: id = '', playlistId = '' } = body, song = byId(id)
      const songs = song ? [song, ...songsOf(id).filter(other => other !== song)] : songsOf(playlistId)
      return { contents: { playlistPanelRenderer: { contents: songs.map(panelItem) } }, tab: LYRICS[id] && { browseEndpoint: { browseId: `MPLY${id}` } } }
    }
    if (path === 'browse/edit_playlist') return edit(own.get(`VL${body.playlistId}`), body.actions)
    if (path === 'playlist/create') {
      const id = `new${places++}`
      own.set(`VL${id}`, playlist(body.title, ...body.videoIds ?? (body.sourcePlaylistId ? songsOf(`VL${body.sourcePlaylistId}`).map(song => song.id) : [])))
      return { playlistId: id }
    }
    if (path === 'playlist/delete') own.delete(`VL${body.playlistId}`)
    if (path === 'playlist/get_add_to_playlist') return { contents: [['VLLM', { title: 'Liked Music' }], ...own].map(([id, { title }]) => ({ playlistAddToOptionRenderer: { title: runs(title), playlistId: id.slice(2) } })) }
    if (path === 'like/like') liked.add(body.target.videoId)
    if (path === 'like/dislike' || path === 'like/removelike') liked.delete(body.target.videoId)
    if (path === 'account/account_menu') return { accountName: runs('Demo') }
    return {}
  }
  function edit(all, actions) {
    for (const { action, addedVideoId, setVideoId, movedSetVideoIdSuccessor, playlistName } of actions) {
      const at = all.songs.findIndex(({ place }) => place === setVideoId)
      if (action === 'ACTION_ADD_VIDEO') {
        if (all.songs.some(({ id }) => id === addedVideoId)) return { dedupeOption: 'twice' }
        all.songs.push({ id: addedVideoId, place: `p${places++}` })
      } else if (action === 'ACTION_SET_PLAYLIST_NAME') all.title = playlistName
      else if (action === 'ACTION_REMOVE_VIDEO') all.songs.splice(at, 1)
      else if (action === 'ACTION_MOVE_VIDEO_BEFORE') {
        const [song] = all.songs.splice(at, 1), before = all.songs.findIndex(({ place }) => place === movedSetVideoIdSuccessor)
        all.songs.splice(before < 0 ? all.songs.length : before, 0, song)
      }
    }
    return { status: 'STATUS_SUCCEEDED' }
  }
  function browse(id, { params }) {
    if (id === 'FEmusic_liked_playlists') return grid([...own].map(ownCard))
    if (id === 'FEmusic_liked_videos') return { musicShelfRenderer: { contents: list.filter(song => liked.has(song.id)).map(song => songItem(song)) } }
    if (id === 'FEmusic_liked_albums') return grid(['MPREbLastStop', 'MPREbOrbit', 'MPREbNorth', 'MPREbHarbor'].map(albumCard))
    if (id === 'FEmusic_library_corpus_track_artists') return { musicShelfRenderer: { contents: Object.keys(artists).map(artistItem) } }
    if (id === 'FEmusic_home') return grid(['VLRDTMAKone', 'VLRDrain'].map(otherCard))
    if (id === 'FEmusic_charts') return grid(['VLtop', 'VLtrending'].map(otherCard))
    if (id === 'FEmusic_new_releases_albums') return grid(Object.keys(albums).sort((a, b) => albums[b].year - albums[a].year).map(albumCard))
    if (id === 'FEmusic_moods_and_genres') return { gridRenderer: { header: { gridHeaderRenderer: { title: runs('Genres') } }, items: GENRES.map((name, i) => ({ musicNavigationButtonRenderer: { buttonText: runs(name), solid: { leftStripeColor: [0xd98a2b, 0x3f9fd0, 0xc9508a, 0x57a35a, 0x8f6be0][i % 5] }, clickCommand: { browseEndpoint: { params: name } } } })) } }
    if (id === 'FEmusic_moods_and_genres_category') return grid(Object.keys(others).filter(other => /^VLRD(?!TMAK)/.test(other)).sort((a, b) => weigh(a + params) - weigh(b + params)).map(otherCard))
    if (id.startsWith('MPLY')) return { musicDescriptionShelfRenderer: { description: runs(LYRICS[id.slice(4)]), footer: runs('Made up for this demo') } }
    if (id.startsWith('MPREbOne-')) {
      const song = byId(id.slice(9))
      return {
        header: { musicResponsiveHeaderRenderer: { title: runs(song.title), straplineTextOne: runs(artistLink(song.artist)), thumbnail: picture(covers[song.album]) } },
        musicShelfRenderer: { contents: [songItem(song)] },
      }
    }
    if (id.startsWith('MPREb')) return {
      header: { musicResponsiveHeaderRenderer: { title: runs(albums[id].title), straplineTextOne: runs(artistLink(albums[id].artist)), thumbnail: picture(covers[id]), playlistId: `RDAMPL${id}` } },
      musicShelfRenderer: { contents: list.filter(song => song.album === id).map(song => songItem(song)) },
    }
    if (id.startsWith('UC')) {
      const name = Object.keys(artists).find(name => artists[name] === id), songs = list.filter(song => song.artist === name)
      const styles = Object.keys(others).filter(other => others[other][1].includes(name) && !other.startsWith('VLRDTMAK'))
      return { contents: [{ musicShelfRenderer: { title: runs('Top songs'), contents: songs.map(song => songItem(song)) } }, carousel('Albums', albumsBy(name).map(albumCard)), carousel('Singles & EPs', [singleOf(name)].filter(Boolean).map(singleCard)), carousel('Featured on', styles.map(otherCard))] }
    }
    const mine = own.get(id)
    if (mine) return {
      header: { musicEditablePlaylistDetailHeaderRenderer: { on: true } }, contentsReorderable: true,
      musicPlaylistShelfRenderer: { contents: mine.songs.map(({ id, place }) => songItem(byId(id), place)) },
    }
    if (id.startsWith('VL')) return { musicPlaylistShelfRenderer: { contents: songsOf(id).map(song => songItem(song)) } }
    return {}
  }
  function search({ query, params = '' }) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean), fits = (...names) => words.every(word => names.join(' ').toLowerCase().includes(word))
    const kind = { EgWKAQIg: 'artists', EgWKAQIY: 'albums', EgWKAQIQ: 'videos', EgeKAQQo: 'playlists' }[params.slice(0, 8)] ?? 'songs'
    if (kind === 'artists') return { musicShelfRenderer: { contents: Object.keys(artists).filter(name => fits(name)).map(artistItem) } }
    if (kind === 'albums') return grid(Object.keys(albums).filter(id => fits(albums[id].title, albums[id].artist)).map(albumCard))
    if (kind === 'playlists') return grid(Object.keys(others).filter(id => fits(...others[id])).map(otherCard))
    return { musicShelfRenderer: { contents: list.filter(song => fits(song.title, song.artist, albums[song.album].title)).map(song => songItem(song)) } }
  }

  const root = new URL('..', location.href), realFetch = window.fetch.bind(window)
  let version = '0'
  window.fetch = async (address, options = {}) => {
    const json = data => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
    const [, path] = /^\/youtubei\/v1\/([^?]*)/.exec(address) ?? []
    if (path) {
      await new Promise(done => setTimeout(done, 120)) // about as long as it takes to notice that something loads
      return json(answer(path, JSON.parse(options.body)))
    }
    if (/\/CHANGELOG\.md$/.test(address)) return realFetch(new URL('CHANGELOG.md', root))
    if (/\/releases\?/.test(address)) return json([{ tag_name: `v${version}`, assets: [{ name: `YTM.Tray_${version}_x64-setup.exe` }] }])
    throw new TypeError('The demo stays on this page.')
  }

  // ---------- the app ----------

  const now = Date.now()
  const played = (id, plays) => { const { title, artist, album, length } = byId(id); return { id, title, artist, length, thumb: covers[album], links: [artistLink(artist), albumLink(album)], plays, seconds: plays * 180, like: liked.has(id) ? 'LIKE' : 'INDIFFERENT' } }
  const history = [['nightbus', 31], ['lanterns', 24], ['orbit', 19], ['north', 47], ['garden', 12], ['copper', 9], ['hours', 15], ['lowtide', 6]].map(([id, plays]) => played(id, plays))
  if (!isBack) Object.assign(localStorage, {
    trayDark: Number(matchMedia('(prefers-color-scheme: dark)').matches),
    trayRecent: JSON.stringify(history.map(({ plays, ...song }) => song)),
    trayPlays: JSON.stringify(history.map(({ seconds, ...song }) => song)),
    trayStats: JSON.stringify({
      seconds: 151200, together: { Mia: { name: 'Mia', seconds: 11400, songs: 52 }, Theo: { name: 'Theo', seconds: 2700, songs: 12 } },
      days: Object.fromEntries([95, 40, 130, 75, 20, 165, 50].map((minutes, i) => [new Date(now - (6 - i) * 864e5).toLocaleDateString('sv'), minutes * 60])),
    }),
    trayGifts: JSON.stringify([
      ['Mia', 'For the last train home', 'Best with the window seat', true, 'nightbus', 'platform', 'hours', 'orbit', 'north'],
      ['Theo', 'Songs to paint a wall to', '', false, 'garden', 'bloom', 'parade', 'copper', 'switchboard', 'lowtide'],
    ].map(([from, name, words, isNew, ...ids], i) => ({ id: `gift${i}`, from, by: from, name, words, isNew, at: now - i * 5 * 864e5, songs: ids.map(id => played(id, 1)) }))),
    trayRest: 3, // seconds until the mini-player shows the song: 5 in the app
    ...(matchMedia('(hover: none)').matches || parent.innerWidth < 1000) && { trayFade: 0 }, // without a mouse, the compact player would always stay faint
  })

  const read = async name => {
    const file = await realFetch(new URL(name, root))
    if (!file.ok) throw new Error(`${name}: ${file.status}`)
    return file.text()
  }
  /** Changes one place of the app's script. Says so when that place is gone, so that the page can do without the demo. */
  const swap = (script, from, to) => {
    if (script.split(from).length !== 2) throw new Error(`The demo doesn't fit src/panel.js any more. It looks for: ${from}`)
    return script.replace(from, () => to)
  }
  try {
    const [cargo, room, visual, chess, panel] = await Promise.all(['Cargo.toml', 'src/room.js', 'src/visual.js', 'src/chess.js', 'src/panel.js'].map(read))
    version = /^version = "(.*)"/m.exec(cargo)[1]
    let script = panel
    script = swap(script, "const HOME = 'https://music.youtube.com/robots.txt'", 'const HOME = location.href')
    script = swap(script, 'if (window !== top) return hear()', '')
    script = swap(script, '{ location.href = `ytmtray:${what},${value}` }', '{ tellDemo(what, value) }')
    script = swap(script, 'if (link) return openLink(link)', "if (link) return note('Links work in the app. This demo only has a few made-up songs.')")
    script = swap(script, 'const tell = (friend, message) => ', 'const tell = (friend, message) => heardByFriend(friend, message) ?? ')
    script = script.replaceAll('location.href = SIGN_IN', "tellDemo('signin')")
    script = script.replaceAll("'Nothing found.'", "'Nothing found. This demo only has a few made-up songs, try \"harbor\". The app searches all of YouTube Music.'")
    script = swap(script, 'window.panel = {', `window.panel = {
      inside: { onFriendMessage, profile: (...all) => profile(...all), show: (...all) => show(...all), library: () => library(), setCompact: on => setCompact(on), applyOptions: () => applyOptions(), redrawVisual: () => redrawVisual(), isPlaying: () => isPlaying(), isCompact: () => compact, meet: (...all) => { friends.push(...all.map(friend => ({ seen: Infinity, version: VERSION, ...friend }))); drawFriends() }, newVisual, STYLES, PALETTES, SPECTRUM },`)
    // The made-up friends get the playlists that are sent to them.
    window.heardByFriend = (friend, message) => {
      if (message.type === 'list') setTimeout(() => {
        window.panel.inside.onFriendMessage({ from: friend.id, sent: Date.now(), type: 'got', id: message.id }, friend.channel)
        friend.seen = Infinity // still online
      }, 900)
    }
    window.tellDemo = (what, value = '') => {
      if (what === 'startup') {
        if (value !== '') kept.demoStartup = String(value)
        setTimeout(() => window.panel.startup(kept.demoStartup === '1'))
      }
      else if (what === 'signout') location.replace(new URL('demo.html?signedout', location.href))
      else if (what === 'signin') location.replace(new URL('demo.html', location.href))
      else if (what === 'drag') drag()
      else system(what, value)
    }
    const element = create('script')
    element.textContent = `{ const VERSION = '${version}';\n${room}${visual}${chess}${script}}`
    document.head.append(element)
    if (!window.panel) throw new Error('src/panel.js did not start')
    // Made-up friends, who are always online and never answer.
    window.panel.inside.meet(...[['Mia', 'orbit', true], ['Theo', 'garden', true], ['Sam', 'ferry', false]].map(([name, id, playing]) => ({ id: name, name, channel: name, track: played(id, 1), playing })))
  } catch (error) {
    console.error(error)
    return host?.failed()
  }

  /** The window follows the mouse until it is let go. */
  let pointer
  const onPage = event => { // where the mouse is on the page around this frame, which may show it smaller
    const { x, y, width } = frameElement.getBoundingClientRect(), zoom = width / innerWidth
    return [x + event.clientX * zoom, y + event.clientY * zoom]
  }
  addEventListener('pointerdown', event => { pointer = event }, true)
  function drag() {
    if (pointer?.pointerType !== 'mouse' || !host) return
    const [fromX, fromY] = onPage(pointer), stop = new AbortController()
    const move = event => {
      if (!event.buttons) return drop()
      const [x, y] = onPage(event)
      host.dragged(x - fromX, y - fromY)
    }
    const drop = () => {
      stop.abort()
      host.dropped()
    }
    addEventListener('pointermove', move, { signal: stop.signal })
    addEventListener('pointerup', drop, { signal: stop.signal })
    addEventListener('pointercancel', drop, { signal: stop.signal })
  }

  // ---------- what the page can press ----------

  const { panel } = window, { inside } = panel, $ = id => document.getElementById(id)
  // Signing out cleared the songs played before. The demo still needs a queue, so it borrows them for a moment.
  const before = localStorage.trayRecent ?? '[]', isShort = JSON.parse(before).length < 5
  if (isShort) localStorage.trayRecent = JSON.stringify(history)
  $('recent').click()
  document.querySelector('#list .row')?.click()
  if (isShort) localStorage.trayRecent = before

  const toPlayer = () => {
    if (!document.body.classList.contains('playing')) inside.show('player')
    if (!$('words').hidden) $('lyrics').click()
  }
  const set = values => {
    Object.assign(localStorage, values)
    inside.applyOptions()
  }
  const demo = {
    panel, setClosed,
    newVisual: inside.newVisual, STYLES: inside.STYLES, PALETTES: inside.PALETTES, SPECTRUM: inside.SPECTRUM,
    isPlaying: inside.isPlaying,
    isCompact: inside.isCompact,
    option: name => localStorage[name],
    hear: () => player?.hear(),
    compact(on, shape = localStorage.trayCompactShape ?? 0) {
      if (on) inside.show('player')
      if (on && shape !== (localStorage.trayCompactShape ?? 0)) inside.setCompact(false) // it only takes another shape when it opens
      localStorage.trayCompactShape = shape
      inside.setCompact(on)
    },
    play() { if (!inside.isPlaying()) panel.toggle() },
    visual(style, colors) {
      toPlayer()
      if (style !== undefined) localStorage.trayVisualStyle = style
      if (colors !== undefined) localStorage.trayVisualColors = colors
      localStorage.trayVisual = 1
      inside.redrawVisual()
    },
    cover(isSquare) {
      if (localStorage.trayStyle === '2') set({ trayStyle: 0 }) // on the chess board it is always square
      inside.setCompact(false)
      toPlayer()
      localStorage.trayVisual = 0
      inside.redrawVisual()
      if ((localStorage.traySquare === '1') !== isSquare) $('square').click()
    },
    look: (dark, crystal) => set({ trayDark: Number(dark), trayStyle: Number(crystal) }),
    strip: style => set({ trayStripStyle: style }),
    view(name) {
      inside.setCompact(false)
      if (name === 'library') inside.library()
      if (name === 'search') {
        inside.show('browse')
        $('query').value = 'harbor'
        $('find').requestSubmit()
      }
      if (name === 'queue') $('queue').click()
      if (name === 'lyrics') {
        inside.show('player')
        if ($('words').hidden) $('lyrics').click()
      }
      if (name === 'profile') inside.profile('You')
      if (name === 'together') inside.profile('Friends', 'My friends')
      if (name === 'gifts') inside.profile('Friends', 'Created for you by your friends')
    },
  }
  window.demo = demo
  host?.started(demo)
})()

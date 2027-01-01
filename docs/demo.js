// Runs the app's real interface, src/panel.js, in a web page. That script expects YouTube Music around it, Windows
// behind it and a player from YouTube. Here all three are stand-ins: made-up answers, the page that this one sits in
// (index.html has the window and the taskbar), and the player in music.js. Nothing is sent anywhere or kept.
(async () => {
  const host = window === parent ? undefined : parent.desktop // what stands in for Windows
  const system = (what, value = '') => host?.told(what, String(value))
  const isSignedOut = location.search === '?signedout'
  if (host) window.layoutsLeftOut = ['bar', 'full'] // layouts that the window in that page can't have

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
      else if (func === 'pauseVideo' || func === 'stopVideo') player.pause()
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

  // ---------- the radio ----------

  const CITIES = {
    BR: ['S\u00e3o Paulo -23.55 -46.63', 'Rio de Janeiro -22.91 -43.2', 'Salvador -12.97 -38.5', 'Recife -8.05 -34.9', 'Manaus -3.1 -60.02', 'Porto Alegre -30.03 -51.23', 'Bras\u00edlia -15.79 -47.88'],
    AR: ['Buenos Aires -34.6 -58.38', 'C\u00f3rdoba -31.42 -64.18'], CL: ['Santiago -33.45 -70.67'], PE: ['Lima -12.05 -77.04'], CO: ['Bogot\u00e1 4.71 -74.07'], VE: ['Caracas 10.48 -66.9'], MX: ['Mexico City 19.43 -99.13', 'Monterrey 25.67 -100.31'], CU: ['Havana 23.11 -82.37'],
    US: ['New York 40.71 -74.01', 'Chicago 41.88 -87.63', 'Los Angeles 34.05 -118.24', 'Austin 30.27 -97.74', 'Seattle 47.61 -122.33', 'Denver 39.74 -104.99', 'Miami 25.76 -80.19', 'Nashville 36.16 -86.78', 'Honolulu 21.31 -157.86', 'Anchorage 61.22 -149.9'],
    CA: ['Toronto 43.65 -79.38', 'Vancouver 49.28 -123.12', 'Halifax 44.65 -63.57'], IS: ['Reykjav\u00edk 64.15 -21.94'], GB: ['London 51.51 -.13', 'Glasgow 55.86 -4.25', 'Cardiff 51.48 -3.18'], IE: ['Dublin 53.35 -6.26'], PT: ['Lisbon 38.72 -9.14', 'Porto 41.15 -8.61'],
    ES: ['Madrid 40.42 -3.7', 'Seville 37.39 -5.99', 'Barcelona 41.39 2.17'], FR: ['Paris 48.86 2.35', 'Marseille 43.3 5.37', 'Lille 50.63 3.06'], DE: ['Berlin 52.52 13.4', 'Hamburg 53.55 9.99', 'Munich 48.14 11.58', 'Cologne 50.94 6.96'], IT: ['Rome 41.9 12.5', 'Milan 45.46 9.19', 'Naples 40.85 14.27'],
    NL: ['Amsterdam 52.37 4.9'], CH: ['Zurich 47.38 8.54'], AT: ['Vienna 48.21 16.37'], PL: ['Warsaw 52.23 21.01', 'Krak\u00f3w 50.06 19.94'], CZ: ['Prague 50.08 14.44'], SE: ['Stockholm 59.33 18.07', 'Gothenburg 57.71 11.97'], NO: ['Oslo 59.91 10.75', 'Troms\u00f8 69.65 18.96'], FI: ['Helsinki 60.17 24.94'], DK: ['Copenhagen 55.68 12.57'],
    GR: ['Athens 37.98 23.73'], RO: ['Bucharest 44.43 26.1'], UA: ['Kyiv 50.45 30.52', 'Lviv 49.84 24.03'], TR: ['Istanbul 41.01 28.98', 'Ankara 39.93 32.86'], EG: ['Cairo 30.04 31.24'], MA: ['Casablanca 33.57 -7.59'], SN: ['Dakar 14.72 -17.47'], GH: ['Accra 5.6 -.19'], NG: ['Lagos 6.52 3.38'], KE: ['Nairobi -1.29 36.82'], ET: ['Addis Ababa 9.01 38.75'],
    ZA: ['Cape Town -33.92 18.42', 'Johannesburg -26.2 28.05'], MG: ['Antananarivo -18.88 47.51'], IL: ['Tel Aviv 32.09 34.78'], AE: ['Dubai 25.2 55.27'], GE: ['Tbilisi 41.72 44.83'], KZ: ['Almaty 43.24 76.95'], IN: ['Mumbai 19.08 72.88', 'Delhi 28.61 77.21', 'Chennai 13.08 80.27', 'Kolkata 22.57 88.36'], LK: ['Colombo 6.93 79.86'], NP: ['Kathmandu 27.72 85.32'],
    TH: ['Bangkok 13.76 100.5'], VN: ['Hanoi 21.03 105.85'], MY: ['Kuala Lumpur 3.14 101.69'], ID: ['Jakarta -6.21 106.85', 'Denpasar -8.65 115.22'], PH: ['Manila 14.6 120.98'], TW: ['Taipei 25.03 121.57'], KR: ['Seoul 37.57 126.98', 'Busan 35.18 129.08'], JP: ['Tokyo 35.68 139.69', 'Osaka 34.69 135.5', 'Sapporo 43.06 141.35', 'Naha 26.21 127.68'], MN: ['Ulaanbaatar 47.89 106.91'],
    AU: ['Sydney -33.87 151.21', 'Melbourne -37.81 144.96', 'Perth -31.95 115.86', 'Darwin -12.46 130.84', 'Hobart -42.88 147.33'], NZ: ['Auckland -36.85 174.76', 'Dunedin -45.87 170.5'], FJ: ['Suva -18.14 178.44'],
  }
  const KINDS = [['Night Line', 'chillout,electronic', 'Chill'], ['Harbor FM', 'folk,indie', 'Folk'], ['Static & Bloom', 'electronic,house', 'House'], ['Old Town Jazz', 'jazz,lounge', 'Jazz'], ['Kite Radio', 'hip hop,hits', 'Beats'], ['The Long Wave', 'ambient', 'Ambient'], ['Corner Shop Pop', 'pop,hits', 'Pop'], ['Copper Rock', 'rock,alternative', 'Rock']]
  const hex = (number, size) => number.toString(16).padStart(size, '0').slice(-size)
  const STATIONS = Object.entries(CITIES).flatMap(([countrycode, cities]) => cities.flatMap(words => {
    const [, state, lat, lng] = /^(.+) (\S+) (\S+)$/.exec(words), start = weigh(state)
    return Array.from({ length: 2 + start % 3 }, (_, i) => {
      const [name, tags] = KINDS[(start + i * 3) % KINDS.length], place = weigh(state + i)
      return {
        stationuuid: `${hex(place, 8)}-0000-4000-8000-${hex(start, 12)}`, name: `${name} ${state}`, url: `https://radio.example/${place}`, url_resolved: '', favicon: '', countrycode, state, tags, codec: 'MP3', hls: 0,
        geo_lat: Number(lat) + (place % 100 - 50) / 160, geo_long: Number(lng) + ((place >> 8) % 100 - 50) / 160,
      }
    })
  }))
  function directory(path, by) {
    const has = (whole, part) => !part || whole.toLowerCase().includes(part.toLowerCase())
    if (path.startsWith('stations/byuuid/')) return STATIONS.filter(({ stationuuid }) => path.endsWith(stationuuid))
    if (path === 'countries') return Object.keys(CITIES).map(iso_3166_1 => ({ iso_3166_1 }))
    const country = new Intl.DisplayNames('en', { type: 'region' })
    return STATIONS.filter(({ name, tags, countrycode, geo_lat, geo_long }) => has(name, by.get('name')) && has(tags, by.get('tag')) && has(country.of(countrycode), by.get('country')) && has(countrycode, by.get('countrycode')) &&
      (by.get('tagList') ?? '').split(',').every(tag => has(tags, tag)) && (!by.get('geo_lat') || Math.hypot(geo_lat - by.get('geo_lat'), geo_long - by.get('geo_long')) * 111e3 < by.get('geo_distance')))
  }
  /** Four bars of a made-up song, again and again for about a minute, as a sound file: what this station sends. */
  const sent = {}
  const broadcast = async address => {
    const { id, music } = list[weigh(address) % list.length]
    return sent[id] ??= await (async () => {
      const sixteenth = 15 / music.bpm, length = Math.round(64 * sixteenth * 22050), context = new OfflineAudioContext(1, length + 22050, 22050), room = studio(context, context.destination)
      for (let step = 0; step < 64; step++) playStep(room, music, 128 + step, step * sixteenth)
      const bars = (await context.startRendering()).getChannelData(0), sound = Float32Array.from({ length: length * 6 }, (_, i) => bars[i % length] + (bars[length + i % length] ?? 0)) // the last notes ring on over the first
      const file = new DataView(new ArrayBuffer(44 + sound.length * 2))
      ;[0x52494646, 0, 0x57415645, 0x666d7420].forEach((word, i) => file.setUint32(i * 4, word))
      file.setUint32(4, 36 + sound.length * 2, true)
      ;[16, 0, 1 | 1 << 16, 0, 22050, 0, 44100, 0, 2 | 16 << 16].forEach((word, i) => { if (!(i % 2)) file.setUint32(16 + i * 2, word, true) })
      file.setUint32(36, 0x64617461)
      file.setUint32(40, sound.length * 2, true)
      sound.forEach((value, i) => file.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 32767, true))
      return URL.createObjectURL(new Blob([file], { type: 'audio/wav' }))
    })()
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
    const [, asked, by] = /radio-browser\.info\/json\/([^?]*)\?(.*)/.exec(address) ?? []
    if (asked) return json(directory(asked, new URLSearchParams(by)))
    if (address === '/generate_204' && !window.CUT) return new Response(null, { status: 204 })
    if (/\/CHANGELOG\.md$/.test(address)) return realFetch(new URL('CHANGELOG.md', root))
    if (/\/releases\?/.test(address)) return json([{ tag_name: `v${version}`, assets: [{ name: `YTM.Tray_${version}_x64-setup.exe` }] }])
    throw new TypeError('The demo stays on this page.')
  }

  // ---------- the app ----------

  const now = Date.now()
  const played = (id, plays) => { const { title, artist, album, length } = byId(id); return { id, title, artist, length, thumb: covers[album], links: [artistLink(artist), albumLink(album)], plays, seconds: plays * 180, like: liked.has(id) ? 'LIKE' : 'INDIFFERENT' } }
  const dayOf = ago => new Date(now - ago * 864e5).toLocaleDateString('sv')
  const history = [['nightbus', 31], ['lanterns', 24], ['orbit', 19], ['north', 47], ['garden', 12], ['copper', 9], ['hours', 15], ['lowtide', 6]].map(([id, plays]) => played(id, plays))
  if (!isBack) Object.assign(localStorage, {
    trayDark: Number(matchMedia('(prefers-color-scheme: dark)').matches),
    trayRecent: JSON.stringify(history.map(({ plays, ...song }) => song)),
    trayPlays: JSON.stringify(history.map((song, n) => ({ ...song, days: Object.fromEntries([1 + n % 3, 4 + n, 12 + n, 23].map((ago, i) => [dayOf(ago), [[2, 3, 4, 5][i] + (n * 5 + i * 3) % 4, (2 + (n + i) % 4) * 190]]).sort()) }))),
    trayCounted: dayOf(90),
    trayStats: JSON.stringify({
      seconds: 151200, together: { Mia: { name: 'Mia', seconds: 11400, songs: 52 }, Theo: { name: 'Theo', seconds: 2700, songs: 12 } },
      days: Object.fromEntries([95, 40, 130, 75, 20, 165, 50].map((minutes, i) => [new Date(now - (6 - i) * 864e5).toLocaleDateString('sv'), minutes * 60])),
    }),
    trayGifts: JSON.stringify([
      ['Mia', 'For the last train home', 'Best with the window seat', true, 'nightbus', 'platform', 'hours', 'orbit', 'north'],
      ['Theo', 'Songs to paint a wall to', '', false, 'garden', 'bloom', 'parade', 'copper', 'switchboard', 'lowtide'],
    ].map(([from, name, words, isNew, ...ids], i) => ({ id: `gift${i}`, from, by: from, name, words, isNew, at: now - i * 5 * 864e5, songs: ids.map(id => played(id, 1)) }))),
    trayMedals: JSON.stringify({ // a good mix of medals, without a message about them at the start
      began: now, title: 'week', emblem: 'hours10', n: { 'visual.style': 11, 'scene.meteor': 13, 'ambient.seconds': 21000, 'game.pool.balls': 22, 'coin.flip': 17, 'game.mines.noguess': 2, 'game.one.win': 3 },
      got: Object.fromEntries(['hours10', 'week', 'stuck', 'together1', 'friend', 'styles5', 'quiet1', 'five', 'win', 'lose', 'mate1', 'patience', 'general', 'run5', 'boom', 'horse'].map((id, i) => [id, now - (i * 5 + 2) * 864e5])),
    }),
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
    const [cargo, panel, ...others] = await Promise.all(['Cargo.toml', 'src/panel.js', ...['kit', 'room', 'sound', 'visual3d', 'visual', 'sky', 'scene', 'radio', 'earth', 'chess', 'bubbles', 'colors', 'keys', 'hud', 'layouts', 'listen', 'ambient', 'files', 'books', 'social', 'badges', 'games', 'gamechess', 'gamecards', 'gamepool', 'gamemines', 'gamedice'].map(name => `src/${name}.js`)].map(read)) // in the order of src/main.rs
    version = /^version = "(.*)"/m.exec(cargo)[1]
    let script = panel
    script = swap(script, "const HOME = 'https://music.youtube.com/robots.txt'", 'const HOME = location.href')
    script = swap(script, 'if (window !== top) return hear()', '')
    script = swap(script, '{ location.href = `ytmtray:${what},${value}#${KEY}` }', '{ tellDemo(what, value) }')
    script = swap(script, 'if (link) return openLink(link)', "if (link) return note('Links work in the app. This demo only has a few made-up songs.')")
    script = swap(script, 'const tell = (friend, message) => ', 'const tell = (friend, message) => heardByFriend(friend, message) ?? ')
    script = script.replaceAll('location.href = SIGN_IN', "tellDemo('signin')")
    script = script.replaceAll("'Nothing found.'", "'Nothing found. This demo only has a few made-up songs, try \"harbor\". The app searches all of YouTube Music.'")
    script = swap(script, 'const app = {', 'const app = window.app = {') // for index.html and for tests
    script = swap(script, 'window.panel = {', `window.panel = {
      inside: { onFriendMessage, profile: (...all) => profile(...all), show: (...all) => show(...all), library: () => library(), setCompact: on => setCompact(on), applyOptions: () => applyOptions(), redrawVisual: () => redrawVisual(), isPlaying: () => isPlaying(), isCompact: () => compact, meet: (...all) => { friends.push(...all.map(friend => ({ seen: Infinity, version: VERSION, ...friend }))); drawFriends() }, newVisual, STYLES, PALETTES, SPECTRUM, OWN_COLORS },`)
    // The made-up friends get the playlists that are sent to them.
    window.heardByFriend = (friend, message) => {
      if (message.type === 'list') setTimeout(() => {
        window.panel.inside.onFriendMessage({ from: friend.id, sent: Date.now(), type: 'got', id: message.id }, friend.channel)
        friend.seen = Infinity // still online
      }, 900)
    }
    let isRecording = false, tuned = 0
    window.tellDemo = (what, value = '') => {
      if (what === 'startup') {
        if (value !== '') kept.demoStartup = String(value)
        setTimeout(() => window.panel.startup(kept.demoStartup === '1'))
      }
      else if (what === 'signout') location.replace(new URL('demo.html?signedout', location.href))
      else if (what === 'signin') location.replace(new URL('demo.html', location.href))
      else if (what === 'drag') drag()
      else if (what === 'tune') {
        const asked = new URLSearchParams(value), id = tuned = Number(asked.get('id'))
        broadcast(asked.get('url')).then(address => { if (id === tuned) window.panel.radio(id, 'ready', { address }) })
      } else if (what === 'record') {
        isRecording = value.includes('on=1')
        window.panel.radio(0, isRecording ? 'recording' : 'saved', isRecording ? { on: true } : { file: 'a sound file', folder: 'your Music folder, in the app. This demo keeps nothing', seconds: 0 })
      } else if (what === 'resize') resize(value)
      else system(what, value)
    }
    const element = create('script')
    element.textContent = `{ const VERSION = '${version}', KEY = '';\n${others.join('\n')}${script}}`
    document.head.append(element)
    if (!window.panel) throw new Error('src/panel.js did not start')
    // Made-up friends, who are always online and never answer.
    window.panel.inside.meet(...[['Mia', 'orbit', true], ['Theo', 'garden', true], ['Sam', 'ferry', false]].map(([name, id, playing]) => ({ id: name, name, channel: name, track: played(id, 1), playing, medals: { Mia: { title: 'dial', emblem: 'dial' }, Sam: { emblem: 'field' } }[name] })))
  } catch (error) {
    console.error(error)
    return host?.failed()
  }

  /** The compact player grows and shrinks with the edge that the mouse holds. */
  function resize(edges) {
    if (!host?.sized) return
    const [fromX, fromY] = onPage(pointer), { width, height } = frameElement.getBoundingClientRect(), start = Number(localStorage.trayCompactZoom), stop = new AbortController()
    addEventListener('pointermove', event => {
      if (!event.buttons) return stop.abort()
      const [x, y] = onPage(event), wide = (edges & 2 ? x - fromX : edges & 1 ? fromX - x : 0) / width, high = (edges & 8 ? y - fromY : edges & 4 ? fromY - y : 0) / height
      const zoom = Math.round(Math.max(60, Math.min(250, start * (1 + (Math.abs(wide) > Math.abs(high) ? wide : high)))))
      host.sized(zoom)
      panel.resized(zoom)
    }, { signal: stop.signal })
    addEventListener('pointerup', () => stop.abort(), { signal: stop.signal })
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
  const { app } = window, GAMES = { chess: 'solo', pool: 'solo', one: 'solo', solitaire: 'solo', mines: 'solo', general: 'solo' } // all alone: nobody can join here
  const demo = {
    panel, setClosed,
    newVisual: inside.newVisual, STYLES: inside.STYLES, PALETTES: inside.PALETTES, SPECTRUM: inside.SPECTRUM, OWN_COLORS: inside.OWN_COLORS,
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
    scene: effect => set({ trayScene: effect }),
    strip: style => set({ trayStripStyle: style }),
    view(name) {
      inside.setCompact(false)
      if (name === 'library') inside.library()
      if (name === 'radio' || name === 'jazz') $('radio').click()
      if (name === 'jazz') {
        $('query').value = 'jazz'
        $('find').requestSubmit()
      }
      if (name === 'grid') {
        localStorage.trayGrid = 1
        inside.show('browse')
        $('recent').click()
      }
      if (name === 'search') {
        inside.library()
        $('query').value = 'harbor'
        $('find').requestSubmit()
      }
      if (name === 'queue') $('queue').click()
      if (name === 'lyrics') {
        inside.show('player')
        if ($('words').hidden) $('lyrics').click()
      }
      if (name === 'games') app.openPage('Games')
      if (GAMES[name]) app.games.start(name, GAMES[name])
      if (name === 'ambient') app.openPage('Ambient')
      if (name === 'medals') app.openPage('Achievements')
      if (name === 'profile') inside.profile('You')
      if (name === 'together') inside.profile('Friends', 'My friends')
      if (name === 'gifts') inside.profile('Friends', 'Created for you by your friends')
    },
  }
  window.demo = demo
  host?.started(demo)
})()

// Live radio. The stations come from Radio Browser (radio-browser.info), a free directory that anyone can add to. The app plays them, see tuner.rs.

const DIRECTORIES = ['de1', 'de2', 'fi1', 'at1', 'all']
/** Asks the directory. All of its servers have the same, so when one doesn't answer, the next one is asked. */
async function askRadio(path, params = {}) {
  for (const server of [...DIRECTORIES]) {
    try {
      const answer = await fetch(`https://${server}.api.radio-browser.info/json/${path}?${new URLSearchParams(params)}`, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) })
      if (answer.ok) return await answer.json()
    } catch {}
    DIRECTORIES.push(DIRECTORIES.shift()) // the next ones come before it from now on
  }
  throw new Error("The list of radio stations can't be reached right now.")
}

/** A station is played like a song, and told from one by its id. */
const isStation = track => String(track?.id).startsWith('radio:')
/** Whether an address leads to the internet. Anyone can write one into the directory, and it must not reach into the user's own network. */
function isOutside(address) {
  let url
  try { url = new URL(address) } catch { return false }
  const { protocol, hostname } = url
  return /^https?:$/.test(protocol) && hostname.includes('.') && !/\.(local|lan|home|internal|localhost|arpa)\.?$/i.test(hostname) &&
    !/^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.[\d.]+$/.test(hostname)
}
const countryNames = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' })
const countryOf = code => { try { return countryNames.of(code) } catch {} }
/** What the directory tells about a station, as something to play. Nothing for those that can't be played here. */
function toStation({ stationuuid, name, url_resolved, url, favicon, countrycode, state, tags, codec, hls, geo_lat, geo_long }) {
  const address = url_resolved || url, title = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)
  if (hls || !title || !isOutside(address) || !/^(MP3|AAC\+?|OGG|UNKNOWN)$/.test(codec) || !/^[0-9a-f-]{36}$/.test(stationuuid)) return
  return {
    id: `radio:${stationuuid}`, title, url: address, length: '', like: 'INDIFFERENT',
    artist: [String(state ?? '').trim().slice(0, 40), countryOf(countrycode)].filter((part, i, all) => part && all.indexOf(part) === i).join(', ') || 'Live radio',
    thumb: /^https:/.test(favicon) ? favicon.slice(0, 500) : undefined,
    tags: String(tags ?? '').split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 3),
    lat: geo_lat ?? undefined, lng: geo_long ?? undefined,
  }
}
const MOST_CLICKED = { hidebroken: true, order: 'clickcount', reverse: true }
const findStations = async params => (await askRadio('stations/search', { ...MOST_CLICKED, ...params })).map(toStation).filter(Boolean)

// What people write into the directory, by the name to show.
const RADIO_GENRES = {
  Pop: 'pop', Rock: 'rock', 'Classic rock': 'classic rock', Alternative: 'alternative', Indie: 'indie', Metal: 'metal', 'Hip-hop': 'hip hop', 'R&B': 'rnb', Soul: 'soul', Funk: 'funk', Disco: 'disco', Jazz: 'jazz', Blues: 'blues',
  Classical: 'classical', Electronic: 'electronic', House: 'house', Techno: 'techno', Trance: 'trance', Country: 'country', Folk: 'folk', Reggae: 'reggae', Latin: 'latin', Salsa: 'salsa', Sertanejo: 'sertanejo', MPB: 'mpb', Samba: 'samba', Schlager: 'schlager',
}
const RADIO_MOODS = {
  Chill: 'chillout', Ambient: 'ambient', Lounge: 'lounge', 'Easy listening': 'easy listening', Dance: 'dance', Hits: 'hits', Oldies: 'oldies', '60s': '1960s', '70s': '1970s', '80s': '1980s', '90s': '1990s', '2000s': '2000s', News: 'news', Talk: 'talk', Sports: 'sports',
  Culture: 'culture', Christian: 'christian', Gospel: 'gospel', Christmas: 'christmas', Kids: 'kids', Community: 'community radio', Public: 'public radio', University: 'university radio',
}

/** A cover for a station: its first letters in front of waves, in colors that depend on its name. */
function stationCover({ title }) {
  title = title.toWellFormed() // a cut letter can't be in an address
  const hue = [...title].reduce((sum, letter) => (sum * 31 + letter.codePointAt()) % 360, 7)
  const words = title.replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean), [first, second] = [words[0] ?? title, words[1] ?? ''].map(word => [...word])
  const short = (second.length && first.length > 3 ? [first[0], second[0]] : first.slice(0, 4)).join('').toUpperCase()
  const ring = r => `<circle cx="100" cy="100" r="${r}" stroke-opacity="${.5 - r / 400}"/>`
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><linearGradient id="a" x2="1" y2="1"><stop stop-color="hsl(${hue} 62% 46%)"/><stop offset="1" stop-color="hsl(${(hue + 50) % 360} 66% 24%)"/></linearGradient><path fill="url(#a)" d="M0 0h200v200H0z"/><g fill="none" stroke="#fff" stroke-width="2">${[58, 78, 98, 118, 138].map(ring).join('')}</g><text x="100" y="${short.length > 2 ? 114 : 118}" fill="#fff" text-anchor="middle" font-family="Segoe UI, sans-serif" font-weight="700" font-size="${[0, 56, 52, 40, 34][[...short].length]}">${short}</text></svg>`)}`
}

/** Plays what the app sends from this address. Chromium starts a live MP3 only after 2500 frames of it, which is about a minute, so those go to the element piece by piece. */
function playStream(element, address, type) {
  if (type !== 'audio/mpeg') return void (element.src = address)
  const source = new MediaSource(), left = new AbortController(), url = element.src = URL.createObjectURL(source)
  source.onsourceclose = () => left.abort() // the element plays something else now
  source.onsourceopen = async () => {
    URL.revokeObjectURL(url)
    try {
      const buffer = source.addSourceBuffer(type), answer = await fetch(address, { signal: left.signal })
      if (!answer.ok) throw new Error(answer.status)
      for await (const sound of answer.body) {
        buffer.appendBuffer(sound)
        await new Promise(done => { buffer.onupdateend = done })
        // What was heard isn't needed any more.
        if (element.currentTime - buffer.buffered.start(0) > 60) {
          buffer.remove(0, element.currentTime - 20)
          await new Promise(done => { buffer.onupdateend = done })
        }
      }
      throw new Error('It ended.')
    } catch {
      if (source.readyState === 'open') source.endOfStream('network') // the element's onerror tells it
    }
  }
}

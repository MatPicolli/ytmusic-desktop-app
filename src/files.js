// Sound files from this PC, also for the other person while listening together. A file is a track like any other, with the
// id 'file:' and 32 hex digits that come from what is in it. The files stay where they are: only their names are kept.
MORE.settings['Files on this PC'] = {
  trayFiles: ['Play files from this PC', 0],
  trayFilesShare: ['Let the other person hear them', 0],
}
Object.assign(MORE.hints, {
  'Files on this PC': 'MP3, FLAC, WAV, OGG, OPUS, M4A and AAC. They play without internet too.',
  trayFiles: 'They get a tab of their own in the library. You can also drop them on the window, and whole folders',
  trayFilesShare: 'While listening together. Both of you need this on. The sound goes straight from PC to PC, encrypted, and for that each of you can see the IP address of the other. A public server of Cloudflare or Google helps the two PCs to find each other',
})
MORE.needs.trayFilesShare = () => localStorage.trayFiles === '1'
Object.assign(MORE.icons, { file: 'M6 3h8l4 4v14H6zM14 3v4h4M10.500 17.500a1.500 1.500 0 1 1-3 0 1.500 1.500 0 0 1 3 0zM10.500 17.500V11l4 1.200' })
MORE.styles.push(`
  img { -webkit-user-drag: none } /* the browser would drag it as a file */
  .file :is(#like, #dislike) { visibility: hidden }
  .files-top { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 2px 10px } .files-top .field { flex: 1 1 110px; min-width: 0; margin: 0 } :is(.files-top, .files-ask) button { flex: none; padding: 0 16px } .files-top .round { width: 36px; padding: 0; margin: 0 -2px } .files-top .round svg { width: 19px; height: 19px }
  .files-ask { display: flex; align-items: center; gap: 10px; margin: 0 2px 10px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 14px; font-size: 13px } .files-ask span { flex: 1 }
  .files-drop { position: fixed; inset: 10px; z-index: 90; display: flex; flex-direction: column; gap: 10px; pointer-events: none }
  .files-drop > div { flex: 1; display: grid; place-content: center; justify-items: center; gap: 8px; padding: 8px; border: 2px dashed var(--line); border-radius: 20px; background: color-mix(in srgb, var(--bg) 92%, transparent); color: var(--ink); font-weight: 600; text-align: center }
  .files-drop > .over { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--bg)) } .files-drop svg { width: 28px; height: 28px }
  .isbar .files-drop { position: absolute; inset: 3px; gap: 4px; z-index: 9 } .isbar:not(.stands) .files-drop { flex-direction: row } .isbar .files-drop > div { padding: 2px; border-radius: 12px; font-size: 12px } .isbar .files-drop svg { display: none }
  @media (min-aspect-ratio: 5/4) { .files-drop { flex-direction: row } }
`)

const FILE_ENDS = /\.(mp3|flac|wav|ogg|oga|opus|m4a|m4b|aac)$/i
const FILE_ID = /^file:[0-9a-f]{32}$/
const isFile = track => String(track?.id).startsWith('file:')
/** Whether YouTube Music knows this song, so that it can have a radio, lyrics, an artist and so on. */
const isOnYouTube = track => Boolean(track?.id) && !/:/.test(track.id)

const fileList = new Map() // by id: { id, title, artist, album, number, length (seconds), added, name, cover, handle }
/** A file that isn't in the list (any more) can't be offered anywhere. */
const isHere = track => !isFile(track) || fileList.has(track.id)
const fileCovers = new Map() // by id, the addresses of their pictures
/** The picture of a file. Its tracks have their id where others have the address of one. */
function fileCover(id) {
  const file = fileList.get(id)
  if (!fileCovers.has(id) && file?.cover) fileCovers.set(id, URL.createObjectURL(file.cover))
  if (fileCovers.has(id)) return fileCovers.get(id)
  const hue = parseInt(id.slice(5, 9), 16) % 360 || 0
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><linearGradient id="a" x2="1" y2="1"><stop stop-color="hsl(${hue} 50% 48%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 55% 25%)"/></linearGradient><path fill="url(#a)" d="M0 0h200v200H0z"/><g fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"><path d="M82 134V68l50-10v66"/><circle cx="69" cy="134" r="13"/><circle cx="119" cy="124" r="13"/></g></svg>`)}`
}

// ---------- what a file says about itself ----------
// Small readers for the four kinds of tags. They only read the parts they need, and a file can be broken or made to
// harm, so every length is checked: whatever doesn't fit ends the reading, and what was found until then counts.

const MOST_TEXT = 4096, MOST_PICTURE = 12e6
const tooFar = () => { throw new Error('The tags are broken.') }
/** Returns a function that gives `length` bytes from a place on. It reads a bit more, because the next ones are usually asked for too. */
function bytesOf(blob) {
  let start = 0, part = new Uint8Array(0)
  return async (from, length) => {
    if (!(from >= 0 && length >= 0 && from + length <= blob.size)) tooFar()
    if (from < start || from + length > start + part.length) {
      start = from
      part = new Uint8Array(await blob.slice(from, from + Math.max(length, 16384)).arrayBuffer())
      if (part.length < length) tooFar()
    }
    return part.subarray(from - start, from - start + length)
  }
}
const bigEnd = (bytes, at = 0, count = 4) => {
  if (at + count > bytes.length) tooFar()
  let sum = 0
  for (let i = 0; i < count; i++) sum = sum * 256 + bytes[at + i]
  return sum
}
const littleEnd = (bytes, at = 0) => bigEnd(Uint8Array.from(bytes.subarray(at, at + 4)).reverse())
const sevenBits = (bytes, at = 0) => [0, 1, 2, 3].reduce((sum, i) => sum * 128 + (bytes[at + i] & 127), 0)
const letterOf = (bytes, at = 0, count = 4) => String.fromCharCode(...bytes.subarray(at, at + count))
const inWords = (bytes, kind = 'utf-8') => new TextDecoder(kind).decode(bytes.subarray(0, MOST_TEXT)).split('\0').map(part => part.trim()).filter(Boolean).join(', ')
const ID3_TEXT = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8']
const ID3_NAMES = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist', TPE2: 'band', TP2: 'band', TALB: 'album', TAL: 'album', TRCK: 'number', TRK: 'number' }

async function readId3(blob, found) {
  let read = bytesOf(blob), head = await read(0, 10)
  const version = head[3], flags = head[5], size = sevenBits(head, 6)
  let at = 10, end = Math.min(blob.size, 10 + size)
  if (version < 2 || version > 4) return
  if (flags & 128 && version < 4) { // a zero was put after each 255, in all of it
    if (size > MOST_PICTURE) return
    const all = await read(10, end - 10), plain = all.filter((byte, i) => !(byte === 0 && all[i - 1] === 255))
    read = bytesOf(new Blob([plain]))
    at = 0
    end = plain.length
  }
  if (flags & 64 && version > 2) at += version === 4 ? sevenBits(await read(at, 4)) : 4 + bigEnd(await read(at, 4))
  const long = version === 2 ? 6 : 10, letters = version === 2 ? 3 : 4
  for (let frames = 0; at + long < end && frames < 500; frames++) {
    const frame = (await read(at, long)).slice(), name = letterOf(frame, 0, letters)
    if (!/^[A-Z0-9]+$/.test(name)) break // the empty space at the end
    let length = version === 2 ? bigEnd(frame, 3, 3) : version === 4 ? sevenBits(frame, 4) : bigEnd(frame, 4)
    at += long
    if (!length || at + length > end) break
    const from = at, how = version === 2 ? 0 : frame[9], isPacked = version === 4 ? how & 12 : how & 192
    at += length
    if (isPacked) continue
    const isText = ID3_NAMES[name], isPicture = name === 'APIC' || name === 'PIC'
    if (!isText && !isPicture || length > (isText ? 65536 : MOST_PICTURE)) continue
    let body = (await read(from, length)).slice()
    if (version === 4 && how & 1) body = body.subarray(4)
    if (version === 4 && (how & 2 || flags & 128)) body = body.filter((byte, i) => !(byte === 0 && body[i - 1] === 255))
    if (isText) found[isText] ??= inWords(body.subarray(1), ID3_TEXT[body[0]] ?? 'utf-8')
    else if (!found.picture || body[letters === 3 ? 4 : body.indexOf(0, 1) + 1] === 3) { // 3 is the front cover
      const kind = letters === 3 ? 4 : body.indexOf(0, 1) + 1, isWide = body[0] === 1 || body[0] === 2
      let words = kind + 1
      while (words < body.length && (body[words] || isWide && body[words + 1])) words += isWide ? 2 : 1
      found.picture = body.subarray(words + (isWide ? 2 : 1))
    }
  }
}
/** The last 128 bytes of old MP3 files. */
async function readOldId3(blob, found) {
  if (blob.size < 128) return
  const last = await bytesOf(blob)(blob.size - 128, 128), part = (from, to) => inWords(last.subarray(from, to), 'windows-1252').split(',')[0]
  if (letterOf(last, 0, 3) !== 'TAG') return
  found.title ||= part(3, 33)
  found.artist ||= part(33, 63)
  found.album ||= part(63, 93)
}
const VORBIS_NAMES = { TITLE: 'title', ARTIST: 'artist', ALBUMARTIST: 'band', ALBUM: 'album', TRACKNUMBER: 'number' }
function readVorbis(bytes, found) {
  let at = 4 + littleEnd(bytes)
  const count = Math.min(1000, littleEnd(bytes, at))
  at += 4
  for (let i = 0; i < count; i++) {
    const length = littleEnd(bytes, at), from = at + 4
    at = from + length
    if (at > bytes.length) return
    const cut = bytes.subarray(from, Math.min(at, from + 40)).indexOf(61)
    if (cut < 0) continue
    const name = letterOf(bytes, from, cut).toUpperCase(), value = bytes.subarray(from + cut + 1, at)
    if (VORBIS_NAMES[name]) found[VORBIS_NAMES[name]] = [found[VORBIS_NAMES[name]], inWords(value)].filter(Boolean).join(', ').slice(0, 1000)
    else if (name === 'METADATA_BLOCK_PICTURE' && value.length < MOST_PICTURE && !found.picture) try { readPicture(Uint8Array.from(atob(new TextDecoder().decode(value)), letter => letter.charCodeAt()), found) } catch {}
  }
}
function readPicture(bytes, found) {
  const words = 8 + bigEnd(bytes, 4), size = words + 4 + bigEnd(bytes, words) + 16, length = bigEnd(bytes, size)
  if (size + 4 + length > bytes.length || found.picture && bigEnd(bytes) !== 3) return
  found.picture = bytes.slice(size + 4, size + 4 + length)
}
async function readFlac(blob, found, at = 4) {
  const read = bytesOf(blob)
  for (let blocks = 0; blocks < 200; blocks++) {
    const head = await read(at, 4), kind = head[0] & 127, isLast = head[0] > 127, length = bigEnd(head, 1, 3)
    if (kind === 4) readVorbis(await read(at + 4, length), found)
    else if (kind === 6 && length < MOST_PICTURE) readPicture(await read(at + 4, length), found)
    at += 4 + length
    if (isLast) return
  }
}
/** The second packet of the first stream has the tags. It can go over many pages. */
async function readOgg(blob, found) {
  const read = bytesOf(blob), pieces = []
  let at = 0, packets = 0, size = 0, stream
  while (packets < 2) {
    const head = (await read(at, 27)).slice(), sizes = (await read(at + 27, head[26])).slice(), mine = littleEnd(head, 14)
    if (letterOf(head) !== 'OggS') return
    at += 27 + sizes.length
    stream ??= mine
    for (const length of sizes) {
      if (mine === stream && packets === 1) {
        size += length
        if (size > MOST_PICTURE * 1.4) return
        pieces.push((await read(at, length)).slice())
      }
      at += length
      if (mine === stream && length < 255 && ++packets === 2) break
    }
  }
  const all = new Uint8Array(await new Blob(pieces).arrayBuffer()), skip = letterOf(all, 0, 8) === 'OpusTags' ? 8 : letterOf(all, 1, 6) === 'vorbis' ? 7 : 0
  if (skip) readVorbis(all.subarray(skip), found)
}
const MP4_NAMES = { '\xa9nam': 'title', '\xa9ART': 'artist', aART: 'band', '\xa9alb': 'album', trkn: 'number', covr: 'picture' }
async function readMp4(blob, found) {
  const read = bytesOf(blob)
  async function* boxes(at, end) {
    for (let count = 0; at + 8 <= end && count < 2000; count++) {
      const head = (await read(at, 8)).slice(), name = letterOf(head, 4)
      let size = bigEnd(head), from = at + 8
      if (size === 1) {
        size = bigEnd(await read(from, 8), 0, 8)
        from += 8
      } else if (!size) size = end - at
      if (size < from - at || at + size > end) return
      yield { name, from, end: at + size }
      at += size
    }
  }
  const inside = async (box, name) => { for await (const each of boxes(box.from, box.end)) if (each.name === name) return each }
  const moov = await inside({ from: 0, end: blob.size }, 'moov'), udta = moov && await inside(moov, 'udta'), meta = udta && await inside(udta, 'meta')
  const list = meta && await inside({ from: meta.from + 4, end: meta.end }, 'ilst')
  if (!list) return
  for await (const item of boxes(list.from, list.end)) {
    const name = MP4_NAMES[item.name], data = name && await inside(item, 'data')
    if (!data || found[name] || data.end - data.from > (name === 'picture' ? MOST_PICTURE : 65536)) continue
    const value = (await read(data.from + 8, Math.max(0, data.end - data.from - 8))).slice()
    found[name] = name === 'picture' ? value : name === 'number' ? String(bigEnd(value, 2, 2)) : inWords(value)
  }
}
const WAV_NAMES = { INAM: 'title', IART: 'artist', IPRD: 'album', ITRK: 'number' }
async function readWav(blob, found) {
  const read = bytesOf(blob)
  for (let at = 12, count = 0; at + 8 <= blob.size && count < 200; count++) {
    const head = (await read(at, 8)).slice(), name = letterOf(head), size = littleEnd(head, 4), from = at + 8
    at = from + size + size % 2
    if (/^id3 $/i.test(name)) await readId3(blob.slice(from, from + size), found)
    if (name !== 'LIST' || size > 65536 || letterOf(await read(from, 4)) !== 'INFO') continue
    const info = (await read(from, size)).slice()
    for (let i = 4; i + 8 <= size;) {
      const key = WAV_NAMES[letterOf(info, i)], length = littleEnd(info, i + 4)
      if (key) found[key] ??= inWords(info.subarray(i + 8, i + 8 + length), 'windows-1252')
      i += 8 + length + length % 2
    }
  }
}
/** { title, artist, album, number, picture }, as far as the file says. */
async function readTags(file) {
  const found = {}
  try {
    const head = (await bytesOf(file)(0, 12)).slice(), start = letterOf(head)
    if (start.startsWith('ID3')) {
      const end = 10 + sevenBits(head, 6)
      await readId3(file, found).catch(() => {})
      if (file.size > end + 4 && letterOf(await bytesOf(file)(end, 4)) === 'fLaC') await readFlac(file, found, end + 4)
    } else if (start === 'fLaC') await readFlac(file, found)
    else if (start === 'OggS') await readOgg(file, found)
    else if (start === 'RIFF') await readWav(file, found)
    else if (letterOf(head, 4) === 'ftyp') await readMp4(file, found)
    if (!found.title && /\.(mp3|aac)$/i.test(file.name)) await readOldId3(file, found)
  } catch {} // what was found until then is better than nothing
  return found
}
/** Title and artist from a name like "01 - Artist - Title.mp3". */
function fromName(name) {
  const plain = name.replace(FILE_ENDS, '').replace(/_/g, ' ').replace(/^(0\d|\d{1,3}(?=\s*[-.]))[\s.-]*/, '').trim() || name, [artist, ...title] = plain.split(/ [-\u2013] /)
  return title.length ? { title: title.join(' - ').trim(), artist: artist.trim() } : { title: plain, artist: '' }
}
/** The same for the same file, wherever it is and whatever it is called. */
async function fileId(file) {
  const some = 65536, middle = Math.floor(file.size / 2)
  const parts = new Blob([String(file.size), file.slice(0, some), file.slice(middle, middle + some), file.slice(-some)])
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await parts.arrayBuffer()))
  return `file:${[...hash.subarray(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('')}`
}
const MOST_PIXELS = 4e7
/** { width, height } from the start of a JPEG, or of what pictureOf() in social.js knows. Without them if it is something else. */
function sizeOfCover(bytes) {
  if (bytes[0] !== 255 || bytes[1] !== 216) return pictureOf(bytes) ?? {}
  for (let at = 2; at + 9 < bytes.length;) {
    if (bytes[at] !== 255) return {}
    const kind = bytes[at + 1]
    if (kind === 255) { at++; continue }
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return { height: bigEnd(bytes, at + 5, 2), width: bigEnd(bytes, at + 7, 2) }
    at += 2 + bigEnd(bytes, at + 2, 2)
  }
  return {}
}
/** A picture as a small square JPEG, or nothing if it is none. */
async function smallPicture(blob, side, quality = .82) {
  try {
    const { width, height } = sizeOfCover(new Uint8Array(await blob.arrayBuffer()))
    if (!(width * height <= MOST_PIXELS)) return // a few bytes can be a picture that fills the memory
    const image = await createImageBitmap(blob), part = Math.min(image.width, image.height), size = Math.min(side, part), page = new OffscreenCanvas(size, size)
    page.getContext('2d').drawImage(image, (image.width - part) / 2, (image.height - part) / 2, part, part, 0, 0, size, size)
    image.close()
    return await page.convertToBlob({ type: 'image/jpeg', quality })
  } catch {}
}
/** In seconds, or nothing if it can't be played here. */
function lengthOf(file) {
  const element = new Audio(), url = URL.createObjectURL(file)
  return new Promise(done => {
    const tooLong = setTimeout(done, 8000)
    element.onerror = () => done()
    element.onloadedmetadata = () => done(element.duration)
    element.preload = 'metadata'
    element.src = url
    element.stop = tooLong
  }).then(length => length > 0 ? length : undefined).finally(() => {
    clearTimeout(element.stop)
    element.onerror = element.onloadedmetadata = null
    element.removeAttribute('src')
    element.load()
    URL.revokeObjectURL(url)
  })
}

// ---------- where the list is kept ----------

let fileBase
const openBase = () => fileBase ??= new Promise((done, failed) => {
  const asked = indexedDB.open('trayFiles', 1)
  asked.onupgradeneeded = () => asked.result.createObjectStore('files', { keyPath: 'id' })
  asked.onsuccess = () => done(asked.result)
  asked.onerror = () => {
    fileBase = undefined
    failed(asked.error)
  }
})
async function inBase(mode, work) {
  const base = await openBase()
  return new Promise((done, failed) => {
    const change = base.transaction('files', mode), asked = work(change.objectStore('files'))
    change.oncomplete = () => done(asked?.result)
    change.onerror = change.onabort = () => failed(change.error)
  })
}

// ---------- playing ----------

const FAR_WAIT = 15000 // for the other person's PC
/** What `promise` gives, or nothing if it fails or takes too long: some questions to Windows are never answered. */
const soonOr = (promise, time = 1500) => Promise.race([Promise.resolve(promise).catch(() => {}), new Promise(done => setTimeout(done, time))])

/**
 * Plays files in place of YouTube's player, which is told the same. What a file from the other person's PC plays comes
 * as a stream, and then this only keeps the time. `panel` has what panel.js gives: changed(state), tell(time, length),
 * lost(message, button), loudness(), tuneSound(), covered().
 */
function newFiles(app, panel) {
  const { option, make, textButton, toast } = app
  const opened = new Map() // by id: the files that can be read until the app closes
  let own, sound // the element for the files of this PC, and what makes it louder and measures it
  let mode // 'own', 'far' or nothing
  let turn = 0, url, rate = 1, wants = false
  let isDenied = false // the user didn't want to let the app read them

  const isOn = () => option('trayFiles') > 0
  const nameOfPartner = () => app.room?.partner?.name ?? 'The other person'

  // ---- the list ----

  const trackOf = ({ id, title, artist, album, length }) => ({ id, title, artist, album, length: app.clock(length), thumb: id, like: 'INDIFFERENT' })
  const keep = file => inBase('readwrite', store => store.put(file)).catch(() => inBase('readwrite', store => store.put({ ...file, handle: undefined }))).catch(() => toast("The list of files couldn't be saved. Is the disk full?"))
  let loading // a promise, once it was asked for
  const loadList = () => loading ??= readList()
  async function readList() {
    const mine = app.viewing
    const all = await inBase('readonly', store => store.getAll()).catch(() => [])
    if (!isOn()) return void (loading = undefined)
    for (const file of all) if (FILE_ID.test(file?.id) && !fileList.has(file.id)) fileList.set(file.id, file)
    if (all.length && app.heading === 'Library' && app.viewing === mine) app.redraw(mine, () => app.library())
  }
  /** Lets the app read this one: { file }, or why not. 'ask': the user has to say yes again after each start. */
  async function fileFor(id) {
    if (opened.has(id)) return { file: opened.get(id) }
    const handle = fileList.get(id)?.handle
    if (!handle) return { why: 'again' }
    const answer = await soonOr(handle.queryPermission({ mode: 'read' }))
    if (answer === 'prompt') return { why: 'ask' }
    const file = answer === 'granted' ? await soonOr(handle.getFile()) : undefined
    if (!file) return { why: answer === 'granted' ? 'gone' : 'again' }
    opened.set(id, file)
    return { file }
  }
  /** The question of the browser never shows up in the app's window. So this asks, and until the answer is done the app says yes to that one: see main.rs.
   *  It is told before, because telling it uses up the click that the browser wants to see. */
  async function letRead() {
    app.tellApp('files', 1)
    if (!await app.ask('Windows only let the app read your files until it was closed. May it open them again?', 'Allow', undefined, 'Not now')) {
      app.tellApp('files', 0)
      return void (isDenied = true)
    }
    isDenied = false
    const view = usedDocument().defaultView // only the window with that click may ask
    let misses = 0, count = 0
    for (const { id, handle } of fileList.values()) {
      if (!handle || opened.has(id)) continue
      const answer = await soonOr((view === window ? handle : view.structuredClone(handle)).requestPermission({ mode: 'read' }), 1000)
      if (answer === 'granted') count++
      else if (!answer && ++misses > 2) break
    }
    app.tellApp('files', 0)
    if (!count) toast("Windows didn't let the app read them. Add the files again.", 10000)
    return count > 0
  }
  /** Whether some of the list need that question. */
  async function needAsking() {
    const closed = [...fileList.values()].find(({ id, handle }) => handle && !opened.has(id))
    return Boolean(closed) && await soonOr(closed.handle.queryPermission({ mode: 'read' })) === 'prompt'
  }

  // ---- adding ----

  async function readOne(file, handle) {
    const id = await fileId(file), known = fileList.get(id)
    if (known) {
      opened.set(id, file)
      if (handle) keep(Object.assign(known, { handle, name: file.name }))
      return known
    }
    const length = await lengthOf(file)
    if (!length) return
    const tags = await readTags(file), named = fromName(file.name), short = value => String(value ?? '').slice(0, 300)
    const cover = tags.picture?.length ? await smallPicture(new Blob([tags.picture]), 480) : undefined
    const entry = { id, title: short(tags.title || named.title), artist: short(tags.artist || tags.band || (tags.title ? '' : named.artist)), album: short(tags.album), number: parseInt(tags.number) || 0, length, added: Date.now(), name: file.name, cover, handle }
    opened.set(id, file)
    fileList.set(id, entry)
    await keep(entry)
    return entry
  }
  /** `found` are { file, handle }. `how` is 'play', 'queue', or nothing for only the list. */
  async function addFiles(found, how) {
    const fits = found.filter(({ file }) => FILE_ENDS.test(file.name)), before = fileList.size
    const closed = found.closed ? ` ${found.closed === 1 ? '1 file' : `${found.closed} files`} couldn't be opened.` : ''
    if (!fits.length) return toast(closed ? closed.trim() : found.length ? 'The app plays MP3, FLAC, WAV, OGG, OPUS, M4A and AAC files.' : 'There is no music in there.')
    fits.sort((a, b) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true }))
    const tracks = [], bad = []
    let isStarted = false
    for (const [i, { file, handle }] of fits.entries()) {
      if (fits.length > 10 && i % 10 === 0) toast(`Looking at the files\u2026 ${i} of ${fits.length}`, 20000)
      const entry = await readOne(file, handle).catch(() => {})
      if (!entry) { bad.push(file.name); continue }
      const track = trackOf(entry)
      // The first one plays at once, and the others come after it. A guest sends them together.
      if (how === 'play' && !app.isGuest() && isStarted) app.lengthen(tracks, [track])
      else tracks.push(track)
      if (how !== 'play' || app.isGuest() || isStarted) continue
      isStarted = true
      app.playFrom(tracks, 0, 'Files on this PC')
      app.show('player')
    }
    drawAgain()
    const few = fits.length - bad.length, files = count => `${count} ${count === 1 ? 'file' : 'files'}`
    if (!tracks.length) return toast(bad.length === 1 ? `"${bad[0]}" can't be played. It may be damaged or protected.` : "None of these files can be played. They may be damaged or protected.")
    if (how === 'play' && app.isGuest()) tracks.length > 1 ? app.playAll(tracks, 'Files on this PC') : app.playFrom(tracks, 0, 'Files on this PC')
    if (how === 'queue') app.addAll(tracks)
    if (bad.length) toast(`${files(few)} added. ${files(bad.length)} can't be played, like "${bad[0]}".${closed}`, 8000)
    else if (closed) toast(`${files(few)} added.${closed}`, 8000)
    else if (how === 'queue') toast(few === 1 ? `Added "${tracks[0].title}" to the queue` : `Added ${files(few)} to the queue`)
    else if (!how || fits.length > 10) toast(fileList.size > before ? `${files(few)} added` : few === 1 ? 'This file is in the list again' : 'These files are in the list again')
  }
  /** Lets the user choose files. Call it from a click. */
  async function choose(how) {
    if (window.showOpenFilePicker) {
      try {
        const handles = await showOpenFilePicker({ multiple: true, id: 'music', startIn: 'music', types: [{ description: 'Music', accept: { 'audio/*': ['.mp3', '.flac', '.wav', '.ogg', '.oga', '.opus', '.m4a', '.m4b', '.aac'] } }] })
        const found = await Promise.all(handles.map(async handle => ({ handle, file: await handle.getFile() })))
        return addFiles(found, how)
      } catch (error) { if (error.name === 'AbortError') return } // closed without a choice
    }
    const field = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: '.mp3,.flac,.wav,.ogg,.oga,.opus,.m4a,.m4b,.aac' })
    field.onchange = () => addFiles([...field.files].map(file => ({ file })), how)
    field.click()
  }
  const MOST_DROPPED = 3000
  /** `all.closed` counts what can't be opened, like a file that another program holds. The rest goes on. */
  async function inFolder(folder, all, depth = 0) {
    try {
      for await (const one of folder.values()) {
        if (all.length >= MOST_DROPPED) break
        if (one.kind === 'directory') { if (depth < 6) await inFolder(one, all, depth + 1) }
        else if (FILE_ENDS.test(one.name)) {
          const file = await one.getFile().catch(() => {})
          if (file) all.push({ handle: one, file })
          else all.closed++
        }
      }
    } catch { all.closed++ }
  }
  /** What was dropped has to be asked for at once, before the first wait. */
  const taken = data => ({ plain: [...data.files], things: Promise.all([...data.items].filter(({ kind }) => kind === 'file').map(item => soonOr(item.getAsFileSystemHandle?.(), 3000))) })
  async function dropped({ plain, things }, how) {
    const found = []
    found.closed = 0
    for (const [i, handle] of (await things).entries()) {
      if (handle?.kind === 'directory') {
        toast('Looking through the folder\u2026', 20000)
        await inFolder(handle, found)
      } else if (plain[i]) found.push({ file: plain[i], handle })
    }
    return addFiles(found, how)
  }
  const switchedOff = action => ['Files on this PC are switched off.', ['Turn it on', () => { app.setOption('trayFiles', 1); action() }]]
  const offer = action => { const [words, button] = switchedOff(action); toast(words, 15000, button) }
  function remove(id) {
    const entry = fileList.get(id)
    if (!entry) return
    fileList.delete(id)
    inBase('readwrite', store => store.delete(id)).catch(() => {})
    drawAgain()
    toast(`"${entry.title}" is off the list. The file itself stays where it is.`, 8000, ['Undo', () => {
      fileList.set(id, entry)
      keep(entry)
      drawAgain()
    }])
  }

  // ---- the sign for dropping ----

  let sign, signGone
  const hasFiles = ({ dataTransfer }) => Boolean(dataTransfer) && [...dataTransfer.types].includes('Files')
  function hideSign() {
    clearTimeout(signGone)
    sign?.remove()
    sign = undefined
  }
  /** Two fields over the window, or one while nothing plays. Returns the one under the mouse. */
  function showSign({ clientX, clientY, target }) {
    const page = target?.ownerDocument ?? document, ways = app.current() ? [['play', 'Play now', 'play'], ['queue', 'Add to the queue', 'queue']] : [['play', 'Drop them to play', 'play']]
    if (sign?.ownerDocument !== page || sign.childElementCount !== ways.length) {
      hideSign()
      sign = make('div', '', 'files-drop')
      for (const [how, label, icon] of ways) {
        const field = make('div', label)
        field.how = how
        field.insertAdjacentHTML('afterbegin', app.ICONS[icon])
        sign.append(field)
      }
      page.body.append(sign)
    }
    const far = field => {
      const { left, right, top, bottom } = field.getBoundingClientRect()
      return Math.max(left - clientX, clientX - right, top - clientY, clientY - bottom)
    }
    const fields = [...sign.children], over = fields.reduce((best, field) => far(field) < far(best) ? field : best)
    for (const field of fields) field.classList.toggle('over', field === over)
    clearTimeout(signGone)
    signGone = setTimeout(hideSign, 500) // the mouse left: it moves on the window all the time while something is held
    return over.how
  }
  function onDrag(event) {
    if (!hasFiles(event)) return
    if (!isOn()) { // panel.js keeps it from opening in place of the app
      if (event.type !== 'drop') return
      const mine = taken(event.dataTransfer), isFolder = [...event.dataTransfer.items].some(item => item.webkitGetAsEntry?.()?.isDirectory)
      if (isFolder || mine.plain.some(({ name }) => FILE_ENDS.test(name))) offer(() => dropped(mine, app.current() ? 'queue' : 'play'))
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const how = showSign(event)
    if (event.type !== 'drop') return void (event.dataTransfer.dropEffect = 'copy')
    hideSign()
    dropped(taken(event.dataTransfer), how)
  }
  for (const type of ['dragenter', 'dragover', 'drop']) addEventListener(type, onDrag, true)

  // ---- the player ----

  function makeOwn() {
    own = Object.assign(new Audio(), { volume: panel.loudness() / 100, preservesPitch: true })
    sound = newSound(false)
    sound.attach(own)
    panel.tuneSound()
    const isMine = () => mode === 'own' && own.hasAttribute('src')
    const tell = () => { if (isMine()) panel.tell(own.currentTime, own.duration) }
    own.onplaying = () => { if (isMine()) { panel.changed(1); tell() } }
    own.onwaiting = () => { if (isMine() && !own.paused) panel.changed(3) }
    own.ontimeupdate = own.onseeked = own.ondurationchange = tell
    own.onpause = () => { if (isMine() && !own.ended) { wants = false; panel.changed(2); tell() } } // also by the keys of the keyboard
    own.onended = () => { if (isMine()) { tell(); panel.changed(0) } }
    own.onerror = async () => {
      if (!isMine()) return
      const mine = turn, id = app.current()?.id, file = opened.get(id), isThere = file && await file.slice(0, 1).arrayBuffer().then(() => true, () => false)
      if (mine !== turn) return
      if (!isThere) opened.delete(id)
      silence()
      lost(isThere ? `"${app.current().title}" can't be played. The file may be damaged.` : missing('gone'))
    }
  }
  function silence() {
    mode = undefined
    clearInterval(far.ticks)
    far.running = false
    if (!own) return
    own.removeAttribute('src')
    own.load()
    if (url) URL.revokeObjectURL(url)
    url = undefined
  }
  const lost = (...why) => {
    wants = false
    panel.lost(...why)
  }
  const missing = why => {
    const title = `"${app.current()?.title}"`
    return why === 'gone' ? `${title} isn't where it was. Add the file again.` : why === 'ask' ? `The app may not read ${title} yet.` : `${title} has to be added again, because the app can't open it by itself.`
  }
  async function load(track, start) {
    const mine = ++turn
    silence()
    link?.give?.()
    if (!isOn() && (!app.room?.partner || (track.by ? track.by === app.me : !app.isGuest()))) return lost(...switchedOff(() => again(track)))
    wants = true
    panel.changed(3)
    await loadList()
    if (mine !== turn) return
    if (app.room?.partner && !fileList.has(track.id) && !opened.has(track.id)) return listenFar(track, start, mine)
    let found = await fileFor(track.id)
    if (mine !== turn) return
    if (found.why === 'ask' && !isDenied && !document.hidden) {
      const isAllowed = await letRead()
      if (mine !== turn) return
      if (isAllowed) found = await fileFor(track.id)
      if (mine !== turn) return
    }
    if (!found.file) {
      const isMine = track.by ? track.by === app.me : fileList.has(track.id) && !app.isGuest() // the host's own songs name nobody
      if (app.room?.partner && !isMine) return listenFar(track, start, mine)
      if (track.by && track.by === app.room?.expected?.id) return void (waits = track.id) // after a restart, until they are back
      if (!app.room?.partner && track.by && track.by !== app.me && !fileList.has(track.id)) return barFar(track)
      const isAsking = found.why === 'ask'
      if (!isAsking) {
        unopened = track.id
        if (wanted?.id === track.id) app.toRoom('files', { what: 'no', id: track.id, number: wanted.number, why: 'gone' })
        wanted = undefined
      }
      return lost(missing(found.why), isAsking ? ['Allow', async () => { if (await letRead()) again(track) }] : ['Add it', async () => { await choose(); if (opened.has(track.id)) again(track) }])
    }
    if (!own) makeOwn()
    mode = 'own'
    link?.give?.() // the same file again needs no new question
    url = URL.createObjectURL(found.file)
    own.src = url
    own.defaultPlaybackRate = own.playbackRate = rate
    if (start > 0) own.currentTime = start
    if (wants) own.play().catch(() => {}) // onerror tells it too
    app.count('files.played')
    serve()
  }
  let unopened // the file that couldn't be opened here last
  let waits // the file of someone who isn't there yet
  app.on('together', () => {
    if (!waits || app.room && !app.room.partner) return
    const id = waits
    waits = undefined
    if (app.current()?.id === id && wants) again(app.current())
  })
  const again = track => app.current()?.id === track.id ? app.play(app.at, app.time) : app.playNow(track)

  // ---- with the other person ----
  // The one who has the file plays it as always and sends a copy of its sound. The other one asks for it, and keeps the
  // time by the clock, so that everything else works as with any song. Nothing connects before someone asks for a file.

  const far = { at: 0, since: 0, running: false, length: 0, ticks: 0, element: undefined, sound: undefined }
  let link // the connection: { peer, sends, number, id, timer, isUp }
  let asked = 0 // counts the questions, so that a late answer is left out
  let wanted // what the other person waits for: { id, number, on: the number of the connection they still have }
  let told // for which file this side already said why the other can't hear it
  const mayShare = () => isOn() && option('trayFilesShare') > 0
  /** Whether sound may go from one PC to the other now: both hear the same music, and it still counts during a short break in the network. */
  const isShared = () => mayShare() && Boolean(app.room?.partner && app.room.music && app.room.partner.music)
  const turnOn = () => { app.setOption('trayFiles', 1); app.setOption('trayFilesShare', 1) }
  const ON = 'Your PCs then connect directly and can see each other\'s IP address.'
  const isText = (value, most) => typeof value === 'string' && value.length < most

  function hangUp() {
    clearTimeout(link?.timer)
    link?.peer.close()
    link = undefined
    sound?.share()
    if (far.element) far.element.srcObject = null
  }
  function newLink(sends, number, id) {
    hangUp()
    const peer = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }), mine = link = { peer, sends, number, id }
    peer.onconnectionstatechange = () => {
      if (link !== mine) return
      const now = peer.connectionState
      if (now === 'connected') {
        clearTimeout(mine.timer)
        if (sends && !mine.isUp) app.count('files.shared')
        mine.isUp = true
        if (!sends) beginFar()
      } else if (now === 'failed') cut(mine)
      else if (now === 'disconnected') {
        clearTimeout(mine.timer)
        mine.timer = setTimeout(() => cut(mine), 8000)
      }
    }
    mine.timer = setTimeout(() => cut(mine), FAR_WAIT)
    return mine
  }
  /** There is no connection, or no longer one. */
  function cut(mine) {
    if (link !== mine) return
    const { sends, isUp, id } = mine
    hangUp()
    if (sends) return toast(isUp ? `${nameOfPartner()} can't hear your file any more: the connection broke off.` : `${nameOfPartner()} can't hear your file: no direct connection between your PCs is possible. Some networks don't allow it.`, 12000)
    if (isUp && app.current()?.id === id && mode === 'far') return again(app.current()) // once more, and then it says so
    loseFar(`"${app.current()?.title}" can't be heard here: no direct connection between your PCs is possible. Some networks don't allow it.`)
  }
  /** Everything is in the description when it goes out, because the relays only take a few messages. */
  async function described(peer) {
    if (peer.iceGatheringState !== 'complete') await soonOr(new Promise(done => peer.addEventListener('icegatheringstatechange', () => { if (peer.iceGatheringState === 'complete') done() })), 2000)
    return peer.localDescription.sdp
  }
  /** Only one line for sound may be in there. */
  const isFine = sdp => isText(sdp, 20000) && (sdp.match(/^m=/gm) ?? []).length === 1 && /^m=audio /m.test(sdp)

  /** Sends what plays here to the other person, if they asked for it. */
  async function serve() {
    const id = app.current()?.id, want = wanted
    if (!want || want.id !== id || mode !== 'own' || !isShared()) return
    wanted = undefined
    const entry = fileList.get(id), about = { id, number: want.number, length: entry?.length, cover: await coverFor(entry) }
    if (app.current()?.id !== id || mode !== 'own' || !isShared()) return
    if (link?.sends && link.isUp && link.number === want.on) { // after a restart the other side no longer has it
      link.id = id
      link.give()
      return app.toRoom('files', { what: 'now', ...about })
    }
    const mine = newLink(true, want.number, id)
    try {
      const { sender } = mine.peer.addTransceiver('audio', { direction: 'sendonly' })
      let copy // of what plays here, whatever that is
      // Only the file that the other person asked for goes out. Of any other one they hear nothing.
      mine.give = () => { sender.replaceTrack(link === mine && mode === 'own' && mine.id === app.current()?.id && isShared() ? copy : null).catch(() => {}) }
      sound.share(track => {
        track.contentHint = 'music'
        copy = track
        mine.give()
      })
      await mine.peer.setLocalDescription(await mine.peer.createOffer())
      const sdp = await described(mine.peer)
      if (link === mine) app.toRoom('files', { what: 'offer', sdp, ...about })
    } catch { cut(mine) }
  }
  async function coverFor(entry) {
    const small = entry?.cover && await smallPicture(entry.cover, 200, .7)
    if (!small || small.size > 20000) return
    return `data:image/jpeg;base64,${btoa(String.fromCharCode(...new Uint8Array(await small.arrayBuffer())))}`
  }

  function loseFar(message, button) {
    asked++
    clearTimeout(far.wait)
    silence()
    lost(message, button)
  }
  /** Says why a file of the other person can't be heard here. */
  function barFar(track) {
    const title = `"${track.title}"`
    if (!app.room?.partner) return loseFar(`${title} is a file on the other person's PC. You can only hear it together.`)
    if (mayShare()) return loseFar(`${title} is a file on the PC of ${nameOfPartner()}. You can only hear it while you both hear the same music.`)
    app.toRoom('files', { what: 'cannot', id: track.id })
    loseFar(`${title} is a file on the PC of ${nameOfPartner()}. ${ON}`, ['Turn it on', () => { turnOn(); if (mode !== 'far') again(track) }])
  }
  /** Ends the sound between the two PCs as soon as it isn't wanted on this side any more. What the other side says or does makes no difference. */
  function guard() {
    if (isShared()) return
    wanted = undefined
    const sent = link?.sends ? link.id : undefined
    if (link) hangUp()
    if (sent) app.toRoom('files', { what: 'off', id: sent })
    else if (mode === 'far') barFar(app.current())
  }
  function listenFar(track, start, mine) {
    mode = 'far'
    Object.assign(far, { at: start, since: Date.now(), running: false, length: 0 })
    if (link?.sends) hangUp()
    if (!isShared()) return barFar(track)
    const number = ++asked
    clearTimeout(far.wait)
    far.wait = setTimeout(() => {
      if (number !== asked || mine !== turn) return
      if (link && !link.sends && !link.isUp) return cut(link)
      loseFar(`"${track.title}" can't be heard here: no answer from the PC of ${nameOfPartner()}.`)
    }, FAR_WAIT)
    app.toRoom('files', { what: 'ask', id: track.id, number, on: link && !link.sends && link.isUp ? link.number : undefined })
  }
  const farTime = () => far.at + (far.running ? (Date.now() - far.since) / 1000 * rate : 0)
  function runFar(on, at = farTime()) {
    Object.assign(far, { at, since: Date.now(), running: on })
    clearInterval(far.ticks)
    if (on) far.ticks = setInterval(tickFar, 500)
    panel.tell(at, far.length)
  }
  function tickFar() {
    if (mode !== 'far') return clearInterval(far.ticks)
    if (far.length && farTime() >= far.length) {
      runFar(false, far.length)
      return panel.changed(0)
    }
    panel.tell(farTime(), far.length)
  }
  /** The sound of the other PC arrives here now. */
  function beginFar() {
    if (mode !== 'far' || !link?.isUp || !far.length || !far.element?.srcObject) return
    clearTimeout(far.wait)
    if (!wants) return
    far.element.play().catch(() => {})
    panel.changed(1) // first, or the next line would ask for it again
    runFar(true)
  }
  async function answer({ sdp, number }) {
    const mine = newLink(false, number, app.current().id)
    if (!far.element) {
      far.element = Object.assign(new Audio(), { volume: panel.loudness() / 100 })
      far.sound = newSound(false)
      far.sound.attach(far.element)
      panel.tuneSound()
    }
    mine.peer.ontrack = ({ track }) => {
      if (link !== mine) return
      far.element.srcObject = new MediaStream([track])
      beginFar()
    }
    try {
      await mine.peer.setRemoteDescription({ type: 'offer', sdp })
      const { sdp: plain } = await mine.peer.createAnswer()
      // Music, not speech: in stereo, and with more than the 32 kbit/s that a call gets.
      await mine.peer.setLocalDescription({ type: 'answer', sdp: plain.replace(/^(a=fmtp:\d+ .*useinbandfec=1)/m, '$1;stereo=1;sprop-stereo=1;maxaveragebitrate=256000') })
      const ready = await described(mine.peer)
      if (link === mine) app.toRoom('files', { what: 'answer', number, sdp: ready })
    } catch { cut(mine) }
  }
  /** Once for each file, as long as this side doesn't share. */
  function offerShare(id) {
    if (!fileList.has(id) || told === id) return
    told = id
    toast(`${nameOfPartner()} can't hear your files yet. ${ON}`, 20000, ['Let them hear it', turnOn])
  }
  /** What the other person's copy of the app says, which can be anything. */
  app.onRoom('files', data => {
    if (!data || typeof data !== 'object') return
    const { what, id, number } = data, now = app.current()?.id
    if (id !== undefined && !FILE_ID.test(id) || number !== undefined && !Number.isSafeInteger(number)) return
    if (what === 'ask' && id) {
      if (!mayShare()) {
        app.toRoom('files', { what: 'no', id, number, why: 'off' })
        offerShare(id)
        return
      }
      if (!isShared()) return app.toRoom('files', { what: 'no', id, number, why: 'apart' })
      if (!fileList.has(id) && !opened.has(id) || unopened === id && !opened.has(id)) return app.toRoom('files', { what: 'no', id, number, why: 'gone' })
      wanted = { id, number, on: data.on }
      serve()
    } else if (what === 'cannot' && fileList.has(id)) {
      if (link?.sends && link.id === id) hangUp()
      if (!mayShare()) offerShare(id)
      else if (told !== id) toast(`${nameOfPartner()} can't hear your file yet and was asked to turn it on.`, 10000)
      told = id
    } else if (what === 'end') {
      if (!link || link.sends) return
      hangUp()
      if (mode === 'far') runFar(false)
    } else if (what === 'off' && id) {
      if (link && !link.sends) hangUp()
      if (mode === 'far' && id === now) loseFar(`${nameOfPartner()} doesn't share "${app.current().title}" any more.`)
    } else if (what === 'ready' && id && id === now && !fileList.has(id)) again(app.current())
    else if (what === 'answer' && link?.sends && number === link.number && isFine(data.sdp)) {
      const mine = link
      if (mine.peer.signalingState === 'have-local-offer') mine.peer.setRemoteDescription({ type: 'answer', sdp: data.sdp }).catch(() => cut(mine))
    } else if (number !== asked || mode !== 'far') return
    else if (what === 'no') loseFar(data.why === 'off' ? `${nameOfPartner()} plays a file from their PC and doesn't share it yet.` : `"${app.current().title}" isn't on the PC of ${nameOfPartner()} any more.`)
    else if ((what === 'offer' || what === 'now') && id === now) {
      if (!(data.length > 0 && data.length < 1e6)) return
      far.length = data.length
      if (isText(data.cover, 30000) && /^data:image\/jpeg;base64,[\w+/]+=*$/.test(data.cover) && !fileList.has(id)) {
        fileCovers.set(id, data.cover)
        panel.covered()
      }
      if (what === 'now' && link && !link.sends) {
        link.id = id
        beginFar()
      } else if (what === 'offer' && isFine(data.sdp)) answer(data)
    }
  })

  // ---- what panel.js uses ----

  const files = {
    load,
    /** Something else plays now. */
    stop() {
      if (!mode && !link && !wants) return
      turn++
      asked++
      clearTimeout(far.wait)
      wants = false
      wanted = undefined
      silence()
      if (link?.sends) app.toRoom('files', { what: 'end' })
      hangUp()
    },
    /** The same commands as for YouTube's player. */
    command(what, value) {
      if (what === 'setPlaybackRate') {
        if (mode === 'far') far.at = farTime()
        far.since = Date.now()
        rate = value
        if (own) own.defaultPlaybackRate = own.playbackRate = value
      } else if (what === 'playVideo') {
        if (!mode && !wants) return load(app.current(), app.time)
        wants = true
        if (mode === 'own') own.play().catch(() => {})
        else if (mode === 'far') link?.isUp ? beginFar() : far.running || load(app.current(), app.time)
      } else if (what === 'pauseVideo') {
        wants = false
        if (mode === 'own') own.pause()
        panel.changed(2) // first, or the next line would ask for it again
        if (mode === 'far') {
          runFar(false)
          far.element?.pause()
        }
      } else if (what === 'seekTo') {
        if (mode === 'far') runFar(far.running, value)
        else if (mode === 'own') {
          const isOver = own.ended
          own.currentTime = value
          if (isOver) own.play().catch(() => {})
        }
      }
    },
    setVolume(percent) { for (const element of [own, far.element]) if (element) element.volume = percent / 100 },
    tune(wish) { sound?.tune(wish); far.sound?.tune(wish) },
    hear: () => mode === 'far' ? far.sound?.hear() : sound?.hear(),
    get isFar() { return mode === 'far' },
  }

  // ---- the page ----

  const ORDERS = ['Newest first', 'Title', 'Artist', 'Album']
  const byName = (...keys) => (a, b) => keys.reduce((so, key) => so || (typeof a[key] === 'number' ? a[key] - b[key] : (a[key] || '\uffff').localeCompare(b[key] || '\uffff', undefined, { numeric: true })), 0)
  const ORDER_BY = [(a, b) => b.added - a.added || byName('title')(a, b), byName('title'), byName('artist', 'album', 'number', 'title'), byName('album', 'number', 'title')]
  let view, sift = ''
  const drawAgain = () => { if (view && app.viewing === view) app.redraw(view, () => app.library('Files')) }
  /** The tab in the library. */
  function draw(box) {
    const mine = view = app.viewing = { page: 'files' }, top = make('div', '', 'files-top'), rows = make('div')
    const add = Object.assign(textButton(fileList.size ? '' : 'Add files', () => choose(), fileList.size ? 'round' : 'strong'), { title: 'Add files from this PC', ariaLabel: 'Add files from this PC' })
    box.onscroll = null
    if (!loading) loadList().then(drawAgain)
    if (!fileList.size) {
      top.append(add)
      return box.replaceChildren(make('p', 'Add music from this PC: MP3, FLAC, WAV, OGG, OPUS, M4A or AAC. You can also drop files or a whole folder anywhere on the window. The files stay where they are.', 'hint'), top)
    }
    const order = Object.assign(document.createElement('select'), { className: 'field', title: 'Order', ariaLabel: 'Order' })
    order.append(...ORDERS.map((name, i) => new Option(name, i)))
    order.value = ORDERS[localStorage.trayFileOrder] ? localStorage.trayFileOrder : 0
    order.onchange = () => { localStorage.trayFileOrder = order.value; fill() }
    const look = Object.assign(document.createElement('input'), { type: 'search', className: 'field', placeholder: 'Find', value: sift, ariaLabel: 'Find in your files' })
    look.oninput = () => { sift = look.value; fill() }
    let tracks = []
    const all = Object.assign(textButton('', () => { app.playAll(tracks, 'Files on this PC'); app.show('player') }, 'round'), { innerHTML: app.ICONS.play, title: 'Play all of these', ariaLabel: 'Play all of these' })
    add.innerHTML = app.ICONS.plus
    top.append(look, order, all, add)
    function fill() {
      const words = sift.toLowerCase().split(/\s+/).filter(Boolean), found = [...fileList.values()].filter(({ title, artist, album, name }) => {
        const text = `${title} ${artist} ${album} ${name}`.toLowerCase()
        return words.every(word => text.includes(word))
      })
      tracks = found.sort(ORDER_BY[order.value] ?? ORDER_BY[0]).map(trackOf)
      rows.replaceChildren()
      all.disabled = !tracks.length
      if (!tracks.length) rows.append(make('p', 'None of your files has these words.', 'hint'))
      more()
    }
    function more() {
      const shown = rows.querySelectorAll('.item').length
      if (shown < tracks.length) rows.append(...app.songRows(tracks, shown, 'Files on this PC', 100))
    }
    box.onscroll = () => { if (app.viewing === mine && box.scrollTop + box.clientHeight > box.scrollHeight - 400) more() }
    box.replaceChildren(top, rows)
    fill()
    needAsking().then(isNeeded => {
      if (!isNeeded || app.viewing !== mine || !top.isConnected) return
      const bar = make('div', '', 'files-ask')
      bar.append(make('span', 'The app has to ask again after each start before it opens your files.'), textButton('Allow', async () => { if (await letRead()) bar.remove() }, 'strong'))
      top.before(bar)
    })
  }
  /** Shows the files of an artist, for a click on the name. */
  const show = words => { sift = words ?? ''; app.library('Files') }

  let wasOn = false, couldShare = mayShare()
  function follow() {
    guard()
    const now = app.current(), isNew = mayShare() && !couldShare
    couldShare = mayShare()
    if (isOn()) {
      wasOn = true
      loadList()
      if (!isNew || !isShared() || !isFile(now)) return
      // It was switched on while a file plays: the one who couldn't hear it can now.
      if (mode === 'own') app.toRoom('files', { what: 'ready', id: now.id })
      else if (!mode && !fileList.has(now.id) && app.isGuest()) again(now)
      return
    }
    if (!wasOn) return
    wasOn = false
    loading = undefined
    if (isFile(now) && mode !== 'far' && !app.isGuest()) {
      if (app.isPlaying()) app.toggle()
      turn++
      wants = false
      silence()
      panel.changed(2)
    }
    fileList.clear()
    opened.clear()
    if (view && app.viewing === view) app.library()
  }
  app.on('options', follow)
  app.on('room', () => { told = undefined })
  app.on('together', guard)
  MORE.song.push((_, track) => fileList.has(track.id) ? [['Remove from your files', () => remove(track.id)]] : [])
  Object.assign(app, { files: { draw, show, choose: how => isOn() ? choose(how) : offer(() => choose(how)), addFiles, remove, trackOf, get size() { return fileList.size } } })
  follow()
  return files
}
MORE.actions.addFiles = { label: 'Add files from this PC', group: 'Playback', keys: '', run: app => app.files.choose('play') }

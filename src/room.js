// Carries messages between two copies of the app that know the same code, for listening together, or the same secret,
// for friends. They go through public Nostr relays (https://github.com/nostr-protocol/nips), which anyone may use
// without an account. A relay sees both IP addresses and when they talk, but not the songs or names.
// shortcut: free relays promise nothing. If they all stop working, put others here or run an own one.
const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.nostr.net']
const KIND = 25195 // 20000 to 29999: passed on, and kept for minutes at most

const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // no I, L, O or U, which are easy to mix up
const utf8 = value => new TextEncoder().encode(value)
const random = count => crypto.getRandomValues(new Uint8Array(count))
const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
const unhex = text => Uint8Array.from(text.match(/../g), pair => parseInt(pair, 16))

const newCode = () => [...random(10)].map(byte => LETTERS[byte % 32]).join('')
/** What was typed as a code, or nothing if it can't be one. */
function readCode(typed) {
  const code = typed.toUpperCase().replace(/[\s-]/g, '').replaceAll('O', '0').replace(/[IL]/g, '1')
  return code.length === 10 && [...code].every(letter => LETTERS.includes(letter)) ? code : undefined
}

/** Relays want each message signed (BIP 340). The browser can't do that on its own. The key is new each time. */
async function newSigner() {
  const P = 2n ** 256n - 2n ** 32n - 977n, N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n
  const G = [0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n, 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n]
  const mod = a => ((a % P) + P) % P
  const inverse = a => {
    let [x, y, u, v] = [mod(a), P, 1n, 0n]
    while (x > 1n) {
      const q = y / x;
      [x, y, u, v] = [y - q * x, x, v - q * u, u]
    }
    return mod(u)
  }
  const plus = (a, b) => {
    if (!a || !b) return a ?? b
    const slope = a[0] === b[0] ? 3n * a[0] * a[0] * inverse(2n * a[1]) : (b[1] - a[1]) * inverse(b[0] - a[0])
    const x = mod(slope * slope - a[0] - b[0])
    return [x, mod(slope * (a[0] - x) - a[1])]
  }
  const doubled = [G] // G times 1, 2, 4 and so on: kept, because they are most of the work
  const times = n => {
    let sum
    for (let i = 0; n; n >>= 1n, i++) {
      doubled[i] ??= plus(doubled[i - 1], doubled[i - 1])
      if (n & 1n) sum = plus(sum, doubled[i])
    }
    return sum
  }
  const number = bytes => BigInt('0x' + hex(bytes))
  const bytes = n => unhex(n.toString(16).padStart(64, '0'))
  const sha = async (...parts) => new Uint8Array(await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer()))
  const tagged = async (name, ...parts) => {
    const tag = await sha(utf8(name))
    return number(await sha(tag, tag, ...parts))
  }

  let secret = number(random(32)) % N
  const point = times(secret), x = bytes(point[0]), pubkey = hex(x)
  if (point[1] & 1n) secret = N - secret
  return async (tags, content) => {
    const event = { pubkey, created_at: Math.floor(Date.now() / 1000), kind: KIND, tags, content }
    const id = await sha(utf8(JSON.stringify([0, pubkey, event.created_at, KIND, tags, content])))
    const k = await tagged('BIP0340/nonce', random(32), x, id) % N, r = times(k)
    const e = await tagged('BIP0340/challenge', bytes(r[0]), x, id)
    const sig = hex(bytes(r[0])) + hex(bytes(((r[1] & 1n ? N - k : k) + e * secret) % N))
    return { id: hex(id), ...event, sig }
  }
}

/** What two sides with the same 48 bytes use: 32 for the key, and the rest as the name that relays know it by. */
async function channelOf(bytes) {
  return { key: await crypto.subtle.importKey('raw', bytes.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: hex(bytes.slice(32)) }
}
async function joinRoom(code, onMessage, onChange) {
  // Slow on purpose: a relay could otherwise try all codes until one fits.
  const raw = await crypto.subtle.importKey('raw', utf8(code), 'PBKDF2', false, ['deriveBits'])
  const secret = { name: 'PBKDF2', hash: 'SHA-512', salt: utf8('ytm-tray room 1'), iterations: 600000 }
  return connectTo([await channelOf(new Uint8Array(await crypto.subtle.deriveBits(secret, raw, 384)))], onMessage, onChange)
}

/** `onMessage` gets what the other sides send, and the channel. `onChange` is called when a relay becomes ready, with true, or goes away. */
async function connectTo(channels, onMessage, onChange) {
  const sign = await newSigner()
  const sockets = [], timers = [], seen = new Set()
  let closed = false, sending = Promise.resolve()

  async function receive(data) {
    let event
    try { event = JSON.parse(data) } catch { return }
    if (event[0] !== 'EVENT' || !event[2]?.content) return
    const channel = channels.find(({ topic }) => event[2].tags?.some(tag => tag[0] === 'x' && tag[1] === topic))
    let message, sealed
    try {
      sealed = Uint8Array.from(atob(event[2].content), letter => letter.charCodeAt(0))
      const open = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12) }, channel.key, sealed.slice(12))
      message = JSON.parse(new TextDecoder().decode(open))
    } catch { return } // not from someone with the key
    // The other relays bring it too, and anyone could send a copy of it again. No two have the same first bytes.
    const start = hex(sealed.slice(0, 12))
    if (seen.has(start)) return
    seen.add(start)
    if (seen.size > 2000) seen.delete(seen.values().next().value) // the oldest: with friends this runs for days
    if (!closed) onMessage(message, channel)
  }

  function connect(index, wait = 2) {
    clearTimeout(timers[index])
    const socket = sockets[index] = new WebSocket(RELAYS[index]), began = Date.now()
    let live = false // before that, relays send what was said in the last minutes, like an old welcome
    socket.onopen = () => socket.send(JSON.stringify(['REQ', 'room', { kinds: [KIND], '#x': channels.map(({ topic }) => topic), limit: 0 }]))
    socket.onmessage = message => {
      if (live) receive(message.data)
      else if (message.data.startsWith('["EOSE"')) {
        live = true
        onChange(true)
      }
    }
    socket.onclose = () => {
      if (closed || sockets[index] !== socket) return
      if (Date.now() - began > 60000) wait = 2 // it worked for a while, unlike a relay that always closes at once
      onChange()
      timers[index] = setTimeout(() => { if (!closed) connect(index, Math.min(60, wait * 2)) }, wait * 1000)
    }
  }
  RELAYS.forEach((_, index) => connect(index))

  return {
    isOnline: () => sockets.some(socket => socket.readyState === 1),
    /** Connects again at once, for when the network is back or the PC was asleep: a socket may look open long after it broke. */
    renew() {
      if (closed) return
      sockets.slice().forEach((old, index) => {
        connect(index)
        old.close()
      })
    },
    /** One after the other, so they arrive in order. */
    send: (message, { key, topic } = channels[0]) => sending = sending.then(async () => {
      if (!sockets.some(socket => socket.readyState === 1)) return // signing is work
      const iv = random(12)
      const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8(JSON.stringify(message))))
      const event = await sign([['x', topic]], btoa(String.fromCharCode(...iv, ...sealed)))
      seen.add(hex(iv))
      for (const socket of sockets) if (socket.readyState === 1) socket.send(JSON.stringify(['EVENT', event]))
    }),
    close() {
      closed = true
      for (const socket of sockets) socket.close()
    },
  }
}

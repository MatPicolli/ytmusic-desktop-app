// Carries messages between two copies of the app that know the same code, for listening together.
// They go through public Nostr relays (https://github.com/nostr-protocol/nips), which anyone may use without an
// account. The code gives the key, so a relay sees both IP addresses and when they talk, but not the songs or names.
// shortcut: free relays promise nothing. If they all stop working, put others here or run an own one.
const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.nostr.net']
const KIND = 25195 // 20000 to 29999: passed on, and kept for minutes at most

const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // no I, L, O or U, which are easy to mix up
const utf8 = value => new TextEncoder().encode(value)
const random = count => crypto.getRandomValues(new Uint8Array(count))
const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')

const newCode = () => [...random(10)].map(byte => LETTERS[byte % 32]).join('')
/** What was typed as a code, or nothing if it can't be one. */
function readCode(typed) {
  const code = typed.toUpperCase().replace(/[\s-]/g, '').replaceAll('O', '0').replace(/[IL]/g, '1')
  return code.length === 10 && [...code].every(letter => LETTERS.includes(letter)) ? code : undefined
}

/** Relays want each message signed (BIP 340). The browser can't do that on its own. The key is new for each room. */
async function newSigner() {
  const P = 2n ** 256n - 2n ** 32n - 977n, N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n
  const G = [0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n, 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n]
  const mod = a => ((a % P) + P) % P
  const inverse = a => {
    let result = 1n
    a = mod(a)
    for (let e = P - 2n; e; e >>= 1n, a = a * a % P) if (e & 1n) result = result * a % P
    return result
  }
  const plus = (a, b) => {
    if (!a || !b) return a ?? b
    const slope = a[0] === b[0] ? 3n * a[0] * a[0] * inverse(2n * a[1]) : (b[1] - a[1]) * inverse(b[0] - a[0])
    const x = mod(slope * slope - a[0] - b[0])
    return [x, mod(slope * (a[0] - x) - a[1])]
  }
  const times = n => {
    let sum
    for (let point = G; n; n >>= 1n, point = plus(point, point)) if (n & 1n) sum = plus(sum, point)
    return sum
  }
  const number = bytes => BigInt('0x' + hex(bytes))
  const bytes = n => Uint8Array.from(n.toString(16).padStart(64, '0').match(/../g), pair => parseInt(pair, 16))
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

/** `onMessage` gets what the other side sends. `onChange` is called when a relay becomes ready or goes away. */
async function joinRoom(code, onMessage, onChange) {
  // Slow on purpose: a relay could otherwise try all codes until one fits.
  const raw = await crypto.subtle.importKey('raw', utf8(code), 'PBKDF2', false, ['deriveBits'])
  const secret = { name: 'PBKDF2', hash: 'SHA-512', salt: utf8('ytm-tray room 1'), iterations: 600000 }
  const bits = new Uint8Array(await crypto.subtle.deriveBits(secret, raw, 384))
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const topic = hex(bits.slice(32)), sign = await newSigner()

  const sockets = [], seen = new Set()
  let closed = false, sending = Promise.resolve()

  async function receive(data) {
    let event
    try { event = JSON.parse(data) } catch { return }
    if (event[0] !== 'EVENT' || !event[2]?.content) return
    let message, sealed
    try {
      sealed = Uint8Array.from(atob(event[2].content), letter => letter.charCodeAt(0))
      const open = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12) }, key, sealed.slice(12))
      message = JSON.parse(new TextDecoder().decode(open))
    } catch { return } // not from someone with the code
    // The other relays bring it too, and anyone could send a copy of it again. No two have the same first bytes.
    const start = hex(sealed.slice(0, 12))
    if (seen.has(start)) return
    seen.add(start)
    if (!closed) onMessage(message)
  }

  function connect(index, wait = 2) {
    const socket = sockets[index] = new WebSocket(RELAYS[index])
    let live = false // before that, relays send what was said in the last minutes, like an old welcome
    socket.onopen = () => {
      wait = 2
      socket.send(JSON.stringify(['REQ', 'room', { kinds: [KIND], '#x': [topic], limit: 0 }]))
    }
    socket.onmessage = message => {
      if (live) receive(message.data)
      else if (message.data.startsWith('["EOSE"')) {
        live = true
        onChange()
      }
    }
    socket.onclose = () => {
      if (closed) return
      onChange()
      setTimeout(() => { if (!closed) connect(index, Math.min(60, wait * 2)) }, wait * 1000)
    }
  }
  RELAYS.forEach((_, index) => connect(index))

  return {
    isOnline: () => sockets.some(socket => socket.readyState === 1),
    /** One after the other, so they arrive in order. */
    send: message => sending = sending.then(async () => {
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

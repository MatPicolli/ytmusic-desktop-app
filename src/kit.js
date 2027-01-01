// What the other files add to the app. Each puts its pieces in here while it loads, and panel.js uses them when it
// starts. This also runs in the frame with YouTube's player, so nothing here may cost anything before that.
const MORE = {
  settings: {}, // groups of settings, as in SETTINGS of panel.js: a group that is there already gets more lines
  hints: {}, // by the name of a setting or of a group
  needs: {}, // by the name of a setting: whether it has any effect now
  fields: {}, // app => the field of a setting that has only a name
  info: {}, // by the name of a setting: app => a small button that explains its choices, see infoButton() in colors.js
  icons: {}, // the path of a picture of 24 x 24, drawn as a line, or [path, true] for a filled one
  styles: [], // CSS
  pages: {}, // by name: { icon, label, order, draw(app, box, ...what) }. Each has a button in the bar below the search
  actions: {}, // by name: { label, group, keys, run(app) }: what can have a key. `keys` is the one at first, like 'Ctrl+KeyM' or 'Mouse1'
  games: {}, // by name, see games.js
  song: [], // (app, track, isPlayer) => entries for the menu of a song, as for app.openMenu
  parts: [], // app => void, called once when the app has started
}
/** What was saved under this name, or `otherwise` if there is nothing or it is broken. */
const readSaved = (name, otherwise) => {
  try { return JSON.parse(localStorage[name]) ?? otherwise } catch { return otherwise }
}
const save = (name, value) => { localStorage[name] = JSON.stringify(value) }
/** Numbers from 0 to 1 that are the same for the same seed on every PC. */
function newDice(seed) {
  let a = seed >>> 0
  return () => {
    a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

// What this browser remembers for a visitor. Some people block all storage: then nothing is remembered, and the site still works.
const keep = (which) => ({
  get(key) { try { return window[which].getItem(key) } catch { return null } },
  set(key, value) { try { window[which].setItem(key, value) } catch { /* blocked or full */ } },
  drop(key) { try { window[which].removeItem(key) } catch { /* blocked */ } },
})
export const local = keep('localStorage')
export const tab = keep('sessionStorage')

// Forms on the screen that hold something typed and not saved: id -> { ask: the question before leaving, name: set when it survives signing in }.
export const unsaved = new Map()

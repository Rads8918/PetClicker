const { uIOhook, UiohookKey } = require('uiohook-napi')

const KEY_POINTS = {
  normal: 1,
  medium: 2,
  modifier: 3,
  function: 5,
}

/**
 * Puntos por categoría (ver KEY_POINTS):
 * normal: letras, números, Backspace, Delete, etc.
 * medium: Space, Enter, Tab, flechas, símbolos de puntuación
 * modifier: Ctrl, Alt, Shift, Meta (izquierda/derecha)
 * function: F1–F12
 */

const FUNCTION_KEYS = [
  UiohookKey.F1,
  UiohookKey.F2,
  UiohookKey.F3,
  UiohookKey.F4,
  UiohookKey.F5,
  UiohookKey.F6,
  UiohookKey.F7,
  UiohookKey.F8,
  UiohookKey.F9,
  UiohookKey.F10,
  UiohookKey.F11,
  UiohookKey.F12,
]

const MODIFIER_KEYS = new Set([
  UiohookKey.Ctrl,
  UiohookKey.CtrlRight,
  UiohookKey.Alt,
  UiohookKey.AltRight,
  UiohookKey.Shift,
  UiohookKey.ShiftRight,
  UiohookKey.Meta,
  UiohookKey.MetaRight,
])

const MEDIUM_KEYS = new Set([
  UiohookKey.Space,
  UiohookKey.Enter,
  UiohookKey.Tab,
  UiohookKey.ArrowUp,
  UiohookKey.ArrowDown,
  UiohookKey.ArrowLeft,
  UiohookKey.ArrowRight,
  UiohookKey.Backquote,
  UiohookKey.Minus,
  UiohookKey.Equal,
  UiohookKey.BracketLeft,
  UiohookKey.BracketRight,
  UiohookKey.Backslash,
  UiohookKey.Semicolon,
  UiohookKey.Quote,
  UiohookKey.Comma,
  UiohookKey.Period,
  UiohookKey.Slash,
  UiohookKey.PageUp,
  UiohookKey.PageDown,
  UiohookKey.Home,
  UiohookKey.End,
  UiohookKey.Insert,
  UiohookKey.PrintScreen,
  UiohookKey.ScrollLock,
  UiohookKey.NumLock,
  UiohookKey.NumpadMultiply,
  UiohookKey.NumpadAdd,
  UiohookKey.NumpadSubtract,
  UiohookKey.NumpadDecimal,
  UiohookKey.NumpadDivide,
  UiohookKey.NumpadEnter,
  UiohookKey.NumpadEnd,
  UiohookKey.NumpadArrowDown,
  UiohookKey.NumpadPageDown,
  UiohookKey.NumpadArrowLeft,
  UiohookKey.NumpadArrowRight,
  UiohookKey.NumpadHome,
  UiohookKey.NumpadArrowUp,
  UiohookKey.NumpadPageUp,
  UiohookKey.NumpadInsert,
  UiohookKey.NumpadDelete,
])

const KEYCODE_NAME_MAP = {}
for (const [name, value] of Object.entries(UiohookKey)) {
  if (typeof value === 'number' && !(value in KEYCODE_NAME_MAP)) {
    KEYCODE_NAME_MAP[value] = name
  }
}

function prettifyKeyName(name) {
  if (!name) return 'Unknown'
  if (/^F\d+$/i.test(name)) return name.toUpperCase()
  if (/^[A-Z]$/.test(name)) return name
  if (/^\d$/.test(name)) return name
  const aliases = {
    Ctrl: 'Ctrl',
    CtrlRight: 'Ctrl',
    Shift: 'Shift',
    ShiftRight: 'Shift',
    Alt: 'Alt',
    AltRight: 'Alt',
    Meta: 'Meta',
    MetaRight: 'Meta',
  }
  if (aliases[name]) return aliases[name]
  return name
}

function getKeyPoints(keycode) {
  if (FUNCTION_KEYS.includes(keycode)) return KEY_POINTS.function
  if (MODIFIER_KEYS.has(keycode)) return KEY_POINTS.modifier
  if (MEDIUM_KEYS.has(keycode)) return KEY_POINTS.medium
  return KEY_POINTS.normal
}

function getKeyName(keycode) {
  return prettifyKeyName(KEYCODE_NAME_MAP[keycode] || `Keycode${keycode}`)
}

let started = false
let keydownHandler
let clickHandler

function startInputTracker(onPoints) {
  if (started) return

  keydownHandler = (e) => {
    const pts = getKeyPoints(e.keycode)
    onPoints({
      points: pts,
      source: 'keyboard',
      keycode: e.keycode,
      keyName: getKeyName(e.keycode),
      isModifier: MODIFIER_KEYS.has(e.keycode),
    })
  }

  // uiohook-napi: EVENT_MOUSE_CLICKED → evento 'click' (no hay listener 'mouseclick')
  clickHandler = () => {
    onPoints({
      points: 1,
      source: 'mouse',
    })
  }

  uIOhook.on('keydown', keydownHandler)
  uIOhook.on('click', clickHandler)
  uIOhook.start()
  started = true
}

function stopInputTracker() {
  if (!started) return
  if (keydownHandler) uIOhook.removeListener('keydown', keydownHandler)
  if (clickHandler) uIOhook.removeListener('click', clickHandler)
  uIOhook.stop()
  started = false
  keydownHandler = null
  clickHandler = null
}

module.exports = { startInputTracker, stopInputTracker, getKeyPoints, getKeyName }

import { create } from 'zustand'
import { ACHIEVEMENTS } from '../data/achievements.js'

export const defaultUnlockedSkins = () => ({
  gecko: ['default'],
  capibara: ['default'],
  tortuga: ['default'],
  gato: ['default'],
})

export const PET_IDS = ['gecko', 'capibara', 'tortuga', 'gato']

export const PET_META = {
  gecko: { id: 'gecko', name: 'Gecko' },
  capibara: { id: 'capibara', name: 'Capibara' },
  tortuga: { id: 'tortuga', name: 'Tortuga' },
  gato: { id: 'gato', name: 'Gato' },
}

export const SHOP_SKINS_BY_PET = {
  gecko: [
    { id: 'dorado', name: 'Gecko Dorado', cost: 1000 },
    { id: 'galaxia', name: 'Galaxia', cost: 3000 },
  ],
  capibara: [{ id: 'navidad', name: 'Navidad', cost: 1500 }],
  tortuga: [{ id: 'pirata', name: 'Pirata', cost: 2000 }],
  gato: [{ id: 'astronauta', name: 'Astronauta', cost: 2500 }],
}

export function skinsForPet(petId) {
  const shop = SHOP_SKINS_BY_PET[petId] || []
  return [{ id: 'default', name: 'Default', cost: 0 }, ...shop]
}

export const SKIN_SWATCH = {
  default: '#5a5a5a',
  dorado: '#c9a227',
  galaxia: '#6c63ff',
  navidad: '#c43c3c',
  pirata: '#4a3728',
  astronauta: '#8aa4b5',
}

export const FOCUS_ALLOWED_KEYS = [
  'Space',
  'Enter',
  'Tab',
  'Backspace',
  'Delete',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  ...'0123456789'.split(''),
]

export function mergeUnlockedFromStore(raw) {
  const base = defaultUnlockedSkins()
  if (!raw || typeof raw !== 'object') return base
  const out = { ...base }
  for (const petId of PET_IDS) {
    const arr = raw[petId]
    out[petId] =
      Array.isArray(arr) && arr.length
        ? Array.from(new Set(['default', ...arr]))
        : ['default']
  }
  return out
}

const achievementListeners = new Set()

export function onAchievementUnlocked(listener) {
  if (typeof listener !== 'function') return () => {}
  achievementListeners.add(listener)
  return () => achievementListeners.delete(listener)
}

function emitAchievementUnlocked(payload) {
  for (const listener of achievementListeners) {
    try {
      listener(payload)
    } catch (_err) {
      // Ignorar listeners rotos para no bloquear el flujo de puntos.
    }
  }
}

function normalizeStatsHistory(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.date === 'string')
    .map((entry) => ({
      date: entry.date,
      points: Number(entry.points) || 0,
      clicks: Number(entry.clicks) || 0,
      keys: Number(entry.keys) || 0,
      keyCounts: entry.keyCounts && typeof entry.keyCounts === 'object' ? entry.keyCounts : {},
    }))
}

function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function computeCurrentStreak(statsHistory) {
  const byDate = new Map(statsHistory.map((entry) => [entry.date, entry]))
  let streak = 0
  const cursor = new Date()
  cursor.setHours(0, 0, 0, 0)
  while (true) {
    const key = toLocalDateKey(cursor)
    const day = byDate.get(key)
    if (!day || (Number(day.points) || 0) < 100) break
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function topKeysFromToday(statsHistory) {
  const today = toLocalDateKey()
  const todayEntry = statsHistory.find((entry) => entry.date === today)
  const counts = todayEntry?.keyCounts && typeof todayEntry.keyCounts === 'object' ? todayEntry.keyCounts : {}
  return Object.entries(counts)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 3)
    .map(([key, value]) => ({ key, count: Number(value) || 0 }))
}

export const useStore = create((set, get) => ({
  totalPoints: 0,
  totalClicks: 0,
  totalKeys: 0,
  activePet: 'gecko',
  installedPets: [...PET_IDS],
  unlockedSkins: defaultUnlockedSkins(),
  activeSkins: {},
  appliedSkinsSeen: [],
  totalSkinsApplied: 0,
  unlockedAchievements: [],
  statsHistory: [],
  currentStreak: 0,
  todayPoints: 0,
  yesterdayPoints: 0,
  topKeys: [],
  soundEnabled: true,
  particlesTheme: 'plus',
  focusMode: false,
  focusAllowedKeys: [...FOCUS_ALLOWED_KEYS],
  multiplier: 1,
  modifierBuffer: [],
  desktopVisible: false,

  setPoints: ({ total, clicks, keys }) =>
    set({
      totalPoints: Number(total) || 0,
      totalClicks: Number(clicks) || 0,
      totalKeys: Number(keys) || 0,
    }),

  setStats: ({ statsHistory, todayPoints, yesterdayPoints }) => {
    const normalized = normalizeStatsHistory(statsHistory)
    set({
      statsHistory: normalized,
      todayPoints: Number(todayPoints) || 0,
      yesterdayPoints: Number(yesterdayPoints) || 0,
      currentStreak: computeCurrentStreak(normalized),
      topKeys: topKeysFromToday(normalized),
    })
  },

  setMultiplier: (multiplier) => set({ multiplier: Number(multiplier) || 1 }),

  setModifierBuffer: (buffer) =>
    set({ modifierBuffer: Array.isArray(buffer) ? buffer : [] }),

  setSoundEnabled: (enabled) => set({ soundEnabled: !!enabled }),

  setParticlesTheme: (theme) =>
    set({
      particlesTheme:
        theme === 'confetti' || theme === 'stars' || theme === 'plus'
          ? theme
          : 'plus',
    }),

  toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),

  setFocusMode: (enabled) => set({ focusMode: !!enabled }),

  spendPoints: (cost) =>
    set((s) => ({ totalPoints: Math.max(0, s.totalPoints - cost) })),

  setActivePet: (id) => set({ activePet: id }),

  unlockSkin: (petId, skinId) =>
    set((s) => {
      const cur = s.unlockedSkins[petId] || []
      if (cur.includes(skinId)) return s
      return {
        unlockedSkins: { ...s.unlockedSkins, [petId]: [...cur, skinId] },
      }
    }),

  applySkin: (petId, skinId) =>
    set((s) => {
      const key = `${petId}:${skinId}`
      const seen = s.appliedSkinsSeen.includes(key)
      const nextSeen = seen ? s.appliedSkinsSeen : [...s.appliedSkinsSeen, key]
      return {
        activeSkins: { ...s.activeSkins, [petId]: skinId },
        appliedSkinsSeen: nextSeen,
        totalSkinsApplied: nextSeen.length,
      }
    }),

  toggleDesktop: () => set((s) => ({ desktopVisible: !s.desktopVisible })),

  setDesktopVisible: (v) => set({ desktopVisible: !!v }),

  addInstalledPet: (id) =>
    set((s) =>
      s.installedPets.includes(id)
        ? s
        : { installedPets: [...s.installedPets, id] },
    ),

  checkAchievements: (statsArg, recentModifiersArg) => {
    const state = get()
    const stats =
      statsArg && typeof statsArg === 'object'
        ? statsArg
        : {
            totalPoints: state.totalPoints,
            totalClicks: state.totalClicks,
            totalKeys: state.totalKeys,
            installedPets: state.installedPets,
            totalSkinsApplied: state.totalSkinsApplied,
          }
    const recentModifiers = Array.isArray(recentModifiersArg)
      ? recentModifiersArg
      : state.modifierBuffer

    const unlockedSet = new Set(state.unlockedAchievements)
    const newlyUnlocked = []
    let pointsBonus = 0

    for (const achievement of ACHIEVEMENTS) {
      if (unlockedSet.has(achievement.id)) continue
      if (achievement.condition(stats, recentModifiers)) {
        unlockedSet.add(achievement.id)
        newlyUnlocked.push(achievement)
        pointsBonus += Number(achievement.pointsBonus) || 0
      }
    }

    if (!newlyUnlocked.length) return []

    set((s) => ({
      unlockedAchievements: [...new Set([...s.unlockedAchievements, ...newlyUnlocked.map((a) => a.id)])],
      totalPoints: s.totalPoints + pointsBonus,
    }))

    for (const achievement of newlyUnlocked) {
      emitAchievementUnlocked(achievement)
    }
    return newlyUnlocked
  },

  hydrate: (partial) => set(partial),
}))

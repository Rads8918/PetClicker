import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import PetDownloader from './components/PetDownloader.jsx'
import StatsPanel from './components/StatsPanel.jsx'
import AchievementToast from './components/AchievementToast.jsx'
import FloatingPoints from './components/FloatingPoints.jsx'
import { playPointSound } from './utils/sound.js'
import {
  onAchievementUnlocked,
  mergeUnlockedFromStore,
  PET_IDS,
  PET_META,
  skinsForPet,
  SKIN_SWATCH,
  useStore,
} from './store/useStore.js'

const IDLE_FRAMES = 8
const FRAME_W = 64

function formatInt(n) {
  return Number(n || 0).toLocaleString('en-US')
}

function petIdleSrc(petId) {
  return `${import.meta.env.BASE_URL}pets/${petId}/idle.png`
}

function IconMouse() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 3c-2.5 0-4 1.8-4 4.5V14a4 4 0 008 0V7.5C16 4.8 14.5 3 12 3z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M9 17v2a3 3 0 006 0v-2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function IconKeyboard() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7 10h2M11 10h2M15 10h2M7 13h10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function IconGear() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 15.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M19.4 15a1.7 1.7 0 00.34 1.87l.05.05a2 2 0 11-2.83 2.83l-.05-.05A1.7 1.7 0 0015 19.4a1.7 1.7 0 00-1 .6v.07a2 2 0 11-4 0v-.07a1.7 1.7 0 00-1-.6 1.7 1.7 0 00-1.87.34l-.05.05a2 2 0 11-2.83-2.83l.05-.05A1.7 1.7 0 004.6 15a1.7 1.7 0 00-.6-1H3.5a2 2 0 110-4h.07a1.7 1.7 0 00.6-1 1.7 1.7 0 00-.34-1.87l-.05-.05a2 2 0 112.83-2.83l.05.05A1.7 1.7 0 009 4.6a1.7 1.7 0 001-.6v-.07a2 2 0 114 0v.07a1.7 1.7 0 001 .6 1.7 1.7 0 001.87-.34l.05-.05a2 2 0 112.83 2.83l-.05.05A1.7 1.7 0 0019.4 9c0 .38.22.72.55.88l.07.04a2 2 0 010 4l-.07.04c-.33.16-.55.5-.55.88z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconPoint() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <circle cx="6" cy="6" r="4" fill="currentColor" opacity="0.85" />
    </svg>
  )
}

function IconMoon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 14.5A8.5 8.5 0 1111.5 4 7 7 0 0020 14.5z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export default function App() {
  const [hydrated, setHydrated] = useState(false)
  const [flashSkinKey, setFlashSkinKey] = useState(null)
  const [petModalOpen, setPetModalOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(true)
  const [toasts, setToasts] = useState([])
  const [deltaPoints, setDeltaPoints] = useState(0)
  const [deskConfig, setDeskConfig] = useState({
    corner: 'bottom-right',
    size: 128,
    opacity: 1,
  })
  const prevTotalRef = useRef(0)
  const flashTimer = useRef(null)

  const totalPoints = useStore((s) => s.totalPoints)
  const totalClicks = useStore((s) => s.totalClicks)
  const totalKeys = useStore((s) => s.totalKeys)
  const activePet = useStore((s) => s.activePet)
  const installedPets = useStore((s) => s.installedPets)
  const unlockedSkins = useStore((s) => s.unlockedSkins)
  const activeSkins = useStore((s) => s.activeSkins)
  const appliedSkinsSeen = useStore((s) => s.appliedSkinsSeen)
  const totalSkinsApplied = useStore((s) => s.totalSkinsApplied)
  const unlockedAchievements = useStore((s) => s.unlockedAchievements)
  const statsHistory = useStore((s) => s.statsHistory)
  const currentStreak = useStore((s) => s.currentStreak)
  const todayPoints = useStore((s) => s.todayPoints)
  const yesterdayPoints = useStore((s) => s.yesterdayPoints)
  const topKeys = useStore((s) => s.topKeys)
  const soundEnabled = useStore((s) => s.soundEnabled)
  const particlesTheme = useStore((s) => s.particlesTheme)
  const focusMode = useStore((s) => s.focusMode)
  const multiplier = useStore((s) => s.multiplier)
  const desktopVisible = useStore((s) => s.desktopVisible)

  const setPoints = useStore((s) => s.setPoints)
  const setStats = useStore((s) => s.setStats)
  const setMultiplier = useStore((s) => s.setMultiplier)
  const setModifierBuffer = useStore((s) => s.setModifierBuffer)
  const setSoundEnabled = useStore((s) => s.setSoundEnabled)
  const setParticlesTheme = useStore((s) => s.setParticlesTheme)
  const setFocusMode = useStore((s) => s.setFocusMode)
  const toggleFocusMode = useStore((s) => s.toggleFocusMode)
  const spendPoints = useStore((s) => s.spendPoints)
  const setActivePet = useStore((s) => s.setActivePet)
  const unlockSkin = useStore((s) => s.unlockSkin)
  const applySkin = useStore((s) => s.applySkin)
  const toggleDesktop = useStore((s) => s.toggleDesktop)
  const addInstalledPet = useStore((s) => s.addInstalledPet)
  const checkAchievements = useStore((s) => s.checkAchievements)
  const hydrate = useStore((s) => s.hydrate)

  const triggerFlash = useCallback((key) => {
    if (flashTimer.current) clearTimeout(flashTimer.current)
    setFlashSkinKey(key)
    flashTimer.current = setTimeout(() => {
      setFlashSkinKey(null)
      flashTimer.current = null
    }, 1000)
  }, [])

  useEffect(() => {
    return () => {
      if (flashTimer.current) clearTimeout(flashTimer.current)
    }
  }, [])

  useEffect(() => {
    const api = window.electronAPI
    if (!api) {
      setHydrated(true)
      return undefined
    }
    let alive = true
    ;(async () => {
      const [
        tp,
        tc,
        tk,
        ap,
        as,
        us,
        ip,
        dv,
        sh,
        snd,
        pth,
        fm,
        ua,
        tsa,
        ass,
      ] = await Promise.all([
        api.storeGet('totalPoints'),
        api.storeGet('totalClicks'),
        api.storeGet('totalKeys'),
        api.storeGet('activePet'),
        api.storeGet('activeSkins'),
        api.storeGet('unlockedSkins'),
        api.storeGet('installedPets'),
        api.storeGet('desktopVisible'),
        api.storeGet('statsHistory'),
        api.storeGet('soundEnabled'),
        api.storeGet('particlesTheme'),
        api.focusModeGet ? api.focusModeGet() : api.storeGet('focusMode'),
        api.storeGet('unlockedAchievements'),
        api.storeGet('totalSkinsApplied'),
        api.storeGet('appliedSkinsSeen'),
      ])
      if (!alive) return
      hydrate({
        totalPoints: tp ?? 0,
        totalClicks: tc ?? 0,
        totalKeys: tk ?? 0,
        activePet: ap ?? 'gecko',
        activeSkins: as && typeof as === 'object' ? as : {},
        unlockedSkins: mergeUnlockedFromStore(us),
        installedPets:
          Array.isArray(ip) && ip.length ? ip : [...PET_IDS],
        desktopVisible: !!dv,
        statsHistory: Array.isArray(sh) ? sh : [],
        soundEnabled: snd !== false,
        particlesTheme: pth || 'plus',
        focusMode: !!fm,
        unlockedAchievements: Array.isArray(ua) ? ua : [],
        totalSkinsApplied: Number(tsa) || 0,
        appliedSkinsSeen: Array.isArray(ass) ? ass : [],
      })
      if (api.statsGet) {
        const statsPayload = await api.statsGet()
        if (statsPayload) setStats(statsPayload)
      }
      prevTotalRef.current = Number(tp) || 0
      setHydrated(true)
    })()
    return () => {
      alive = false
    }
  }, [hydrate, setStats])

  useEffect(() => {
    const api = window.electronAPI
    if (!api?.storeGet || !hydrated) return
    api.storeGet('desktopConfig').then((c) => {
      if (c && typeof c === 'object') {
        setDeskConfig((d) => ({ ...d, ...c }))
      }
    })
  }, [hydrated])

  const applyDesk = async (partial) => {
    const api = window.electronAPI
    if (!api?.desktopApplyConfig) return
    const next = await api.desktopApplyConfig(partial)
    if (next && typeof next === 'object') setDeskConfig(next)
  }

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return undefined
    const off = api.onPointsUpdated((payload) => {
      if (payload && typeof payload === 'object' && 'total' in payload) {
        const nextTotal = Number(payload.total) || 0
        const delta = Math.max(0, nextTotal - (prevTotalRef.current || 0))
        prevTotalRef.current = nextTotal
        setDeltaPoints(delta)
        if (delta > 0 && soundEnabled) {
          playPointSound(delta)
        }
        setPoints(payload)
        checkAchievements()
        return
      }
      const total = typeof payload === 'number' ? payload : 0
      void Promise.all([api.storeGet('totalClicks'), api.storeGet('totalKeys')]).then(
        ([tc, tk]) => {
          setPoints({
            total,
            clicks: tc ?? 0,
            keys: tk ?? 0,
          })
        },
      )
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [hydrated, soundEnabled, setPoints, checkAchievements])

  useEffect(() => {
    if (!deltaPoints) return undefined
    const t = setTimeout(() => setDeltaPoints(0), 250)
    return () => clearTimeout(t)
  }, [deltaPoints])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return undefined
    const off = api.onStatsUpdate?.((payload) => {
      if (payload && typeof payload === 'object') {
        setStats(payload)
      }
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [hydrated, setStats])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated || !api.onMultiplierChanged) return undefined
    const off = api.onMultiplierChanged((payload) => {
      setMultiplier(payload?.multiplier || 1)
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [hydrated, setMultiplier])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated || !api.onRecentModifiers) return undefined
    const off = api.onRecentModifiers((payload) => {
      const recent = Array.isArray(payload?.recentModifiers) ? payload.recentModifiers : []
      setModifierBuffer(recent)
      checkAchievements(undefined, recent)
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [hydrated, setModifierBuffer, checkAchievements])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated || !api.onFocusModeChanged) return undefined
    const off = api.onFocusModeChanged((payload) => {
      setFocusMode(!!payload?.focusMode)
    })
    return () => {
      if (typeof off === 'function') off()
    }
  }, [hydrated, setFocusMode])

  useEffect(() => {
    return onAchievementUnlocked((achievement) => {
      setToasts((prev) => [
        ...prev,
        {
          ...achievement,
          id: `${achievement.id}-${Date.now()}`,
        },
      ])
    })
  }, [])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('activePet', activePet)
  }, [hydrated, activePet])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('activeSkins', activeSkins)
  }, [hydrated, activeSkins])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('unlockedSkins', unlockedSkins)
  }, [hydrated, unlockedSkins])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('installedPets', installedPets)
    checkAchievements()
  }, [hydrated, installedPets, checkAchievements])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('unlockedAchievements', unlockedAchievements)
  }, [hydrated, unlockedAchievements])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('totalSkinsApplied', totalSkinsApplied)
    checkAchievements()
  }, [hydrated, totalSkinsApplied, checkAchievements])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('statsHistory', statsHistory)
  }, [hydrated, statsHistory])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('soundEnabled', soundEnabled)
  }, [hydrated, soundEnabled])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('particlesTheme', particlesTheme)
  }, [hydrated, particlesTheme])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('focusMode', focusMode)
    if (api.focusModeSet) api.focusModeSet(focusMode)
  }, [hydrated, focusMode])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('appliedSkinsSeen', useStore.getState().appliedSkinsSeen)
  }, [hydrated, appliedSkinsSeen])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    api.storeSet('totalPoints', totalPoints)
  }, [hydrated, totalPoints])

  useEffect(() => {
    const api = window.electronAPI
    if (!api || !hydrated) return
    if (desktopVisible) api.showDesktop()
    else api.hideDesktop()
    api.storeSet('desktopVisible', desktopVisible)
  }, [hydrated, desktopVisible])

  const handlePetCardClick = (petId, installed) => {
    if (!installed) return
    setActivePet(petId)
  }

  const handleDownloadPet = (e, petId) => {
    e.stopPropagation()
    addInstalledPet(petId)
  }

  const handleSkinApply = async (skin) => {
    const api = window.electronAPI
    const rowKey = `${activePet}-${skin.id}`
    const st = useStore.getState()
    const list = st.unlockedSkins[activePet] || []
    const isUnlocked = list.includes(skin.id)

    if (isUnlocked) {
      applySkin(activePet, skin.id)
      return
    }

    if (st.totalPoints < skin.cost) {
      triggerFlash(rowKey)
      return
    }

    spendPoints(skin.cost)
    const nextTotal = useStore.getState().totalPoints
    if (api) await api.storeSet('totalPoints', nextTotal)
    unlockSkin(activePet, skin.id)
    applySkin(activePet, skin.id)
  }

  const activePetName = PET_META[activePet]?.name ?? activePet
  const activeSkinId = activeSkins[activePet] ?? 'default'
  const skinRows = skinsForPet(activePet)

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Pet Clicker</h1>
        <div className="app-header-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label="Estadisticas"
            onClick={() => setStatsOpen((prev) => !prev)}
          >
            📊
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Ajustes"
            onClick={() => setSettingsOpen((prev) => !prev)}
          >
            <IconGear />
          </button>
          <div className="avatar-placeholder" aria-hidden />
          {settingsOpen && (
            <div className="settings-pop">
              <label className="settings-row">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                />
                Sonido
              </label>
              <div className="settings-theme">
                <p className="settings-theme-label">Particulas</p>
                <div className="settings-theme-buttons">
                  {[
                    { id: 'plus', label: '+1' },
                    { id: 'stars', label: '⭐' },
                    { id: 'confetti', label: '🎉' },
                  ].map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      className={`settings-pill${particlesTheme === theme.id ? ' settings-pill--on' : ''}`}
                      onClick={() => setParticlesTheme(theme.id)}
                    >
                      {theme.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <section className="app-hero" aria-label="Puntos">
        <p className="hero-label">PUNTOS TOTALES</p>
        <p className="hero-total">{formatInt(totalPoints)}</p>
        <FloatingPoints delta={deltaPoints} theme={particlesTheme} />
        <div className="hero-stats">
          <span className="hero-stat">
            <IconMouse />
            <span>
              <strong>{formatInt(totalClicks)}</strong> clics
            </span>
          </span>
          <span className="hero-stat">
            <IconKeyboard />
            <span>
              <strong>{formatInt(totalKeys)}</strong> teclas
            </span>
          </span>
        </div>
        {multiplier > 1 && <span className="hero-badge hero-badge--petting">❤️ Caricia activa x{multiplier}</span>}
        {focusMode && <span className="hero-badge hero-badge--focus">🌙 Modo foco</span>}
      </section>
      {!focusMode && (
        <StatsPanel
          open={statsOpen}
          onToggle={() => setStatsOpen((prev) => !prev)}
          currentStreak={currentStreak}
          todayPoints={todayPoints}
          yesterdayPoints={yesterdayPoints}
          topKeys={topKeys}
          statsHistory={statsHistory}
        />
      )}

      {!focusMode && <div className="app-scroll">
        <section className="section" aria-labelledby="col-heading">
          <div className="section-head section-head--collection">
            <div className="section-head-left">
              <h2 id="col-heading" className="section-label">
                COLECCIÓN
              </h2>
              <span className="section-badge">{PET_IDS.length}</span>
            </div>
            <button
              type="button"
              className="btn-ver-todas"
              onClick={() => setPetModalOpen(true)}
            >
              ver todas
            </button>
          </div>
          <div className="collection-grid">
            {PET_IDS.map((id) => {
              const installed = installedPets.includes(id)
              const isActive = activePet === id
              return (
                <div
                  key={id}
                  role="button"
                  tabIndex={installed ? 0 : -1}
                  className={`pet-card${isActive ? ' pet-card--active' : ''}${!installed ? ' pet-card--locked' : ''}`}
                  onClick={() => handlePetCardClick(id, installed)}
                  onKeyDown={(e) => {
                    if (!installed) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handlePetCardClick(id, installed)
                    }
                  }}
                >
                  {isActive && <span className="pet-badge-active">ACTIVA</span>}
                  <div className="pet-card-sprite">
                    <img
                      src={petIdleSrc(id)}
                      alt=""
                      width={FRAME_W * IDLE_FRAMES}
                      height={FRAME_W}
                      style={{ marginLeft: 0 }}
                      draggable={false}
                    />
                  </div>
                  <p className="pet-card-name">{PET_META[id].name}</p>
                  {!installed && (
                    <div className="pet-card-overlay">
                      <button
                        type="button"
                        className="btn-download"
                        onClick={(e) => handleDownloadPet(e, id)}
                      >
                        Descargar
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <section className="section" aria-labelledby="ach-heading">
          <div className="section-head">
            <h2 id="ach-heading" className="section-label">
              LOGROS
            </h2>
            <span className="section-badge">{unlockedAchievements.length}</span>
          </div>
          <p className="desk-hint">
            Desbloqueados: {unlockedAchievements.join(', ') || 'Ninguno aun'}
          </p>
        </section>

        <section className="section" aria-labelledby="acc-heading">
          <div className="section-head">
            <h2 id="acc-heading" className="section-label">
              ACCESORIOS
            </h2>
          </div>
          <div className="skins-grid">
            {skinRows.map((skin) => {
              const unlocked = (unlockedSkins[activePet] || []).includes(skin.id)
              const active = activeSkinId === skin.id
              const rowKey = `${activePet}-${skin.id}`
              const flashing = flashSkinKey === rowKey
              const interactive = !active

              return (
                <div
                  key={skin.id}
                  role={interactive ? 'button' : undefined}
                  tabIndex={interactive ? 0 : undefined}
                  className={`skin-card${active ? ' skin-card--active' : ''}${interactive ? ' skin-card--interactive' : ''}${flashing ? ' skin-card--flash' : ''}`}
                  onClick={() => {
                    if (!interactive) return
                    handleSkinApply(skin)
                  }}
                  onKeyDown={(e) => {
                    if (!interactive) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleSkinApply(skin)
                    }
                  }}
                >
                  <div
                    className="skin-swatch"
                    style={{ background: SKIN_SWATCH[skin.id] ?? '#555' }}
                  />
                  <div className="skin-info">
                    <p className="skin-name">{skin.name}</p>
                    <div className="skin-cost-row">
                      <IconPoint />
                      <span>{formatInt(skin.cost)}</span>
                    </div>
                  </div>
                  <div className="skin-actions">
                    {active ? (
                      <span className="skin-badge-active">ACTIVA</span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        className="btn-apply"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSkinApply(skin)
                        }}
                      >
                        Aplicar
                      </button>
                    ) : (
                      <span
                        className={`skin-cost-muted${flashing ? ' skin-cost-muted--warn' : ''}`}
                      >
                        {formatInt(skin.cost)} pts
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="section" aria-labelledby="desk-heading">
          <div className="section-head">
            <h2 id="desk-heading" className="section-label">
              MASCOTA EN ESCRITORIO
            </h2>
          </div>
          <p className="desk-hint">
            Posición, tamaño y opacidad (también en el menú de la bandeja).
          </p>
          <div className="desk-block">
            <span className="desk-label">Esquina</span>
            <div className="desk-corner-grid">
              {[
                { id: 'top-left', label: '↖' },
                { id: 'top-right', label: '↗' },
                { id: 'bottom-left', label: '↙' },
                { id: 'bottom-right', label: '↘' },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  className={`desk-corner-btn${deskConfig.corner === id ? ' desk-corner-btn--on' : ''}`}
                  title={id}
                  onClick={() => applyDesk({ corner: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="desk-block">
            <span className="desk-label">Tamaño</span>
            <div className="desk-row">
              {[
                { size: 64, label: '64' },
                { size: 128, label: '128' },
                { size: 192, label: '192' },
              ].map(({ size, label }) => (
                <button
                  key={size}
                  type="button"
                  className={`desk-pill${deskConfig.size === size ? ' desk-pill--on' : ''}`}
                  onClick={() => applyDesk({ size })}
                >
                  {label}px
                </button>
              ))}
            </div>
          </div>
          <div className="desk-block">
            <span className="desk-label">Opacidad</span>
            <div className="desk-row">
              {[
                { opacity: 0.25, label: '25%' },
                { opacity: 0.5, label: '50%' },
                { opacity: 0.75, label: '75%' },
                { opacity: 1, label: '100%' },
              ].map(({ opacity, label }) => (
                <button
                  key={label}
                  type="button"
                  className={`desk-pill${Math.abs((deskConfig.opacity ?? 1) - opacity) < 0.01 ? ' desk-pill--on' : ''}`}
                  onClick={() => applyDesk({ opacity })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>}

      <footer className="app-footer">
        <p className="footer-pet">{activePetName}</p>
        <div className="footer-actions">
          <button
            type="button"
            className={`btn-focus${focusMode ? ' btn-focus--on' : ''}`}
            onClick={() => toggleFocusMode()}
          >
            <IconMoon /> Modo foco
          </button>
          <button
            type="button"
            className="btn-desktop"
            onClick={() => toggleDesktop()}
          >
            {desktopVisible ? 'Quitar del escritorio' : 'Colocar en escritorio →'}
          </button>
        </div>
      </footer>

      <PetDownloader
        open={petModalOpen}
        onClose={() => setPetModalOpen(false)}
        installedPets={installedPets}
        onInstalled={(id) => {
          addInstalledPet(id)
        }}
      />
      <div className="achievement-toast-stack">
        {toasts.slice(-3).map((toast) => (
          <AchievementToast
            key={toast.id}
            item={toast}
            onClose={(id) =>
              setToasts((prev) => prev.filter((entry) => entry.id !== id))
            }
          />
        ))}
      </div>
    </div>
  )
}

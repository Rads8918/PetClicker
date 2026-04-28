import { useCallback, useEffect, useState } from 'react'
import './PetDownloader.css'

const GH_USER =
  import.meta.env.VITE_GITHUB_USER || 'YOUR_GITHUB_USER'

const REMOTE_REGISTRY_URL =
  import.meta.env.VITE_REGISTRY_URL ||
  `https://raw.githubusercontent.com/${GH_USER}/desktop-pets/main/public/registry.json`

function previewSrc(preview) {
  if (!preview) return ''
  if (/^https?:\/\//i.test(preview)) return preview
  const base = import.meta.env.BASE_URL || './'
  const path = preview.replace(/^\//, '')
  return `${base}${path}`
}

export default function PetDownloader({
  open,
  onClose,
  installedPets,
  onInstalled,
}) {
  const [entries, setEntries] = useState([])
  const [loadError, setLoadError] = useState(null)
  const [fetching, setFetching] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [downloadError, setDownloadError] = useState(null)

  const loadRegistry = useCallback(async () => {
    setLoadError(null)
    setFetching(true)
    try {
      const api = window.electronAPI
      if (api?.registryGet) {
        const data = await api.registryGet()
        if (Array.isArray(data) && data.length > 0) {
          setEntries(data)
          return
        }
      }
      const res = await fetch(REMOTE_REGISTRY_URL, { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      if (!Array.isArray(data)) throw new Error('Formato inválido')
      setEntries(data)
    } catch (e) {
      setLoadError(String(e.message || e))
      setEntries([])
    } finally {
      setFetching(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    loadRegistry()
  }, [open, loadRegistry])

  const handleDownload = async (entry) => {
    const api = window.electronAPI
    if (!api?.petDownload) return
    setDownloadError(null)
    setDownloadingId(entry.id)
    try {
      const result = await api.petDownload(entry.downloadUrl, entry.id)
      if (!result?.success) {
        throw new Error(result?.error || 'Error al descomprimir')
      }
      onInstalled(entry.id)
      onClose()
    } catch (e) {
      setDownloadError(String(e.message || e))
    } finally {
      setDownloadingId(null)
    }
  }

  if (!open) return null

  const installedSet = new Set(installedPets)

  return (
    <div
      className="pd-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pd-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="pd-modal">
        <div className="pd-head">
          <h2 id="pd-title" className="pd-title">
            Mascotas disponibles
          </h2>
          <button
            type="button"
            className="pd-close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>
        <div className="pd-body">
          {loadError && <p className="pd-error">{loadError}</p>}
          {downloadError && <p className="pd-error">{downloadError}</p>}

          {downloadingId && (
            <div className="pd-progress-wrap">
              <p className="pd-progress-label">Descargando…</p>
              <progress className="pd-progress-native" aria-busy="true" />
            </div>
          )}

          {fetching && !entries.length && !loadError ? (
            <p className="pd-empty">Cargando catálogo…</p>
          ) : null}

          {!fetching && !entries.length && !loadError ? (
            <p className="pd-empty">No hay entradas en el registro.</p>
          ) : null}

          <div className="pd-list">
            {entries.map((entry) => {
              const installed = installedSet.has(entry.id)
              return (
                <div key={entry.id} className="pd-row">
                  <img
                    className="pd-preview"
                    src={previewSrc(entry.preview)}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.visibility = 'hidden'
                    }}
                  />
                  <div className="pd-meta">
                    <p className="pd-name">{entry.name}</p>
                    <p className="pd-size">{entry.size}</p>
                  </div>
                  <button
                    type="button"
                    className="pd-dl"
                    disabled={
                      installed ||
                      !!downloadingId ||
                      !window.electronAPI?.petDownload
                    }
                    onClick={() => handleDownload(entry)}
                  >
                    {installed ? 'Instalada' : 'Descargar'}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

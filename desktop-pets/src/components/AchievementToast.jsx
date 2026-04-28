import { useEffect } from 'react'

export default function AchievementToast({ item, onClose }) {
  useEffect(() => {
    if (!item) return undefined
    const t = setTimeout(() => onClose(item.id), 4000)
    return () => clearTimeout(t)
  }, [item, onClose])

  if (!item) return null

  return (
    <div className="achievement-toast" role="status" aria-live="polite">
      <p className="achievement-toast-title">🏆 {item.name}</p>
      <p className="achievement-toast-desc">{item.desc}</p>
      <p className="achievement-toast-bonus">+{item.pointsBonus} pts</p>
    </div>
  )
}

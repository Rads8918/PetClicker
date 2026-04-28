import { useEffect, useState } from 'react'

function makeParticle(theme, index, delta) {
  const jitter = Math.round(Math.random() * 48 - 24)
  const drift = Math.round(Math.random() * 40 - 20)
  const key = `${Date.now()}-${index}-${Math.random()}`
  const text =
    theme === 'confetti'
      ? '🎉'
      : theme === 'stars'
        ? '⭐'
        : `+${Math.max(1, Math.round(delta / Math.max(1, index + 1)))}`
  return { id: key, text, jitter, drift }
}

export default function FloatingPoints({ delta, theme }) {
  const [particles, setParticles] = useState([])

  useEffect(() => {
    const amount = Number(delta) || 0
    if (amount <= 0) return
    const count = Math.min(6, Math.max(1, Math.ceil(amount / 3)))
    const batch = Array.from({ length: count }, (_, idx) => makeParticle(theme, idx, amount))
    setParticles((prev) => [...prev, ...batch])
    const timer = setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !batch.some((b) => b.id === p.id)))
    }, 1000)
    return () => clearTimeout(timer)
  }, [delta, theme])

  return (
    <div className="floating-points-layer" aria-hidden>
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="floating-point"
          style={{
            '--fp-x': `${particle.jitter}px`,
            '--fp-drift': `${particle.drift}px`,
          }}
        >
          {particle.text}
        </div>
      ))}
    </div>
  )
}

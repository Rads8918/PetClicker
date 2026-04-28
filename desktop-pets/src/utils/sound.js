let audioContext = null

function getContext() {
  if (audioContext) return audioContext
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  audioContext = new Ctx()
  return audioContext
}

export function playPointSound(intensity = 1) {
  const ctx = getContext()
  if (!ctx) return

  const gain = ctx.createGain()
  const osc = ctx.createOscillator()
  const now = ctx.currentTime
  const safeIntensity = Math.max(1, Math.min(20, Number(intensity) || 1))

  osc.type = 'sine'
  osc.frequency.value = 800 + safeIntensity * 25
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.14, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.11)
}

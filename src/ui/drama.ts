/** Short, non-blocking table effects for TOUCH calls, finished foundations and wins. */

let audio: AudioContext | undefined

/** A low wooden knock: a falling sine "body" plus a brief filtered noise "slap". */
export function thud() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
    const ctx = audio
    const t = ctx.currentTime
    const body = ctx.createOscillator()
    const bodyGain = ctx.createGain()
    body.type = 'sine'
    body.frequency.setValueAtTime(120, t)
    body.frequency.exponentialRampToValueAtTime(42, t + 0.22)
    bodyGain.gain.setValueAtTime(0.0001, t)
    bodyGain.gain.exponentialRampToValueAtTime(0.5, t + 0.008)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    body.connect(bodyGain).connect(ctx.destination)
    body.start(t)
    body.stop(t + 0.32)
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
    const slap = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    const slapGain = ctx.createGain()
    slap.buffer = noise
    band.type = 'lowpass'
    band.frequency.value = 900
    slapGain.gain.value = 0.35
    slap.connect(band).connect(slapGain).connect(ctx.destination)
    slap.start(t)
  } catch {
    /* Audio is optional. */
  }
}

/** Shakes the table and flashes a gold ring, as if someone struck it. */
export function slam(surface: HTMLElement) {
  surface.animate(
    [
      { transform: 'none' },
      { transform: 'translate(-5px,2px) rotate(-.25deg)' },
      { transform: 'translate(4px,-2px) rotate(.2deg)' },
      { transform: 'translate(-3px,1px)' },
      { transform: 'translate(2px,0)' },
      { transform: 'none' },
    ],
    { duration: 360, easing: 'ease-out' },
  )
  const flash = document.createElement('div')
  flash.className = 'touch-flash'
  flash.setAttribute('aria-hidden', 'true')
  flash.textContent = 'TOUCH'
  surface.append(flash)
  flash
    .animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.18 },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.6 },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.96)' },
      ],
      { duration: 1100, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
    .finished.catch(() => undefined)
    .finally(() => flash.remove())
}

/** A gold glow and a light sweep across a foundation that reached its King. */
export function shimmer(slot: HTMLElement) {
  slot.classList.add('foundation-complete')
  slot.animate(
    [
      { boxShadow: '0 0 0 0 #f3d38a00' },
      { boxShadow: '0 0 0 3px #f3d38acc, 0 0 28px 6px #f3d38a88', offset: 0.3 },
      { boxShadow: '0 0 0 1px #f3d38a66, 0 0 10px 2px #f3d38a33' },
    ],
    { duration: 1400, easing: 'ease-out', fill: 'forwards' },
  )
}

/**
 * Celebrates a win: copies of the foundation cards leap off and bounce down the
 * screen, then fade. Returns a cancel function.
 */
export function cascade(surface: HTMLElement, sources: HTMLElement[]) {
  const layer = document.createElement('div')
  layer.className = 'win-cascade'
  layer.setAttribute('aria-hidden', 'true')
  document.body.append(layer)
  const floor = innerHeight
  const timers: number[] = []
  let launched = 0
  sources.forEach((source, pile) => {
    for (let copy = 0; copy < 5; copy++) {
      const delay = (copy * sources.length + pile) * 110
      timers.push(
        window.setTimeout(() => {
          const box = source.getBoundingClientRect()
          const card = source.cloneNode(true) as HTMLElement
          card.removeAttribute('data-visual')
          card.className = 'cascade-card'
          Object.assign(card.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' })
          layer.append(card)
          // Simple ballistic path with damped bounces, sampled into keyframes.
          let x = 0, y = 0
          let vx = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 5)
          let vy = -(6 + Math.random() * 6)
          const frames: Keyframe[] = []
          for (let f = 0; f < 150; f++) {
            vy += 0.55
            x += vx
            y += vy
            if (box.top + y + box.height > floor) {
              y = floor - box.top - box.height
              vy *= -0.72
            }
            frames.push({ transform: `translate(${x}px,${y}px) rotate(${x * 0.15}deg)`, opacity: f > 120 ? (150 - f) / 30 : 1 })
          }
          card.animate(frames, { duration: 2600, easing: 'linear', fill: 'forwards' }).finished
            .catch(() => undefined)
            .finally(() => card.remove())
          launched++
        }, delay),
      )
    }
  })
  const end = window.setTimeout(() => layer.remove(), sources.length * 5 * 110 + 2800)
  return () => {
    timers.forEach(clearTimeout)
    clearTimeout(end)
    layer.remove()
    void launched
  }
}

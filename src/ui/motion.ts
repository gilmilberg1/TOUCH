/** Reduced motion: the device's setting, or the game's own "Reduce motion" preference (a class on the root). */
export const reducedMotion = () =>
  (typeof document !== 'undefined' && !!document.documentElement?.classList?.contains('reduce-motion')) ||
  (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)

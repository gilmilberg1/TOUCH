import type { Page } from '@playwright/test'
/** Gives a test player their chosen name before the page opens (every player passes the name step once). */
export async function named(page: Page, name: string) {
  const tag = String(1000 + Array.from(name).reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 9000)
  await page.addInitScript(([n, t]) => { localStorage.setItem('touch-profile', JSON.stringify({ name: n, tag: t })) }, [name, tag])
}

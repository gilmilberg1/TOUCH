// The Cloudflare Worker that serves the site. Static files are served by the assets layer before this code runs;
// anything else falls through to the assets as before. On a schedule it also calls the game server on Render, whose
// free plan sleeps after 15 idle minutes, so the first player of the day does not wait a minute for it to wake.
// The schedule (wrangler.jsonc) covers the active hours only: Render's 750 free hours a month are shared by both
// game servers, and running one around the clock would use almost all of them.
const SERVER = 'https://touch-game-eu.onrender.com/api/config'

export default {
  fetch(request, env) {
    return env.ASSETS.fetch(request)
  },
  async scheduled(_controller, _env, context) {
    context.waitUntil(fetch(SERVER, { headers: { 'User-Agent': 'touch-keepalive' } }).then(r => r.body?.cancel()).catch(() => {}))
  },
}

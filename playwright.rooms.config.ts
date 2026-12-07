import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'./room-e2e',
  use:{baseURL:'http://127.0.0.1:4185/TOUCH/',launchOptions:{executablePath:process.env.TOUCH_CHROMIUM}},
  webServer:[
    {command:'npm run rooms:start',env:{PORT:'4185',TOUCH_DB:':memory:'},url:'http://127.0.0.1:4185/TOUCH/'},
    // Every table on this server is dealt one move from the host's win, to reach the end of a round.
    {command:'npm run rooms:start',env:{PORT:'4186',TOUCH_DB:':memory:',TOUCH_DEAL:'room-e2e/near-win.json',TOUCH_ADMIN_KEY:'e2e-owner-key'},url:'http://127.0.0.1:4186/TOUCH/'},
  ],
})

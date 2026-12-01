import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'./room-e2e',
  use:{baseURL:'http://127.0.0.1:4185/TOUCH/',launchOptions:{executablePath:process.env.TOUCH_CHROMIUM}},
  webServer:{command:'npm run rooms:start',env:{PORT:'4185',TOUCH_DB:':memory:'},url:'http://127.0.0.1:4185/TOUCH/'},
})

import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'./room-e2e',
  // The one-time welcome screen (shown where the server offers Google sign-in) is answered already; welcome.spec opens it.
  use:{baseURL:'http://127.0.0.1:4185/TOUCH/',storageState:{cookies:[],origins:[4185,4186,4187].map(port=>({origin:'http://127.0.0.1:'+port,localStorage:[{name:'touch-welcome-seen',value:'1'},{name:'touch-profile',value:JSON.stringify({name:'Tester',tag:'1000'})}]}))},launchOptions:{executablePath:process.env.TOUCH_CHROMIUM}},
  webServer:[
    {command:'npm run rooms:start',env:{PORT:'4185',TOUCH_DB:':memory:',GOOGLE_CLIENT_ID:'e2e.apps.googleusercontent.com',ACCOUNT_SECRET:'e2e-account-secret-at-least-32-characters'},url:'http://127.0.0.1:4185/TOUCH/'},
    // Every table on this server is dealt one move from the host's win, to reach the end of a round.
    {command:'npm run rooms:start',env:{PORT:'4186',TOUCH_DB:':memory:',TOUCH_DEAL:'room-e2e/near-win.json',TOUCH_ADMIN_KEY:'e2e-owner-key'},url:'http://127.0.0.1:4186/TOUCH/'},
    // The owner's admin: lobby announcements, maintenance and feature switches change this whole server, so it has its own.
    {command:'npm run rooms:start',env:{PORT:'4187',TOUCH_DB:':memory:',TOUCH_ADMIN_KEY:'e2e-admin-key'},url:'http://127.0.0.1:4187/TOUCH/'},
  ],
})

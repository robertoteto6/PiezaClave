import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/browser.mjs',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {browserName:'chromium', reducedMotion:'reduce', trace:'retain-on-failure'},
  projects: [
    {name:'escritorio', use:{viewport:{width:1440,height:900}}},
    {name:'movil', use:{viewport:{width:375,height:812}, isMobile:true, hasTouch:true}},
    {name:'movil-estrecho', use:{viewport:{width:320,height:680}, isMobile:true, hasTouch:true}}
  ]
});

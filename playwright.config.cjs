const {defineConfig} = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 180000,
  expect: {timeout: 18000},
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: {width:390, height:844},
    hasTouch:true,
    serviceWorkers:'block',
    screenshot:'only-on-failure',
  },
  projects: [
    {name:'chromium', use:{browserName:'chromium', launchOptions:{args:['--enable-unsafe-swiftshader']}}},
    {name:'webkit', use:{browserName:'webkit'}},
    {name:'firefox', use:{browserName:'firefox'}},
  ],
  webServer: {command:'npm start', url:'http://127.0.0.1:4173', reuseExistingServer:false},
});

import { defineConfig, devices } from '@playwright/test'

// El navegador es el Chrome del sistema (no se descargan los de Playwright).
// Se puede cambiar con CHROME_PATH.
const CHROME_PATH = process.env.CHROME_PATH ?? '/bin/google-chrome'

export default defineConfig({
  testDir: 'e2e',
  // Los tests comparten la base de datos sembrada: se ejecutan en serie.
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4200',
    launchOptions: { executablePath: CHROME_PATH },
    video: 'retain-on-failure',
    trace: 'off',
  },
  projects: [
    {
      name: 'chrome',
      use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: CHROME_PATH } },
    },
  ],
  webServer: [
    {
      // API en el puerto 3000 (desde la raíz del monorepo)
      command: 'npm run dev:api',
      cwd: '../..',
      url: 'http://localhost:3000/health',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      // web-admin en el puerto 4200, con el proxy /api -> 3000
      command: 'npm run start',
      cwd: '.',
      url: 'http://localhost:4200',
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
})

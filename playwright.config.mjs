import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    viewport: { width: 1440, height: 1000 },
    launchOptions: process.env.EVORA_CHROMIUM_PATH ? { executablePath: process.env.EVORA_CHROMIUM_PATH } : {},
    screenshot: 'only-on-failure',
  },
  webServer: [
    { command: 'java -jar backend/target/evora-api-0.1.0.jar', url: 'http://127.0.0.1:8080/actuator/health', reuseExistingServer: !process.env.CI, timeout: 60000 },
    { command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort', url: 'http://127.0.0.1:5173', reuseExistingServer: !process.env.CI },
  ],
})

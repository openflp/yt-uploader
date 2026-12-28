import { defineConfig } from '@playwright/test'

// Electron-приложение: браузеры Playwright не нужны. Перед запуском нужна сборка (npm run test:e2e делает её сам).
export default defineConfig({ testDir: 'tests/e2e', workers: 1, timeout: 60_000, reporter: 'list' })

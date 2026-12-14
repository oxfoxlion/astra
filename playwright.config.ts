import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { chromium } from 'playwright'

const shell = homedir() + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell'
const executablePath = process.env.CHROMIUM_PATH ||
  (!existsSync(chromium.executablePath()) && existsSync(shell) ? shell : undefined)

export default defineConfig({
  testMatch: 'tests/*.spec.ts', workers: 1,
  use: { baseURL: 'http://127.0.0.1:4173', launchOptions: { executablePath } },
  webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
})

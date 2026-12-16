import { defineConfig, devices } from '@playwright/test'

// QA suite (plan Agentic_AI_Docs/QA/qa-test-plan.md). Needs the local stack running (state.md "How to run").
// Specs are *.e2e.ts so the web Jest run (REG-04) does not pick them up.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: process.env.PW_OUT ?? 'C:/Users/Enamul/AppData/Local/Temp/claude/s/897915181376/scratchpad/pw-out',
  timeout: 180_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 2,
  reporter: [['list'], ['json', { outputFile: (process.env.PW_OUT ?? 'C:/Users/Enamul/AppData/Local/Temp/claude/s/897915181376/scratchpad/pw-out') + '-results.json' }]],
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] }, grep: /@mobile/ },
  ],
})

// @ts-check
import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
    testDir: './playwright/tests',
    timeout: 30_000,
    // single Express server + shared login rate limiter — parallel workers race each other
    workers: 1,
    retries: process.env.CI ? 2 : 0,
    reporter: process.env.CI
        ? [
            ['list'],
            ['github'],
            ['@estruyf/github-actions-reporter', { title: 'Playwright Results', useDetails: true }],
            ['html', { open: 'never' }],
          ]
        : [['list'], ['html', { open: 'on-failure' }]],
    use: {
        baseURL: BASE_URL,
        headless: true,
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: {
        command: 'node server.js',
        port: 3000,
        reuseExistingServer: true,
        env: {
            NODE_ENV: 'test',
            JWT_SECRET: process.env.JWT_SECRET ?? 'test-secret-for-playwright',
            DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/sleepycatviewer',
        },
    },
});

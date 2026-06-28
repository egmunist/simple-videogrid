import { test as base, expect } from '@playwright/test';
import { dbFixture }                from './db.js';
import { testUserFixture }          from './test-user.js';
import { authenticatedPageFixture } from './authenticated-page.js';

export const test = base.extend({
    ...dbFixture,
    ...testUserFixture,
    ...authenticatedPageFixture,
});

export { expect };

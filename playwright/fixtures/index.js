import { test as base, expect } from '@playwright/test';
import { dbFixture }                     from './db.js';
import { testUserFixture }               from './test-user.js';
import { testAdminFixture }              from './test-admin.js';
import { authenticatedPageFixture }      from './authenticated-page.js';
import { authenticatedAdminPageFixture } from './authenticated-admin-page.js';

export const test = base.extend({
    ...dbFixture,
    ...testUserFixture,
    ...testAdminFixture,
    ...authenticatedPageFixture,
    ...authenticatedAdminPageFixture,
});

export { expect };

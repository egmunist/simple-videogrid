import { test as base, expect } from '@playwright/test';
import { dbFixture }                     from './db.js';
import { testUserFixture }               from './test-user.js';
import { testAdminFixture }              from './test-admin.js';
import { authenticatedPageFixture }      from './authenticated-page.js';
import { authenticatedAdminPageFixture } from './authenticated-admin-page.js';
import { fastAuthenticatedPageFixture }      from './fast-authenticated-page.js';
import { fastAuthenticatedAdminPageFixture } from './fast-authenticated-admin-page.js';

export const test = base.extend({
    ...dbFixture,
    ...testUserFixture,
    ...testAdminFixture,
    ...authenticatedPageFixture,
    ...authenticatedAdminPageFixture,
    ...fastAuthenticatedPageFixture,
    ...fastAuthenticatedAdminPageFixture,
});

export { expect };

import { test, expect } from '../fixtures/index.js';
import { GridPage } from '../pages/GridPage.js';

test.describe('Column selector', () => {
    test('defaults to 2 columns highlighted on load', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await grid.goto();
        await grid.expectOnlyColumnActive(2);
    });

    test('highlights column 1 when clicked', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await grid.goto();
        await grid.selectColumns(1);
        await grid.expectOnlyColumnActive(1);
    });

    test('highlights column 3 when clicked', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await grid.goto();
        await grid.selectColumns(3);
        await grid.expectOnlyColumnActive(3);
    });

    test('highlights column 4 when clicked', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await grid.goto();
        await grid.selectColumns(4);
        await grid.expectOnlyColumnActive(4);
    });

    test('switches active highlight when changing columns', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await grid.goto();
        await grid.selectColumns(3);
        await grid.expectOnlyColumnActive(3);
        await grid.selectColumns(1);
        await grid.expectOnlyColumnActive(1);
        await grid.selectColumns(4);
        await grid.expectOnlyColumnActive(4);
    });

    test('all four column buttons are present', async ({ authenticatedPage }) => {
        const grid = new GridPage(authenticatedPage);
        await grid.goto();
        await expect(grid.columnButtons).toHaveCount(4);
    });
});

import { test, expect } from '@playwright/test';
import { GridPage } from '../pages/GridPage.js';

test.describe('Column selector', () => {
    let grid;

    test.beforeEach(async ({ page }) => {
        grid = new GridPage(page);
        await grid.goto();
    });

    test('defaults to 2 columns highlighted on load', async () => {
        await grid.expectOnlyColumnActive(2);
    });

    test('highlights column 1 when clicked', async () => {
        await grid.selectColumns(1);
        await grid.expectOnlyColumnActive(1);
    });

    test('highlights column 3 when clicked', async () => {
        await grid.selectColumns(3);
        await grid.expectOnlyColumnActive(3);
    });

    test('highlights column 4 when clicked', async () => {
        await grid.selectColumns(4);
        await grid.expectOnlyColumnActive(4);
    });

    test('switches active highlight when changing columns', async () => {
        await grid.selectColumns(3);
        await grid.expectOnlyColumnActive(3);

        await grid.selectColumns(1);
        await grid.expectOnlyColumnActive(1);

        await grid.selectColumns(4);
        await grid.expectOnlyColumnActive(4);
    });

    test('all four column buttons are present', async () => {
        await expect(grid.columnButtons).toHaveCount(4);
    });
});

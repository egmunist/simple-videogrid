import { expect } from '@playwright/test';

export class GridPage {
    constructor(page) {
        this.page = page;

        // Column selector
        this.columnButtons    = page.locator('.btn-column-selector');
        this.columnButton = (cols) => page.locator(`.btn-column-selector[data-cols="${cols}"]`);

        // Grid size controls
        this.gridSizeDecBtn   = page.locator('button[aria-label="Decrease grid size"], .btn-grid-size-dec');
        this.gridSizeIncBtn   = page.locator('button[aria-label="Increase grid size"], .btn-grid-size-inc');
        this.gridSizeDisplay  = page.locator('#grid-size-display, .grid-size-display');

        // Toolbar actions
        this.reorderBtn       = page.locator('#btn-reorder, button:has-text("Reorder")');
        this.pauseAllBtn      = page.locator('#btn-pause-all, button:has-text("Pause All")');
        this.clearAllBtn      = page.locator('#btn-clear-all, button:has-text("Clear All")');
        this.shareWallBtn     = page.locator('#btn-share, button:has-text("Share Wall")');

        // Grid slots
        this.videoSlots       = page.locator('.video-slot');
        this.emptySlots       = page.locator('.video-slot .empty-slot, .slot-empty');
        this.addSlotBtn       = page.locator('.slot-add, .add-slot-btn, text=Add New Slot');
    }

    async goto() {
        await this.page.goto('/');
        // if redirected to login, authenticate first
        if (this.page.url().includes('login')) {
            await this.page.locator('#email').fill(process.env.TEST_USER_EMAIL ?? 'test@sleepycat.dev');
            await this.page.locator('#password').fill(process.env.TEST_USER_PASSWORD ?? 'testpassword123');
            await this.page.locator('#btn-login').click();
            await this.page.waitForURL(url => !url.href.includes('login'));
        }
    }

    async selectColumns(cols) {
        await this.columnButton(cols).click();
    }

    async expectColumnActive(cols) {
        await expect(this.columnButton(cols)).toHaveClass(/active/);
    }

    async expectColumnInactive(cols) {
        await expect(this.columnButton(cols)).not.toHaveClass(/active/);
    }

    async expectOnlyColumnActive(cols) {
        await this.expectColumnActive(cols);
        for (const other of [1, 2, 3, 4].filter(n => n !== cols)) {
            await this.expectColumnInactive(other);
        }
    }
}

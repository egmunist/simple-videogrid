import { expect } from '@playwright/test';

export class GridPage {
    constructor(page) {
        this.page = page;

        // Column selector
        this.columnButtons   = page.locator('.btn-column-selector');
        this.columnButton    = (cols) => page.getByTestId(`col-${cols}`);

        // Grid size controls
        this.gridSizeDecBtn  = page.getByTestId('btn-preset-minus');
        this.gridSizeIncBtn  = page.getByTestId('btn-preset-plus');
        this.gridSizeInput   = page.getByTestId('preset-input');

        // Toolbar actions
        this.reorderBtn      = page.getByTestId('btn-edit-mode');
        this.pauseAllBtn     = page.getByTestId('btn-pause-all');
        this.clearAllBtn     = page.getByTestId('btn-clear');
        this.shareWallBtn    = page.getByTestId('btn-share');
        this.adminPanelBtn   = page.getByTestId('btn-admin-panel');
        this.logoutBtn       = page.getByTestId('btn-logout');

        // Grid slots
        this.videoSlots      = page.getByTestId('video-slot');
        this.addSlotCard     = page.getByTestId('add-slot-card');
    }

    async goto() {
        await this.page.goto('/');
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

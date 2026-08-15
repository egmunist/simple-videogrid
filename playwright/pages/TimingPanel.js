import { expect } from '@playwright/test';

const STORAGE_KEY = 'catvtv_timing_url';

export class TimingPanel {
    constructor(page) {
        this.page = page;

        this.panel       = page.locator('#timing-panel');
        this.urlInput    = page.locator('#timing-url-input');
        this.loadBtn     = page.locator('#timing-url-load');
        this.externalBtn = page.locator('#timing-url-external');
        this.iframe      = page.locator('#timing-iframe');
        this.toast       = page.locator('.toast');
    }

    async load(url) {
        await this.urlInput.fill(url);
        await this.loadBtn.click();
    }

    async getIframeSrc() {
        return this.iframe.getAttribute('src');
    }

    async getStoredUrl() {
        return this.page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
    }

    async setStoredUrl(value) {
        await this.page.evaluate(
            ([key, val]) => localStorage.setItem(key, val),
            [STORAGE_KEY, value]
        );
    }

    async expectToastVisible(text) {
        await expect(this.toast).toHaveClass(/show/);
        if (text) await expect(this.toast).toContainText(text);
    }
}

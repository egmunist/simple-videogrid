import { expect } from '@playwright/test';

const STORAGE_KEY = 'catvtv_timing_url';

export class TimingPanel {
    constructor(page) {
        this.page = page;

        this.panel       = page.getByTestId('timing-panel');
        this.urlInput    = page.getByTestId('timing-url-input');
        this.loadBtn     = page.getByTestId('timing-url-load');
        this.externalBtn = page.getByTestId('timing-url-external');
        this.iframe      = page.getByTestId('timing-iframe');
        this.toast       = page.locator('.toast');
    }

    async load(url) {
        await this.urlInput.fill(url);
        await this.loadBtn.click();
    }

    async getIframeSrc() {
        return this.iframe.getAttribute('src');
    }

    // The app scopes this key to the logged-in user (catvtv_timing_url:<email>)
    // so it must match on the actual session's identity, not a fixed key.
    async _storageKey() {
        return this.page.evaluate(async (base) => {
            const res = await fetch('/api/me');
            const me = res.ok ? await res.json() : null;
            return me?.email ? `${base}:${me.email}` : base;
        }, STORAGE_KEY);
    }

    async getStoredUrl() {
        const key = await this._storageKey();
        return this.page.evaluate((k) => localStorage.getItem(k), key);
    }

    async setStoredUrl(value) {
        const key = await this._storageKey();
        await this.page.evaluate(
            ([k, val]) => localStorage.setItem(k, val),
            [key, value]
        );
    }

    async expectToastVisible(text) {
        await expect(this.toast).toHaveClass(/show/);
        if (text) await expect(this.toast).toContainText(text);
    }
}

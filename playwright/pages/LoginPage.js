import { expect } from '@playwright/test';

export class LoginPage {
    constructor(page) {
        this.page = page;

        this.emailInput    = page.locator('#email');
        this.passwordInput = page.locator('#password');
        this.submitBtn     = page.locator('#btn-login');
        this.errorMsg      = page.locator('#error-msg');
    }

    async goto() {
        await this.page.goto('/login.html');
    }

    async login(email, password) {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.submitBtn.click();
    }

    async expectError(text) {
        await expect(this.errorMsg).toBeVisible();
        await expect(this.errorMsg).toContainText(text);
    }

    async expectRedirectedToGrid() {
        await this.page.waitForURL(url => !url.href.includes('login'), { timeout: 10_000 });
    }
}

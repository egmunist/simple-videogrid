import { expect } from '@playwright/test';

export class RegisterModal {
    constructor(page) {
        this.page = page;

        this.registerLink    = page.getByTestId('register-link');
        this.openLink        = page.getByTestId('open-register');
        this.overlay         = page.getByTestId('register-modal');
        this.emailInput      = page.getByTestId('reg-email');
        this.passwordInput   = page.getByTestId('reg-password');
        this.confirmInput    = page.getByTestId('reg-password-confirm');
        this.submitBtn       = page.getByTestId('btn-register');
        this.errorMsg        = page.getByTestId('register-error-msg');
    }

    async open() {
        await this.openLink.click();
        await expect(this.overlay).toHaveClass(/active/);
    }

    async register(email, password, confirmPassword = password) {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.confirmInput.fill(confirmPassword);
        await this.submitBtn.click();
    }

    async expectError(text) {
        await expect(this.errorMsg).toBeVisible();
        await expect(this.errorMsg).toContainText(text);
    }

    async expectVisible() {
        await expect(this.registerLink).toBeVisible();
    }

    async expectHidden() {
        await expect(this.registerLink).toBeHidden();
    }
}

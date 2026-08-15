import { expect } from '@playwright/test';

export class AdminPanel {
    constructor(page) {
        this.page = page;

        this.toggleRegisterBtn = page.getByTestId('btn-toggle-register');
        this.registerLabel     = page.getByTestId('register-toggle-label');

        this.createUserBtn     = page.getByTestId('btn-create-user');
        this.createUserModal   = page.getByTestId('create-user-modal');
        this.createUserEmail   = page.getByTestId('create-user-email');
        this.createUserPassword = page.getByTestId('create-user-password');
        this.createUserRole    = page.getByTestId('create-user-role');
        this.createUserSubmit  = page.getByTestId('create-user-submit');

        this.usersTableBody    = page.getByTestId('users-table-body');

        this.confirmOkBtn      = page.getByTestId('btn-confirm-ok');

        this.passwordModal     = page.getByTestId('password-modal');
        this.passwordNew       = page.getByTestId('password-new');
        this.passwordSubmit    = page.getByTestId('password-submit');

        this.toast              = page.getByTestId('toast-notification');
    }

    async goto() {
        await this.page.goto('/admin.html');
    }

    async toggleRegistration() {
        await this.toggleRegisterBtn.click();
    }

    async createUser(email, password, role = 'user') {
        await this.createUserBtn.click();
        await expect(this.createUserModal).toHaveClass(/active/);
        await this.createUserEmail.fill(email);
        await this.createUserPassword.fill(password);
        await this.createUserRole.selectOption(role);
        await this.createUserSubmit.click();
    }

    row(email) {
        return this.usersTableBody.locator('tr', { hasText: email });
    }

    async disableUser(email) {
        await this.row(email).locator('.btn-toggle-disable').click();
    }

    async deleteUser(email) {
        await this.row(email).locator('.btn-delete-user').click();
        await this.confirmOkBtn.click();
    }

    async changePassword(email, newPassword) {
        await this.row(email).locator('.btn-password').click();
        await expect(this.passwordModal).toHaveClass(/active/);
        await this.passwordNew.fill(newPassword);
        await this.passwordSubmit.click();
    }

    async expectToastVisible(text) {
        await expect(this.toast).toHaveClass(/show/);
        if (text) await expect(this.toast).toContainText(text);
    }
}

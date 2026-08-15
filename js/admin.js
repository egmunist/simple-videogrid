import { showToast } from './share.js';
import { showConfirm } from './confirm-modal.js';

const toastEl        = document.getElementById('toast-notification');
const usersTableBody  = document.getElementById('users-table-body');
const btnCreateUser   = document.getElementById('btn-create-user');
const btnToggleReg    = document.getElementById('btn-toggle-register');
const regToggleLabel  = document.getElementById('register-toggle-label');

const createUserModal    = document.getElementById('create-user-modal');
const createUserForm     = document.getElementById('create-user-form');
const createUserEmail    = document.getElementById('create-user-email');
const createUserPassword = document.getElementById('create-user-password');
const createUserRole     = document.getElementById('create-user-role');

const passwordModal    = document.getElementById('password-modal');
const passwordForm     = document.getElementById('password-form');
const passwordTargetId = document.getElementById('password-target-id');
const passwordTargetEmail = document.getElementById('password-target-email');
const passwordNew      = document.getElementById('password-new');

let registerEnabled = false;

function toast(msg) { showToast(toastEl, msg); }

async function api(url, options = {}) {
    const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed.');
    return data;
}

// ─── Users table ──────────────────────────────────────────────────────────
function renderUsers(users) {
    usersTableBody.innerHTML = '';
    for (const user of users) {
        const tr = document.createElement('tr');
        const isSelf = user.email === selfEmail;

        tr.innerHTML = `
            <td>${escapeHtml(user.email)}</td>
            <td><span class="role-badge role-${user.role}">${user.role}</span></td>
            <td><span class="status-badge ${user.disabled ? 'status-disabled' : 'status-active'}">${user.disabled ? 'Disabled' : 'Active'}</span></td>
            <td>${new Date(user.created_at).toLocaleDateString()}</td>
            <td class="row-actions">
                <button class="btn btn-icon btn-password" title="Change password" data-id="${user.id}" data-email="${escapeHtml(user.email)}">
                    <i data-lucide="key-round" aria-hidden="true"></i>
                </button>
                <button class="btn btn-icon btn-toggle-disable" title="${user.disabled ? 'Enable' : 'Disable'} user" data-id="${user.id}" data-disabled="${user.disabled}" ${isSelf ? 'disabled' : ''}>
                    <i data-lucide="${user.disabled ? 'check-circle' : 'ban'}" aria-hidden="true"></i>
                </button>
                <button class="btn btn-icon btn-delete-user" title="Delete user" data-id="${user.id}" data-email="${escapeHtml(user.email)}" ${isSelf ? 'disabled' : ''}>
                    <i data-lucide="trash-2" aria-hidden="true"></i>
                </button>
            </td>
        `;
        usersTableBody.appendChild(tr);
    }
    lucide.createIcons({ nodes: [usersTableBody] });
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

async function loadUsers() {
    const { users } = await api('/api/admin/users');
    renderUsers(users);
}

usersTableBody.addEventListener('click', async (e) => {
    const passwordBtn = e.target.closest('.btn-password');
    const toggleBtn   = e.target.closest('.btn-toggle-disable');
    const deleteBtn   = e.target.closest('.btn-delete-user');

    if (passwordBtn) {
        passwordTargetId.value = passwordBtn.dataset.id;
        passwordTargetEmail.textContent = passwordBtn.dataset.email;
        passwordNew.value = '';
        passwordModal.classList.add('active');
        setTimeout(() => passwordNew.focus(), 50);
        return;
    }

    if (toggleBtn) {
        const id = toggleBtn.dataset.id;
        const nextDisabled = toggleBtn.dataset.disabled !== 'true';
        try {
            await api(`/api/admin/users/${id}/disable`, {
                method: 'PUT',
                body: JSON.stringify({ disabled: nextDisabled }),
            });
            toast(nextDisabled ? 'User disabled.' : 'User enabled.');
            loadUsers();
        } catch (err) {
            toast(err.message);
        }
        return;
    }

    if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        const email = deleteBtn.dataset.email;
        showConfirm(async () => {
            try {
                await api(`/api/admin/users/${id}`, { method: 'DELETE' });
                toast('User deleted.');
                loadUsers();
            } catch (err) {
                toast(err.message);
            }
        }, {
            title: `Delete ${email}?`,
            message: 'This will permanently remove the user and their saved grid. This cannot be undone.',
            confirmLabel: 'Delete',
        });
    }
});

// ─── Create user modal ──────────────────────────────────────────────────
btnCreateUser.addEventListener('click', () => {
    createUserEmail.value = '';
    createUserPassword.value = '';
    createUserRole.value = 'user';
    createUserModal.classList.add('active');
    setTimeout(() => createUserEmail.focus(), 50);
});

document.getElementById('create-user-close').addEventListener('click', () => createUserModal.classList.remove('active'));
document.getElementById('create-user-cancel').addEventListener('click', () => createUserModal.classList.remove('active'));
createUserModal.addEventListener('click', (e) => { if (e.target === createUserModal) createUserModal.classList.remove('active'); });

createUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        await api('/api/admin/users', {
            method: 'POST',
            body: JSON.stringify({
                email: createUserEmail.value.trim(),
                password: createUserPassword.value,
                role: createUserRole.value,
            }),
        });
        toast('User created.');
        createUserModal.classList.remove('active');
        loadUsers();
    } catch (err) {
        toast(err.message);
    }
});

// ─── Change password modal ──────────────────────────────────────────────
document.getElementById('password-close').addEventListener('click', () => passwordModal.classList.remove('active'));
document.getElementById('password-cancel').addEventListener('click', () => passwordModal.classList.remove('active'));
passwordModal.addEventListener('click', (e) => { if (e.target === passwordModal) passwordModal.classList.remove('active'); });

passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        await api(`/api/admin/users/${passwordTargetId.value}/password`, {
            method: 'PUT',
            body: JSON.stringify({ password: passwordNew.value }),
        });
        toast('Password updated.');
        passwordModal.classList.remove('active');
    } catch (err) {
        toast(err.message);
    }
});

// ─── Registration toggle ─────────────────────────────────────────────────
// lucide.createIcons() replaces <i data-lucide> elements with <svg> document-wide
// (its "nodes" option isn't scoped in this version), so a concurrent render
// elsewhere may have already swapped this button's icon by the time we get here.
function renderRegisterToggle() {
    regToggleLabel.textContent = registerEnabled ? ' Enabled' : ' Disabled';
    btnToggleReg.querySelector('i, svg').outerHTML =
        `<i data-lucide="${registerEnabled ? 'toggle-right' : 'toggle-left'}" aria-hidden="true"></i>`;
    lucide.createIcons({ nodes: [btnToggleReg] });
}

async function loadSettings() {
    const data = await api('/api/admin/settings');
    registerEnabled = data.registerEnabled;
    renderRegisterToggle();
}

btnToggleReg.addEventListener('click', async () => {
    try {
        await api('/api/admin/settings', {
            method: 'PUT',
            body: JSON.stringify({ registerEnabled: !registerEnabled }),
        });
        registerEnabled = !registerEnabled;
        renderRegisterToggle();
        toast(registerEnabled ? 'Registration enabled.' : 'Registration disabled.');
    } catch (err) {
        toast(err.message);
    }
});

// ─── Logout ───────────────────────────────────────────────────────────────
document.getElementById('btn-logout').addEventListener('click', () => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/api/logout';
    document.body.appendChild(form);
    form.submit();
});

// ─── Init ───────────────────────────────────────────────────────────────
let selfEmail = null;

(async () => {
    try {
        const me = await api('/api/me');
        selfEmail = me.email;
        await Promise.all([loadUsers(), loadSettings()]);
    } catch (err) {
        toast(err.message);
    }
})();

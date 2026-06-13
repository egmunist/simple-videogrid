const overlay    = document.getElementById('confirm-modal');
const btnOk      = document.getElementById('btn-confirm-ok');
const btnCancel  = document.getElementById('btn-confirm-cancel');
const titleText  = document.getElementById('confirm-title-text');
const messageEl  = document.getElementById('confirm-message');

let pendingCallback = null;

function close() {
    overlay.classList.remove('active');
    pendingCallback = null;
}

export function showConfirm(onConfirm, {
    title        = 'Clear all videos?',
    message      = 'All videos will be removed from the grid. This cannot be undone.',
    confirmLabel = 'Clear All',
} = {}) {
    titleText.textContent  = title;
    messageEl.textContent  = message;
    btnOk.textContent      = confirmLabel;
    pendingCallback        = onConfirm;
    overlay.classList.add('active');
    btnOk.focus();
}

btnOk.addEventListener('click', () => {
    const cb = pendingCallback;
    close();
    cb?.();
});

btnCancel.addEventListener('click', close);

overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('active')) close();
});

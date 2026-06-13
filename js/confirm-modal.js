const overlay   = document.getElementById('confirm-modal');
const btnOk     = document.getElementById('btn-confirm-ok');
const btnCancel = document.getElementById('btn-confirm-cancel');

let pendingCallback = null;

function close() {
    overlay.classList.remove('active');
    pendingCallback = null;
}

export function showConfirm(onConfirm) {
    pendingCallback = onConfirm;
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

export function showToast(toastEl, message) {
    toastEl.querySelector('.toast-msg').textContent = message;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 3000);
}

export function generateShareLink(toastEl) {
    const shareUrl = window.location.href;
    navigator.clipboard.writeText(shareUrl)
        .then(() => showToast(toastEl, 'Copied shareable grid link to clipboard!'))
        .catch(() => prompt('Copy this URL to share your wall:', shareUrl));
}

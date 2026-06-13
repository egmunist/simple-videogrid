export function initTimingPanel() {
    const panel  = document.getElementById('timing-panel');
    const header = document.getElementById('timing-header');
    if (panel && header) {
        header.addEventListener('click', () => panel.classList.toggle('minimized'));
    }
}

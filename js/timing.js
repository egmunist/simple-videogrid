const DEFAULT_URL = 'https://livetiming.fiawec.com/session/';
const STORAGE_KEY = 'catvtv_timing_url';

export function initTimingPanel() {
    const panel       = document.getElementById('timing-panel');
    const header      = document.getElementById('timing-header');
    const iframe      = document.getElementById('timing-iframe');
    const urlInput    = document.getElementById('timing-url-input');
    const pasteBtn    = document.getElementById('timing-url-paste');
    const loadBtn     = document.getElementById('timing-url-load');
    const urlWrapper  = document.getElementById('timing-url-wrapper');

    if (!panel || !header) return;

    // Restore saved URL
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && iframe) {
        iframe.src = saved;
        urlInput.value = saved;
    }

    function loadUrl() {
        const url = urlInput.value.trim();
        if (!url || !iframe) return;
        iframe.src = url;
        localStorage.setItem(STORAGE_KEY, url);
    }

    // Paste button
    pasteBtn?.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
            const text = await navigator.clipboard.readText();
            if (text) { urlInput.value = text; loadUrl(); }
        } catch {
            urlInput.focus();
            urlInput.select();
        }
    });

    // Load button
    loadBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        loadUrl();
    });

    // Enter key in input
    urlInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.stopPropagation(); loadUrl(); }
    });

    // Stop input clicks from toggling the panel
    urlWrapper?.addEventListener('click', (e) => e.stopPropagation());

    // Toggle minimize on header click (but not on the input area)
    header.addEventListener('click', (e) => {
        if (e.target.closest('#timing-url-wrapper')) return;
        panel.classList.toggle('minimized');
    });
}

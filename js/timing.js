const DEFAULT_URL = 'https://livetiming.fiawec.com/session/';
const STORAGE_KEY = 'catvtv_timing_url';

export function initTimingPanel() {
    const panel      = document.getElementById('timing-panel');
    const header     = document.getElementById('timing-header');
    const iframe     = document.getElementById('timing-iframe');
    const urlInput   = document.getElementById('timing-url-input');
    const pasteBtn   = document.getElementById('timing-url-paste');
    const loadBtn    = document.getElementById('timing-url-load');
    const backBtn    = document.getElementById('timing-url-back');
    const urlWrapper = document.getElementById('timing-url-wrapper');

    if (!panel || !header) return;

    const history = [];

    // Restore saved URL
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && iframe) {
        iframe.src = saved;
        urlInput.value = saved;
    }

    function updateBackBtn() {
        if (backBtn) backBtn.disabled = history.length === 0;
    }

    function loadUrl(url) {
        const target = (url ?? urlInput.value).trim();
        if (!target || !iframe) return;
        // Push current URL to history before navigating
        if (iframe.src && iframe.src !== 'about:blank' && iframe.src !== target) {
            history.push(iframe.src);
            updateBackBtn();
        }
        iframe.src = target;
        urlInput.value = target;
        localStorage.setItem(STORAGE_KEY, target);
        panel.classList.remove('minimized');
    }

    // Back button
    backBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const prev = history.pop();
        if (!prev) return;
        iframe.src = prev;
        urlInput.value = prev;
        localStorage.setItem(STORAGE_KEY, prev);
        updateBackBtn();
    });

    // Paste button
    pasteBtn?.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
            const text = await navigator.clipboard.readText();
            if (text) loadUrl(text);
        } catch {
            urlInput.focus();
            urlInput.select();
        }
    });

    // Load / Go button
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

    updateBackBtn();
}

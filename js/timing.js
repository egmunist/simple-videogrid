import { readClipboard } from './utils.js';
import { detectService } from './videoservices.js';

const STORAGE_KEY = 'catvtv_timing_url';
const DEFAULT_URL = 'https://livetiming.fiawec.com/session/';
const LOAD_TIMEOUT_MS = 6000;

// Hosts known to refuse framing via X-Frame-Options or CSP frame-ancestors
const FRAME_BLOCKED_HOSTS = [
    'x.com', 'twitter.com', 'www.youtube.com', 'youtube.com',
    'crowdstrike24hoursofspa.com',
];

function isFrameBlockedHost(hostname) {
    return FRAME_BLOCKED_HOSTS.some(host => hostname === host || hostname.endsWith(`.${host}`));
}

export function initTimingPanel(showToast) {
    const panel      = document.getElementById('timing-panel');
    const header     = document.getElementById('timing-header');
    const iframe     = document.getElementById('timing-iframe');
    const urlInput   = document.getElementById('timing-url-input');
    const pasteBtn   = document.getElementById('timing-url-paste');
    const loadBtn    = document.getElementById('timing-url-load');
    const backBtn    = document.getElementById('timing-url-back');
    const externalBtn = document.getElementById('timing-url-external');
    const urlWrapper = document.getElementById('timing-url-wrapper');

    if (!panel || !header) return;

    const history = [];
    let loadTimeoutId = null;
    // Falls back to the shared key until /api/me resolves, then becomes user-scoped
    // so logging in as a different user in the same browser doesn't inherit their URL.
    let storageKey = STORAGE_KEY;
    const notify = (msg) => showToast?.(msg);

    function restoreSavedUrl() {
        // Self-heal if a previous invalid value was persisted
        const saved = localStorage.getItem(storageKey);
        if (saved && iframe) {
            const savedDetection = detectService(saved);
            if (savedDetection) {
                iframe.src = savedDetection.getEmbedUrl(savedDetection.id);
                urlInput.value = saved;
            } else {
                localStorage.removeItem(storageKey);
            }
        }
    }

    fetch('/api/me')
        .then(res => (res.ok ? res.json() : null))
        .then(me => { storageKey = me?.email ? `${STORAGE_KEY}:${me.email}` : STORAGE_KEY; })
        .catch(() => {})
        .finally(restoreSavedUrl);

    function updateBackBtn() {
        if (backBtn) backBtn.disabled = history.length === 0;
    }

    function loadUrl(url) {
        const target = (url ?? urlInput.value).trim();
        if (!target) return;

        const detection = detectService(target);
        if (!detection) {
            notify('Not a valid URL. Paste a full https:// address.');
            return;
        }

        // Convert known services (YouTube watch links, etc.) to their frameable embed URL
        const embedSrc = detection.getEmbedUrl(detection.id);

        let hostname = '';
        try { hostname = new URL(target).hostname; } catch { /* generic id, no hostname */ }
        if (hostname && isFrameBlockedHost(hostname)) {
            notify(`${hostname} blocks embedding. Use "Open in new tab" instead.`);
        }

        // Push current URL to history before navigating
        if (iframe.src && iframe.src !== 'about:blank' && iframe.src !== embedSrc) {
            history.push(iframe.src);
            updateBackBtn();
        }

        iframe.src = embedSrc;
        urlInput.value = target;
        localStorage.setItem(storageKey, target);
        panel.classList.remove('minimized');

        clearTimeout(loadTimeoutId);
        loadTimeoutId = setTimeout(() => {
            notify('Site is taking too long or refused to embed.');
        }, LOAD_TIMEOUT_MS);
    }

    iframe?.addEventListener('load', () => clearTimeout(loadTimeoutId));

    // Back button
    backBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const prev = history.pop();
        if (!prev) return;
        iframe.src = prev;
        urlInput.value = prev;
        localStorage.setItem(storageKey, prev);
        updateBackBtn();
    });

    // Paste button
    pasteBtn?.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
            const text = await readClipboard();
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

    // Open current URL in a new tab
    externalBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = urlInput.value.trim();
        if (target) window.open(target, '_blank', 'noopener,noreferrer');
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

export { DEFAULT_URL };

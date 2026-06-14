const STORAGE_KEY = 'streamgrid_state';
const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_ID_RE  = /^\d+$/;
const GENERIC_URL_RE = /^https?:\/\/.+/i;

function sanitizeId(id) {
    if (typeof id !== 'string') return null;
    if (YOUTUBE_ID_RE.test(id))  return id;
    if (VIMEO_ID_RE.test(id))    return id;
    if (GENERIC_URL_RE.test(id)) return id;
    return null;
}

export const state = { slots: [], pausedState: false, columns: 2 };

function initializeDefaultGrid() {
    state.slots = [{ id: null }, { id: null }, { id: null }, { id: null }];
}

// ─── Server sync (debounced) ─────────────────────────────────────────────────
let syncTimer = null;

function syncToServer() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
        try {
            await fetch('/api/grid', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    slots: state.slots.map(s => ({ id: s.id })),
                    columns: state.columns,
                }),
            });
        } catch (e) {
            console.warn('Grid sync failed:', e);
        }
    }, 1500);
}

export function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ slots: state.slots, pausedState: state.pausedState }));
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state.slots.map(s => ({ id: s.id }))))));
    window.history.replaceState({}, document.title, `${window.location.pathname}?grid=${encoded}`);
    syncToServer();
}

// ─── Load priority: URL param → server → localStorage → default ──────────────
export async function loadState() {
    const urlParams = new URLSearchParams(window.location.search);

    const vParam = urlParams.get('v');
    if (vParam !== null) {
        state.slots = vParam.split(',').map(id => ({ id: sanitizeId(id) }));
        saveState();
        return;
    }

    const sharedGrid = urlParams.get('grid');
    if (sharedGrid) {
        try {
            const parsed = JSON.parse(atob(sharedGrid));
            if (Array.isArray(parsed)) {
                state.slots = parsed.map(s => ({ id: sanitizeId(s?.id) }));
                saveState();
                return;
            }
        } catch (e) {
            console.error('Failed to parse shared grid parameters:', e);
        }
    }

    // Try server first — if reachable, always trust it (even if empty)
    try {
        const res = await fetch('/api/grid');
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.slots) && data.slots.length > 0) {
                state.slots   = data.slots.map(s => ({ id: sanitizeId(s?.id) }));
                state.columns = data.columns ?? 2;
                const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state.slots.map(s => ({ id: s.id }))))));
                window.history.replaceState({}, document.title, `${window.location.pathname}?grid=${encoded}`);
            } else {
                initializeDefaultGrid();
            }
            return;
        }
    } catch (e) {
        console.warn('Could not load grid from server, falling back to localStorage:', e);
    }

    // Only reach localStorage if server was unreachable (network error)
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed && Array.isArray(parsed.slots)) {
                state.slots = parsed.slots;
                state.pausedState = parsed.pausedState ?? false;
                const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state.slots.map(s => ({ id: s.id }))))));
                window.history.replaceState({}, document.title, `${window.location.pathname}?grid=${encoded}`);
                return;
            }
        } catch (e) {
            console.error('Failed to load local storage state:', e);
        }
    }

    initializeDefaultGrid();
}

const STORAGE_KEY = 'streamgrid_state';
const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_ID_RE  = /^\d+$/;
const GENERIC_URL_RE = /^https?:\/\/.+/i;

function sanitizeId(id) {
    if (typeof id !== 'string') return null;
    if (YOUTUBE_ID_RE.test(id))  return id;  // YouTube 11-char ID
    if (VIMEO_ID_RE.test(id))    return id;  // Vimeo numeric ID
    if (GENERIC_URL_RE.test(id)) return id;  // Generic embed URL
    return null;
}

export const state = { slots: [], pausedState: false };

function initializeDefaultGrid() {
    state.slots = [{ id: null }, { id: null }, { id: null }, { id: null }];
}

export function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ slots: state.slots, pausedState: state.pausedState }));
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(state.slots.map(s => ({ id: s.id }))))));
    window.history.replaceState({}, document.title, `${window.location.pathname}?grid=${encoded}`);
}

export function loadState() {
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

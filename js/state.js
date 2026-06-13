const STORAGE_KEY = 'streamgrid_state';

export const state = { slots: [] };

function initializeDefaultGrid() {
    state.slots = [{ id: null }, { id: null }, { id: null }, { id: null }];
}

export function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ slots: state.slots }));
    const videoIds = state.slots.map(s => s.id || '').join(',');
    window.history.replaceState({}, document.title, `${window.location.pathname}?v=${videoIds}`);
}

export function loadState() {
    const urlParams = new URLSearchParams(window.location.search);

    const vParam = urlParams.get('v');
    if (vParam !== null) {
        state.slots = vParam.split(',').map(id => ({ id: id === '' ? null : id }));
        saveState();
        return;
    }

    const sharedGrid = urlParams.get('grid');
    if (sharedGrid) {
        try {
            const parsed = JSON.parse(atob(sharedGrid));
            if (Array.isArray(parsed)) {
                state.slots = parsed;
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
                const videoIds = state.slots.map(s => s.id || '').join(',');
                window.history.replaceState({}, document.title, `${window.location.pathname}?v=${videoIds}`);
                return;
            }
        } catch (e) {
            console.error('Failed to load local storage state:', e);
        }
    }

    initializeDefaultGrid();
}

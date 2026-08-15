import { state, saveState, loadState } from './state.js';
import { renderGrid, MAX_SLOTS } from './grid.js';
import { initModal } from './modal.js';
import { generateShareLink, showToast } from './share.js';
import { initTimingPanel } from './timing.js';
import { initFullscreenPerf } from './performance.js';
import { showConfirm } from './confirm-modal.js';
import { sendCommand, readClipboard } from './utils.js';
import { extractVideoId } from './videoservices.js';

// DOM references
const videoGrid        = document.getElementById('video-grid');
const slotCountBadge   = document.getElementById('slot-count');
const activeCountBadge = document.getElementById('active-count');
const toastEl          = document.getElementById('toast-notification');
const presetInput      = document.getElementById('preset-input');
const btnPresetMinus   = document.getElementById('btn-preset-minus');
const btnPresetPlus    = document.getElementById('btn-preset-plus');
const columnButtons    = document.querySelectorAll('.btn-column-selector');
const btnEditMode      = document.getElementById('btn-edit-mode');
const btnPauseAll      = document.getElementById('btn-pause-all');
const btnShare         = document.getElementById('btn-share');
const btnClear         = document.getElementById('btn-clear');

// User-selected column count (defaults to 2 columns)
let userColumns = 2;
let editMode = false;

// Central render — called after every state mutation
function render() {
    renderGrid(videoGrid, state.slots, {
        onOpenModal:  (index, id) => modal.open(index, id),
        onRemoveSlot: (index) => showConfirm(
            () => removeSlot(index),
            { title: 'Remove this slot?', message: 'This video slot will be removed from the grid.', confirmLabel: 'Remove' }
        ),
        onAddSlot:    addNewSlot,
        onPasteSlot:  async (index) => {
            try {
                const text    = await readClipboard();
                const videoId = extractVideoId(text);
                if (videoId) {
                    state.slots[index].id = videoId;
                    saveState();
                    render();
                } else {
                    showToast(toastEl, 'Invalid video URL or ID. Please check and try again.');
                }
            } catch (err) {
                console.error('Clipboard error:', err);
                // Programmatic clipboard read can be blocked by browser permissions —
                // fall back to the modal so the user can paste natively (Ctrl/Cmd+V).
                showToast(toastEl, 'Could not read clipboard automatically. Paste your URL below.');
                modal.open(index, null);
            }
        },
        onReorder:    (from, to) => {
            const [moved] = state.slots.splice(from, 1);
            state.slots.splice(to, 0, moved);
            saveState();
            slotCountBadge.textContent   = state.slots.length;
            activeCountBadge.textContent = state.slots.filter(s => s.id !== null).length;
        },
        forcedCols: effectiveCols(),
        presetButtons: [],
        editMode: editMode,
    });
    slotCountBadge.textContent   = state.slots.length;
    activeCountBadge.textContent = state.slots.filter(s => s.id !== null).length;
    presetInput.value            = state.slots.length;
}

// Grid mutations
function addNewSlot() {
    if (state.slots.length >= MAX_SLOTS) return;
    state.slots.push({ id: null });
    saveState();
    render();
}

function removeSlot(index) {
    if (state.slots.length > 1) {
        state.slots.splice(index, 1);
        saveState();
        render();
    }
}

function setGridPreset(size, _cols = 0) {
    size = Math.max(1, Math.min(MAX_SLOTS, size));
    const currentSize = state.slots.length;
    
    if (size > currentSize) {
        // Add new empty slots
        for (let i = currentSize; i < size; i++) {
            state.slots.push({ id: null });
        }
    } else if (size < currentSize) {
        // Trim to new size, keeping existing videos
        state.slots = state.slots.slice(0, size);
    }
    // If size === currentSize, no change needed
    
    saveState();
    render();
}

// Modal
const modal = initModal(
    {
        urlModal:        document.getElementById('url-modal'),
        modalCloseBtn:   document.getElementById('modal-close'),
        btnModalCancel:  document.getElementById('btn-modal-cancel'),
        urlForm:         document.getElementById('url-form'),
        targetSlotInput: document.getElementById('target-slot-index'),
        videoUrlInput:   document.getElementById('video-url-input'),
    },
    {
        onSubmit:  (index, videoId) => { state.slots[index].id = videoId; saveState(); render(); },
        showToast: (msg) => showToast(toastEl, msg),
    }
);

function swapBtnIcon(btn, iconName) {
    btn.querySelector('i, svg').outerHTML = `<i data-lucide="${iconName}"></i>`;
    lucide.createIcons({ nodes: [btn] });
}

// Pause / Play All toggle
function syncPauseBtn() {
    const label = btnPauseAll.querySelector('.btn-label');
    swapBtnIcon(btnPauseAll, state.pausedState ? 'play' : 'pause');
    label.textContent = state.pausedState ? ' Play All'       : ' Pause All';
    btnPauseAll.title = state.pausedState ? 'Play all videos' : 'Pause all videos';
}

btnPauseAll.addEventListener('click', () => {
    state.pausedState = !state.pausedState;
    videoGrid.querySelectorAll('iframe').forEach(iframe =>
        sendCommand(iframe, state.pausedState ? 'pauseVideo' : 'playVideo')
    );
    saveState();
    syncPauseBtn();
});

// Clear All / Restore All
const RESTORE_KEY = 'catvtv_restore_snapshot';

function clearGrid() {
    const snapshot = state.slots.map(s => ({ ...s }));
    sessionStorage.setItem(RESTORE_KEY, JSON.stringify(snapshot));
    state.slots = [{ id: null }];
    saveState();
    render();
    setClearMode('restore');
}

function restoreGrid() {
    const raw = sessionStorage.getItem(RESTORE_KEY);
    if (!raw) return;
    sessionStorage.removeItem(RESTORE_KEY);
    state.slots = JSON.parse(raw);
    saveState();
    render();
    setClearMode('clear');
}

function setClearMode(mode) {
    const label = btnClear.querySelector('.btn-label');
    if (mode === 'restore') {
        swapBtnIcon(btnClear, 'rotate-ccw');
        label.textContent = ' Restore All';
        btnClear.title    = 'Restore cleared videos';
        btnClear.onclick  = restoreGrid;
    } else {
        swapBtnIcon(btnClear, 'trash-2');
        label.textContent = ' Clear All';
        btnClear.title    = 'Clear all videos and resets layout';
        btnClear.onclick  = () => showConfirm(clearGrid);
    }
}

// Header controls
btnShare.addEventListener('click', () => generateShareLink(toastEl));

document.getElementById('btn-logout').addEventListener('click', () => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/api/logout';
    document.body.appendChild(form);
    form.submit();
});

// Edit mode toggle
btnEditMode.addEventListener('click', () => {
    editMode = !editMode;
    btnEditMode.classList.toggle('active', editMode);
    render();
});

// Preset input controls
presetInput.addEventListener('change', () => {
    setGridPreset(parseInt(presetInput.value, 10));
});

btnPresetMinus.addEventListener('click', () => {
    const current = parseInt(presetInput.value, 10);
    setGridPreset(Math.max(1, current - 1));
});

btnPresetPlus.addEventListener('click', () => {
    const current = parseInt(presetInput.value, 10);
    setGridPreset(Math.min(MAX_SLOTS, current + 1));
});

function isLandscapeMobile() {
    return window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches;
}

function effectiveCols() {
    return isLandscapeMobile() ? Math.min(userColumns, 2) : userColumns;
}

// Column selector controls
columnButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const cols = parseInt(btn.getAttribute('data-cols'), 10);
        userColumns = cols;
        state.columns = cols;
        columnButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        saveState();
        render();
    });
});

// Re-render on orientation change, clamp cols if needed
window.addEventListener('orientationchange', () => {
    setTimeout(() => {
        if (isLandscapeMobile() && userColumns > 2) userColumns = 2;
        render();
    }, 100);
});

// Custom floating scrollbar for mobile
function initMobileScrollbar() {
    if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
    const bar = document.createElement('div');
    bar.className = 'custom-scrollbar';
    document.body.appendChild(bar);

    let hideTimer;
    function update() {
        const docH   = document.documentElement.scrollHeight;
        const winH   = window.innerHeight;
        const scrollY = window.scrollY;
        if (docH <= winH) { bar.classList.remove('visible'); return; }
        const ratio    = winH / docH;
        const barH     = Math.max(ratio * winH, 36);
        const maxTop   = winH - barH;
        const top      = (scrollY / (docH - winH)) * maxTop;
        bar.style.height    = barH + 'px';
        bar.style.transform = `translateY(${top}px)`;
        bar.classList.add('visible');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => bar.classList.remove('visible'), 1200);
    }
    window.addEventListener('scroll', update, { passive: true });
}

// Init
initTimingPanel((msg) => showToast(toastEl, msg));
initFullscreenPerf();
initMobileScrollbar();
(async () => {
    await loadState();
    userColumns = state.columns;
    render();
    syncPauseBtn();
    setClearMode(sessionStorage.getItem(RESTORE_KEY) ? 'restore' : 'clear');

    // Show logged-in email and admin controls
    try {
        const res = await fetch('/api/me');
        if (res.ok) {
            const { email, role } = await res.json();
            const emailEl = document.getElementById('user-email');
            const badgeEl = document.getElementById('user-badge');
            if (emailEl) emailEl.textContent = email;
            if (badgeEl) { badgeEl.style.display = ''; lucide.createIcons({ nodes: [badgeEl] }); }

            if (role === 'admin') {
                const adminBtn = document.getElementById('btn-admin-panel');
                if (adminBtn) {
                    adminBtn.style.display = '';
                    adminBtn.addEventListener('click', () => { window.location.href = '/admin.html'; });
                }
            }
        }
    } catch {}
})();

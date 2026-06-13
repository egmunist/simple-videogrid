import { state, saveState, loadState } from './state.js';
import { renderGrid } from './grid.js';
import { initModal } from './modal.js';
import { generateShareLink, showToast } from './share.js';

// DOM references
const videoGrid       = document.getElementById('video-grid');
const slotCountBadge  = document.getElementById('slot-count');
const activeCountBadge = document.getElementById('active-count');
const toastEl         = document.getElementById('toast-notification');
const presetButtons   = document.querySelectorAll('.preset-btn');
const btnAddSlot      = document.getElementById('btn-add-slot');
const btnShare        = document.getElementById('btn-share');
const btnClear        = document.getElementById('btn-clear');
const timingPanel     = document.getElementById('timing-panel');
const timingHeader    = document.getElementById('timing-header');

// Central render — called after every state mutation
function render() {
    renderGrid(videoGrid, state.slots, {
        onOpenModal:  (index, id) => modal.open(index, id),
        onRemoveSlot: removeSlot,
        onAddSlot:    addNewSlot,
        presetButtons,
    });
    slotCountBadge.textContent  = state.slots.length;
    activeCountBadge.textContent = state.slots.filter(s => s.id !== null).length;
}

// Grid mutations
function addNewSlot() {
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

function clearGrid() {
    state.slots.forEach(s => { s.id = null; });
    saveState();
    render();
}

function setGridPreset(size) {
    state.slots = Array.from({ length: size }, () => ({ id: null }));
    saveState();
    render();
}

// Modal
const modal = initModal(
    {
        urlModal:       document.getElementById('url-modal'),
        modalCloseBtn:  document.getElementById('modal-close'),
        btnModalCancel: document.getElementById('btn-modal-cancel'),
        urlForm:        document.getElementById('url-form'),
        targetSlotInput: document.getElementById('target-slot-index'),
        youtubeUrlInput: document.getElementById('video-url-input'),
    },
    {
        onSubmit:  (index, videoId) => { state.slots[index].id = videoId; saveState(); render(); },
        showToast: (msg) => showToast(toastEl, msg),
    }
);

// Header controls
btnAddSlot.addEventListener('click', addNewSlot);
btnShare.addEventListener('click', () => generateShareLink(toastEl));
btnClear.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear all videos?')) clearGrid();
});
presetButtons.forEach(btn => {
    btn.addEventListener('click', () => setGridPreset(parseInt(btn.getAttribute('data-preset'), 10)));
});

// Timing panel toggle
if (timingHeader && timingPanel) {
    timingHeader.addEventListener('click', () => timingPanel.classList.toggle('minimized'));
}

// Init
loadState();
render();

import { bindControls } from './player.js';
import { detectService } from './videoservices.js';
import { getEmbedUrl } from './videoservices.js';
import { initTouchSort } from './touch-sort.js';

export const MAX_SLOTS = 16;

// Expand / collapse a slot into the full-width expanded-view panel
let expandedSlotEl = null;

function swapExpandIcon(btn, iconName) {
    btn.querySelector('i, svg').outerHTML = `<i data-lucide="${iconName}"></i>`;
    lucide.createIcons({ nodes: [btn] });
}

function getExpandedHeight() {
    const headerH = document.querySelector('.app-header')?.offsetHeight ?? 0;
    // Fill the full viewport below the header; timing panel stays visible on scroll
    return Math.max(window.innerHeight - headerH, 320);
}

function expandSlot(slotEl) {
    const view    = document.getElementById('expanded-view');
    const wrapper = document.getElementById('grid-wrapper');
    slotEl._origParent = slotEl.parentElement;
    slotEl._origNext   = slotEl.nextSibling;
    view.appendChild(slotEl);
    wrapper.style.display  = 'none';
    view.style.minHeight   = getExpandedHeight() + 'px';
    view.style.display     = 'flex';
    expandedSlotEl = slotEl;
    const btn = slotEl.querySelector('.btn-expand-slot');
    if (btn) { swapExpandIcon(btn, 'minimize-2'); btn.title = 'Collapse'; }
}

function collapseSlot(slotEl) {
    const view    = document.getElementById('expanded-view');
    const wrapper = document.getElementById('grid-wrapper');
    slotEl._origParent.insertBefore(slotEl, slotEl._origNext);
    view.style.display    = 'none';
    view.style.minHeight  = '';
    wrapper.style.display = '';
    expandedSlotEl = null;
    const btn = slotEl.querySelector('.btn-expand-slot');
    if (btn) { swapExpandIcon(btn, 'maximize-2'); btn.title = 'Expand video'; }
}

export function collapseExpanded() {
    if (expandedSlotEl) collapseSlot(expandedSlotEl);
}

function calculateColumns(count) {
    if (count <= 1)  return 1;
    if (count <= 4)  return 2;
    if (count <= 9)  return 3;
    if (count <= 16) return 4;
    if (count <= 25) return 5;
    return Math.ceil(Math.sqrt(count));
}

function updateGridColumns(videoGrid, slots, presetButtons, forcedCols) {
    const cols = forcedCols || calculateColumns(slots.length);
    videoGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    presetButtons.forEach(btn => {
        const presetCount = parseInt(btn.getAttribute('data-preset'), 10);
        const presetCols  = parseInt(btn.getAttribute('data-cols') || '0');
        const countMatch  = presetCount === slots.length;
        const colsMatch   = presetCols ? presetCols === forcedCols : !forcedCols;
        btn.classList.toggle('active', countMatch && colsMatch);
    });
}

function createEmptySlot(slotEl, { onOpenModal, onRemoveSlot, onPasteSlot }) {
    const contentEl = document.createElement('div');
    contentEl.className = 'slot-content';
    contentEl.innerHTML = `
        <button class="remove-slot-btn" title="Remove Slot from Grid"><i data-lucide="trash-2"></i></button>
        <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="plus"></i></div>
            <h4>Empty Video Slot</h4>
            <p>Click to add stream</p>
            <button class="btn-paste-slot" type="button" title="Paste video URL from clipboard">
                <i data-lucide="clipboard"></i> Paste URL
            </button>
        </div>
    `;
    contentEl.querySelector('.empty-state').addEventListener('click', () => {
        onOpenModal(parseInt(slotEl.dataset.index), null);
    });
    contentEl.querySelector('.remove-slot-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        onRemoveSlot(parseInt(slotEl.dataset.index));
    });
    contentEl.querySelector('.btn-paste-slot').addEventListener('click', (e) => {
        e.stopPropagation();
        onPasteSlot?.(parseInt(slotEl.dataset.index));
    });
    return contentEl;
}

function createVideoSlot(slot, slotEl, { onOpenModal, onRemoveSlot }) {
    const contentEl = document.createElement('div');
    contentEl.className = 'slot-content';
    const embedUrl = getEmbedUrl(slot.id) || `https://www.youtube-nocookie.com/embed/${slot.id}?autoplay=1&mute=1&enablejsapi=1&rel=0`;
    contentEl.innerHTML = `
        <div class="video-player">
            <iframe
                src="${embedUrl}"
                title="Loading..."
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
                referrerpolicy="strict-origin-when-cross-origin"
                allowfullscreen>
            </iframe>
        </div>
        <div class="slot-bottom-bar">
            <button class="action-btn btn-drag-handle" title="Drag to reorder"><i data-lucide="grip-vertical"></i></button>
            <button class="action-btn btn-minimize-slot" title="Minimize">
                <i data-lucide="chevron-down"></i>
            </button>
            <span class="video-title">Loading...</span>
            <div class="slot-actions">
                <button class="action-btn btn-play-pause" title="Pause"><i data-lucide="pause"></i></button>
                <div class="slider-container">
                    <button class="action-btn btn-mute" title="Unmute"><i data-lucide="volume-x"></i></button>
                    <input type="range" class="volume-slider" min="0" max="100" value="0" title="Volume">
                </div>
                <button class="action-btn btn-reload" title="Reload Video"><i data-lucide="rotate-cw"></i></button>
                <button class="action-btn btn-edit" title="Change Video URL"><i data-lucide="edit-3"></i></button>
                <button class="action-btn btn-expand-slot" title="Expand video"><i data-lucide="maximize-2"></i></button>
                <button class="action-btn btn-fullscreen" title="Full Screen Slot"><i data-lucide="maximize"></i></button>
                <button class="action-btn btn-remove-slot" title="Remove Slot"><i data-lucide="trash-2"></i></button>
            </div>
        </div>
    `;

    const serviceInfo = detectService(slot.id);
    bindControls(contentEl, slotEl, {
        onOpenModal:  (currentId) => onOpenModal(parseInt(slotEl.dataset.index), currentId),
        onRemoveSlot: ()          => onRemoveSlot(parseInt(slotEl.dataset.index)),
        slotId:       slot.id,
        isGeneric:    serviceInfo?.service === 'generic',
    });

    contentEl.querySelector('.btn-expand-slot').addEventListener('click', (e) => {
        e.stopPropagation();
        if (expandedSlotEl === slotEl) {
            collapseSlot(slotEl);
        } else {
            if (expandedSlotEl) collapseSlot(expandedSlotEl);
            expandSlot(slotEl);
        }
    });

    return contentEl;
}

function fetchVideoTitle(videoId, contentEl, videoGrid) {
    fetch(`https://noembed.com/embed?dataType=json&url=https://www.youtube.com/watch?v=${videoId}`)
        .then(res => res.json())
        .then(data => {
            if (!videoGrid.contains(contentEl) || !data?.title) return;
            const iframe    = contentEl.querySelector('iframe');
            const titleSpan = contentEl.querySelector('.video-title');
            if (iframe)    iframe.title = data.title;
            if (titleSpan) { titleSpan.textContent = data.title; titleSpan.title = data.title; }
        })
        .catch(() => {
            if (!videoGrid.contains(contentEl)) return;
            const titleSpan = contentEl.querySelector('.video-title');
            if (titleSpan?.textContent === 'Loading...') titleSpan.textContent = 'Video';
        });
}

export function renderGrid(videoGrid, slots, { onOpenModal, onRemoveSlot, onAddSlot, onReorder, onPasteSlot, forcedCols, presetButtons, editMode }) {
    collapseExpanded();
    const callbacks   = { onOpenModal, onRemoveSlot, onPasteSlot };
    const existingEls = [...videoGrid.querySelectorAll('.video-slot:not(.add-slot-card)')];

    slots.forEach((slot, index) => {
        const existing  = existingEls[index];
        const currentId = slot.id ?? 'null';

        if (existing && existing.dataset.videoId === currentId) {
            existing.dataset.index = index;
            return;
        }

        const slotEl = document.createElement('div');
        slotEl.className       = 'video-slot';
        slotEl.dataset.index   = index;
        slotEl.dataset.videoId = currentId;
        slotEl.dataset.testid  = 'video-slot';

        const contentEl = slot.id === null
            ? createEmptySlot(slotEl, callbacks)
            : createVideoSlot(slot, slotEl, callbacks);

        slotEl.appendChild(contentEl);

        if (existing) {
            videoGrid.replaceChild(slotEl, existing);
        } else {
            const addCard = videoGrid.querySelector('.add-slot-card');
            addCard ? videoGrid.insertBefore(slotEl, addCard) : videoGrid.appendChild(slotEl);
        }

        if (slot.id !== null) fetchVideoTitle(slot.id, contentEl, videoGrid);
    });

    // Remove surplus elements when slot count shrinks
    for (let i = slots.length; i < existingEls.length; i++) {
        existingEls[i].remove();
    }

    // Hide remove buttons when only one slot remains
    videoGrid.classList.toggle('single-slot', slots.length <= 1);

    // Show/hide the add-slot card
    let addCard = videoGrid.querySelector('.add-slot-card');
    if (slots.length < MAX_SLOTS) {
        if (!addCard) {
            addCard = document.createElement('div');
            addCard.className = 'video-slot add-slot-card';
            addCard.dataset.testid = 'add-slot-card';
            addCard.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon"><i data-lucide="plus"></i></div>
                    <h4>Add New Slot</h4>
                    <p>Add another video frame to the grid</p>
                </div>
            `;
            addCard.addEventListener('click', onAddSlot);
            videoGrid.appendChild(addCard);
        }
    } else {
        addCard?.remove();
    }

    lucide.createIcons();
    updateGridColumns(videoGrid, slots, presetButtons, forcedCols);
    
    // Update grid edit mode styling
    videoGrid.classList.toggle('edit-mode', editMode);

    // Init drag-and-drop sorting (once per grid instance)
    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    if (isMobile) {
        // Custom GPU-composited touch drag — bypasses SortableJS fallback entirely
        if (!videoGrid._touchSort) {
            videoGrid._touchSort = true;
            initTouchSort(videoGrid, {
                isDisabled: () => !videoGrid.classList.contains('edit-mode'),
                onReorder,
            });
        }
    } else {
        // Desktop: SortableJS with native HTML5 DnD (no fallback needed)
        if (!videoGrid._sortable && typeof Sortable !== 'undefined') {
            videoGrid._sortable = Sortable.create(videoGrid, {
                animation:        150,
                ghostClass:       'slot-ghost',
                chosenClass:      'slot-chosen',
                dragClass:        'slot-drag',
                handle:           '.btn-drag-handle',
                filter:           'input, iframe, a, .empty-state',
                preventOnFilter:  true,
                swapThreshold:    0.5,
                invertSwap:       true,
                disabled:         !editMode,
                onEnd: (evt) => {
                    const { oldDraggableIndex: from, newDraggableIndex: to } = evt;
                    if (from === to) return;
                    [...videoGrid.querySelectorAll('.video-slot:not(.add-slot-card)')].forEach((s, i) => {
                        s.dataset.index = i;
                    });
                    onReorder?.(from, to);
                },
            });
        } else if (videoGrid._sortable) {
            videoGrid._sortable.option('disabled', !editMode);
        }
    }
}

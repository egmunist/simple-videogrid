import { bindControls } from './player.js';

function calculateColumns(count) {
    if (count <= 1)  return 1;
    if (count <= 4)  return 2;
    if (count <= 9)  return 3;
    if (count <= 16) return 4;
    if (count <= 25) return 5;
    return Math.ceil(Math.sqrt(count));
}

function updateGridColumns(videoGrid, slots, presetButtons) {
    const cols = calculateColumns(slots.length);
    videoGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    presetButtons.forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.getAttribute('data-preset'), 10) === slots.length);
    });
}

function createEmptySlot(index, showRemove, { onOpenModal, onRemoveSlot }) {
    const contentEl = document.createElement('div');
    contentEl.className = 'slot-content';
    contentEl.innerHTML = `
        ${showRemove ? `<button class="remove-slot-btn" title="Remove Slot from Grid"><i data-lucide="trash-2"></i></button>` : ''}
        <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="plus"></i></div>
            <h4>Empty Video Slot</h4>
            <p>Click to add stream</p>
        </div>
    `;
    contentEl.querySelector('.empty-state').addEventListener('click', () => onOpenModal(index, null));
    if (showRemove) {
        contentEl.querySelector('.remove-slot-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            onRemoveSlot(index);
        });
    }
    return contentEl;
}

function createVideoSlot(slot, slotEl, index, showRemove, callbacks) {
    const contentEl = document.createElement('div');
    contentEl.className = 'slot-content';
    contentEl.innerHTML = `
        <div class="video-player">
            <iframe
                src="https://www.youtube-nocookie.com/embed/${slot.id}?autoplay=1&mute=1&enablejsapi=1&rel=0"
                title="Loading..."
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerpolicy="strict-origin-when-cross-origin"
                allowfullscreen>
            </iframe>
        </div>
        <div class="slot-bottom-bar">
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
                <button class="action-btn btn-fullscreen" title="Full Screen Slot"><i data-lucide="maximize"></i></button>
                ${showRemove ? `<button class="action-btn text-danger btn-remove-slot" title="Remove Slot"><i data-lucide="trash-2"></i></button>` : ''}
            </div>
        </div>
    `;

    bindControls(contentEl, slotEl, index, callbacks);
    return contentEl;
}

export function renderGrid(videoGrid, slots, { onOpenModal, onRemoveSlot, onAddSlot, presetButtons }) {
    videoGrid.innerHTML = '';
    const showRemove = slots.length > 1;
    const callbacks  = { onOpenModal, onRemoveSlot };

    slots.forEach((slot, index) => {
        const slotEl = document.createElement('div');
        slotEl.className = 'video-slot';
        slotEl.setAttribute('data-index', index);

        const contentEl = slot.id === null
            ? createEmptySlot(index, showRemove, callbacks)
            : createVideoSlot(slot, slotEl, index, showRemove, callbacks);

        slotEl.appendChild(contentEl);
        videoGrid.appendChild(slotEl);

        if (slot.id !== null) {
            fetch(`https://noembed.com/embed?dataType=json&url=https://www.youtube.com/watch?v=${slot.id}`)
                .then(res => res.json())
                .then(data => {
                    if (!videoGrid.contains(contentEl)) return;
                    if (!data?.title) return;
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
    });

    const addCard = document.createElement('div');
    addCard.className = 'video-slot add-slot-card';
    addCard.innerHTML = `
        <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="plus"></i></div>
            <h4>Add New Slot</h4>
            <p>Add another video frame to the grid</p>
        </div>
    `;
    addCard.addEventListener('click', onAddSlot);
    videoGrid.appendChild(addCard);

    lucide.createIcons();
    updateGridColumns(videoGrid, slots, presetButtons);
}

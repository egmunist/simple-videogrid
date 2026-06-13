/**
 * StreamGrid - Premium YouTube Multi-Video Wall
 * Core Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let slots = []; // Array of { id: string|null }
    let columns = 2; // Default column count

    // DOM Elements
    const videoGrid = document.getElementById('video-grid');
    const slotCountBadge = document.getElementById('slot-count');
    const activeCountBadge = document.getElementById('active-count');
    
    // Modal Elements
    const urlModal = document.getElementById('url-modal');
    const modalCloseBtn = document.getElementById('modal-close');
    const btnModalCancel = document.getElementById('btn-modal-cancel');
    const urlForm = document.getElementById('url-form');
    const targetSlotInput = document.getElementById('target-slot-index');
    const youtubeUrlInput = document.getElementById('youtube-url-input');

    // Header Controls
    const presetButtons = document.querySelectorAll('.preset-btn');
    const btnAddSlot = document.getElementById('btn-add-slot');
    const btnShare = document.getElementById('btn-share');
    const btnClear = document.getElementById('btn-clear');
    
    // Toast Element
    const toast = document.getElementById('toast-notification');

    /* ==========================================================================
       YouTube URL Parsing Utility
       ========================================================================== */
    function extractYouTubeId(url) {
        if (!url) return null;
        url = url.trim();

        // 1. If it's already a clean 11-char YouTube ID
        if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
            return url;
        }

        // Regular expression patterns for various YouTube URL formats
        const patterns = [
            /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/i,
            /youtu\.be\/([a-zA-Z0-9_-]{11})/i,
            /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
            /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/i,
            /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i,
            /youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/i
        ];

        for (const pattern of patterns) {
            const match = url.match(pattern);
            if (match && match[1]) {
                return match[1];
            }
        }

        return null;
    }

    /* ==========================================================================
       Grid Scaling & Column Count Calculation
       ========================================================================== */
    function calculateColumns(count) {
        if (count <= 1) return 1;
        if (count <= 2) return 2;
        if (count <= 4) return 2;
        if (count <= 9) return 3;
        if (count <= 16) return 4;
        if (count <= 25) return 5;
        return Math.ceil(Math.sqrt(count));
    }

    function updateGridColumns() {
        columns = calculateColumns(slots.length);
        videoGrid.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
        
        // Highlight corresponding preset button if it matches exactly
        presetButtons.forEach(btn => {
            const presetVal = parseInt(btn.getAttribute('data-preset'), 10);
            if (presetVal === slots.length) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    /* ==========================================================================
       State Persistence (Local Storage & Share URL)
       ========================================================================== */
    function saveState() {
        const state = {
            slots: slots
        };
        localStorage.setItem('streamgrid_state', JSON.stringify(state));
        updateStats();
    }

    function loadState() {
        // 1. First, check for Share URL grid parameter
        const urlParams = new URLSearchParams(window.location.search);
        const sharedGrid = urlParams.get('grid');
        
        if (sharedGrid) {
            try {
                // Decode from Base64
                const decodedData = atob(sharedGrid);
                const parsedSlots = JSON.parse(decodedData);
                if (Array.isArray(parsedSlots)) {
                    slots = parsedSlots;
                    saveState();
                    // Clear the URL parameter so refreshing doesn't overwrite future edits
                    window.history.replaceState({}, document.title, window.location.pathname);
                    return;
                }
            } catch (e) {
                console.error("Failed to parse shared grid parameters:", e);
            }
        }

        // 2. Check local storage
        const saved = localStorage.getItem('streamgrid_state');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed && Array.isArray(parsed.slots)) {
                    slots = parsed.slots;
                    return;
                }
            } catch (e) {
                console.error("Failed to load local storage state:", e);
            }
        }

        // 3. Fallback to default 2x2 empty grid
        initializeDefaultGrid();
    }

    function initializeDefaultGrid() {
        slots = [
            { id: null },
            { id: null },
            { id: null },
            { id: null }
        ];
    }

    function updateStats() {
        slotCountBadge.textContent = slots.length;
        const activeCount = slots.filter(s => s.id !== null).length;
        activeCountBadge.textContent = activeCount;
    }

    /* ==========================================================================
       Grid Rendering
       ========================================================================== */
    function renderGrid() {
        videoGrid.innerHTML = '';
        
        // Render current slots
        const showRemoveBtn = slots.length > 1;

        slots.forEach((slot, index) => {
            const slotEl = document.createElement('div');
            slotEl.className = 'video-slot';
            slotEl.setAttribute('data-index', index);
            
            const contentEl = document.createElement('div');
            contentEl.className = 'slot-content';
            
            if (slot.id === null) {
                // Empty state card
                contentEl.innerHTML = `
                    ${showRemoveBtn ? `
                    <button class="remove-slot-btn" title="Remove Slot from Grid">
                        <i data-lucide="trash-2"></i>
                    </button>
                    ` : ''}
                    <div class="empty-state">
                        <div class="empty-state-icon">
                            <i data-lucide="plus"></i>
                        </div>
                        <h4>Empty Video Slot</h4>
                        <p>Click to load YouTube stream</p>
                    </div>
                `;
                // Open modal on click
                contentEl.querySelector('.empty-state').addEventListener('click', () => {
                    openUrlModal(index);
                });
                
                if (showRemoveBtn) {
                    contentEl.querySelector('.remove-slot-btn').addEventListener('click', (e) => {
                        e.stopPropagation();
                        removeSlot(index);
                    });
                }
            } else {
                // Embedded YouTube player
                contentEl.innerHTML = `
                    <div class="video-player">
                        <iframe 
                            src="https://www.youtube-nocookie.com/embed/${slot.id}?autoplay=1&mute=0&enablejsapi=1&rel=0" 
                            title="YouTube video player" 
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                            referrerpolicy="strict-origin-when-cross-origin"
                            allowfullscreen>
                        </iframe>
                    </div>
                    <div class="slot-overlay">
                        <div class="overlay-header">
                            <span class="video-title">YouTube Video</span>
                            <div class="overlay-actions">
                                <button class="overlay-btn btn-reload" title="Reload Video">
                                    <i data-lucide="rotate-cw"></i>
                                </button>
                                <button class="overlay-btn btn-edit" title="Change Video URL">
                                    <i data-lucide="edit-3"></i>
                                </button>
                                <button class="overlay-btn btn-fullscreen" title="Full Screen Slot">
                                    <i data-lucide="maximize"></i>
                                </button>
                                <button class="overlay-btn btn-delete-video" title="Clear Video URL (keep slot)">
                                    <i data-lucide="x-circle"></i>
                                </button>
                                ${showRemoveBtn ? `
                                <button class="overlay-btn btn-remove-slot text-danger" title="Remove Slot from Grid">
                                    <i data-lucide="trash-2"></i>
                                </button>
                                ` : ''}
                            </div>
                        </div>
                        <div class="overlay-controls">
                            <button class="overlay-btn btn-play-pause" title="Pause">
                                <i data-lucide="pause"></i>
                            </button>
                            <div class="slider-container">
                                <i data-lucide="volume-2" class="slider-icon"></i>
                                <input type="range" class="volume-slider" min="0" max="100" value="100" title="Volume">
                            </div>
                        </div>
                    </div>
                `;

                // Add actions event listeners
                const reloadBtn = contentEl.querySelector('.btn-reload');
                const editBtn = contentEl.querySelector('.btn-edit');
                const fullscreenBtn = contentEl.querySelector('.btn-fullscreen');
                const deleteBtn = contentEl.querySelector('.btn-delete-video');
                const playPauseBtn = contentEl.querySelector('.btn-play-pause');
                const volumeSlider = contentEl.querySelector('.volume-slider');
                const iframe = contentEl.querySelector('iframe');
                
                let removeSlotBtn = null;
                if (showRemoveBtn) {
                    removeSlotBtn = contentEl.querySelector('.btn-remove-slot');
                }

                let isPlaying = true;

                playPauseBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (isPlaying) {
                        iframe.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
                        playPauseBtn.innerHTML = '<i data-lucide="play"></i>';
                        playPauseBtn.title = "Play";
                        isPlaying = false;
                    } else {
                        iframe.contentWindow.postMessage('{"event":"command","func":"playVideo","args":""}', '*');
                        playPauseBtn.innerHTML = '<i data-lucide="pause"></i>';
                        playPauseBtn.title = "Pause";
                        isPlaying = true;
                    }
                    lucide.createIcons();
                });

                if (showRemoveBtn && removeSlotBtn) {
                    removeSlotBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        removeSlot(index);
                    });
                }

                volumeSlider.addEventListener('input', (e) => {
                    e.stopPropagation();
                    const vol = e.target.value;
                    iframe.contentWindow.postMessage(JSON.stringify({
                        event: 'command',
                        func: 'setVolume',
                        args: [vol]
                    }), '*');
                });

                reloadBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const currentSrc = iframe.src;
                    iframe.src = '';
                    iframe.src = currentSrc;
                });

                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openUrlModal(index, slot.id);
                });

                fullscreenBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (slotEl.requestFullscreen) {
                        slotEl.requestFullscreen();
                    } else if (slotEl.webkitRequestFullscreen) { /* Safari */
                        slotEl.webkitRequestFullscreen();
                    } else if (slotEl.msRequestFullscreen) { /* IE11 */
                        slotEl.msRequestFullscreen();
                    }
                });

                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    slots[index].id = null;
                    saveState();
                    renderGrid();
                });
            }

            slotEl.appendChild(contentEl);
            videoGrid.appendChild(slotEl);
        });

        // Append the Dynamic "+" card at the end of the grid
        const addCardEl = document.createElement('div');
        addCardEl.className = 'video-slot add-slot-card';
        addCardEl.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">
                    <i data-lucide="plus"></i>
                </div>
                <h4>Add New Slot</h4>
                <p>Add another video frame to the grid</p>
            </div>
        `;
        addCardEl.addEventListener('click', () => {
            addNewSlot();
        });
        videoGrid.appendChild(addCardEl);

        // Re-initialize Lucide Icons on newly created DOM elements
        lucide.createIcons();
        updateGridColumns();
    }

    /* ==========================================================================
       Grid Actions (Add, Clear, Presets)
       ========================================================================== */
    function addNewSlot() {
        slots.push({ id: null });
        saveState();
        renderGrid();
    }

    function removeSlot(index) {
        if (slots.length > 1) {
            slots.splice(index, 1);
            saveState();
            renderGrid();
        }
    }

    function clearGrid() {
        slots.forEach(slot => {
            slot.id = null;
        });
        saveState();
        renderGrid();
    }

    function setGridPreset(size) {
        slots = [];
        for (let i = 0; i < size; i++) {
            slots.push({ id: null });
        }
        saveState();
        renderGrid();
    }

    /* ==========================================================================
       Modal Overlay Management
       ========================================================================== */
    function openUrlModal(slotIndex, currentId = null) {
        targetSlotInput.value = slotIndex;
        youtubeUrlInput.value = currentId ? `https://www.youtube.com/watch?v=${currentId}` : '';
        urlModal.classList.add('active');
        setTimeout(() => youtubeUrlInput.focus(), 50);
    }

    function closeUrlModal() {
        urlModal.classList.remove('active');
        youtubeUrlInput.value = '';
    }

    function handleUrlSubmit(e) {
        e.preventDefault();
        const index = parseInt(targetSlotInput.value, 10);
        const urlValue = youtubeUrlInput.value;
        const videoId = extractYouTubeId(urlValue);

        if (videoId) {
            slots[index].id = videoId;
            saveState();
            closeUrlModal();
            renderGrid();
        } else {
            alert("Invalid YouTube URL or Video ID. Please check and try again.");
        }
    }

    /* ==========================================================================
       Share Wall Feature
       ========================================================================== */
    function generateShareLink() {
        // Encode state into Base64
        const serialized = JSON.stringify(slots);
        const encoded = btoa(serialized);
        const shareUrl = `${window.location.origin}${window.location.pathname}?grid=${encoded}`;
        
        navigator.clipboard.writeText(shareUrl).then(() => {
            showToast("Copied shareable grid link to clipboard!");
        }).catch(err => {
            console.error("Could not copy link to clipboard", err);
            // Fallback: prompt user
            prompt("Copy this URL to share your wall:", shareUrl);
        });
    }

    function showToast(message) {
        toast.querySelector('.toast-msg').textContent = message;
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    /* ==========================================================================
       Event Listeners Binding
       ========================================================================== */
    // Add slot button
    btnAddSlot.addEventListener('click', addNewSlot);
    
    // Clear grid button
    btnClear.addEventListener('click', () => {
        if (confirm("Are you sure you want to clear all videos?")) {
            clearGrid();
        }
    });

    // Share button
    btnShare.addEventListener('click', generateShareLink);

    // Preset buttons
    presetButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const size = parseInt(btn.getAttribute('data-preset'), 10);
            setGridPreset(size);
        });
    });

    // Modal Events
    modalCloseBtn.addEventListener('click', closeUrlModal);
    btnModalCancel.addEventListener('click', closeUrlModal);
    urlForm.addEventListener('submit', handleUrlSubmit);

    // Close modal when clicking overlay itself
    urlModal.addEventListener('click', (e) => {
        if (e.target === urlModal) {
            closeUrlModal();
        }
    });

    // Close modal on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && urlModal.classList.contains('active')) {
            closeUrlModal();
        }
    });

    /* ==========================================================================
       Application Initialization
       ========================================================================== */
    loadState();
    renderGrid();
});

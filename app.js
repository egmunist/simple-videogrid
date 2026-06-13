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
    const youtubeUrlInput = document.getElementById('video-url-input');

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

        // Dynamically update URL parameter for easy sharing
        const videoIds = slots.map(s => s.id || '').join(',');
        window.history.replaceState({}, document.title, `${window.location.pathname}?v=${videoIds}`);
    }

    function loadState() {
        const urlParams = new URLSearchParams(window.location.search);

        // 1. Check for the new explicit URL parameter (?v=)
        const vParam = urlParams.get('v');
        if (vParam !== null) {
            const ids = vParam.split(',');
            slots = ids.map(id => ({ id: id === '' ? null : id }));
            saveState(); // Update local storage and ensure URL matches
            return;
        }

        // 2. Check for old Share URL parameter (?grid=) for backwards compatibility
        const sharedGrid = urlParams.get('grid');
        if (sharedGrid) {
            try {
                // Decode from Base64
                const decodedData = atob(sharedGrid);
                const parsedSlots = JSON.parse(decodedData);
                if (Array.isArray(parsedSlots)) {
                    slots = parsedSlots;
                    saveState(); // Migrate to new ?v= format in URL & local storage
                    return;
                }
            } catch (e) {
                console.error("Failed to parse shared grid parameters:", e);
            }
        }

        // 3. Check local storage
        const saved = localStorage.getItem('streamgrid_state');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed && Array.isArray(parsed.slots)) {
                    slots = parsed.slots;
                    // Apply to URL so sharing works immediately on return
                    const videoIds = slots.map(s => s.id || '').join(',');
                    window.history.replaceState({}, document.title, `${window.location.pathname}?v=${videoIds}`);
                    return;
                }
            } catch (e) {
                console.error("Failed to load local storage state:", e);
            }
        }

        // 4. Fallback to default 2x2 empty grid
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
                        <p>Click to add stream</p>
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
                            <button class="action-btn btn-play-pause" title="Pause">
                                <i data-lucide="pause"></i>
                            </button>
                            <div class="slider-container">
                                <button class="action-btn btn-mute" title="Unmute">
                                    <i data-lucide="volume-x"></i>
                                </button>
                                <input type="range" class="volume-slider" min="0" max="100" value="0" title="Volume">
                            </div>
                            <button class="action-btn btn-reload" title="Reload Video">
                                <i data-lucide="rotate-cw"></i>
                            </button>
                            <button class="action-btn btn-edit" title="Change Video URL">
                                <i data-lucide="edit-3"></i>
                            </button>
                            <button class="action-btn btn-fullscreen" title="Full Screen Slot">
                                <i data-lucide="maximize"></i>
                            </button>
                            ${showRemoveBtn ? `
                            <button class="action-btn text-danger btn-remove-slot" title="Remove Slot">
                                <i data-lucide="trash-2"></i>
                            </button>
                            ` : ''}
                        </div>
                    </div>
                `;

                // Add actions event listeners
                const reloadBtn = contentEl.querySelector('.btn-reload');
                const editBtn = contentEl.querySelector('.btn-edit');
                const fullscreenBtn = contentEl.querySelector('.btn-fullscreen');
                const playPauseBtn = contentEl.querySelector('.btn-play-pause');
                const volumeSlider = contentEl.querySelector('.volume-slider');
                const iframe = contentEl.querySelector('iframe');

                let removeSlotBtn = null;
                if (showRemoveBtn) {
                    removeSlotBtn = contentEl.querySelector('.btn-remove-slot');
                }

                let isPlaying = true;
                let isMuted = true;
                let lastVolume = 100;

                const muteBtn = contentEl.querySelector('.btn-mute');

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

                muteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (isMuted) {
                        iframe.contentWindow.postMessage('{"event":"command","func":"unMute","args":""}', '*');
                        muteBtn.innerHTML = '<i data-lucide="volume-2"></i>';
                        muteBtn.title = "Mute";
                        volumeSlider.value = lastVolume;
                        iframe.contentWindow.postMessage(JSON.stringify({
                            event: 'command',
                            func: 'setVolume',
                            args: [lastVolume]
                        }), '*');
                        isMuted = false;
                    } else {
                        iframe.contentWindow.postMessage('{"event":"command","func":"mute","args":""}', '*');
                        muteBtn.innerHTML = '<i data-lucide="volume-x"></i>';
                        muteBtn.title = "Unmute";
                        volumeSlider.value = 0;
                        isMuted = true;
                    }
                    lucide.createIcons();
                });

                volumeSlider.addEventListener('input', (e) => {
                    e.stopPropagation();
                    const vol = e.target.value;
                    if (isMuted && vol > 0) {
                        isMuted = false;
                        muteBtn.innerHTML = '<i data-lucide="volume-2"></i>';
                        muteBtn.title = "Mute";
                        iframe.contentWindow.postMessage('{"event":"command","func":"unMute","args":""}', '*');
                        lucide.createIcons();
                    }
                    if (vol == 0 && !isMuted) {
                        isMuted = true;
                        muteBtn.innerHTML = '<i data-lucide="volume-x"></i>';
                        muteBtn.title = "Unmute";
                        iframe.contentWindow.postMessage('{"event":"command","func":"mute","args":""}', '*');
                        lucide.createIcons();
                    }
                    if (vol > 0) lastVolume = vol;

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

                const minimizeBtn = contentEl.querySelector('.btn-minimize-slot');
                minimizeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const isMinimized = slotEl.classList.toggle('slot-minimized');
                    minimizeBtn.classList.toggle('rotated', isMinimized);
                    minimizeBtn.title = isMinimized ? 'Expand' : 'Minimize';
                });
            }

            slotEl.appendChild(contentEl);
            videoGrid.appendChild(slotEl);

            if (slot.id !== null) {
                // Fetch dynamic title
                fetch(`https://noembed.com/embed?dataType=json&url=https://www.youtube.com/watch?v=${slot.id}`)
                    .then(res => res.json())
                    .then(data => {
                        if (data && data.title) {
                            const iframe = contentEl.querySelector('iframe');
                            const titleSpan = contentEl.querySelector('.video-title');
                            if (iframe) iframe.title = data.title;
                            if (titleSpan) {
                                titleSpan.textContent = data.title;
                                titleSpan.title = data.title; // Tooltip for full title
                            }
                        }
                    })
                    .catch(err => {
                        const titleSpan = contentEl.querySelector('.video-title');
                        if (titleSpan && titleSpan.textContent === "Loading...") {
                            titleSpan.textContent = "YouTube Video";
                        }
                    });
            }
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
        // The URL is automatically kept in sync via saveState()
        const shareUrl = window.location.href;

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

    // Timing panel minimize
    const timingPanel = document.getElementById('timing-panel');
    const timingHeader = document.getElementById('timing-header');
    if (timingHeader && timingPanel) {
        timingHeader.addEventListener('click', () => {
            timingPanel.classList.toggle('minimized');
        });
    }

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
        if (e.key === 'Escape') {
            if (urlModal.classList.contains('active')) {
                closeUrlModal();
            }
        }
    });

    /* ==========================================================================
       Application Initialization
       ========================================================================== */
    loadState();
    renderGrid();
});

import { sendCommand } from './utils.js';

function swapIcon(btn, iconName) {
    btn.querySelector('i, svg').outerHTML = `<i data-lucide="${iconName}"></i>`;
    lucide.createIcons({ nodes: [btn] });
}

export function bindControls(contentEl, slotEl, { onOpenModal, onRemoveSlot, slotId, isGeneric }) {
    const iframe        = contentEl.querySelector('iframe');
    const playPauseBtn  = contentEl.querySelector('.btn-play-pause');
    const muteBtn       = contentEl.querySelector('.btn-mute');
    const volumeSlider  = contentEl.querySelector('.volume-slider');
    const reloadBtn     = contentEl.querySelector('.btn-reload');
    const editBtn       = contentEl.querySelector('.btn-edit');
    const fullscreenBtn = contentEl.querySelector('.btn-fullscreen');
    const minimizeBtn   = contentEl.querySelector('.btn-minimize-slot');
    const removeBtn     = contentEl.querySelector('.btn-remove-slot');

    // Hide YouTube-only controls for generic embeds
    if (isGeneric) {
        playPauseBtn.style.display = 'none';
        muteBtn.style.display      = 'none';
        volumeSlider.closest('.slider-container').style.display = 'none';
    }

    let isPlaying  = true;
    let isMuted    = true;
    let lastVolume = 100;

    playPauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isPlaying = !isPlaying;
        sendCommand(iframe, isPlaying ? 'playVideo' : 'pauseVideo');
        swapIcon(playPauseBtn, isPlaying ? 'pause' : 'play');
        playPauseBtn.title = isPlaying ? 'Pause' : 'Play';
    });

    muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isMuted = !isMuted;
        if (isMuted) {
            sendCommand(iframe, 'mute');
            volumeSlider.value = 0;
            swapIcon(muteBtn, 'volume-x');
            muteBtn.title = 'Unmute';
        } else {
            sendCommand(iframe, 'unMute');
            sendCommand(iframe, 'setVolume', [lastVolume]);
            volumeSlider.value = lastVolume;
            swapIcon(muteBtn, 'volume-2');
            muteBtn.title = 'Mute';
        }
    });

    volumeSlider.addEventListener('input', (e) => {
        e.stopPropagation();
        const vol = Number(e.target.value);
        if (vol > 0) lastVolume = vol;

        if (vol > 0 && isMuted) {
            isMuted = false;
            sendCommand(iframe, 'unMute');
            swapIcon(muteBtn, 'volume-2');
            muteBtn.title = 'Mute';
        } else if (vol === 0 && !isMuted) {
            isMuted = true;
            sendCommand(iframe, 'mute');
            swapIcon(muteBtn, 'volume-x');
            muteBtn.title = 'Unmute';
        }

        sendCommand(iframe, 'setVolume', [vol]);
    });

    reloadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const src = iframe.src;
        iframe.src = '';
        iframe.src = src;
    });

    editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onOpenModal(slotId ?? null);
    });

    fullscreenBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            (document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document);
        } else {
            // Request fullscreen on the iframe itself — gives the OS/hardware
            // direct access to the video pipeline on Android, avoiding the
            // compositing overhead of element fullscreen on the wrapper div.
            const fsTarget = iframe ?? slotEl;
            (fsTarget.requestFullscreen ?? fsTarget.webkitRequestFullscreen)?.call(fsTarget);
        }
    });

    const bottomBar = contentEl.querySelector('.slot-bottom-bar');
    let hideBarTimer = null;
    let isFullscreen = false;

    function showBar() {
        if (!isFullscreen) return;
        bottomBar.classList.remove('bar-hidden');
        slotEl.classList.remove('cursor-hidden');
        clearTimeout(hideBarTimer);
        hideBarTimer = setTimeout(() => {
            if (isFullscreen) {
                bottomBar.classList.add('bar-hidden');
                slotEl.classList.add('cursor-hidden');
            }
        }, 4000);
    }

    function onFsChange() {
        isFullscreen = document.fullscreenElement === slotEl || document.webkitFullscreenElement === slotEl;
        swapIcon(fullscreenBtn, isFullscreen ? 'minimize' : 'maximize');
        fullscreenBtn.title = isFullscreen ? 'Exit Full Screen' : 'Full Screen Slot';

        // Notify performance manager to free/restore background iframes
        document.dispatchEvent(new CustomEvent('scv:fullscreen', { detail: { entering: isFullscreen, slotEl } }));

        if (isFullscreen) {
            showBar();
            slotEl.addEventListener('mousemove', showBar);
            slotEl.addEventListener('touchmove', showBar, { passive: true });
            slotEl.addEventListener('click', showBar);
            document.addEventListener('touchstart', showBar, { passive: true });
        } else {
            clearTimeout(hideBarTimer);
            slotEl.removeEventListener('mousemove', showBar);
            slotEl.removeEventListener('touchmove', showBar);
            slotEl.removeEventListener('click', showBar);
            document.removeEventListener('touchstart', showBar);
            bottomBar.classList.remove('bar-hidden');
            slotEl.classList.remove('cursor-hidden');
        }
    }

    slotEl.addEventListener('fullscreenchange', onFsChange);
    slotEl.addEventListener('webkitfullscreenchange', onFsChange);

    minimizeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const minimized = slotEl.classList.toggle('slot-minimized');
        minimizeBtn.classList.toggle('rotated', minimized);
        minimizeBtn.title = minimized ? 'Expand' : 'Minimize';
    });

    if (removeBtn) {
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            onRemoveSlot();
        });
    }
}

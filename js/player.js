import { sendCommand } from './utils.js';

function swapIcon(btn, iconName) {
    btn.querySelector('i, svg').outerHTML = `<i data-lucide="${iconName}"></i>`;
    lucide.createIcons({ nodes: [btn] });
}

export function bindControls(contentEl, slotEl, index, { onOpenModal, onRemoveSlot }) {
    const iframe        = contentEl.querySelector('iframe');
    const playPauseBtn  = contentEl.querySelector('.btn-play-pause');
    const muteBtn       = contentEl.querySelector('.btn-mute');
    const volumeSlider  = contentEl.querySelector('.volume-slider');
    const reloadBtn     = contentEl.querySelector('.btn-reload');
    const editBtn       = contentEl.querySelector('.btn-edit');
    const fullscreenBtn = contentEl.querySelector('.btn-fullscreen');
    const minimizeBtn   = contentEl.querySelector('.btn-minimize-slot');
    const removeBtn     = contentEl.querySelector('.btn-remove-slot');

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
        onOpenModal(index, iframe.src.match(/embed\/([a-zA-Z0-9_-]{11})/)?.[1] ?? null);
    });

    fullscreenBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            (document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document);
        } else {
            (slotEl.requestFullscreen ?? slotEl.webkitRequestFullscreen)?.call(slotEl);
        }
    });

    slotEl.addEventListener('fullscreenchange', () => {
        const isFs = document.fullscreenElement === slotEl;
        swapIcon(fullscreenBtn, isFs ? 'minimize' : 'maximize');
        fullscreenBtn.title = isFs ? 'Exit Full Screen' : 'Full Screen Slot';
    });

    minimizeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const minimized = slotEl.classList.toggle('slot-minimized');
        minimizeBtn.classList.toggle('rotated', minimized);
        minimizeBtn.title = minimized ? 'Expand' : 'Minimize';
    });

    if (removeBtn) {
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            onRemoveSlot(index);
        });
    }
}

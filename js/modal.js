import { extractVideoId } from './utils.js';

export function initModal(elements, { onSubmit, showToast }) {
    const { urlModal, modalCloseBtn, btnModalCancel, urlForm, targetSlotInput, videoUrlInput } = elements;
    const btnPasteUrl = document.getElementById('btn-paste-url');
    const btnClearInput = document.getElementById('btn-clear-input');

    function toggleClearButton() {
        if (btnClearInput) {
            btnClearInput.style.display = videoUrlInput.value.trim() ? 'flex' : 'none';
        }
    }

    if (btnPasteUrl) {
        btnPasteUrl.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                const text = await navigator.clipboard.readText();
                videoUrlInput.value = text;
                toggleClearButton();
                videoUrlInput.focus();
            } catch (err) {
                showToast('Could not access clipboard. Please paste manually.');
                console.error('Clipboard error:', err);
            }
        });
    }

    if (btnClearInput) {
        btnClearInput.addEventListener('click', (e) => {
            e.preventDefault();
            videoUrlInput.value = '';
            toggleClearButton();
            videoUrlInput.focus();
        });
    }

    videoUrlInput.addEventListener('input', toggleClearButton);

    function open(slotIndex, currentId = null) {
        targetSlotInput.value = slotIndex;
        videoUrlInput.value = currentId ? `https://www.youtube.com/watch?v=${currentId}` : '';
        toggleClearButton();
        urlModal.classList.add('active');
        setTimeout(() => videoUrlInput.focus(), 50);
    }

    function close() {
        urlModal.classList.remove('active');
        videoUrlInput.value = '';
        toggleClearButton();
    }

    urlForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const index   = parseInt(targetSlotInput.value, 10);
        const videoId = extractVideoId(videoUrlInput.value);
        if (videoId) {
            onSubmit(index, videoId);
            close();
        } else {
            showToast('Invalid video URL or ID. Please check and try again.');
        }
    });

    modalCloseBtn.addEventListener('click', close);
    btnModalCancel.addEventListener('click', close);

    urlModal.addEventListener('click', (e) => {
        if (e.target === urlModal) close();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && urlModal.classList.contains('active')) close();
    });

    return { open, close };
}

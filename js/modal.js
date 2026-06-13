import { extractYouTubeId } from './utils.js';

export function initModal(elements, { onSubmit, showToast }) {
    const { urlModal, modalCloseBtn, btnModalCancel, urlForm, targetSlotInput, youtubeUrlInput } = elements;

    function open(slotIndex, currentId = null) {
        targetSlotInput.value = slotIndex;
        youtubeUrlInput.value = currentId ? `https://www.youtube.com/watch?v=${currentId}` : '';
        urlModal.classList.add('active');
        setTimeout(() => youtubeUrlInput.focus(), 50);
    }

    function close() {
        urlModal.classList.remove('active');
        youtubeUrlInput.value = '';
    }

    urlForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const index   = parseInt(targetSlotInput.value, 10);
        const videoId = extractYouTubeId(youtubeUrlInput.value);
        if (videoId) {
            onSubmit(index, videoId);
            close();
        } else {
            showToast('Invalid YouTube URL or Video ID. Please check and try again.');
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

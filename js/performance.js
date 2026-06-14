import { sendCommand } from './utils.js';

// Runs once at startup. Listens for scv:fullscreen events dispatched by
// player.js and aggressively frees resources on the slots that aren't playing.
export function initFullscreenPerf() {
    const blanked   = new Map(); // iframe → original src
    let timingSrc   = null;

    document.addEventListener('scv:fullscreen', ({ detail: { entering } }) => {
        document.body.classList.toggle('has-fullscreen', entering);

        const timingIframe = document.getElementById('timing-iframe');

        if (entering) {
            // Blank live timing — it's a constantly-updating page that eats
            // CPU and memory even when scrolled offscreen.
            if (timingIframe?.src && timingIframe.src !== 'about:blank') {
                timingSrc = timingIframe.src;
                timingIframe.src = 'about:blank';
            }

            // Free all background video slots.
            // YouTube: send pauseVideo (preserves buffer + position).
            // Everything else: replace src with about:blank (kills decoder entirely).
            document.querySelectorAll('#video-grid iframe').forEach(iframe => {
                if (!iframe.src || iframe.src === 'about:blank') return;
                const src = iframe.src;
                if (src.includes('youtube') || src.includes('youtube-nocookie')) {
                    sendCommand(iframe, 'pauseVideo');
                } else {
                    blanked.set(iframe, src);
                    iframe.src = 'about:blank';
                }
            });

        } else {
            // Restore timing iframe
            if (timingIframe && timingSrc) {
                timingIframe.src = timingSrc;
                timingSrc = null;
            }

            // Restore blanked iframes (live streams reconnect from current position)
            blanked.forEach((src, iframe) => {
                if (document.contains(iframe)) iframe.src = src;
            });
            blanked.clear();

            // YouTube iframes were only paused — leave them paused so the user
            // can choose what to resume rather than everything blaring at once.
        }
    });
}

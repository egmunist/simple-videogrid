import { extractVideoId } from './videoservices.js';

export { extractVideoId };

// Reads clipboard text. Falls back to execCommand for Firefox, which shows
// a browser permission popup for navigator.clipboard.readText().
export async function readClipboard() {
    if (navigator.clipboard?.readText) {
        try {
            const text = await navigator.clipboard.readText();
            if (text) return text;
        } catch {
            // Firefox may throw — fall through to execCommand
        }
    }
    // execCommand fallback: focus a hidden input, paste into it, grab value
    const el = document.createElement('textarea');
    el.style.cssText = 'position:fixed;opacity:0;top:0;left:0;';
    document.body.appendChild(el);
    el.focus();
    document.execCommand('paste');
    const text = el.value;
    document.body.removeChild(el);
    if (!text) throw new Error('Clipboard is empty or inaccessible');
    return text;
}

export function sendCommand(iframe, func, args = []) {
    iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com'
    );
}

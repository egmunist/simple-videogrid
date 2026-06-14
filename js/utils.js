import { extractVideoId } from './videoservices.js';

export { extractVideoId };

export function sendCommand(iframe, func, args = []) {
    iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com'
    );
}

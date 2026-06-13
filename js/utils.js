const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIDEO_URL_PATTERNS = [
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/i,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/i,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
    /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/i,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i,
    /youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
];

export function extractVideoId(url) {
    if (!url) return null;
    url = url.trim();
    if (VIDEO_ID_RE.test(url)) return url;
    for (const pattern of VIDEO_URL_PATTERNS) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

export function sendCommand(iframe, func, args = []) {
    iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com'
    );
}

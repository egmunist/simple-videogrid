// Video service definitions and detection
// To add a new service:
// 1. Add an entry to SERVICES with patterns, idValidator, getEmbedUrl, and getOrigin
// 2. Update app.js to store service type in state (optional, for full multi-service support)
// 3. Update grid.js to pass service type when generating embed URLs

const SERVICES = {
    youtube: {
        name: 'YouTube',
        patterns: [
            /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/i,
            /youtu\.be\/([a-zA-Z0-9_-]{11})/i,
            /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
            /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/i,
            /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i,
            /youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
        ],
        idValidator: /^[a-zA-Z0-9_-]{11}$/,
        getEmbedUrl: (id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&enablejsapi=1&rel=0`,
        getOrigin: () => 'https://www.youtube-nocookie.com',
    },
    vimeo: {
        name: 'Vimeo',
        patterns: [
            /vimeo\.com\/(\d+)/i,
            /player\.vimeo\.com\/video\/(\d+)/i,
        ],
        idValidator: /^\d+$/,
        getEmbedUrl: (id) => `https://player.vimeo.com/video/${id}?autoplay=1&muted=1&dnt=1`,
        getOrigin: () => 'https://player.vimeo.com',
    },
};

const GENERIC_URL = /^https?:\/\/.+/i;

export function detectService(url) {
    if (!url) return null;
    url = url.trim();
    for (const [serviceKey, service] of Object.entries(SERVICES)) {
        for (const pattern of service.patterns) {
            const match = url.match(pattern);
            if (match) {
                return { service: serviceKey, ...service, id: match[1] };
            }
        }
        if (service.idValidator.test(url)) {
            return { service: serviceKey, ...service, id: url };
        }
    }
    // Generic passthrough: any http/https URL is embedded directly
    if (GENERIC_URL.test(url)) {
        return {
            service: 'generic',
            name: 'Generic',
            id: url,
            getEmbedUrl: (id) => id,
            getOrigin: () => { try { return new URL(url).origin; } catch { return '*'; } },
        };
    }
    return null;
}

export function extractVideoId(url) {
    const detection = detectService(url);
    return detection ? detection.id : null;
}

export function getEmbedUrl(url) {
    const detection = detectService(url);
    return detection ? detection.getEmbedUrl(detection.id) : null;
}

export function getServiceOrigin(url) {
    const detection = detectService(url);
    return detection?.getOrigin?.() || 'https://www.youtube-nocookie.com';
}

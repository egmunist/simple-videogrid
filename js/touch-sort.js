/**
 * Fast touch-native drag-sort for mobile.
 * Uses translate3d (GPU composited) instead of left/top (layout-triggering).
 * Desktop keeps SortableJS. This only runs on touch devices in edit mode.
 */

export function initTouchSort(container, { onReorder, isDisabled }) {
    let drag = null; // { el, origIndex, currentIndex, startClientY, lastClientY, rafId }

    function getSlots() {
        return [...container.querySelectorAll('.video-slot:not(.add-slot-card)')];
    }

    function onTouchStart(e) {
        if (isDisabled()) return;

        const slot = e.target.closest('.video-slot:not(.add-slot-card)');
        if (!slot) return;

        // Only start a drag from the dedicated handle — everything else on the
        // card (buttons, iframe, links) should keep its normal touch behavior.
        if (!e.target.closest('.btn-drag-handle')) return;

        const touch = e.touches[0];
        const slots = getSlots();
        const origIndex = slots.indexOf(slot);
        if (origIndex === -1) return;

        e.preventDefault(); // prevent scroll

        // Measure slot height for later math
        const rect = slot.getBoundingClientRect();

        drag = {
            el: slot,
            origIndex,
            currentIndex: origIndex,
            startClientY: touch.clientY,
            lastClientY: touch.clientY,
            slotHeight: rect.height,
            rafId: null,
        };

        // Lift the card — GPU layer, no layout cost
        slot.style.willChange = 'transform';
        slot.style.transition = 'box-shadow 0.15s ease';
        slot.style.zIndex = '100';
        slot.style.transform = 'translate3d(0, 0, 0) scale(1.02)';
        slot.style.boxShadow = '0 24px 48px rgba(0,0,0,0.7), 0 0 0 2px var(--primary)';
        slot.style.opacity = '0.97';
        container.classList.add('touch-dragging');
    }

    function onTouchMove(e) {
        if (!drag) return;
        e.preventDefault();

        drag.lastClientY = e.touches[0].clientY;

        if (drag.rafId) return; // already have a frame queued
        drag.rafId = requestAnimationFrame(tick);
    }

    function tick() {
        drag.rafId = null;
        if (!drag) return;

        const dy = drag.lastClientY - drag.startClientY;

        // Move dragging card — pure compositor, zero layout
        drag.el.style.transform = `translate3d(0, ${dy}px, 0) scale(1.02)`;

        // Detect swap: when dragging card crosses another card's midpoint
        const slots = getSlots();
        const dragRect = drag.el.getBoundingClientRect();
        const dragMid = dragRect.top + dragRect.height / 2;

        for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            if (s === drag.el) continue;
            const r = s.getBoundingClientRect();
            const mid = r.top + r.height / 2;

            if (i < drag.currentIndex && dragMid < mid) {
                // Dragging up past slot i
                container.insertBefore(drag.el, s);
                // Reset origin so transform stays visually consistent
                drag.startClientY = drag.lastClientY - dy + (drag.currentIndex - i) * drag.slotHeight;
                drag.currentIndex = i;
                break;
            } else if (i > drag.currentIndex && dragMid > mid) {
                // Dragging down past slot i
                container.insertBefore(drag.el, s.nextSibling);
                drag.startClientY = drag.lastClientY - dy - (i - drag.currentIndex) * drag.slotHeight;
                drag.currentIndex = i;
                break;
            }
        }
    }

    function onTouchEnd() {
        if (!drag) return;
        if (drag.rafId) { cancelAnimationFrame(drag.rafId); drag.rafId = null; }

        const { el, origIndex, currentIndex } = drag;
        drag = null;

        // Snap back with a short settle animation
        el.style.transition = 'transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease';
        el.style.transform = 'translate3d(0, 0, 0) scale(1)';
        el.style.boxShadow = '';
        el.style.opacity = '';

        setTimeout(() => {
            el.style.willChange = '';
            el.style.transition = '';
            el.style.transform = '';
            el.style.zIndex = '';
        }, 150);

        container.classList.remove('touch-dragging');

        if (currentIndex !== origIndex) {
            getSlots().forEach((s, i) => { s.dataset.index = i; });
            onReorder?.(origIndex, currentIndex);
        }
    }

    container.addEventListener('touchstart', onTouchStart, { passive: false });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd, { passive: true });
    container.addEventListener('touchcancel', onTouchEnd, { passive: true });
}

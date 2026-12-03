/**
 * Chặn phóng to bằng hai ngón tay (pinch-to-zoom) và chạm/nhấn đúp (double-tap / double-click)
 * trên iOS Safari, iOS PWA, Android Chrome và desktop mà không cần đặt user-scalable=no
 * (giữ nguyên chuẩn WCAG / Lighthouse và không làm gián đoạn cuộn trang hay bấm nhanh nút).
 */
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"], canvas';
const DOUBLE_TAP_WINDOW_MS = 320;
const DOUBLE_TAP_MAX_DIST_PX = 40;
const SCROLL_DRAG_THRESHOLD_PX = 10;

export function installZoomGuard(doc: Document = document): () => void {
  let lastTouchEndAt = 0;
  let lastTouchX = 0;
  let lastTouchY = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchMoved = false;

  const prevent = (e: Event) => {
    if (e.cancelable) e.preventDefault();
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length > 1) {
      touchMoved = true;
      lastTouchEndAt = 0;
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchMoved = false;
    }
  };

  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 1) {
      touchMoved = true;
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (!touchMoved && e.touches.length === 1) {
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.hypot(dx, dy) > SCROLL_DRAG_THRESHOLD_PX) touchMoved = true;
    }
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (touchMoved || e.touches.length > 0 || e.changedTouches.length !== 1) {
      if (touchMoved) lastTouchEndAt = 0;
      return;
    }
    const touch = e.changedTouches[0];
    const now = Date.now();
    const dt = now - lastTouchEndAt;
    const dist = Math.hypot(touch.clientX - lastTouchX, touch.clientY - lastTouchY);
    lastTouchEndAt = now;
    lastTouchX = touch.clientX;
    lastTouchY = touch.clientY;

    if (lastTouchEndAt > 0 && dt >= 0 && dt <= DOUBLE_TAP_WINDOW_MS && dist <= DOUBLE_TAP_MAX_DIST_PX) {
      const target = e.target as Element | null;
      // Nút và vùng tương tác đã tắt double-tap zoom qua CSS touch-action: pan-x pan-y,
      // không gọi preventDefault ở đây để bấm nhanh 2 lần liên tiếp vẫn nhận đủ click.
      if (!target?.closest?.(INTERACTIVE_SELECTOR) && e.cancelable) {
        e.preventDefault();
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey && e.cancelable) e.preventDefault();
  };

  const passiveFalse: AddEventListenerOptions = { passive: false };
  doc.addEventListener("gesturestart", prevent, passiveFalse);
  doc.addEventListener("gesturechange", prevent, passiveFalse);
  doc.addEventListener("gestureend", prevent, passiveFalse);
  doc.addEventListener("touchstart", onTouchStart, passiveFalse);
  doc.addEventListener("touchmove", onTouchMove, passiveFalse);
  doc.addEventListener("touchend", onTouchEnd, passiveFalse);
  doc.addEventListener("dblclick", prevent, passiveFalse);
  doc.addEventListener("wheel", onWheel, passiveFalse);

  return () => {
    doc.removeEventListener("gesturestart", prevent, passiveFalse);
    doc.removeEventListener("gesturechange", prevent, passiveFalse);
    doc.removeEventListener("gestureend", prevent, passiveFalse);
    doc.removeEventListener("touchstart", onTouchStart, passiveFalse);
    doc.removeEventListener("touchmove", onTouchMove, passiveFalse);
    doc.removeEventListener("touchend", onTouchEnd, passiveFalse);
    doc.removeEventListener("dblclick", prevent, passiveFalse);
    doc.removeEventListener("wheel", onWheel, passiveFalse);
  };
}

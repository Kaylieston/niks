/**
 * Rung nhẹ khi chạm.
 * - Android / Chrome: navigator.vibrate với pattern đầy đủ.
 * - iPhone (Safari web & PWA): WebKit không có Vibration API, nhưng <input type="checkbox" switch>
 *   phát rung Taptic Engine khi được bật/tắt bằng một cú chạm đáng tin cậy (trusted event).
 *   Từ iOS 26.5 / iOS 27 (WebKit commit fc1ef83), gọi label.click() bằng JS tạo event untrusted nên
 *   không còn rung; vì vậy trên iOS ta gắn một <label data-haptic-trigger> trong suốt phủ lên từng
 *   <button> nối với <input type="checkbox" switch> ẩn (visibility: hidden, không nằm dưới ngón tay
 *   nên không chặn cuộn trang). Chạm thật lên label sẽ chuyển tiếp trusted click tới switch và rung
 *   Taptic Engine trên cả iOS 18, iOS 26.5+ và iOS 27 (web lẫn PWA).
 */
const OVERLAY_ATTR = "data-haptic-trigger";
const OPT_OUT_ATTR = "data-no-haptic";
const NESTED_INTERACTIVE_SELECTOR = "input, select, textarea, a, button, label";

let fallbackLabel: HTMLLabelElement | null = null;
let lastOverlayClickAt = -Infinity;

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function supportsIosSwitchHaptics(): boolean {
  if (typeof window === "undefined" || typeof HTMLInputElement === "undefined") return false;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") return false;
  return isIosDevice() && "switch" in HTMLInputElement.prototype;
}

function iosSwitch(doc: Document | undefined = typeof document !== "undefined" ? document : undefined): HTMLLabelElement | null {
  if (!doc?.body) return null;
  if (fallbackLabel?.isConnected && fallbackLabel.ownerDocument === doc) return fallbackLabel;
  const input = doc.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.id = "niks-haptic";
  input.tabIndex = -1;
  input.setAttribute("aria-hidden", "true");
  input.style.cssText = "all:initial;appearance:auto";
  const label = doc.createElement("label");
  label.htmlFor = input.id;
  label.setAttribute("aria-hidden", "true");
  label.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
  label.appendChild(input);
  doc.body.appendChild(label);
  fallbackLabel = label;
  return label;
}

/**
 * Gắn lớp phủ <label> nối với <input type="checkbox" switch> ẩn vào một phần tử tương tác
 * để cú chạm thật của người dùng trên iPhone kích hoạt Taptic Engine mà không làm gián đoạn cuộn
 * hay bắn sự kiện click hai lần.
 */
export function attachIosHapticOverlay(element: HTMLElement): boolean {
  if (!element || element.hasAttribute(OPT_OUT_ATTR)) return false;
  if (element.querySelector(`:scope > [${OVERLAY_ATTR}]`)) return false;
  if (element.querySelector(NESTED_INTERACTIVE_SELECTOR)) return false;

  const doc = element.ownerDocument;
  const win = doc.defaultView;
  const labelEl = doc.createElement("label");
  labelEl.setAttribute(OVERLAY_ATTR, "");
  labelEl.setAttribute("aria-hidden", "true");
  labelEl.style.position = "absolute";
  labelEl.style.inset = "0";
  labelEl.style.zIndex = "3";
  labelEl.style.margin = "0";
  labelEl.style.padding = "0";
  labelEl.style.borderRadius = "inherit";
  labelEl.style.touchAction = "pan-x pan-y";
  labelEl.style.setProperty("-webkit-tap-highlight-color", "transparent");

  const switchEl = doc.createElement("input");
  switchEl.type = "checkbox";
  switchEl.setAttribute("switch", "");
  switchEl.setAttribute("aria-hidden", "true");
  // Giữ switch 1x1 visibility:hidden (không dùng tabindex="-1") để ngón tay không chạm trực tiếp
  // vào switch (tránh WebKit nuốt touchstart làm kẹt cuộn) và không kéo focus làm đóng bàn phím.
  switchEl.style.position = "absolute";
  switchEl.style.width = "1px";
  switchEl.style.height = "1px";
  switchEl.style.margin = "0";
  switchEl.style.visibility = "hidden";

  // Chặn click mà label chuyển tiếp sang switch nổi bọt lên button làm gọi onClick lần thứ hai.
  switchEl.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  // Đánh dấu ở pha capture (chạy trước React onClick) để haptic() bỏ qua fallback trùng lặp.
  labelEl.addEventListener(
    "click",
    () => {
      lastOverlayClickAt = nowMs();
    },
    true,
  );

  // Trên WebKit, hành vi mặc định của <label> có thể hấp thụ click mặc định của <button type="submit">.
  // Đảm bảo nút submit vẫn gửi form đúng một lần nếu trình duyệt không tự gửi.
  if (element.tagName === "BUTTON") {
    const button = element as HTMLButtonElement;
    labelEl.addEventListener("click", (e) => {
      const form = button.type === "submit" ? button.form : null;
      if (!form || button.disabled) return;
      let submitted = false;
      const onSubmit = () => {
        submitted = true;
      };
      form.addEventListener("submit", onSubmit, { once: true, capture: true });
      queueMicrotask(() => {
        form.removeEventListener("submit", onSubmit, { capture: true });
        if (!submitted && !e.defaultPrevented && !button.disabled && button.isConnected && button.form === form) {
          if (typeof form.requestSubmit === "function") {
            form.requestSubmit(button);
          } else {
            form.submit();
          }
        }
      });
    });
  }

  labelEl.appendChild(switchEl);

  if (win && win.getComputedStyle(element).position === "static") {
    element.style.position = "relative";
    element.setAttribute("data-haptic-positioned", "");
  }

  element.insertAdjacentElement("beforeend", labelEl);
  return true;
}

export function installIosHaptics(doc: Document = document, force = false): () => void {
  if (!force && !supportsIosSwitchHaptics()) return () => {};
  const root = doc.body;
  if (!root) return () => {};

  // Khởi tạo sẵn công tắc dự phòng cho các lần gọi không phải nút trên iOS 18–26.4.
  iosSwitch(doc);

  const scan = (node: ParentNode) => {
    if (node instanceof (doc.defaultView?.HTMLButtonElement ?? HTMLButtonElement)) {
      attachIosHapticOverlay(node);
    }
    const buttons = node.querySelectorAll("button");
    for (let i = 0; i < buttons.length; i++) {
      attachIosHapticOverlay(buttons[i]);
    }
  };

  scan(root);

  const MutationObs = doc.defaultView?.MutationObserver ?? MutationObserver;
  const observer = new MutationObs((mutations) => {
    for (const m of mutations) {
      if (m.type !== "childList") continue;
      for (let i = 0; i < m.addedNodes.length; i++) {
        const added = m.addedNodes[i];
        if (added.nodeType === 1) scan(added as Element);
      }
      // Khi React đổi text của button chỉ có text node (button.textContent = ...),
      // overlay bị xoá theo nên cần gắn lại ngay.
      if (m.target.nodeType === 1 && (m.target as Element).tagName === "BUTTON" && (m.target as HTMLElement).isConnected) {
        for (let i = 0; i < m.removedNodes.length; i++) {
          const removed = m.removedNodes[i];
          if (removed.nodeType === 1 && (removed as Element).hasAttribute(OVERLAY_ATTR)) {
            attachIosHapticOverlay(m.target as HTMLElement);
            break;
          }
        }
      }
    }
  });

  observer.observe(root, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    const overlays = doc.querySelectorAll(`[${OVERLAY_ATTR}]`);
    for (let i = 0; i < overlays.length; i++) {
      const overlay = overlays[i];
      const parent = overlay.parentElement;
      overlay.remove();
      if (parent?.hasAttribute("data-haptic-positioned")) {
        parent.style.position = "";
        parent.removeAttribute("data-haptic-positioned");
      }
    }
  };
}

const PATTERN = { light: 8, medium: 14, success: [10, 60, 18], warn: [20, 40, 20] } satisfies Record<string, VibratePattern>;
export type Haptic = keyof typeof PATTERN;

export function haptic(kind: Haptic = "light") {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(PATTERN[kind]);
      return;
    }
    if (!supportsIosSwitchHaptics()) return;
    // Trên iPhone, nếu vừa chạm qua lớp phủ label->switch thì WebKit đã tự phát rung Taptic Engine.
    if (nowMs() - lastOverlayClickAt < 50) return;
    const l = iosSwitch();
    if (!l) return;
    l.click();
    if (kind === "success" || kind === "warn") setTimeout(() => l.click(), 90);
  } catch {}
}

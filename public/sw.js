/* Niks service worker — mở được khi offline, luôn bỏ qua auth và ưu tiên bản mới nhất khi có mạng */
const CACHE = "niks-v6";
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/bg/picnic.jpg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const save = (req, res) => {
  if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
  return res;
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Tuyệt đối không cache phiên đăng nhập / mã mời
  if (url.pathname.startsWith("/api/auth/") || url.pathname.startsWith("/api/invites/") || url.pathname.startsWith("/sign-in") || url.pathname.startsWith("/sign-up")) {
    return;
  }

  // Trang HTML và dữ liệu: lấy từ mạng trước để luôn thấy bản mới; rớt mạng mới dùng bản đã lưu
  if (req.mode === "navigate" || url.pathname.startsWith("/api/")) {
    e.respondWith(
      fetch(req).then((res) => (res.status === 401 ? res : save(req, res)))
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/")))
    );
    return;
  }

  // File build có mã băm (không bao giờ đổi nội dung): lấy cache trước cho nhanh
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => save(req, res))));
    return;
  }

  // Ảnh, icon, manifest: dùng bản đã lưu ngay, đồng thời cập nhật nền
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => save(req, res)).catch(() => hit);
      return hit || net;
    })
  );
});

# Niks 🌸

Routine chăm sóc da mặt, tóc và cơ thể theo chu kỳ 2 tuần — Next.js (App Router) + Prisma + PostgreSQL,
cài được lên màn hình chính iPhone, có thống kê thói quen, nhật ký da và cảm xúc, giao diện Tiếng Việt / English.

**Bản đang chạy:** https://niks-eight.vercel.app

## Tính năng

Năm tab ở thanh dưới: **Hôm nay · Lịch trình · Tiến độ · Tủ đồ · Cảm xúc**.

### Giao diện iPhone
- Thiết kế riêng cho iPhone, icon app mới (mèo ngủ trên trăng), lời chào "Hi Kaylie".
- Bảng màu: Vanilla Cream `#FFF7E6` (nền), Blush Petal, Rosewood, Sage Leaf, Misty Sky, Midnight Lagoon.
- Thanh trạng thái iPhone cùng màu kem với nền.
- Thanh tab kiểu "liquid glass": gọn hơn, tự ẩn khi cuộn xuống và hiện lại khi cuộn lên hoặc tới cuối trang.

### Hôm nay
- Routine sáng hoặc tối theo giờ hiện tại (số bước, đã xong bao nhiêu), nút **Bắt đầu / Làm tiếp** mở thẳng tab Lịch trình.
- Check-in cảm xúc nhanh, chuỗi ngày (≥ 80% số bước), sản phẩm sắp hết hạn hoặc danh sách muốn mua.
- Cài đặt (bánh răng): **Tiếng Việt / English** (lưu trên từng thiết bị) và chu kỳ 2 tuần.

### Lịch trình
- Routine từng bước theo thứ tự dùng, có hoạt ảnh và minh hoạ "các lớp trên da" chồng lên dần.
- Thẻ **"Da hôm nay thế nào?"** dưới các bước để check-in tình trạng da (bảng `SkinLog`).
- Chỉnh lịch (nút ✎): kéo ⠿ để đổi thứ tự, vuốt trái để sửa / xoá, thêm bước bằng ô tìm kiếm + lọc theo loại.

### Tiến độ (nền picnic)
- Điểm thói quen theo **ngày / tháng / quý**, theo từng mục (mặt, tóc, cơ thể).
- Sản phẩm dùng nhiều nhất, tình trạng da theo thời gian và chuỗi ngày liên tiếp.

### Tủ đồ
- Quản lý mọi sản phẩm: tìm kiếm, lọc theo mục và trạng thái (**Đang dùng · Tạm ngưng · Hết · Muốn mua**).
- Ngày mở nắp + hạn dùng sau khi mở (PAO); danh sách "Muốn mua" ẩn hai ô này.
- Form thêm sản phẩm chọn trạng thái, mục và loại bằng nút.

### Cảm xúc
- Ghi cảm xúc mỗi ngày, **biểu đồ tròn** theo 7 ngày / tháng này / từ trước tới nay.
- Lịch cảm xúc theo tháng, kèm tóm tắt thói quen và tình trạng da.

### Tự cập nhật & offline
- Mỗi lần mở app (kể cả khi iPhone mở lại app từ nền) đều kiểm tra bản mới; có bản mới thì tự tải lại một lần,
  không còn kẹt ở bản cũ.
- Service worker lưu vỏ app để vẫn mở được khi mất mạng.

> Tính năng nhắc nhở / thông báo đẩy đã được bỏ (bảng `PushSubscription` vẫn giữ để không mất dữ liệu).

## Chạy thử ở máy

```bash
npm install
cp .env.example .env          # điền DATABASE_URL
npx prisma migrate deploy     # tạo bảng từ migration trong repository
npm run db:seed               # đặt SEED_ADMIN_EMAIL & SEED_ADMIN_PASSWORD trước
npm run dev                   # http://localhost:3000
```

Service worker và "thêm vào màn hình chính" chỉ chạy trên `https` hoặc `localhost`.

## Deploy (Vercel + Neon)

1. Tạo database Postgres (Neon / Supabase / Vercel Postgres), copy connection string.
2. Push repo lên GitHub rồi import vào Vercel.
3. Trong Vercel → Settings → Environment Variables, điền:
   - `DATABASE_URL`
   - `BETTER_AUTH_SECRET` (tạo bằng `openssl rand -base64 32`)
   - `BETTER_AUTH_URL` (`https://niks-eight.vercel.app` — đặt URL chính thức ở Production. Ở Preview, dùng URL triển khai được cấp tự động hoặc đặt đúng URL Preview)
4. Với database đang có dữ liệu, hoàn thành bước thiết lập lịch sử migration ở mục **Cập nhật database** trước khi deploy.
5. Với database trống, build đầu tiên sẽ tạo schema. Để tạo tài khoản admin và dữ liệu mẫu, đặt `SEED_ADMIN_EMAIL` và `SEED_ADMIN_PASSWORD` rồi chạy `npm run db:seed` trong terminal riêng tư. Mật khẩu phải từ 12 đến 128 ký tự. Script không in mật khẩu.

## Đăng nhập & mời bạn bè

- Niks dùng **Better Auth** (Email + Mật khẩu) chạy trên chính database Postgres của app, đăng ký theo hình thức **chỉ dành cho người được mời** (invite-only).
- Tài khoản `admin` có thể tạo liên kết mời dùng một lần (hiệu lực 7 ngày) ngay trong **Cài đặt → Mời bạn bè** hoặc bằng `npx tsx scripts/create-invite.ts`.
- Người được mời khi tạo tài khoản sẽ nhận sẵn bộ sản phẩm mẫu và lịch 2 tuần cơ bản để dễ chỉnh sửa theo tủ đồ của mình.
- Liên kết mời chỉ hiển thị khi tạo. Với lời mời khoá email, đặt `RESEND_API_KEY` và `INVITE_FROM_EMAIL` với địa chỉ gửi đã xác minh. Người nhận cần liên kết và mã xác minh gửi riêng qua email. Lời mời mở không cần dịch vụ email.
- Migration bảo mật giữ lịch sử và các lời mời mở chưa dùng, đồng thời thu hồi lời mời khoá email chưa dùng. Tạo lại những lời mời đã thu hồi sau khi cấu hình email. Chạy migration cùng bản phát hành trong cửa sổ triển khai vì phiên bản cũ cần cột mã mời dạng rõ.
- Nội dung thư riêng đọc từ `NIKS_PRIVATE_LETTERS` và chỉ được gửi đến tài khoản quản trị có ID `KAYLIE_USER_ID`. Để trống biến nội dung nếu không dùng thư riêng.
- Dùng hostname khớp origin cấu hình khi đăng nhập. Ngoài Vercel, chỉ đặt `TRUSTED_CLIENT_IP_HEADER` nếu proxy tin cậy ghi đè header đó và chặn truy cập trực tiếp vào máy chủ ứng dụng. Thiết lập HTTPS, HSTS và kiểm tra các header cache tại lớp proxy.

## Cài lên iPhone

1. Mở site bằng **Safari** (Chrome trên iOS không cài được PWA).
2. Nút Share → **Thêm vào MH chính** → đặt tên Niks.
3. Mở Niks từ icon ngoài màn hình chính để có giao diện toàn màn hình.

## Chuyển dữ liệu từ bản HTML cũ

Bản HTML lưu trong `localStorage`. Mở file cũ → "Xuất file dự phòng" → được `routine-backup.json`.
Script `scripts/import-legacy.ts` nạp file đó vào database:

```bash
npx tsx scripts/import-legacy.ts ./routine-backup.json
```

## Cập nhật database

Script `vercel-build` chạy `prisma migrate deploy` trước `next build`. Mỗi thay đổi schema cần có migration SQL tương ứng trong `prisma/migrations/`. Dùng database riêng cho mỗi môi trường Preview và Production.

- **Database trống** được khởi tạo bằng `npx prisma migrate deploy`.
- **Database cũ chưa có đăng nhập** cần sao lưu, tạm dừng ghi và chạy ba bước expand, backfill, contract, sau đó đối chiếu schema và ghi nhận baseline. [Hướng dẫn chuyển dữ liệu](docs/superpowers/plans/2026-11-30-auth-and-migration.md)
- **Database đã có đăng nhập, từng dùng `db push` hoặc đã hoàn tất contract** cần ghi nhận baseline một lần. Sao lưu và dùng `schema.prisma` của bản phát hành baseline để kiểm tra. Chỉ tiếp tục khi `migrate diff` trả mã 0. Nếu có khác biệt, đối chiếu SQL trên bản sao và xử lý trước khi chạy `resolve`.

```bash
npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code &&
  npx prisma migrate resolve --applied 00000000000000_baseline &&
  npx prisma migrate deploy
```

Các lần deploy sau dùng lịch sử trong bảng `_prisma_migrations`.

## Gợi ý thông minh & giao diện sống động (11/2026)

- **Hồ sơ da** (Hôm nay hoặc Cài đặt): 3 câu hỏi về kiểu da, vấn đề và những gì da dễ phản ứng. Lưu ở `Setting.skinProfile`,
  dùng để gợi ý hoạt chất nên ưu tiên, cảnh báo khi đang dùng thứ mình nhạy cảm, và vài mẹo riêng (`lib/profile.ts`).
- **Tối nay dùng gì?** (Hôm nay): chạm tình trạng da hôm nay, Niks chọn sản phẩm trong tủ đồ theo thứ tự dùng.
  Da đỏ / châm chích / bong → bỏ retinoid, acid, vitamin C, BPO, tẩy da chết và ưu tiên đồ làm dịu (`lib/tonight.ts`).
- **Kiểm tra xung đột hoạt chất**: khi chỉnh lịch và khi xem routine, cảnh báo các cặp như retinoid + AHA/BHA,
  vitamin C + benzoyl peroxide… Hoạt chất được tự nhận từ tên sản phẩm, sửa được trong form sản phẩm
  (cột mới `Product.ingredients`, xem `lib/ingredients.ts`).
- **Tiến độ**: khu vườn da (mỗi ngày ghi da hoặc cảm xúc là một cây), "Niks để ý thấy" tìm mối liên hệ trong nhật ký
  (`lib/insights.ts`), và **ảnh tiến triển** so sánh bằng thanh trượt hoặc cạnh nhau. Ảnh chỉ lưu trong IndexedDB
  của máy (`lib/photos.ts`), không tải lên server.
- **Mèo Niks** ở Hôm nay đổi trạng thái theo chuỗi ngày: vui khi xong routine, buồn ngủ sau 22h, cổ vũ ở các mốc 3, 7, 14, 30… ngày.
- **Nền theo giờ**: bình minh buổi sáng, kem ban ngày, đầm nước đầy sao buổi tối (chọn cố định trong Cài đặt nếu muốn).
- **Rung khi chạm** (`lib/haptics.ts`): Android dùng `navigator.vibrate`. Safari trên iPhone không có API rung,
  nên app bấm hộ một công tắc `<input switch>` ẩn, iOS 18 trở lên sẽ rung nhẹ; iOS cũ hơn thì không rung.
  Thẻ nảy kiểu lò xo khi mở tab và khi chạm.

## Cấu trúc

- `prisma/schema.prisma` — Product (+ ingredients), RoutineDay/Section/Step, Check, SkinLog, MoodEntry, Setting (+ JournalEntry, PushSubscription cũ)
- `app/api/*` — REST cho tủ sản phẩm, lịch, tick, tình trạng da, cảm xúc, cài đặt
- `components/NiksApp.tsx` — khung app, thanh tab, màn Hôm nay và cài đặt
- `components/RoutineView.tsx`, `ProgressView.tsx`, `ShelfView.tsx`, `MoodView.tsx`, `Skin.tsx` — các tab còn lại
- `lib/i18n.tsx` — chuyển ngôn ngữ; `lib/habits.ts` — thống kê thói quen; `lib/skin.ts` — tình trạng da
- `components/art.tsx`, `lib/moods.ts` — hình minh hoạ sản phẩm và blob cảm xúc
- `public/sw.js` — cache vỏ app cho chế độ offline
- `public/bg/picnic.jpg` — nền tab Tiến độ

## Local browser regression tests

Use an empty disposable local PostgreSQL database. The test fixtures create accounts and journal data and require an explicit loopback database URL. Existing application data belongs in a separate database.

```bash
export DATABASE_URL="postgresql://review:review@localhost:34180/review"
export BETTER_AUTH_URL="http://localhost:34179"
export BETTER_AUTH_SECRET="local-test-secret-at-least-32-characters"
export KAYLIE_USER_ID="e2e-kaylie"
npx prisma migrate deploy
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

Playwright builds and serves the production app on port 34179 and runs headless Linux Chromium at `/usr/bin/chromium`. Reports, screenshots and failure traces are written to `playwright-report/` and `test-results/`. Set `PLAYWRIGHT_CHROMIUM_PATH` to use another installed Chromium executable.

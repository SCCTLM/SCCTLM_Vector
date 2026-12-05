# Design System — Style, Animation & Icon

Chuẩn thiết kế giao diện, chuyển động và biểu tượng của **SCCTLM Vector**, được viết để vừa làm chuẩn phát triển tính năng mới trong repo này vừa có thể mang sang các project khác.

Trong repo này, mã nguồn vẫn là nguồn sự thật cho từng giá trị cụ thể:
- Token nền, chữ, màu mặc định: [`src/app/panel.css`](../src/app/panel.css) và [`src/app/theme.js`](../src/app/theme.js)
- Chuẩn kích thước, bo góc, chiều cao v2 (`body.std-v2`): [`src/app/ui-standard.css`](../src/app/ui-standard.css)
- Màu tab, pill trượt, icon tab, micro-animation: [`src/app/layout-tweaks.css`](../src/app/layout-tweaks.css), [`src/app/tab-icons.js`](../src/app/tab-icons.js), [`src/app/seg-motion.js`](../src/app/seg-motion.js)
- Nút hành động có vòng đời (`busy` / `done` / `error`): [`src/app/btn-flow.css`](../src/app/btn-flow.css), [`src/app/btn-flow.js`](../src/app/btn-flow.js)
- Bản quyền bộ icon nền: [`src/app/assets/LICENSE-lucide.txt`](../src/app/assets/LICENSE-lucide.txt)

---

## 1. Nguyên tắc thiết kế

1. **Phẳng, tối, bo tròn kiểu pill (`999px`).** Không gradient trang trí trên control; phân cấp bằng độ sáng bề mặt (`--bg` → `--surface` → `--control` → `--select`) và viền mảnh.
2. **Màu mang nghĩa cố định, không đổi vai.**
   - **Màu nhấn trung tính sáng (`--select: #e4e4e2`, chữ `#151515`)** cho trạng thái *đang chọn* bên trong card (segmented, chip, toggle) để không tranh chấp với nội dung thiết kế.
   - **Xanh lá (`--commit: #44BA76`, chữ `#04301a`)** cho hành động *xác nhận / thực thi chính* và checkbox đã chọn.
   - **Màu định danh theo tab** chỉ dùng trên thanh tab chính để người dùng định vị ngữ cảnh.
3. **Đổi trạng thái bằng màu và vị trí, không đổi độ đậm chữ.** Active control giữ nguyên `font-weight` và `font-size` để bố cục không bao giờ bị nhảy.
4. **Phản hồi vật lý ngắn gọn.** Mọi control bấm được đều có phản hồi hover, nhấn xuống (press), và chuyển động spring nhẹ khi đổi trạng thái — nhưng luôn tôn trọng `prefers-reduced-motion: reduce`.
5. **Copy ngắn, ưu tiên xem trước trực tiếp.** Nhãn 1–2 từ, không dấu hai chấm cuối, không câu dài trên nút; giải thích chi tiết đặt trong `title` tooltip.

---

## 2. Style Tokens (Portable)

### 2.1. Typography

Font hệ thống kế thừa từ `body`, không nạp `@font-face`, không đổi font theo từng component:

```css
--font-ui: "Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Roboto, sans-serif;
```

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--fs-xs` | `10px` | Nhãn phụ, badge, metadata, hint |
| `--fs-sm` | `11px` | Chữ mặc định của control, label, input, segment, chip |
| `--fs-md` | `13px` | Tiêu đề phụ, nút hành động chính (`primary`), wordmark |
| `--fs-lg` | `15px` | Tiêu đề card / section |
| `--fw-regular` | `400` | Chữ mô tả, nhãn phụ |
| `--fw-strong` | `600` | Label, giá trị số, nút, segment, tiêu đề |
| `--fw-bold` | `700` | Wordmark, badge nổi bật, nút chính legacy |

**Quy tắc bắt buộc:**
- **Không dùng `font-weight: 500`** — Segoe UI trên Windows không có weight 500 nên tự rơi về 400.
- Dùng `font-variant-numeric: tabular-nums` cho mọi ô số, kích thước, bộ đếm để số không rung ngang khi thay đổi giá trị.

### 2.2. Màu sắc

Hệ màu chia 3 lớp để dễ chuyển giữa Dark/Light hoặc host app khác:

| Lớp | Token | Mặc định (Dark) | Vai trò |
|---|---|---|---|
| **Nền & bề mặt** | `--bg` | `#323232` | Nền panel (theo host theme trong `theme.js`) |
| | `--fg` | `#ddd` | Chữ chính |
| | `--muted` | `rgba(238,238,238,.8)` | Chữ phụ, trạng thái chưa chọn |
| | `--field` | `#232323` | Rãnh segmented toggle, nền input |
| | `--surface` | `rgba(128,128,128,.10)` | Nền card |
| | `--surface-hover` | `rgba(128,128,128,.20)` | Hover trên bề mặt phụ |
| | `--line` | `rgba(128,128,128,.28)` | Viền card, đường phân cách |
| **Control & ngữ nghĩa** | `--control` / `--control-hover` | `#3f3f3f` / `#4a4a4a` | Nền control tối, hover |
| | `--control-line` | `rgba(255,255,255,.08)` | Viền mảnh control |
| | `--select` / `--select-focus` | `#e4e4e2` / `#bdbdbb` | Trạng thái đang chọn (chữ `#151515`) |
| | `--commit` / `--commit-hover` | `#44BA76` / `#4ed487` | Hành động chính, checkbox (chữ `--commit-ink: #04301a`) |
| | `--err` | `#ff7378` (nhẹ: `#ee8b78`) | Lỗi, cảnh báo |
| **Định danh Tab** | `--tc` (theo tab) | Daily `#4cc479` · TypeLab `#d88bf0` · Artboard `#5cd2ef` · PDF `#ee8b78` · Explore `#b8ee8a` | Nền pill tab active (chữ `#151515`) và màu icon tab inactive trên rãnh `#464646` |

### 2.3. Thang kích thước, khoảng cách & bo góc (`std-v2`)

Định nghĩa tại [`src/app/ui-standard.css`](../src/app/ui-standard.css):

| Nhóm | Token | Giá trị | Quy ước dùng |
|---|---|---|---|
| **Spacing** | `--sp-1` .. `--sp-5` | `2 / 4 / 8 / 12 / 16px` | Nhịp dọc trong card: `8px` (`gap`), giữa các card: `6–7px` |
| | `--card-pad` | `10px` | Padding chuẩn của card |
| **Chiều cao** | `--h-sm` | `20px` | Nút mini, nút tiện ích nhỏ, item trong toggle mảnh (`24px` track) |
| | `--h-md` | `26px` | Input, select, chip, icon-button, nút vuông toggle |
| | `--h-lg` | `32px` | Nút hành động chính (`primary`), nút phụ ngang hàng nút chính |
| **Segmented** | Track chuẩn / mảnh | `30px` (`pad 4px`, nút `22px`) / `24px` (`pad 3px`, nút `18px`) | Rãnh không viền (`border: 0`), nút con bo `--r-full` |
| **Bo góc** | `--r-xs` / `--r-sm` | `4px` / `6px` | Checkbox (`4px`), nút vuông icon / tile nhỏ (`6px`) |
| | `--r-md` / `--r-lg` | `8px` / `18px` | Khung preview / stage / list (`8px`), card ngoài (`18px`) |
| | `--r-full` | `999px` | Pill button, input, chip, segmented track & item |

---

## 3. Hệ thống Animation

### 3.1. Từ điển Easing & Thời lượng

Chỉ dùng 4 nhóm đường cong có chủ đích rõ ràng — không chọn `ease` ngẫu nhiên:

| Loại chuyển động | Duration | Curve | Dùng khi |
|---|---|---|---|
| **Hover / đổi màu** | `150–200ms` | `ease` | Đổi nền, chữ, opacity |
| **Nhấn xuống (Press)** | `50–80ms` | `ease` | `translateY(1px)` (nút thường) hoặc `scale(.92)` (segment, tile, swatch) |
| **Mở rộng bố cục** | `300ms` | `cubic-bezier(.33, 1, .68, 1)` (ease-out cubic) | Tab giãn rộng + mở nhãn + pill tab bám theo |
| **Spring có overshoot** | `300–500ms` | `cubic-bezier(.3, 1.35..1.8, .5, 1)` | Pill segmented trượt (`1.35`), thả nút đàn hồi (`1.7`), icon bật nảy (`1.4–1.8`) |

> **Tại sao overshoot chỉ nằm ở tham số thứ 2 (`1.35`–`1.8`)?** Điểm khởi đầu nhanh (`0.3`), bật vượt nhẹ rồi hạ mượt (`0.5, 1`) tạo cảm giác cơ học gọn, không bị lắc dư như spring nhiều nhịp.

### 3.2. Quy tắc kỹ thuật bắt buộc

1. **Chỉ animate thuộc tính GPU-friendly:** `transform`, `opacity`, `stroke-dashoffset`, `background-position`. Chỉ transition `width` / `flex-grow` / `max-width` khi bố cục thực sự co giãn (như thanh tab) và gắn `will-change: transform, width` trên pill.
2. **Tâm biến đổi riêng cho từng mảnh SVG:** Luôn đặt 2 dòng này cho mọi SVG có animation từng phần, nếu không các `<path>` sẽ xoay quanh góc `(0,0)` của `viewBox`:
   ```css
   svg.ic { overflow: visible; }
   svg.ic * { transform-box: fill-box; transform-origin: center; }
   ```
3. **Bắt buộc có `prefers-reduced-motion: reduce`:** Tắt mọi `animation` và `transition`, nhưng **giữ nguyên trạng thái cuối** (ví dụ `.bf-check { stroke-dashoffset: 0; }` để dấu tick hoàn tất vẫn hiện rõ).

### 3.3. Kiến trúc Sliding Pill (2 biến thể — vì sao tách làm 2)

Cả hai biến thể đều đặt `<span class="*-pill">` làm nền ở `z-index: 0` trong container `position: relative; isolation: isolate;` và đặt nút thật ở `z-index: 1` với `background: transparent` khi `.on`. Khác biệt nằm ở cơ chế di chuyển:

| Biến thể | File nguồn | Khi nào dùng | Cơ chế & lý do |
|---|---|---|---|
| **A. Tab Pill bám bố cục động** | [`tab-icons.js`](../src/app/tab-icons.js), [`layout-tweaks.css`](../src/app/layout-tweaks.css) | Tab active giãn rộng (`flex-grow`) đồng thời mở nhãn chữ (`max-width`) | CSS transition thuần trên pill sẽ nhắm vào tọa độ cũ trong lúc tab còn đang đổi rộng nên bị lệch mép. Giải pháp: vòng lặp `requestAnimationFrame` tính `k = (performance.now() - t0) / 300`, `left = (1 - k)^3` (khớp chính xác `cubic-bezier(.33, 1, .68, 1)`), mỗi frame đọc lại `boxOf(activeTab)` trực tiếp rồi cộng phần dư `(from - start) * left`. Dùng `performance.now()` thay vì timestamp của rAF để tránh lệch tick ở frame đầu. |
| **B. Segmented Pill cố định** | [`seg-motion.js`](../src/app/seg-motion.js), [`layout-tweaks.css`](../src/app/layout-tweaks.css) | Nhóm nút có bề rộng ổn định (ví dụ `#pdf-quality-row`, `#qr-tabs`) | Không cần rAF: gán `top/height/width` và `transform: translateX(offsetLeft)`, để CSS lo spring (`0.34s cubic-bezier(.3, 1.35, .5, 1)`). Khi mount lần đầu hoặc `ResizeObserver` bắn, gắn `.no-anim` rồi tháo sau 2 frame `rAF` để tránh trượt giả lúc khởi tạo. |

**Mẹo replay animation trên icon khi đổi segment (`seg-motion.js`):**
Gỡ class animation → gắn `.seg-reset` (`animation: none !important`) → ép reflow bằng `void el.getBoundingClientRect()` → gỡ `.seg-reset` → gắn `.seg-kick`.

### 3.4. Vòng đời nút hành động (`BtnFlow`)

Định nghĩa tại [`src/app/btn-flow.css`](../src/app/btn-flow.css) và [`src/app/btn-flow.js`](../src/app/btn-flow.js). Mọi nút thực thi tác vụ bất đồng bộ đi qua 4 trạng thái chuẩn:

```text
idle ──(click)──▶ is-busy (tối thiểu 450ms) ──▶ is-done (1200ms) ──▶ idle
                                           └──▶ is-error (1600ms) ─▶ idle
```

- **`idle`:** Icon tĩnh; khi **hover** nút, phần tử con của icon diễn động tác đặc trưng 1 lần (preview hành động).
- **`is-busy`:** `pointer-events: none`, `aria-busy="true"`, lớp `::after` quét ánh sáng (`bf-shimmer 1.1s linear infinite`), và **chính động tác hover của icon chuyển sang `infinite`** để người dùng biết tác vụ đang chạy. Giữ tối thiểu `MIN_BUSY = 450ms` để tác vụ nhanh không gây nháy mắt.
- **`is-done`:** Nút nảy nhẹ (`bf-pop`, `scale(1.03)`), viền phát sáng xanh `box-shadow: 0 0 0 3px rgba(76,196,121,.35)`, icon đổi sang dấu tick tự vẽ nét (`bf-draw`, `stroke-dasharray: 24`, `dashoffset: 24 → 0`).
- **`is-error`:** Nút rung ngang (`bf-shake`, `±4px`), viền trong màu san hô `#ee8b78`, icon đổi sang dấu X xoay bật (`bf-xpop`).
- **Tách DOM an toàn:** `BtnFlow` bọc chữ vào `<span class="bf-label">` và chèn `<svg class="bf-ic">` ở đầu, gắn `MutationObserver` để dù logic cũ ghi đè `btn.textContent` thì icon và cấu trúc nút vẫn tự phục hồi.

### 3.5. Thư viện Micro-Animation cho các bộ phận Icon

Mỗi động tác chỉ biến đổi **đúng bộ phận mang nghĩa** của icon (cách làm tham khảo `lucide-animated`):

| Pattern | Class / Keyframes | Cách dựng SVG & CSS | Dùng cho |
|---|---|---|---|
| **Vẽ nét (Stroke draw)** | `.bf-draw`, `.bf-check`, `tiDash` | Đặt `stroke-dasharray` ≥ chiều dài path, animate `stroke-dashoffset` về `0`; delay lệch nhau `.08s` mỗi nét | Lưới (`grid`), dấu tick (`check`), gạch cửa (`daily`) |
| **Kiến bò (Marching ants)** | `.bf-march` | `stroke-dasharray: 3.2 2.6`; hover `scale(.6 → 1)`, busy chạy `stroke-dashoffset: -11.6` linear | Viền offset (`outline`) |
| **Xoay bước / xoay tròn** | `.bf-spin`, `tiSpin`, `brand-spin` | `rotate(0 → 90deg)` (dấu cộng) hoặc `rotate(-200deg → 0)` (kim la bàn) | Thêm mới (`plus`), khám phá (`explore`), tải lại |
| **Chớp / quét / lấp lánh** | `.bf-blink`, `.bf-scan`, `.bf-twinkle` + `.bf-d2`/`.bf-d3` | `scaleY(1 → .1 → 1)` (nháy mắt), `scale(1 → .3 → 1)` lệch pha `.12s` (ngôi sao, mã QR) | Kiểm tra (`eye`), phép thuật (`wand`), tạo QR (`qr`) |
| **Quét / nghiêng có tâm lệch** | `.bf-sweep`, `.bf-tilt` | Ghi đè `transform-origin` tại khớp xoay (`50% 0` cho chổi, `10% 90%` cho đũa phép) rồi `rotate(±12–14deg)` | Dọn dẹp (`brush`), hiệu ứng (`wand`) |
| **Đẩy / thả / hoán đổi** | `.bf-slide`, `.bf-drop`, `.bf-l1`/`.bf-l2`, `.bf-swap-a/b` | Hai `<g>` dịch chuyển ngược hướng nhau `±2px` hoặc rơi theo trục Y `(-3px → 1.5px → 0)` | Xuất file, tải xuống, relink, đổi chữ |
| **Đồng hồ / kim đo** | `svg.ga-ic` (`gaFill`, `gaNeedle`) | Cung tròn dùng `stroke-dasharray: var(--v) 100`, kim dùng `transform-origin: 7px 10.5px` xoay tới `var(--a)` | Chọn mức chất lượng PDF |
| **Nảy bật / xúc xắc** | `qrPop`, `segKick`, `lgDiceL`/`lgDiceR`, `pkTilt`/`pkDot` | Scale overshoot `(.6 → 1.25 → 1)` hoặc xoay tung lên (`translateY(-3px) rotate(±360deg)`) | Tile QR, nút màu/ống hút, tung bố cục ngẫu nhiên |

---

## 4. Hệ thống Icon

### 4.1. Nguồn & Quy chuẩn cơ bản

- **Bộ nền:** **Lucide Icons** (giấy phép ISC, xem [`LICENSE-lucide.txt`](../src/app/assets/LICENSE-lucide.txt)). Cách tách nhóm để diễn chuyển động tham khảo **lucide-animated** (MIT).
- **Nhúng trực tiếp (inline SVG)** thay vì icon font hoặc `<img>` khi icon cần đổi màu theo trạng thái hoặc animate từng phần.
- **Thuộc tính chuẩn cho mọi inline icon:**
  - `viewBox="0 0 24 24"` (trừ icon dữ liệu đặc thù như `ga-ic`, `px-ic`)
  - `aria-hidden="true"` (nhãn ngữ nghĩa nằm ở text của nút hoặc `aria-label`)
  - `fill="none"`, `stroke="currentColor"`, `stroke-linecap="round"`, `stroke-linejoin="round"`
  - **Không hard-code `width`/`height` trên thẻ `<svg>`** — luôn điều khiển kích thước bằng CSS để dễ đồng bộ theo mật độ UI.

### 4.2. Phân loại 5 lớp Icon trong hệ thống

| Lớp CSS | Kích thước | `stroke-width` | Đặc điểm & nơi dùng |
|---|---|---|---|
| `svg.lu` | Theo nút (`14–18px`) | `var(--lu-sw)` = `1.75` | Icon UI tĩnh chuẩn Lucide (header, toolbar, công cụ phụ). Quy tắc chung ở cuối [`ui-standard.css`](../src/app/ui-standard.css). |
| `svg.bf-ic` | `18px` (`15px` khi nút hẹp) | `2` | Icon nút hành động chính, chia sẵn `<g class="bf-*">` để hover/busy/done/error diễn hoạt ([`btn-flow.js`](../src/app/btn-flow.js)). |
| `svg.tab-ic.ti` | `19px` (`margin: -2px 0`) | `2` | Icon thanh tab 2 lớp (`ti-o` nét mảnh + `ti-f` đặc có nét khoét `var(--tc)`). |
| `svg.ui-ic`, `svg.qr-ic`, `svg.pu-ic` | `13–17px` | `1.8–2` | Icon gọn đi kèm text trong segmented control, checkbox pill, tab con. |
| Icon chuyên biệt (`ga-ic`, `px-ic`, asset SVG) | `13–24px` | Tuỳ loại | `ga-ic` (đồng hồ kim), `px-ic` (lưới pixel `shape-rendering: crispEdges`), asset tĩnh trong [`src/app/assets/icons/`](../src/app/assets/icons/). |

### 4.3. Kiến trúc Icon Tab 2 lớp (Dual-layer + Inverted Cutout)

Định nghĩa tại [`src/app/tab-icons.js`](../src/app/tab-icons.js) và [`src/app/layout-tweaks.css`](../src/app/layout-tweaks.css). Đây là kỹ thuật giúp icon tab nổi bật khi đóng gọn (chỉ hiện icon) và sắc nét khi mở rộng (có nền pill màu):

```xml
<svg class="tab-ic ti" viewBox="0 0 24 24" aria-hidden="true" data-ti="daily">
  <g class="ti-o"><!-- Lớp outline: fill="none" stroke="currentColor" --></g>
  <g class="ti-f"><!-- Lớp filled: shape fill="currentColor", detail stroke="var(--tc)" --></g>
</svg>
```

- **Chế độ mặc định hiện tại (`#tabs.ti-invert`):**
  - **Tab chưa chọn (thu gọn):** hiện lớp đặc `.ti-f` mang màu định danh của tab (`--tc` của đường khoét = màu nền rãnh `#464646`, hover `#515151` để nét khoét "thủng" xuống nền mà không cần `<mask>` phức tạp).
  - **Tab đang chọn (trên pill màu):** chuyển mượt sang lớp nét `.ti-o` màu `#151515` và phát animation nhập cảnh riêng cho từng tab (`.ti-shape` + `.ti-detail` / `.ti-back`).
- **Tạo icon tab mới:** Giữ đúng 2–3 mảnh (`.ti-shape` cho khung ngoài, `.ti-detail` cho chi tiết trong, tuỳ chọn `.ti-back` cho lớp sau), dùng cùng đường dẫn cho cả `o` và `f` để không bị lệch pixel khi crossfade.

### 4.4. Quy trình thêm một Icon có Animation mới

1. Lấy path gốc từ Lucide (`24×24`, round cap/join).
2. Tách phần tĩnh ở ngoài, gom phần cần chuyển động vào `<g class="...">` (tối đa 2–3 nhóm để giữ gọn).
3. Nếu phần chuyển động xoay quanh một đầu cố định (chổi, đũa, kim), đặt `transform-origin` rõ bằng phần trăm hoặc tọa độ viewBox.
4. Gắn cùng một `@keyframes` cho cả `:hover` (chạy 1 lần) và `.is-busy` (chạy `infinite`) nếu là nút hành động.
5. Thêm luật tắt trong `@media (prefers-reduced-motion: reduce)`.

---

## 5. Tái sử dụng sang Project khác (Portability Checklist)

Hệ thống này viết bằng **CSS thuần + Vanilla JS không phụ thuộc framework**, nên có thể copy sang web app, Electron, VS Code Webview hoặc plugin khác theo 4 bước:

1. **Lấy bộ nền token:** Copy khối `:root` từ [`panel.css`](../src/app/panel.css) (chữ, màu) và [`ui-standard.css`](../src/app/ui-standard.css) (spacing, height, radius, `--lu-sw`).
   - Nếu không chạy trong Adobe CEP: bỏ `theme.js`, thay bằng `@media (prefers-color-scheme: light)` hoặc `[data-theme="light"]` để đổi `--bg`, `--fg`, `--muted`, `--field`, `--surface`, `--line`.
2. **Lấy engine pill trượt:**
   - Thanh tab có co giãn nhãn → copy hàm `pill()` trong [`tab-icons.js`](../src/app/tab-icons.js) + đoạn `.tabs` / `.tab-pill` trong [`layout-tweaks.css`](../src/app/layout-tweaks.css).
   - Segmented control cố định → copy nguyên [`seg-motion.js`](../src/app/seg-motion.js) + đoạn `.has-seg-pill` trong [`layout-tweaks.css`](../src/app/layout-tweaks.css), đổi mảng `ROWS` thành selector của project mới.
3. **Lấy vòng đời nút hành động:** Copy [`btn-flow.css`](../src/app/btn-flow.css) và [`btn-flow.js`](../src/app/btn-flow.js).
   - Trong `btn-flow.js`, thay `wrapBridge()` (đang móc vào `window.Bridge` của Illustrator) bằng lời gọi `BtnFlow` trực tiếp hoặc wrapper quanh `fetch` / action handler của project mới; giữ nguyên `I`, `decorate()`, `setState()` và timing (`MIN_BUSY`, `DONE_MS`, `ERR_MS`).
4. **Lấy chuẩn icon:** Giữ quy ước `svg.lu` (`--lu-sw: 1.75`) + `transform-box: fill-box; transform-origin: center;` và giữ lại file bản quyền [`LICENSE-lucide.txt`](../src/app/assets/LICENSE-lucide.txt) nếu dùng path từ Lucide.

---

## 6. Copy & Phản hồi (Trong repo này)

- Tiếng Việt, viết hoa đầu câu, ngắn 1–2 từ khi có thể (`Độ rộng`, `Bo tròn`, `Giữ gốc`). Giữ thuật ngữ Adobe quen thuộc bằng tiếng Anh (`Offset Path`, `Sticker`, `Artboard`).
- Mẫu thông báo: đang chạy `"Đang tạo viền 20px…"` · xong `"Đã tạo viền 20px"` · lỗi `"Lỗi: <lý do ngắn>"`.
- Mọi thao tác gọi Illustrator phải khóa nút kích hoạt cho tới khi có kết quả và báo qua `Notice.show` (fallback `#status`).

---

## 7. Khoảng trống đã biết (Known gaps trong repo này)

Các điểm chưa đồng nhất giữa code cũ và chuẩn `std-v2` được ghi lại để xử lý có chủ đích, không tự ý sửa lẫn vào tác vụ khác:

1. **Hai sắc xanh hành động:** Card cũ dùng `--green` (`#15C671`), chuẩn mới dùng `--commit` (`#44BA76`). Cần chọn một màu duy nhất khi dọn stylesheet.
2. **Token control cố định theo dark theme:** `--control*`, `--commit*`, `--select` và rãnh tab `#464646` là hằng số tối, chưa tự đổi theo Light theme của Illustrator như `--bg`/`--field`.
3. **Ghi đè CSS nhiều lớp:** `ui-standard.css` và `layout-tweaks.css` đang dùng nhiều `!important` để chuẩn hóa các card đời đầu (`panel.css`). Khi viết mới cho project khác, đưa thẳng token vào component thay vì giữ lớp ghi đè.

---

## Cập nhật tài liệu này

Khi thay đổi token cốt lõi, đường cong animation, cơ chế pill/BtnFlow hoặc quy ước icon, cập nhật file này trong cùng commit; luôn giữ các file CSS/JS nguồn là nơi duy nhất định nghĩa giá trị thực thi.

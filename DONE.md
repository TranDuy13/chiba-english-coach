# ĐÃ LÀM — Chiba English Coach

Tổng hợp những module/endpoint/UI đã build. Đọc tài liệu này trước khi mở thêm module mới để biết hệ thống đã có sẵn gì và bám theo convention.

**Round 1 (MVP)**: Auth + Vocabulary + Flashcard + Notebook + Admin shell
**Round 2**: Report (5 lượt → ẩn) + Exam (config + làm bài + BXH) + Achievement (danh hiệu theo điểm)
**Round 3**: UGC Moderation (user → pending → admin duyệt + cộng điểm) + Learning Analytics (timeseries + biểu đồ)
**Round 4**: Arena 1v1 (Socket.IO matchmaking + real-time 5 câu / 60s) + Xuất PDF sổ tay (print-page, không cần lib server)

Cập nhật lần cuối: 2026-05-15.

---

## 1. Lát cắt nghiệp vụ đã chốt

- **Roles**: 2 vai trò — `user` và `admin`. Mọi user đã đăng nhập đều có thể đóng góp từ vựng (open contribution). Quản lý từ vựng / xem danh sách users là admin-only.
- **Auth**: JWT (HS256) + bcrypt. Đăng ký bằng email; đăng nhập cho phép cả email lẫn username (`chibadev` chẳng hạn).
- **Flashcard**: Thuật toán Leitner 5 box (intervals 1/2/4/7/15 ngày). Cần 3 lần đúng liên tiếp ở box cao nhất để chuyển trạng thái `mastered = true`.
- **Đóng góp**: Vocabulary do user tạo mặc định ở trạng thái `approved` (đã thống nhất bỏ kiểm duyệt giai đoạn đầu). Có sẵn các trạng thái `pending / approved / hidden / rejected` để bật moderation sau.
- **Tài khoản admin mặc định**: tự seed khi boot — username `chibadev`, password `chiba191200@`, email kỹ thuật `chibadev@chiba.dev`.
- **Report**: Bất kỳ user đã đăng nhập có thể `POST /report/create` 1 lần / 1 từ. Đủ **5 báo cáo `status=open`** trên cùng một từ → vocabulary tự chuyển sang `status=hidden`. Admin có thể `resolve / dismiss` để giảm số đếm.
- **Exam**: Admin tạo bài thi (config: số câu, số đáp án mỗi câu, thời gian, cấp độ, chủ đề, public/draft). Câu hỏi **tự sinh** lúc bắt đầu attempt — sample từ kho approved theo level+topic. Học viên có local-storage draft khi đang làm, đếm ngược client + auto-submit khi hết giờ. BXH theo `(score DESC, submittedAt ASC)`.
- **Achievement**: derive từ `contributionPoints` theo bậc thang `seedling → learner → warrior → scholar → sage`.
- **UGC Moderation (Round 3)**: User thường tạo từ vựng → mặc định `status='pending'`. Admin tạo → `'approved'` ngay. Admin có endpoint moderate `approve / reject / hide / restore` — chỉ delta giữa `approved` ⇄ "không approved" mới ảnh hưởng `contributionPoints` (±1). Xoá một từ đã approved cũng trừ 1 điểm tác giả (override `delete()` trong `VocabularyService`).
- **Analytics (Round 3)**: `flashcard.timeseries(days)` trả mảng `{date, reviewed, mastered}` theo từng ngày (zero-fill cho ngày không có review). Tối đa 180 ngày. Học viên xem ở `/learn/analytics`.
- **Arena (Round 4)**: 1v1 real-time qua Socket.IO. 5 câu trắc nghiệm, 60s tổng + 10s watchdog mỗi câu. State giữ in-memory ở `ArenaService` (queue FIFO + `Map<matchId, ArenaMatch>` + reverse index `socketId → matchId`). Tie-break theo `totalTimeMs`. Disconnect giữa trận = đối thủ thắng. Auth qua `socket.handshake.auth.token` (JWT), decode bằng `JwtService`.
- **Export PDF (Round 4)**: thay vì lib server, tận dụng `window.print()` — trang `/notebook/print` render layout in tối ưu (A4, margin 16–18mm, mỗi từ là `break-inside-avoid`); user Save as PDF từ dialog in trình duyệt.

---

## 2. Backend (NestJS) — `backend/src`

### 2.1 Common bổ sung
| File | Mục đích |
| --- | --- |
| `common/constants/role.constant.ts` | `ROLES = { USER, ADMIN }`, type `Role` |
| `common/decorators/roles.decorator.ts` | `@Roles(...roles)` metadata cho RolesGuard |
| `common/guards/roles.guard.ts` | Bật bằng `UseGuards(RolesGuard)` ở controller. Chặn nếu `request.user.role` không nằm trong danh sách required |
| `common/interfaces/jwt-payload.interface.ts` | Thêm field `role: Role` vào JWT payload |

### 2.2 Module `user` — `modules/user/`
- **Entity** `UserEntity` (`users` table): `id`, `email` (unique), `username` (unique, nullable — dùng cho login dạng handle), `password` (bcrypt), `displayName`, `role`, `contributionPoints`, `avatarUrl`, `age`, `address` + audit fields.
- **DTO** `UserDto` (extends `BaseRequestDto`) cho filter/update.
- **Service** `UserService` (extends `BasePostgresService`):
  - `findByEmail(email)`, `findByUsername(username)`, `findByLogin(handle)` — handle có chứa `@` → email, ngược lại → username.
  - `register({ email, password, displayName, age, address })` — bcrypt 10 rounds, role mặc định `user`.
  - `verifyPassword(entity, raw)`.
  - `ensureUser({...})` — idempotent, dùng cho seed.
  - `incrementContribution(userId, delta)`.
  - `leaderboard(limit)` — sort theo `contributionPoints` DESC.
  - `static toPublic(entity)` — strip `password`.
- **Controller** `UserController` (prefix `/users`, `UseGuards(RolesGuard)`):
  - `POST /users/me` — current user profile.
  - `POST /users/leaderboard` — BXH đại sứ.
  - `POST /users/updateMe` — update profile của chính mình (email/role bị strip).
  - `POST /users/getPage` — `@Roles(ADMIN)` — list users phân trang.

### 2.3 Module `auth` — `modules/auth/`
- DTOs `RegisterDto`, `LoginDto` (`email` field accept cả username).
- `AuthService.register(dto)` / `login(dto)` → trả `{ token, user }`. JWT 7 ngày (`jwt.expiresIn`).
- Controller `AuthController` (prefix `/auth`):
  - `POST /auth/register` — `@Allowanonymous()` (bypass API key + JWT).
  - `POST /auth/login` — `@Allowanonymous()`.

### 2.4 Module `vocabulary` — `modules/vocabulary/`
- Entity `VocabularyEntity` (`vocabularies`): `word`, `phonetic`, `partOfSpeech`, `meaning`, `example`, `level (beginner|intermediate|advanced)`, `topic`, `status (pending|approved|hidden|rejected)`, `reportCount`, `authorId` (ManyToOne UserEntity).
- DTOs: `VocabularyDto` (filter), `CreateVocabularyDto`.
- `VocabularyService`:
  - `getPage(filter)` — search trên `word | meaning | example | topic`, lọc theo `level / topic / status`.
  - `createForUser(dto, authorId)` — status auto = `approved`.
  - `sampleApproved(limit, { topic?, level? })` — `ORDER BY RANDOM()`.
  - `findByIds(ids)`.
- Controller `VocabularyController` (prefix `/vocabulary`):
  - `POST /vocabulary/getPage` — bất kỳ user đã đăng nhập, mặc định lọc `status=approved`.
  - `POST /vocabulary/getById/:id`.
  - `POST /vocabulary/sample`.
  - `POST /vocabulary/create` — bất kỳ user đăng nhập.
  - `POST /vocabulary/update/:id` — `@Roles(ADMIN)`.
  - `POST /vocabulary/delete/:id` — `@Roles(ADMIN)`.

### 2.5 Module `flashcard` — `modules/flashcard/`
- Entity `FlashcardProgressEntity` (`flashcard_progress`): unique `(userId, vocabularyId)`, `box (1..5)`, `correctStreak`, `totalReviews`, `nextReviewAt`, `lastReviewedAt`, `mastered`.
- DTOs: `GetDueDto`, `AddDeckDto`, `ReviewDto`.
- `FlashcardService`:
  - `getDue(userId, limit)` — chỉ lấy thẻ `approved` và `nextReviewAt <= now`.
  - `addToDeck(userId, vocabularyIds)` — bỏ qua những thẻ đã có.
  - `review(userId, vocabularyId, result)` — Leitner: đúng → `box+1` (cap 5) + streak++; sai → reset box = 1, streak = 0. `mastered = box==5 && streak>=3`.
  - `stats(userId)` — `{ total, mastered, dueToday, byBox }`.
  - `seedDeckIfEmpty(userId, sampleSize)` — random sample khi deck rỗng.
- Controller `FlashcardController` (prefix `/flashcard`):
  - `POST /flashcard/due`, `add`, `review`, `stats`, `seed`.

### 2.6 Module `notebook` — `modules/notebook/`
- Entity `NotebookItemEntity` (`notebook_items`): unique `(userId, vocabularyId)`, `note`.
- DTOs: `AddFavoriteDto`, `ListFavoritesDto`.
- `NotebookService`: `list`, `add`, `remove`, `hasFavorite`.
- Controller `NotebookController` (prefix `/notebook`):
  - `POST /notebook/list`, `add`, `remove`, `has`.

### 2.7 Module `seed` — `modules/seed/`
- `SeedService implements OnApplicationBootstrap` → gọi `userService.ensureUser({ ...DEFAULT_ADMIN, role: ADMIN })` để tạo admin mặc định.
- Idempotent — chạy mỗi lần boot, chỉ tạo nếu chưa tồn tại theo `email` hoặc `username`.

### 2.8 Cấu hình bổ sung
- `backend/.env` thêm:
  ```
  JWT_SECRET=jwt_chiba_dev_secret_replace_in_prod_3f8a2e1c
  JWT_EXPIRES_IN=7d
  ```
- `AppModule` import thứ tự: `UserModule → AuthModule → VocabularyModule → FlashcardModule → NotebookModule → SeedModule`. (Auth depends on User; Flashcard depends on Vocabulary; Seed depends on User.)

### 2.9 Hợp đồng API
- Mọi endpoint là **HTTP POST**, header bắt buộc `x-api-key` trừ `@Allowanonymous()` (register, login).
- Response envelope: `{ success, data, timestamp, requestId }`.
- Authorization header: `Bearer <jwt>` cho route không phải auth.

---

## 3. Frontend (Next.js 14 App Router) — `frontend/src`

### 3.1 Tầng lib
| File | Mục đích |
| --- | --- |
| `lib/api.ts` | `apiPost<T>(path, body?, { token? })` — wrap fetch, gắn `x-api-key` + `Authorization`, parse envelope, ném `ApiError`. Quản lý token bằng localStorage **và** cookie `chiba.token` để middleware đọc được. |
| `lib/types.ts` | TypeScript types khớp backend: `PublicUser`, `Vocabulary`, `FlashcardDue`, `FlashcardStats`, `NotebookItem`, `PaginatedResult<T>` ... |
| `lib/services.ts` | Group call API theo module: `userService`, `vocabularyService`, `flashcardService`, `notebookService`. |
| `lib/socket.ts` | Sẵn (chưa dùng module mới — để dành cho 1v1 sau). |

### 3.2 State + route protection
- `stores/auth.store.ts` — Zustand + `persist` middleware (`localStorage`). Actions: `login`, `register`, `logout`, `refresh`. `onRehydrateStorage` đồng bộ token vào API client.
- `components/auth/auth-bootstrap.tsx` — gắn ở root layout để gọi `refresh()` sau khi hydrate.
- `middleware.ts` — Next middleware kiểm cookie `chiba.token`:
  - Đã login mà vào `/login` hoặc `/register` → redirect `/learn`.
  - Chưa login mà vào `/learn/* | /flashcard/* | /notebook/* | /profile/* | /admin/*` → redirect `/login?next=<path>`.
  - Admin role kiểm thêm phía client trong `AdminShell` (middleware chỉ kiểm token tồn tại).

### 3.3 UI shell
- `components/shell/site-header.tsx` — header dùng cho landing + user routes. Animation framer-motion, link sang admin nếu role = admin, chip avatar + logout.
- `components/admin/admin-shell.tsx` — header dark theme cho admin, auto kick về `/learn` nếu role != admin.

### 3.4 Pages
| Route | File | Mô tả |
| --- | --- | --- |
| `/` | `app/page.tsx` | Landing Apple-style: hero, 4 feature tile, dark CTA tile, footer |
| `/login` | `app/login/page.tsx` | Đăng nhập email **hoặc** username, wrap `<Suspense>` cho `useSearchParams` |
| `/register` | `app/register/page.tsx` | Đăng ký kèm tuổi + địa chỉ |
| `/learn` | `app/learn/page.tsx` | Dashboard học viên: 3 stat card (due/mastered/total) + 4 quick action + top 5 BXH |
| `/learn/vocabulary` | `app/learn/vocabulary/page.tsx` | Thư viện từ vựng — search, filter level, paginate, nút "vào deck", trái tim sổ tay, phát âm `SpeechSynthesis` |
| `/learn/contribute` | `app/learn/contribute/page.tsx` | Form đóng góp từ mới (mọi user) |
| `/flashcard` | `app/flashcard/page.tsx` | Phiên học Leitner: thẻ phát âm, hiện đáp án, nút Chưa thuộc / Đã thuộc, progress bar, seed deck khi rỗng |
| `/notebook` | `app/notebook/page.tsx` | Lưới từ vựng yêu thích, gỡ khỏi sổ |
| `/profile` | `app/profile/page.tsx` | Update displayName / tuổi / địa chỉ / avatar URL |
| `/admin` | `app/admin/page.tsx` | Overview: tổng vocab + tổng users + BXH top 5 |
| `/admin/vocabulary` | `app/admin/vocabulary/page.tsx` | Bảng CRUD: search, filter status, dialog create/edit, xoá có confirm |
| `/admin/users` | `app/admin/users/page.tsx` | Bảng danh sách user (admin-only API) |

### 3.5 Cấu hình bổ sung
- `frontend/.env.local`:
  ```
  NEXT_PUBLIC_API_URL=http://localhost:10885/api/v1
  NEXT_PUBLIC_SOCKET_URL=http://localhost:10885
  NEXT_PUBLIC_API_KEY=<API key trùng backend>
  ```
- Layout root (`app/layout.tsx`) gắn `<AuthBootstrap />` + `<Toaster richColors />`, font Inter có subset Vietnamese.

---

## 4. Cách chạy

```bash
# Backend (cần Postgres + Mongo + Redis qua Docker theo backend/HELP.md)
cd backend
yarn install
yarn start:dev          # PORT mặc định 10885

# Frontend
cd frontend
npm install
npm run dev             # http://localhost:3000
```

Sau khi backend boot xong, log sẽ in:
```
Default admin ready — login as "chibadev" (chibadev@chiba.dev)
```
→ Vào `/login`, nhập username `chibadev` (hoặc email `chibadev@chiba.dev`) + password `chiba191200@`.

Build production cả hai:
```bash
# backend
yarn build               # → dist/
# frontend
npm run build            # → .next/
```

Đã pass `yarn build` (backend) và `npm run build` (frontend) tại lần cập nhật cuối.

---

## 5. Round 2 — Modules đã build thêm

### 5.1 Backend (`backend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `common/constants/achievement.constant.ts` | Bậc thang danh hiệu `ACHIEVEMENT_TIERS` + `resolveAchievement(points)` (pure, không có DI). Đồng bộ ngầm với FE. |
| `modules/user/user.service.ts` | `PublicUser` thêm field `username`, `achievement`. `toPublic()` gọi `resolveAchievement`. |
| `modules/report/` | Module hoàn chỉnh. Endpoints:<br>`POST /report/create` (user) — body `{ vocabularyId, reason, detail? }`. Tự đếm `open` reports trên vocab → flip `status` của VocabularyEntity khi >=5.<br>`POST /report/list` (`@Roles(ADMIN)`) — paginate moderation queue, eager-load `user` + `vocabulary`.<br>`POST /report/resolve` (`@Roles(ADMIN)`) — set `status` = `resolved` / `dismissed`, recount & reconcile `vocabulary.status`. |
| `modules/exam/entities/exam.entity.ts` | `ExamEntity` — `title, description, level, topic, questionCount, choicesPerQuestion, durationSec, isPublished, authorId`. |
| `modules/exam/entities/exam-attempt.entity.ts` | `ExamAttemptEntity` — snapshot question list `jsonb`, `answers number[]`, `score`, `correctCount`, `status (in_progress|submitted|expired)`, `startedAt`, `expiresAt`, `submittedAt`. Indexes `(userId,examId)` và `(examId,score)`. |
| `modules/exam/exam.service.ts` | `createExam/updateExam` (admin), `listPublished`, `startAttempt` (reuse attempt còn `in_progress` chưa hết hạn — không tạo trùng), `submitAttempt` (tính score + flag `expired` nếu `expiresAt <= now`), `myAttempts`, `leaderboard`, `getAttemptForLearner` (ẩn `correctIndex` khi `in_progress`). |
| `modules/exam/exam.controller.ts` | Prefix `/exam`. Public-to-learner: `list, getById, startAttempt, getAttempt, submitAttempt, myAttempts, leaderboard`. Admin (`@Roles(ADMIN)`): `adminGetPage, create, update, delete`. |
| `app.module.ts` | Thêm `ReportModule, ExamModule` (giữ thứ tự sau VocabularyModule vì Exam depends on VocabularyService). |

### 5.2 Frontend (`frontend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `lib/types.ts` | Thêm `AchievementTier`, `ReportReason/ReportStatus/VocabularyReport`, `ExamLevel/AttemptStatus/Exam/ExamQuestionSnapshot/ExamAttempt`. `PublicUser` thêm `username` + `achievement`. |
| `lib/services.ts` | Thêm `reportService` (`create / adminList / adminResolve`), `examService` (`list / getById / adminGetPage / create / update / delete / start / getAttempt / submit / myAttempts / leaderboard`). |
| `components/report/report-dialog.tsx` | `<ReportButton vocabularyId variant?="icon"|"text" />`. Controlled `<Dialog>`. Toast "x/5 lượt báo cáo" + thông báo khi từ bị ẩn. |
| `components/shell/site-header.tsx` | Nav thêm `Bài thi` (`/learn/exams`). Avatar chip hiển thị danh hiệu (`user.achievement.label`). |
| `components/admin/admin-shell.tsx` | Nav thêm `Bài thi` (`/admin/exams`) + `Báo cáo` (`/admin/reports`). |
| `middleware.ts` | Matcher thêm `/exam/:path*` (dự phòng nếu sau này có route ngoài `/learn/exams`). |
| `app/learn/vocabulary/page.tsx` | Card từ vựng có thêm icon `<ReportButton>` cạnh icon phát âm/yêu thích. |
| `app/learn/exams/page.tsx` | Catalog bài thi (tabs filter level, card hiển thị số câu + phút, nút Bắt đầu + BXH). |
| `app/learn/exams/[id]/page.tsx` | Trang làm bài: `startAttempt` lúc mount, countdown từ `expiresAt`, lưu draft answers vào `localStorage[chiba.exam.<attemptId>]`, auto-submit khi remaining = 0. Sau submit hiển thị review từng câu (tô xanh đáp án đúng, đỏ nếu chọn sai). |
| `app/learn/exams/[id]/leaderboard/page.tsx` | BXH theo bài thi, top 50, icon huy chương cho top 3. |
| `app/admin/exams/page.tsx` | CRUD admin: dialog Tạo/Sửa (title, description, level tabs, topic, số câu, đáp án/câu, thời gian phút, `Switch isPublished`). |
| `app/admin/reports/page.tsx` | Moderation queue: filter `open/resolved/dismissed`, action ✓ resolve hoặc ⊘ dismiss. |
| `app/profile/page.tsx` | Section hồ sơ thêm chip danh hiệu "Danh hiệu: \<label\>". |

### 5.3 Routes mới

| Route | Audience | Mô tả |
| --- | --- | --- |
| `/learn/exams` | user | Catalog bài thi đã công bố |
| `/learn/exams/[id]` | user | Làm bài + xem kết quả (cùng page) |
| `/learn/exams/[id]/leaderboard` | user | BXH bài thi |
| `/admin/exams` | admin | CRUD bài thi |
| `/admin/reports` | admin | Moderation queue |

---

## 6. Round 3 — Modules đã build thêm

### 6.1 Backend (`backend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `modules/vocabulary/vocabulary.service.ts` | Refactor:<br>• `createForUser(dto, authorId, authorRole)` — nhận thêm `authorRole`. Status mặc định: admin → `approved`, user → `pending`.<br>• `moderate(id, action)` mới — action ∈ `approve / reject / hide / restore`. Tự đồng bộ điểm contributor: `(was not approved) → approved` cộng +1; `approved → (not approved)` trừ -1.<br>• Override `delete()` — nếu vocab đang `approved` thì trừ -1 điểm tác giả trước khi soft-delete. |
| `modules/vocabulary/vocabulary.controller.ts` | Truyền `user.role` vào `createForUser`. Thêm `POST /vocabulary/moderate` (`@Roles(ADMIN)`) body `{ id, action }`. |
| `modules/vocabulary/vocabulary.module.ts` | Import `UserModule` để inject `UserService` (cho `incrementContribution`). |
| `modules/flashcard/flashcard.service.ts` | `timeseries(userId, days=30)` mới — group review theo `to_char(lastReviewedAt, 'YYYY-MM-DD')`, zero-fill những ngày trống để đảm bảo trục x liên tục. |
| `modules/flashcard/flashcard.controller.ts` | `POST /flashcard/timeseries` body `{ days? }`, clamp `[7, 180]`. |

### 6.2 Frontend (`frontend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `lib/services.ts` | `vocabularyService.moderate(id, action)`. `flashcardService.timeseries(days)`. |
| `app/admin/vocabulary/page.tsx` | Mỗi hàng: nếu `status='pending'` hiện 2 icon ✓ duyệt / ✗ từ chối; nếu `status='hidden'` hiện ✓ khôi phục. Toast cho admin biết user nào nhận điểm. |
| `app/learn/contribute/page.tsx` | Sub-heading + toast khác nhau cho admin (duyệt ngay) vs user thường (chờ duyệt → +1 điểm). |
| `app/learn/analytics/page.tsx` (mới) | Trang dashboard cá nhân: tabs 7/30/90 ngày, 3 stat card (tổng ôn, số ngày học, TB/ngày), `AreaChart` recharts (gradient ink primary), grid 5 cột phân bố theo Leitner box. |
| `components/shell/site-header.tsx` | Nav user thêm `Tiến độ` (`/learn/analytics`, icon `TrendingUp`). |

### 6.3 Routes mới

| Route | Audience | Mô tả |
| --- | --- | --- |
| `/learn/analytics` | user | Biểu đồ tiến độ + phân bố box |

### 6.4 Lưu ý integration

- Vì `createForUser` đã đổi signature (thêm `authorRole`), bất kỳ feature mới gọi vào nó (ví dụ bulk import) đều phải truyền `Role` chính xác.
- `moderate()` không tự lưu lịch sử trạng thái — nếu cần audit chuỗi `pending → rejected → approved` thì module `AuditLogModule` đã ghi diff sẵn (xem `auditConfig.enabled: true` của VocabularyService).
- `timeseries` chạy SQL native `to_char` → PostgreSQL-only. Nếu sau này swap DB cần đổi.

---

## 7. Round 4 — Modules đã build thêm

### 7.1 Backend (`backend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `modules/arena/arena.service.ts` | Game state in-memory:<br>• `enqueue(player)` — FIFO queue, ghép 2 user khác nhau, sinh 5 câu trắc nghiệm bằng `vocabularyService.sampleApproved`.<br>• `recordAnswer(matchId, userId, idx, choice)` — trả `"advance" | "wait" | "ignored"` tuỳ trạng thái.<br>• `advance(matchId)` — chuyển câu / finalize.<br>• `finalize(match)` — tính điểm + tie-break theo `totalTimeMs`, dọn index.<br>• `handleDisconnect(socketId)` — forfeit gracefully.<br>• Config: 5 câu, 10s/câu, 60s/trận, 4 đáp án/câu (`ArenaService.config`). |
| `modules/arena/arena.gateway.ts` | `@WebSocketGateway({ namespace: "/" })` riêng. Auth qua `socket.handshake.auth.token` (JWT.verify đồng bộ ConfigService secret), cache `socket.data.arena` để không decode lại mỗi event.<br>Events C→S: `arena:queue`, `arena:cancel`, `arena:answer`.<br>Events S→C: `arena:queued`, `arena:match_found`, `arena:question`, `arena:end`, `arena:error`.<br>Có per-question timer (10s) + match timer (60s) — tự advance/finalize khi hết. |
| `modules/arena/arena.module.ts` | Wires `VocabularyModule` + `UserModule` (cần `JwtService` đã global qua AuthModule). |
| `app.module.ts` | Thêm `ArenaModule` sau `ExamModule`. |

### 7.2 Frontend (`frontend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `lib/types.ts` | Thêm `ArenaQuestionPayload`, `ArenaMatchFoundPayload`, `ArenaEndPayload`. |
| `app/arena/layout.tsx` + `app/arena/page.tsx` | Trang state-machine (`idle → queueing → in_match → done`). Subscribe socket events một lần khi mount. Per-question countdown 100ms tick. Khi unmount: emit `arena:cancel` (nếu đang queue) + `disconnectSocket()`. |
| `app/notebook/print/page.tsx` | Trang in-friendly: cover header, 1 từ / dòng (break-inside-avoid), `@page` CSS A4 margin 16–18mm, footer fixed dưới. Auto gọi `window.print()` sau 400ms. |
| `app/notebook/page.tsx` | Header thêm nút `Xuất PDF` (Link `target="_blank"` sang `/notebook/print`). |
| `components/shell/site-header.tsx` | Nav thêm `Đấu trường` (`/arena`, icon `Swords`). |
| `middleware.ts` | `PROTECTED_PREFIXES` + matcher thêm `/arena/:path*`. |

### 7.3 Routes mới

| Route | Audience | Mô tả |
| --- | --- | --- |
| `/arena` | user | Matchmaking + thi đấu real-time |
| `/notebook/print` | user | Trang in / xuất PDF qua dialog in trình duyệt |

### 7.4 Lưu ý integration

- **State Arena là in-memory** trên 1 instance NestJS — chưa horizontal-scale. Nếu chạy multi-instance cần đẩy queue + match state sang Redis (đã có `RedisModule` @Global, chỉ cần đổi `Map` → Redis Hash + pub/sub để fan-out match events cross-instance).
- `ArenaGateway` chia sẻ namespace `/` với `SocketGateway` cũ; cả hai cùng listen sự kiện độc lập. Nếu thêm event `arena:*` nữa thì để cùng class này, đừng tách thêm gateway tránh phân mảnh auth/decode.
- Trang `/arena` gọi `disconnectSocket()` khi unmount → các trang dùng socket khác (nếu thêm sau) phải tự `connectSocket(token)` lại. Đã ổn vì hiện chỉ Arena dùng socket realtime.
- PDF export chạy hoàn toàn client-side — không tốn tài nguyên server, không cần cài thêm dependency. Nếu sau này cần PDF có watermark/protected, đổi sang `pdfkit` server-side (route `POST /export/notebook` stream binary).

---

## 8. Điểm chưa làm (để bổ sung khi mở module mới)

| Phần PRD chưa làm | Backend nên đặt | Frontend nên đặt |
| --- | --- | --- |
| Email verification | `modules/auth`: thêm `EmailVerificationToken` schema (Mongo hoặc PG), endpoint `requestVerify / confirmVerify`. Khi chưa verify → chặn `vocabulary/create`. | flow `/verify-email` |
| Reset password | Token-based reset, dùng chung infra với verify. SMTP qua nodemailer hoặc dịch vụ ngoài. | trang `/forgot-password`, `/reset-password` |
| Soạn đề thi thủ công (thay vì sample tự động) | thêm bảng `ExamQuestionPreset` 1-1 hoặc nhiều-nhiều với `Vocabulary`; sửa `exam.startAttempt` ưu tiên preset nếu có | mở rộng dialog admin/exams thêm tab "Chọn câu thủ công" |
| Arena scale-out (multi-instance) | Thay `Map` in-memory bằng Redis (Hash cho match state, pub/sub để fan-out events). | không cần đổi |
| Arena history & ELO | Thêm `ArenaMatchEntity` (Postgres) ghi lại mỗi trận, cộng/trừ ELO. | bảng "lịch sử đấu" + chip ELO trong `/profile` |

Khi mở module mới: **chỉ cần đọc file này + `backend/SYSTEM.md` + `frontend/SYSTEM.md` + `frontend/DESIGN.md`**, không cần đọc từng file source.

---

## 9. Convention nhanh

- Tất cả Nest endpoints là `POST` qua `@ApiPost(path)`.
- Default route flow: `@Public()` chỉ bỏ qua ApiKeyGuard; `@Allowanonymous()` bỏ qua **cả** ApiKey và JWT (dùng cho auth public).
- Frontend chỉ thêm route mới vào `middleware.ts` matcher khi cần bảo vệ.
- DTO field bắt buộc dùng `!:` (definite assignment) vì strict mode.
- Không dùng card shadow — thay bằng border `border-apple-hairline` (theo `DESIGN.md`).
- Active state thống nhất `active:scale-95` cho mọi nút/link.
- Mỗi feature module mới phải:
  1. Import `TypeOrmModule.forFeature([...])`
  2. Wrap controller bằng `@UseGuards(RolesGuard)` nếu có route admin-only
  3. Đăng ký vào `AppModule.imports` đúng thứ tự dependency (vd. Exam đứng sau Vocabulary)
  4. Service mở rộng `BasePostgresService<Entity, Dto>` khi entity là Postgres + có audit
  5. Cập nhật `DONE.md` (mục Round N) ngay khi build pass

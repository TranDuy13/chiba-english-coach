# ĐÃ LÀM — Chiba English Coach

Tổng hợp những module/endpoint/UI đã build. Đọc tài liệu này trước khi mở thêm module mới để biết hệ thống đã có sẵn gì và bám theo convention.

**Round 1 (MVP)**: Auth + Vocabulary + Flashcard + Notebook + Admin shell
**Round 2**: Report (5 lượt → ẩn) + Exam (config + làm bài + BXH) + Achievement (danh hiệu theo điểm)
**Round 3**: UGC Moderation (user → pending → admin duyệt + cộng điểm) + Learning Analytics (timeseries + biểu đồ)
**Round 4**: Arena 1v1 (Socket.IO matchmaking + real-time 5 câu / 60s) + Xuất PDF sổ tay (print-page, không cần lib server)
**Round 5**: Arena history & ELO ranking (lưu trận vào Postgres + công thức ELO K=24 + trang /arena/history + BXH ELO)
**Round 6 (UX)**: TTS speed per-word (popover kiểu Google Translate) · Flashcard 3D flip + **swipe trái/phải** + **mũi tên hai bên card** + **Listen mode (nghe → đoán nghĩa, 4 đáp án)** + auto-pronounce + keyboard shortcuts · Tabs "Ôn hôm nay" / "Toàn deck" / "Đã thuộc" + "Học lại" + "Ôn ngay" · **"Thêm từ" inline** trong Flashcard / Notebook · **Auto-pin contribute vào sổ tay** tác giả · **"Ôn tập" từ Notebook** → flashcard (in-page session) · Daily streak · Dark-mode toggle · **/games: Word Search + Dictation** · **UI refresh** (DecorBlobs + gradient tiles + colorful headers) · **Header trim + FeatureDrawer** floating bên trái (Compass) · **PageHero** chuẩn hoá mọi trang user · **Arena polish** (idle/queue/done gradient + per-question breakdown + lưu sổ tay + random LRU chống lặp) · **"Theo ngày" view** Notebook/Deck/Mastered · **Landing page chuyên nghiệp** (7 feature section + mock visuals)

**Round 7**: Game Hangman (Người treo cổ) — đoán chữ cái + 3 gợi ý/lượt + lưu sổ tay khi kết thúc + BXH theo tổng điểm tích lũy (`modules/hangman`)

**Round 8**: Đề thi cấu trúc TOEIC/IELTS/Custom (admin soạn section + câu hỏi, audio GridFS, Listening/Reading tự chấm MCQ, Writing/Speaking lưu bài chấm tay) + Admin vocabulary filter (đếm theo trạng thái + lọc cấp độ)

Cập nhật lần cuối: 2026-05-19.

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
- **Arena ELO (Round 5)**: Mỗi user có `arenaRating` seed 1000 + `arenaWins / arenaLosses / arenaDraws`. Công thức ELO chuẩn K=24: `expected = 1/(1+10^((rOpp-rSelf)/400))`, `delta = K*(actual − expected)` với actual = 1/0.5/0. Bottom-cap rating ở 100. Trận sau khi finalize được persist vào `ArenaMatchEntity` (id, matchId unique, cả hai player + điểm + delta + winnerUserId).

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

## 8. Round 5 — Modules đã build thêm

### 8.1 Backend (`backend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `modules/user/entities/user.entity.ts` | Thêm 4 cột: `arenaRating int default 1000` (indexed), `arenaWins/arenaLosses/arenaDraws int default 0`. |
| `modules/user/user.service.ts` | `PublicUser` thêm `arenaRating + arenaWins/Losses/Draws`. `toPublic` chiếu các cột với default fallback.<br>• `applyArenaOutcome(userId, ratingDelta, outcome)` — atomic update, cap rating ≥ 100, tăng W/L/D theo outcome.<br>• `arenaLeaderboard(limit)` — sort `arenaRating DESC`.<br>• Thêm type `ArenaOutcome = "win"|"loss"|"draw"`. |
| `modules/arena/entities/arena-match.entity.ts` | Postgres entity `arena_matches` lưu mỗi trận: `matchId` unique, `playerA/B Id+displayName+correct+totalMs+ratingDelta`, `winnerUserId nullable` (null = hoà), `reason` optional. Indexes `(playerAId)`, `(playerBId)`, `(created)`. |
| `modules/arena/arena.service.ts` | • Inject thêm `UserService` + `Repository<ArenaMatchEntity>`.<br>• `finalize` đổi thành `async` — tính ELO, gọi `applyArenaOutcome` cho cả hai bên (Promise.all), persist `ArenaMatchEntity`. Errors swallowed + logged để không phá flow real-time.<br>• `advance` cũng async (gọi `finalize`).<br>• `handleDisconnect` async.<br>• `eloDelta(self, opponent, outcome)` — chuẩn ELO `K=24`, làm tròn integer.<br>• `history(userId, limit)` — query `(playerAId = userId OR playerBId = userId)`, sort `created DESC`. |
| `modules/arena/arena.gateway.ts` | `handleDisconnect`, `advanceMatch` đổi sang async + `await`. Question timer dùng `void this.advanceMatch(...)`; match timer dùng IIFE async để chờ `finalize` xong rồi emit `arena:end`. |
| `modules/arena/arena.controller.ts` (mới) | REST endpoints song song gateway:<br>`POST /arena/history` (`@CurrentUser`) → 20 trận gần nhất.<br>`POST /arena/leaderboard` → top ELO toàn hệ thống. |
| `modules/arena/arena.module.ts` | Thêm `TypeOrmModule.forFeature([ArenaMatchEntity])` + đăng ký `ArenaController`. |

### 8.2 Frontend (`frontend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `lib/types.ts` | `PublicUser` thêm 4 trường arena. Thêm `ArenaMatchRow` (đối xứng entity backend). |
| `lib/services.ts` | `arenaService.history(limit)` + `arenaService.leaderboard(limit)`. |
| `app/arena/page.tsx` | Header thêm "ELO card" bên phải (rating + W/L/D) + link `Lịch sử`. |
| `app/arena/history/page.tsx` (mới) | 2 cột: 20 trận gần nhất (W/L/D chip + delta ELO màu xanh/đỏ/grey) + Top ELO 10 user (huy chương top 3, đánh dấu "(bạn)"). |
| `app/profile/page.tsx` | Profile card hiển thị thêm hàng `ELO Đấu trường: <rating> (WLD)`. |

### 8.3 Routes mới

| Route | Audience | Mô tả |
| --- | --- | --- |
| `/arena/history` | user | Lịch sử đối kháng + BXH ELO |

### 8.4 Lưu ý integration

- **Migration**: vì 4 cột arena được thêm vào `UserEntity` và bảng `arena_matches` mới, dev có `synchronize: true` nên TypeORM tự ALTER TABLE; production phải tạo migration thủ công (script gợi ý: `ALTER TABLE users ADD COLUMN arenaRating int NOT NULL DEFAULT 1000, …` + `CREATE TABLE arena_matches …`).
- **ELO bottom cap = 100** để tránh rating tụt xuống quá thấp / âm. Nếu muốn áp dụng "decay" cho người không chơi, viết thêm cron service.
- **Disconnect counts as full loss**: nếu cả 2 chưa trả lời câu nào, ELO vẫn dịch chuyển vì outcome đã xác định bởi winnerUserId (server chọn người còn lại làm winner). Có thể tinh chỉnh thành "no rating change" nếu match < N câu được trả lời.
- Trang `/arena` đang dùng `useAuth().user` → snapshot tại thời điểm trang render. Sau khi đấu xong, ELO mới chưa reflect cho tới khi `AuthBootstrap.refresh()` lần sau hoặc reload trang. Có thể bật `refresh()` ngay sau `arena:end` để cập nhật chip realtime.

---

## 9. Round 6 — Modules đã build thêm (UX-focused)

### 9.1 Backend (`backend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `modules/flashcard/flashcard.service.ts` | • `mastered(userId, page, limit)` — paginate progress đã thuộc, eager join vocabulary.<br>• `relearn(userId, vocabularyIds[])` — UPDATE `box=1, correctStreak=0, mastered=false, nextReviewAt=NOW()` cho các id chọn.<br>• `allInDeck(userId, { page, limit, status? })` — paginate **tất cả** thẻ trong deck của user; `status` optional ∈ `due | learning | mastered` để lọc tab. |
| `modules/flashcard/flashcard.controller.ts` | Thêm 3 endpoint: `POST /flashcard/mastered`, `POST /flashcard/relearn`, `POST /flashcard/deck`. Tất cả `@CurrentUser`-bound, không cần admin role. |

### 9.2 Frontend (`frontend/src`)

| Vị trí | Mô tả |
| --- | --- |
| `stores/preferences.store.ts` (mới) | Zustand persist `{ ttsRate, ttsLang, autoPronounce }` (default `1×`, `en-US`, auto-pronounce ON). Bốn rate cố định `TTS_RATES = [0.25, 0.5, 1, 2]`. |
| `stores/streak.store.ts` (mới) | Daily streak Duolingo-style. `bump()` chỉ tăng một lần / calendar day (UTC ISO date); gap >= 2 days reset về 1. Trả `{ current, longest, lastDay }`. |
| `lib/use-speak.ts` (mới) | Hook `useSpeak()` → `{ speak(text), rate }` — wrap `SpeechSynthesisUtterance` áp dụng rate + lang từ preferences store. |
| `components/speak/speak-button.tsx` (mới) | **Per-word** speak button (theo style Google Translate). Layout `[ 🔊 1× ] [ ▾ ]` — nửa trái phát ở rate hiện tại, nửa phải mở Popover 4 rate (label: rất chậm / chậm / thường / nhanh). Click rate trong popover sẽ set preference + replay ngay. Variant `inline` (header card) hoặc `lg` (mặt thẻ flashcard). |
| `components/shell/preferences-controls.tsx` | Gỡ pill TTS speed (theo yêu cầu user — chỉnh per-word, không chỉnh global). Chỉ còn icon Sun/Moon dark-mode toggle. |
| `components/theme-provider.tsx` (mới) | Wrap `next-themes/ThemeProvider` (attribute=class, defaultTheme=light, enableSystem). |
| `app/layout.tsx` | Mount `<ThemeProvider>` + `suppressHydrationWarning` trên `<html>`. |
| `components/shell/site-header.tsx` | Thêm `StreakChip` (icon `Flame` + số ngày, chỉ hiện khi `current > 0`) + `PreferencesControls` (dark toggle). |
| `app/learn/vocabulary/page.tsx` | Card từ vựng — thay icon Volume2 + `useSpeak` bằng `<SpeakButton text={vocab.word} />`. |
| `app/notebook/page.tsx` | Card sổ tay — thay icon Volume2 bằng `<SpeakButton>`. |
| `app/flashcard/page.tsx` | **Refactor lớn**:<br>• Top-level tabs **Ôn hôm nay** / **Toàn deck** / **Đã thuộc** (mỗi tab là component riêng `StudyMode` / `DeckMode` / `MasteredMode`).<br>• FlashcardPage giữ shared `customQueue?: FlashcardDue[] \| null`. Khi user bấm "Ôn ngay" từ Toàn deck / Đã thuộc, set queue + chuyển tab sang `study`. Bấm tab "Ôn hôm nay" sẽ clear customQueue.<br>• `StudyMode({customQueue, onExitCustom})`: card flip 3D (`rotateY`, `backfaceVisibility`, perspective 1200px) → click thẻ hoặc Space để lật. Banner "Phiên ôn tuỳ chọn" + nút Thoát khi `isCustomSession`. Auto-pronounce mặt trước sau 150ms khi card mới xuất hiện (toggle BẬT/TẮT inline). Keyboard shortcuts: `Space` lật, `1` chưa thuộc, `2` đã thuộc, `P` phát âm, `←/→` chuyển thẻ. 2 nút Prev/Next (ChevronLeft/Right) bên cạnh chỉ số (idx+1 / total) cho phép duyệt qua queue không cần review. Streak tự `bump()` sau mỗi review.<br>• `DeckMode({onStudy})`: paginated 100 thẻ, filter sub-tabs (Tất cả / Đến hạn / Đang học / Đã thuộc), badge trạng thái + box + ngày đến hạn. Mỗi thẻ có icon BookOpen "Ôn thẻ này"; header có nút "Ôn cả tab (N)".<br>• `MasteredMode({onStudy})`: multi-select checkbox + 2 action: "Ôn (N)" (chạy lại phiên flashcard, không reset) và "Học lại (N)" (gọi `relearn(ids)` reset về box 1). Mỗi thẻ cũng có icon BookOpen ôn ngay. |

### 9.3 Tính năng UX mới

- **TTS speed per-word**: Popover next to mỗi pronunciation button — gồm 4 mức `0.25× / 0.5× / 1× / 2×` kèm nhãn tiếng Việt. Lựa chọn lưu vào `usePreferences` (Zustand persist) → tất cả SpeakButton tự đồng bộ.
- **Flashcard flip animation**: 3D rotateY với easing Apple `cubic-bezier(0.28, 0, 0.27, 1)`. Front/back layered absolute với `backfaceVisibility: hidden`.
- **Auto-pronounce**: Toggle "Auto BẬT/TẮT" nhỏ ngay dưới progress bar, lưu vào preferences.
- **Keyboard shortcuts**: hint dòng cuối (`Space lật · 1 chưa thuộc · 2 đã thuộc · P phát âm · ←/→ chuyển thẻ`).
- **Daily streak (🔥)**: Tự tăng sau mỗi review. Chip cam trong header.
- **Dark mode**: Icon Sun/Moon trong header → toggle next-themes (`.dark` class).

### 9.4 Lưu ý integration

- `SpeakButton` không tự dùng `useSpeak` cho dropdown items — nó tạo `SpeechSynthesisUtterance` trực tiếp với rate vừa được chọn, sau `requestAnimationFrame` để store kịp cập nhật. Cần Popover sticky open cho đến khi user click chọn rate.
- `StreakChip` ẩn khi `current = 0` (avoid clutter). Long-term: thêm trang `/streak` show calendar heatmap.
- `auto-pronounce` chỉ kích hoạt mặt **trước** thẻ — không tự đọc khi user lật ra mặt sau (Vietnamese meaning).
- Khi user thêm từ vào deck (`vocabularyService.add` ở `/learn/vocabulary`), thẻ mới có `nextReviewAt = NOW()` → xuất hiện ngay ở tab **Ôn hôm nay** **và** **Toàn deck → Đến hạn**. Trước Round 6 user phàn nàn "không biết từ vừa thêm đi đâu" — đã giải quyết bằng tab Toàn deck.

### 9.5 Round 6 patch — Notebook-first contribute flow

| Vị trí | Mô tả |
| --- | --- |
| `backend/modules/vocabulary/vocabulary.module.ts` | Import `NotebookModule` để inject `NotebookService`. |
| `backend/modules/vocabulary/vocabulary.service.ts` | `createForUser` sau khi save thành công sẽ gọi `notebookService.add(authorId, savedVocab.id, "Đóng góp của tôi")` trong try/catch (idempotent — bỏ qua nếu trùng). User contribute → vào sổ tay riêng ngay, vẫn `status='pending'` (không hiện ở `/learn/vocabulary` public). |
| `backend/modules/flashcard/flashcard.service.ts` | `studyVocabularies(userId, vocabularyIds)` — upsert deck rồi return `FlashcardDue[]` theo đúng thứ tự caller. |
| `backend/modules/flashcard/flashcard.controller.ts` | `POST /flashcard/studyVocabs` body `{ vocabularyIds }`. |
| `frontend/stores/study-session.store.ts` (mới) | Zustand non-persisted: `{ queue, label, setQueue, consume }`. Dùng cho cross-route handoff Notebook → Flashcard. `consume()` lấy snapshot + clear ngay (tránh replay khi reload/quay lại). |
| `frontend/lib/services.ts` | `flashcardService.studyVocabs(ids)`. |
| `frontend/components/vocabulary/add-vocabulary-dialog.tsx` (mới) | Reusable `<AddVocabularyDialog onCreated?/>`. Form giống `/learn/contribute` (word, IPA, partOfSpeech, meaning, example, topic, level). Toast khác nhau cho admin (duyệt ngay) vs user thường (vào sổ tay chờ duyệt). |
| `frontend/app/notebook/page.tsx` | Header thêm 2 nút lớn: **Ôn tập** (gọi `studyVocabs(ids)` → `setQueue` → `router.push("/flashcard")`) và **Thêm từ** (mở dialog, reload list khi created). Mỗi card hiển thị badge trạng thái `Đã duyệt / Chờ duyệt / Bị từ chối / Đã ẩn` lấy từ `vocabulary.status` (chỉ hiện badge nếu không phải `approved` để giảm noise). Sub-title nói rõ "Từ vựng bạn tự thêm sẽ chỉ hiện ở đây cho đến khi admin duyệt." |
| `frontend/app/flashcard/page.tsx` | • Header thêm `<AddVocabularyDialog>` góc phải.<br>• Trên mount: `consumeSession()` → nếu có queue thì set customQueue + customLabel ("Sổ tay") + chuyển tab `study`.<br>• `StudyMode` nhận thêm `customLabel`. Banner phiên tuỳ chọn hiển thị "Phiên ôn tuỳ chọn · từ Sổ tay — N thẻ".<br>• Card flip wrap trong `motion.div drag="x" dragSnapToOrigin` — vuốt **phải > 120px** = correct, vuốt **trái > 120px** = wrong (chỉ kích hoạt khi `flipped`, không trigger nếu chưa lật). |

### 9.6 Flow đóng góp mới (end-to-end)

1. User bấm **Thêm từ** ở bất kỳ trang nào (Notebook / Flashcard / `/learn/contribute`).
2. Backend: `VocabularyEntity` lưu `status='pending'` + `NotebookItemEntity` cho author tự động được tạo.
3. User thấy ngay trong Notebook (badge `Chờ duyệt`). `/learn/vocabulary` public vẫn ẩn vì filter `status='approved'`.
4. Admin vào `/admin/vocabulary` filter `pending` → bấm ✓ duyệt → `vocabulary.status='approved'` + author nhận +1 điểm.
5. Từ trở thành global ở `/learn/vocabulary`. Vẫn còn trong sổ tay author.

### 9.7 Listen mode + side arrows + Games

| Vị trí | Mô tả |
| --- | --- |
| `app/flashcard/page.tsx` — StudyMode | Mode switcher `Lật thẻ` ⟷ `Nghe → đoán nghĩa`. Khi vào Listen, hiển thị `<ListenCard>` thay cho flip card. 2 nút mũi tên overlay trái/phải bên hông card (kích thước 40px, halo background + border, disabled ở đầu/cuối queue) — bấm nhanh để chuyển thẻ không cần review. |
| `app/flashcard/page.tsx` — `<ListenCard>` (mới) | Auto-play phát âm khi mount + nút Volume lớn để nghe lại. 4 đáp án trắc nghiệm (correct + 3 distractor lấy từ `queue`, padding nếu queue ngắn). Đúng → flash xanh → `onAnswer("correct")` sau 600ms; Sai → flash đỏ + reveal đáp án đúng + nút "Tiếp" để gửi `onAnswer("wrong")`. |
| `lib/word-search.ts` (mới) | Pure utilities: `generatePuzzle(words, size)` (random place H/V + reversed, longest-first, max 80 attempts mỗi từ), `cellsFor(placement)`, `lineLetters(grid, start, end)` (xác định cells trên đường thẳng), `matchWord(letters, words)` (so xuôi + ngược). Không động đến React. |
| `app/games/layout.tsx` + `app/games/page.tsx` | Layout dùng SiteHeader. Index card cho mỗi game. |
| `app/games/word-search/page.tsx` | Lưới 12×12, source `deck` hoặc `notebook` (tabs). Touch + mouse drag chọn cells (`onPointerDown`/`Move`/`Up` + `elementFromPoint` cho touch). Chỉ chấp nhận selection thẳng hàng / cột. Highlight cells xanh khi tìm được; sidebar liệt kê words với meaning reveal. Win screen + nút "Lưới mới". |
| `app/games/dictation/page.tsx` | Session 10 câu lấy random từ deck/notebook. Auto-play khi mount + nút nghe lại. Input gõ → `normalize` (NFD strip diacritics + lowercase + punctuation strip + collapse whitespace) → so với word. Sai sẽ reveal correct + meaning + cho phép tiếp. Cuối session: summary chi tiết từng câu (✓/✗ + nội dung gõ sai). Có nút "Xem gợi ý" hiện độ dài + chữ cái đầu. |
| `components/shell/site-header.tsx` | Nav user thêm `Trò chơi` (`/games`, icon `Gamepad2`). |
| `middleware.ts` | `PROTECTED_PREFIXES` + matcher thêm `/games`. |

### 9.13 Word Search patch — mobile swipe + nguồn kho từ vựng + actions

User feedback (mobile): vuốt chọn hàng ngang/dọc trong Word Search 12×12 bị **scroll trang** thay vì chọn ô. Kèm yêu cầu: thêm nguồn "ngẫu nhiên từ kho từ vựng" (mặc định), **không trùng từ**, mỗi lưới ~7 từ, và cho hiện nghĩa + thêm vào sổ tay ngay trong game.

| Vị trí | Mô tả |
| --- | --- |
| `app/games/word-search/page.tsx` — mobile swipe fix | React gắn listener `touchstart/touchmove` ở chế độ **passive** nên `e.preventDefault()` vô tác dụng → thêm `touch-none` (`touch-action: none`) lên container lưới + từng ô để trình duyệt không cuộn. Chuyển handler `onTouchMove` lên **container** (track ngón tay bằng `elementFromPoint` liên tục), bỏ `preventDefault` thừa ở mỗi nút, gọn lại `onTouchStart`. |
| `app/games/word-search/page.tsx` — nguồn `store` | Thêm `Source` thứ 3 `store` → tab "Ngẫu nhiên" gọi `vocabularyService.sample(120)` lấy từ ngẫu nhiên toàn kho. **Mặc định** `useState<Source>("store")`. Cập nhật description hero + empty-state message theo 3 nguồn. |
| `app/games/word-search/page.tsx` — chống trùng | Khử trùng trong 1 lưới theo `normalizeWord` (giữ occurrence đầu). LRU `recentWords` (ref, cap 60) — ưu tiên từ chưa dùng, chỉ tái dùng khi không đủ từ mới; cập nhật sau mỗi lưới → "Lưới mới" không lặp. Mỗi lưới lấy tối đa **7 từ** (trước 10). |
| `app/games/word-search/page.tsx` — actions per-word | `WordItem` thêm `id` (vocabularyId). Mỗi từ ở sidebar có nút 👁 (`Eye`) bật/tắt hiện nghĩa kể cả khi chưa tìm ra (state `revealed`, reset theo lưới); nút thêm sổ tay (`BookmarkPlus` → `Loader2` khi đang lưu → `BookmarkCheck` xanh + toast khi xong, `disabled` chống bấm trùng, lỗi `ApiError` hiện toast). |

### 9.16 Streak Heatmap — biểu đồ chuỗi học kiểu GitHub

User request: làm **heatmap streak** hiển thị 26 tuần (~6 tháng) hoạt động ôn Flashcard. Mount ở `/learn/analytics`, `/profile`, và `/` (landing — dùng mockup giới thiệu tính năng, không fetch dữ liệu thật).

**Cơ chế render heatmap thật (`StreakHeatmap`):**

1. **Fetch dữ liệu** (`useEffect` trong `components/learn/streak-heatmap.tsx`): gọi `flashcardService.timeseries(weeks * 7)` → server trả mảng `{ date, reviewed, mastered }` cho từng ngày (cap 366 ngày sau khi bump). Có `cancelled` flag để tránh setState sau unmount.
2. **Xếp ô vào grid 7 hàng × N cột** (`buildColumns`): lấy weekday của `data[0]` (0=CN..6=T7), pad phần đầu cột đầu tiên bằng `null` để mỗi cột là một tuần bắt đầu từ Chủ nhật. Slice theo bước 7 → mảng cột.
3. **Bucket màu theo lượt ôn** (`bucket`): 0 → level 0 (xám), 1-2 → level 1 (emerald-200), 3-5 → 2, 6-9 → 3, ≥10 → 4 (emerald đậm nhất). Bảng `LEVEL_CLASS` ánh xạ level → class Tailwind có biến thể dark.
4. **Tính stats** (`deriveStats`): walk từ cuối mảng về đầu, nếu ô cuối (hôm nay) trống thì skip 1 lần để chưa kịp ôn sáng không cắt chuỗi. Đếm chuỗi liên tiếp = `current`. Quét toàn bộ data tính `longest`. `total` + `activeDays` cộng dồn.
5. **Render UI**: hàng stat-pill (Chuỗi hiện tại / Kỷ lục / Tổng) — tháng labels (chỉ in tháng ở cột chứa ngày 1–7) — cột weekday sparse (T2/T4/T6) — lưới ô 12×12px gap 2px (mỗi ô có `title` cho tooltip native) — legend Ít → Nhiều. Container có `overflow-x-auto` để cuộn ngang trên mobile.

**Backend bump cap:**

| Vị trí | Mô tả |
| --- | --- |
| `backend/src/modules/flashcard/flashcard.controller.ts` — `timeseries` | Tăng cap `days` từ **180 → 366**. Lý do: 26 tuần = 182 ngày (vượt 180 cũ); để chỗ cho heatmap 52 tuần tương lai. Min vẫn 7. |

**Frontend:**

| Vị trí | Mô tả |
| --- | --- |
| `components/learn/streak-heatmap.tsx` (mới) | Component tái sử dụng. Props: `weeks` (default 26), `className`. Tự fetch `timeseries(weeks*7)`, build grid 7×N, render hàng StatPill + tháng labels + grid + legend. Tooltip native qua attribute `title="dd/MM/yyyy — N lượt"`. Mobile: scroll ngang. Empty state khi không có lượt ôn nào trong khoảng. |
| `app/learn/analytics/page.tsx` | Thêm `<section>` "Heatmap chuỗi học" ngay trước biểu đồ Area, render `<StreakHeatmap weeks={26} />`. Biểu đồ Area giữ nguyên cho range 7/30/90 ngày. |
| `app/profile/page.tsx` | Thêm `<section>` "Chuỗi học của bạn" giữa card user-info và form chỉnh sửa. Bỏ import `PageHero` không dùng. Tăng `max-w-2xl → max-w-3xl` để heatmap có chỗ thở. |
| `app/page.tsx` (landing) — feature "Streak & Heatmap" | **Không fetch dữ liệu thật** ở landing (page server-rendered, có cả user chưa login). Thay `StreakMock` → `HeatmapMock` cho feature section thứ 6, update copy: eyebrow "Streak & Heatmap", title "Nhìn cả hành trình học trong một biểu đồ", bullets nói về heatmap 7×26 + tự tính chuỗi + xuất hiện ở 3 trang. CTA → `/learn/analytics`. Hero stack vẫn giữ `StreakMock` (kích thước nhỏ, hợp parallax). |
| `components/landing/feature-mocks.tsx` — `HeatmapMock` (mới) | Mockup tĩnh: card gradient orange→rose + Flame icon animate + stat header (42 ngày / kỷ lục 58 / 312 lượt) + tháng labels (Th1–Th4 ở 4 cột mốc) + lưới 7×18 hard-coded pattern (`PATTERN[][]` với intensity 0–4, sparse → dense về cuối) + ô "hôm nay" có `motion.span` pulse opacity + ring vàng + legend Ít/Nhiều. Mirrors look của `<StreakHeatmap />` thật để user thấy mockup ≈ thành phẩm. |

**Lý do dùng mockup ở landing thay vì component thật:**
- Landing là route public, request `timeseries` từ visitor chưa login sẽ 401 → toast lỗi spam UX.
- Mockup deterministic luôn render đẹp (chuỗi dài đều, hot tail) — bán được tính năng tốt hơn ảnh chụp tài khoản trống.
- `HeatmapMock` chia sẻ palette + structure với `StreakHeatmap` thật → khi user đăng nhập và vào /profile hoặc /learn/analytics sẽ thấy đúng cái mình được hứa.

### 9.15 Word Search patch — đè chéo từ để tăng độ khó

User feedback: Word Search dễ quá vì các từ rải rác trong lưới, không đè/giao nhau. Yêu cầu giữ nguyên hướng ngang/dọc (không thêm đường chéo) nhưng để các từ chồng nhau ở các chữ cái trùng.

**Cách hoạt động render lưới (giải thích):**

1. **Khởi tạo grid rỗng** (`generatePuzzle` trong `lib/word-search.ts`): tạo ma trận `size × size` (mặc định 12×12) toàn ô rỗng (`""`).

2. **Sắp xếp từ theo độ dài giảm dần**: từ dài đặt trước vì khó nhét hơn. Sau khi normalize (uppercase + bỏ ký tự không phải A–Z), dedupe và lọc bỏ từ ngắn quá / dài quá size.

3. **Đặt từng từ với `tryPlace` — ưu tiên đè nhau**: với mỗi từ, thử **tối đa 200 lần** (tăng từ 80) các vị trí ngẫu nhiên:
   - Bốc ngẫu nhiên hướng `H` (ngang) hoặc `V` (dọc) + reversed (xuôi/ngược).
   - Bốc `row`, `col` sao cho cả từ nằm trong lưới (`maxRow/maxCol` theo hướng).
   - Duyệt từng ô của placement: nếu ô đã có chữ **khác** chữ cần đặt → loại bỏ ứng viên; nếu **trùng** chữ → tăng `overlaps` (chính là điểm "chồng" với từ đã đặt).
   - Giữ lại ứng viên `best` có `overlaps` lớn nhất. **Early-break** khi gặp `overlaps >= 2` (giao 2 chữ trở lên là đủ "ngon", thoát sớm để gen nhanh).
   - Khi vòng lặp kết thúc, commit `best.placement` vào grid (ghi đè những ô rỗng, giữ nguyên ô đang trùng — đó chính là điểm giao).

4. **Fill phần còn trống** bằng chữ A–Z random để các từ ẩn hoà lẫn vào nhiễu.

5. **Render UI** (`app/games/word-search/page.tsx`):
   - `grid.flatMap` thành các nút `<button>` (12×12=144 ô) trong CSS grid `gridTemplateColumns: repeat(N, 1fr)`.
   - State drag `start` + `hover` cập nhật theo `onPointerDown` / `onPointerEnter` (mouse) hoặc `onTouchMove` ở container + `elementFromPoint` (mobile).
   - `lineLetters(grid, start, hover)` chỉ chấp nhận selection cùng hàng hoặc cùng cột → trả về `letters` + `cells`. Highlight `inSel` bằng `bg-primary/15`.
   - `onPointerUp` gọi `matchWord(letters, words)` — so cả xuôi + ngược với danh sách từ. Nếu trúng và chưa found → thêm vào `Set found` + toast.
   - `foundCells` derive từ `placements` của các từ đã tìm → tô xanh `bg-emerald-100`. **Vì các từ giờ giao nhau, một ô có thể thuộc nhiều placement — vẫn xanh đúng vì chỉ cần một placement nào đó được found là ô đó vào set.**

| Vị trí | Mô tả |
| --- | --- |
| `lib/word-search.ts` — `tryPlace` rewrite | Thay vì lấy placement hợp lệ đầu tiên, gom **best candidate** theo `overlaps` (số chữ trùng với grid hiện tại). Vòng lặp `maxAttempts=200`, early-break khi `overlaps >= 2`. Nếu không có cặp nào giao thì vẫn fallback về ứng viên hợp lệ đầu tiên. Commit chỉ ghi ô rỗng (giữ chữ đang trùng), tạo điểm giao thực sự giữa các từ. |
| `lib/word-search.ts` — docstring | Cập nhật mô tả module: "prefers placements that overlap existing letters so words cross each other". Type `Direction` vẫn `"H" \| "V"` (không thêm chéo theo yêu cầu chốt). |
| `app/games/word-search/page.tsx` — description hero | Cập nhật `description`: "Tìm các từ ẩn theo hàng / cột (xuôi hoặc ngược) — **các từ có thể đè chéo lên nhau**." để người chơi biết trước cơ chế mới. |

### 9.14 Dictation patch — fix Enter double-submit + TTS speed + nguồn kho từ vựng

User feedback: sang câu 2 đôi khi đã hiện `Bạn gõ: ""` (sai với input rỗng) ngay trước khi gõ. Kèm yêu cầu: thêm chọn tốc độ phát âm theo từ + thêm nguồn "kho từ vựng" + nút "Thêm vào sổ tay" khi chơi nguồn random (vì các từ đó chưa nằm trong deck/notebook).

| Vị trí | Mô tả |
| --- | --- |
| `app/games/dictation/page.tsx` — fix double-submit | Bỏ `<form onSubmit>` (vì nút "Kiểm tra" là `type="submit"`, mỗi lần sang câu mới nút đó focus lại + bất kỳ Enter ngầm nào cũng auto-submit câu rỗng → mark wrong với `attempt=""`). Thay bằng `<div>` + single `<Button type="button">` toggle giữa "Kiểm tra" / "Tiếp" qua `onClick`. Input có `onKeyDown` xử lý Enter tường minh: chỉ submit khi `result===null`, advance khi đã có result. `submitGuess` thêm guard `input.trim().length === 0 → return` để không tự chấm sai chuỗi rỗng. |
| `app/games/dictation/page.tsx` — TTS speed | Đọc `ttsRate` + `setTtsRate` từ `usePreferences` (persist localStorage). Dải pill `0.25x / 0.5x / 1x / 2x` (`TTS_RATES`) ngay dưới nút loa: bấm pill → set rate + `speak(word)` để nghe lại tốc độ mới. Tốc độ áp dụng cho cả auto-play khi sang câu mới. Đồng bộ giữa các page dùng cùng store. |
| `app/games/dictation/page.tsx` — nguồn `store` | `Source` thêm `"store"` → tab "Kho từ vựng" gọi `vocabularyService.sample(120)`. Dedupe theo `normalize(word)` (giữ occurrence đầu) trước khi `slice(SESSION_SIZE)` — không lấy trùng giữa deck/notebook. Empty-state copy 3 nhánh. |
| `app/games/dictation/page.tsx` — nút "Thêm vào sổ tay" | Hiển thị khi `source === "store"` ở khối kết quả (sau pill ✓/✗). State `saved: Set<string>` + `saving: Set<string>` keyed theo `vocabularyId`. Click → `notebookService.add(vocab.id)` với feedback `BookmarkPlus → Loader2 → BookmarkCheck`. Lỗi `ApiError.status === 409` (đã có) hiện toast info + đánh dấu saved; lỗi khác hiện toast error. |

| Vị trí | Mô tả |
| --- | --- |
| `components/shell/page-hero.tsx` (mới) | Shared hero block: chip gradient + title + optional gradient accent slice + back link + actions + meta + DecorBlobs nền. 6 tone (`sky / rose / emerald / violet / amber / fuchsia`) đồng bộ giữa các trang. |
| `components/shell/feature-drawer.tsx` (mới) | Floating left-bottom button (Compass icon, gradient sky→indigo→fuchsia, shadow lớn) mở `<Sheet side="left">` chứa **toàn bộ tính năng** chia 6 nhóm: Học tập / Thử thách / Trò chơi / Cộng đồng / Cá nhân / Quản trị. Mỗi item có icon gradient riêng + description. Auto-close khi đổi route. Hiện streak + danh hiệu + điểm đóng góp ở phần header drawer. |
| `components/shell/site-header.tsx` | Rebuild lớn:<br>• Trim nav xuống **4 mục** (Trang chính / Flashcard / Trò chơi / Sổ tay) — phần còn lại nằm trong FeatureDrawer.<br>• Logo: gradient ô vuông sky→indigo→fuchsia + tên app gradient text.<br>• Active state: gradient sky→indigo pill + white text + shadow (rõ ràng hơn).<br>• Streak chip: gradient amber→orange với fire icon trắng.<br>• Avatar bubble gradient + tách divider giữa các vùng. Logo + admin button + user card đều có border + backdrop-blur.<br>• Mobile fallback: horizontal scroll strip dưới logo cho 4 items.<br>• Header có `whitespace-nowrap` ở mọi label để không bao giờ wrap. |
| `app/{learn,flashcard,notebook,profile,arena,games}/layout.tsx` | Mount `<FeatureDrawer />` ngay sau `<main>` ở mọi layout user. Floating button luôn truy cập được. |
| `app/arena/page.tsx` | Refactor:<br>• Title đổi sang "Thi đấu nhanh" (accent "nhanh") — không còn wrap xấu.<br>• ELO card + Lịch sử button chuyển xuống `meta` row dưới description, có icon Trophy trong card + gradient text rating.<br>• Idle screen: gradient nền fuchsia→pink + 2 blob góc + icon Swords trong vòng tròn gradient lớn (size-20) với spring animation + title gradient + CTA gradient + hint ELO ±24.<br>• Queueing screen: gradient sky→indigo + spinner ring kép animate rotate.<br>• Done screen: gradient nền theo kết quả (emerald-win / amber-tie / rose-loss) + icon Crown/Swords/Trophy gradient + ScoreCard component có gradient text điểm khi thắng. |
| `app/{learn/vocabulary,learn/contribute,learn/exams,learn/analytics,arena,arena/history,profile,games/word-search,games/dictation}/page.tsx` | Header chuẩn hoá dùng `<PageHero>` — eyebrow chip gradient + gradient accent text trong title + DecorBlobs sau hero + back link với những trang con (game subpages, arena/history). Actions sang phải, không wrap chữ. |

### 9.12 Landing page chuyên nghiệp + Arena random fix

**Landing redesign**

| Vị trí | Mô tả |
| --- | --- |
| `components/landing/feature-mocks.tsx` (mới) | 7 visual mockup thuần (no data/router): `FlashcardMock` (thẻ 3D auto-flip loop), `ListenMock` (4 đáp án), `ArenaMock` (2 player vs + countdown), `NotebookMock` (list tim), `GamesMock` (4 ô game gradient), `LeaderboardMock` (BXH huy chương), `StreakMock` (7 ngày 🔥). Export thêm `<FeatureBullet>`. |
| `app/page.tsx` | Rewrite hoàn toàn: Hero 2-cột (copy + stacked parallax mocks) → Stats strip 4 ô → **7 FeatureSection** xen kẽ trái/phải (mỗi feature: chip gradient + title có accent gradient + 3 bullet check + CTA gradient + visual mock + nền `bg-gradient-to-br` riêng tone) → "4 bước bắt đầu" (numbered cards) → blockquote sứ mệnh → final CTA dark radial → footer. Mỗi section link thẳng tới route tính năng (`/flashcard`, `/arena`, `/notebook`, `/games`, `/learn/contribute`...). 7 tone palette `sky/violet/fuchsia/rose/emerald/amber/orange`. |

**Arena random fix (chống lặp từ giữa các trận)**

| Vị trí | Mô tả |
| --- | --- |
| `modules/vocabulary/vocabulary.service.ts` | `sampleApproved(limit, { topic?, level?, excludeIds? })` — thêm `excludeIds` → `WHERE v.id NOT IN (:...excludeIds)`. Backward-compat (exam vẫn gọi cũ). |
| `modules/arena/arena.service.ts` | • `recentByUser: Map<userId, vocabularyId[]>` LRU cap `RECENT_HISTORY=40`.<br>• `generateQuestions(players)` lấy union recent của **cả 2 player** làm `excludeIds`, sample pool lớn `max(50, 40)`, fallback bỏ exclude nếu corpus nhỏ, in-memory shuffle, slice 5.<br>• `markRecent(userId, ids)` append + dedupe + evict → mỗi trận xong cập nhật recent cho cả 2 → trận sau tự tránh.<br>• `enqueue` truyền `[opponent, player]` vào generateQuestions. |
| `app/arena/page.tsx` — `QuestionBreakdown` | Responsive fix: title luôn dòng đầu (`flex-1 min-w-0 break-words`), nút Sổ tay `shrink-0 whitespace-nowrap`; badge "Đáp án" xuống dòng riêng `break-words`; mỗi answer cell tách **2-hàng** (meta + choice text wrap full, `pl-7`, không truncate). Grid `lg:grid-cols-2` desktop. |

### 9.11 In-page flashcard session — Notebook không navigate

User feedback: chọn 2 từ rồi bấm "Ôn ngày" thì page nhảy sang `/flashcard` và phải ôn lại cả deck — không tiện trên mobile. Muốn render flashcard ngay trên `/notebook` với đúng selection.

| Vị trí | Mô tả |
| --- | --- |
| `components/flashcard/flashcard-session.tsx` (mới) | Component self-contained `<FlashcardSession queue label? onExit? onReview? />`. Tách flip-card + side arrows + swipe + auto-pronounce + keyboard shortcuts + done screen từ StudyMode. Reset state khi `queue` identity đổi. Không đụng tới shared store nào. |
| `app/notebook/page.tsx` | Bỏ `useRouter` + `useStudySession`. State mới `session: { queue, label } \| null`. Khi user bấm `Ôn`, gọi `flashcardService.studyVocabs(ids)` → `setSession({ queue, label })` → trang chuyển sang **session view full-page** (max-w-2xl, mobile-friendly): nút `← Quay lại sổ tay` + chip Ôn từ sổ tay + gradient title (theo label hoặc số từ đã chọn) + `<FlashcardSession>` ngay bên dưới. Bấm `Thoát` trong session hoặc nút back → set `null` → quay lại browse view + reload notebook (đồng bộ badge status). Day group dùng `bucket.label` ("Hôm nay" / "Hôm qua" / ...) làm session label để học sinh biết đang ôn ngày nào. |

Tại sao **không dùng Dialog**: user chủ yếu trên mobile, dialog trên iOS Safari thường có viewport bug + thanh địa chỉ che footer. State-swap full-page là pattern native-feel, scroll trượt mượt và phím back của trình duyệt trở nên thừa nhưng đỡ.

### 9.10 "Theo ngày" view + multi-select picker

User request: có nhiều từ trong sổ tay & deck — muốn lọc theo ngày để chọn nhanh các từ ôn lại.

| Vị trí | Mô tả |
| --- | --- |
| `lib/bucket-by-day.ts` (mới) | Pure util `bucketByDay<T>(items, getDate)` — group theo `YYYY-MM-DD` local, sort newest first, label tiếng Việt thân thiện (`Hôm nay`, `Hôm qua`, `N ngày trước`, `dd/mm/yyyy`). |
| `app/notebook/page.tsx` | View toggle **Theo ngày ⟷ Lưới**. Group theo `item.created`. Mỗi day-section có checkbox indeterminate ở header (chọn cả nhóm) + nút "Ôn cả nhóm" gọi `studyVocabs(dayIds)`. Mỗi card có checkbox riêng. **Sticky bottom bar** màu foreground hiện khi có selection: `Đã chọn N từ · Ôn ngay · Bỏ chọn`. Đầu trang có CTA `Ôn N từ` (theo selection) hoặc `Ôn tất cả`. |
| `app/flashcard/page.tsx` — `DeckMode` | Thêm view toggle + multi-select. Group theo `progress.lastReviewedAt ?? progress.nextReviewAt`. Header CTA tự đổi giữa `Ôn (N)` (khi có chọn) và `Ôn cả tab (N)` (khi không). Reset selection khi đổi filter status. |
| `app/flashcard/page.tsx` — `MasteredMode` | Thêm view toggle. Group theo `progress.lastReviewedAt`. Giữ multi-select hiện hữu cộng thêm day-level checkbox + "Ôn cả nhóm". |
| `app/flashcard/page.tsx` — `<ViewToggle>` + `<DayHeader>` (helpers) | Shared trong page: toggle `Theo ngày ⟷ Tất cả` + day section header (icon CalendarDays + checkbox indeterminate + count + nút "Ôn cả nhóm"). Tone `sky / emerald / rose` để phối với bối cảnh từng tab. |
| `app/flashcard/page.tsx` — `<DeckCard>` + `<MasteredCard>` (helpers) | Tách card render ra component riêng để dùng được cả 2 view (byDay & flat). Mỗi card có checkbox + click-row-to-toggle, badge status, nút Ôn ngay, SpeakButton. |

Luồng UX: user vào `/notebook` hoặc `/flashcard` tab Toàn deck / Đã thuộc → mặc định view `Theo ngày` → tick nhanh nguyên ngày (hoặc từng từ) → bấm `Ôn (N)` ở header hoặc sticky bar → mở phiên Flashcard với queue tuỳ chọn (qua `useStudySession`).

### 9.8 UI refresh — gradients + decorative blobs

User feedback: nguyên hệ trắng quá → sống lại bằng colorful gradients + decor blobs, không phá design system Apple.

| Vị trí | Mô tả |
| --- | --- |
| `components/decor/decor-blobs.tsx` (mới) | Reusable `<DecorBlobs variant="warm|cool|playful|fresh" />` — 3 motion blobs xếp lệch nhau ở 3 góc, animate `scale + opacity` chậm 12–16s, `blur-3xl`, `pointer-events-none`, `-z-10`. Mỗi variant là 1 bộ palette gradient. |
| `app/page.tsx` | Landing hero có `<DecorBlobs variant="playful" />` phía sau, headline 1 phần đổi sang `bg-gradient-to-r ... bg-clip-text text-transparent`. CTA button chính dùng gradient sky→indigo + `shadow-lg`. Feature tiles: 6 cards, mỗi card 1 cặp gradient riêng (cool / warm / fresh / amber / fuchsia / violet) + icon vuông gradient sáng + glow trắng góc. Final dark CTA tile có radial-gradient sky+fuchsia ở background. Hero thêm hàng pill "Streak / Leitner / Listen / Word Search / 1v1". |
| `app/learn/page.tsx` | Header có hàng chip màu (Sparkles primary + Flame amber + Trophy violet — ẩn nếu giá trị = 0). Stat card (3): mỗi card gradient nền + icon vuông gradient + giá trị tô màu tương ứng (rose/emerald/sky) + glow trắng góc. Quick action (6): card gradient corner-glow, icon vuông gradient (sky/rose/emerald/violet/fuchsia/amber); hover `-translate-y-1 + shadow-lg`. BXH section: nền gradient amber+orange, huy chương top 3 dùng gradient. |
| `app/games/page.tsx` | Index có DecorBlobs playful. Mỗi game tile gradient nền tone-on-tone + icon vuông gradient mạnh hơn + glow gradient blur 3xl ở góc trên phải + emoji to + badge backdrop-blur. Card sự kiện "Sắp có game mới" dạng dashed border. |
| `app/login/page.tsx`, `app/register/page.tsx` | Background đổi sang gradient page-level (sky→indigo cho login, rose→amber cho register) + DecorBlobs variant tương ứng. |
| `app/notebook/page.tsx` | DecorBlobs warm + chip header đổi sang gradient rose→pink full màu (icon Heart fill trắng). |
| `app/flashcard/page.tsx` | Chip header gradient sky→indigo + tiêu đề "Flashcard" dùng `bg-clip-text text-transparent`. Flip card front: gradient sky→indigo soft + blob góc trên phải. Flip card back: gradient emerald→teal soft + blob góc dưới trái. |

Convention sau patch này:
- Một section "trắng" được phép có **đúng một** decor element (blob hoặc radial-gradient) — không lạm dụng.
- Gradient text chỉ dùng cho 1 cụm trong tiêu đề chính, không dùng cho body/caption.
- Icon-vuông-gradient size 9–12 (`size-9` / `size-11` / `size-12`), shadow nhẹ `shadow-md`/`shadow-lg`.
- Mọi gradient đều có biến thể `dark:` để chế độ tối không bị màu pastel quá chói.

---

## 10. Điểm chưa làm (để bổ sung khi mở module mới)

| Phần PRD chưa làm | Backend nên đặt | Frontend nên đặt |
| --- | --- | --- |
| Email verification | `modules/auth`: thêm `EmailVerificationToken` schema (Mongo hoặc PG), endpoint `requestVerify / confirmVerify`. Khi chưa verify → chặn `vocabulary/create`. | flow `/verify-email` |
| Reset password | Token-based reset, dùng chung infra với verify. SMTP qua nodemailer hoặc dịch vụ ngoài. | trang `/forgot-password`, `/reset-password` |
| ~~Soạn đề thi thủ công (thay vì sample tự động)~~ | ✅ **Done (Round 8)** — `exam_sections` + `exam_questions`, format TOEIC/IELTS/Custom, `startAttempt` snapshot section khi format ≠ vocab | ✅ `/admin/exams/[id]/sections` editor + take page structured |
| Admin chấm tay Writing/Speaking | đọc `exam_attempts.essayAnswers` + `questions[i].kind`, endpoint `gradeAttempt` cập nhật `score/correctCount` | trang review attempt list lọc `kind∈{essay,speaking}` + ô nhập điểm |
| Ghi âm Speaking thật | nhận file audio qua `apiUpload` → lưu URL vào `essayAnswers[i]` | `MediaRecorder` client trong take page |
| Arena scale-out (multi-instance) | Thay `Map` in-memory bằng Redis (Hash cho match state, pub/sub để fan-out events). | không cần đổi |
| Calendar heatmap streak | — | trang `/streak` đọc từ `useStreak` + cron view (có thể swap sang server-side khi cần đồng bộ multi-device) |
| Thêm game mới | nếu cần lưu high-score: bảng `GameScoreEntity` đơn giản; nếu không thì offline | gợi ý: Hangman, Anagram, Word match (kéo nối từ ↔ nghĩa) — đều có thể reuse generator pattern của Word Search |

Khi mở module mới: **chỉ cần đọc file này + `backend/SYSTEM.md` + `frontend/SYSTEM.md` + `frontend/DESIGN.md`**, không cần đọc từng file source.

---

## 9.x Round 7 — Game Hangman (Người treo cổ)

Game đoán chữ cái kinh điển, single-player, có **bảng xếp hạng theo tổng điểm tích lũy** (kiểu Arena nhưng không ELO vì không đối kháng), **3 gợi ý / lượt**, và chơi xong **lưu từ vào sổ tay + hiện nghĩa/ví dụ**.

### Backend — `modules/hangman/`
- Entity `HangmanScoreEntity` (`hangman_scores`): `userId` (ManyToOne User, SET NULL), `displayName`, `word`, `won`, `score`, `wrongGuesses`, `hintsUsed`, `durationMs` + audit. Index `userId`, `created`.
- `HangmanService`:
  - `static computeScore({word, won, wrongGuesses, hintsUsed})` — **server tự tính** (client không được tin): thua = 0; thắng = `max(0, 50 + soChuCai*5 + livesLeft*10 − min(3,hints)*10)`, `MAX_WRONG=6`.
  - `submit(userId, dto)` — lookup `displayName` qua `UserService.getById` (fallback "Người chơi"), lưu row với score tính lại.
  - `history(userId, limit)` — N ván gần nhất.
  - `leaderboard(limit)` — `GROUP BY userId` (+leftJoin users lấy displayName hiện tại): `SUM(score)` totalScore, `MAX(score)` bestScore, `COUNT` games, `SUM(won)` wins; sort `totalScore DESC, bestScore DESC`.
- Controller `HangmanController` (prefix `/hangman`): `POST /hangman/submit | history | leaderboard`. DTO `SubmitHangmanDto` / `HangmanQueryDto`.
- `HangmanModule` import `TypeOrmModule.forFeature([HangmanScoreEntity])` + `UserModule`; đăng ký vào `AppModule.imports` sau `ArenaModule`.

### Frontend
- `lib/types.ts`: thêm `HangmanScoreRow`, `HangmanLeaderRow`. `lib/services.ts`: `hangmanService.{submit,history,leaderboard}`.
- `app/games/hangman/page.tsx`: source tabs `deck/notebook/store` (lọc từ chỉ A–Z, 3–14 ký tự, dedupe, LRU chống lặp). Bàn phím A–Z bấm chuột + lắng nghe `keydown` vật lý. **`<MonsterChomp>`** — SVG + framer-motion: con quái vật bò lại gần nạn nhân mỗi lần đoán sai (translateX + scale theo `progress`, miệng nhai lặp nhanh dần), sai đủ `max` → nuốt chửng (bụng phình + chân nạn nhân giãy trong miệng); thắng → quái vật bị hạ gục (mắt X + sao xoay), nạn nhân nhảy ăn mừng. Không cần asset ngoài. 6 tim mạng. Nút **Gợi ý (n/3)** reveal 1 chữ ngẫu nhiên chưa đoán (không tính sai). Kết thúc → `hangmanService.submit` + reload BXH; panel hiện word/phonetic/partOfSpeech/meaning/example + nút **Lưu vào sổ tay** (`notebookService.add`) + **Từ tiếp theo**. Sidebar BXH top 10 (crown #1, highlight "(bạn)").
- `app/games/page.tsx`: thêm card Hangman (tone amber→rose, icon `Spade`), gỡ Hangman khỏi danh sách "sắp có".

---

## 9.x Round 8 — Đề thi cấu trúc TOEIC/IELTS + Admin vocabulary filter

Hai mảng: (A) bài thi cấu trúc thật (không chỉ tự sinh từ vựng) cho phép admin soạn TOEIC/IELTS/Custom với audio + đoạn văn + nhiều loại câu; (B) bổ sung filter cho trang quản lý từ vựng.

### A. Backend — `modules/exam` (mở rộng)

| Vị trí | Mô tả |
| --- | --- |
| `entities/exam.entity.ts` | Thêm cột `format: ExamFormat` (`vocab` \| `toeic` \| `ielts` \| `custom`), default `vocab` (backward-compat với mọi đề cũ). |
| `entities/exam-section.entity.ts` (mới) | `ExamSectionEntity` (`exam_sections`): `examId`, `orderIndex`, `kind` (listening/reading/grammar/vocabulary/writing/speaking), `code` (vd "Part 1"), `title`, `instructions`, `audioUrl`, `passage`. Index `(examId, orderIndex)`. |
| `entities/exam-question.entity.ts` (mới) | `ExamQuestionEntity` (`exam_questions`): `sectionId`, `orderIndex`, `kind` (`mcq` \| `essay` \| `speaking`), `prompt`, `choices jsonb`, `correctIndex` (-1 nếu không phải MCQ), `explanation`, `imageUrl`. Index `(sectionId, orderIndex)`. |
| `entities/exam-attempt.entity.ts` | `ExamQuestionSnapshot` mở rộng: thêm `questionId / sectionIndex / kind / explanation / imageUrl`, `vocabularyId` & `phonetic` thành nullable. Thêm `ExamSectionSnapshot`. Attempt thêm cột `sections jsonb` + `essayAnswers jsonb` (song song `answers`). |
| `exam.templates.ts` (mới) | `EXAM_TEMPLATES: Record<ExamFormat, SectionTemplate[]>` — scaffolding seed sẵn: TOEIC Part 1-7, IELTS Listening 4 / Reading 3 / Writing 2 / Speaking 3, Custom 1 phần. Chỉ seed section rỗng, câu hỏi admin tự soạn. |
| `exam.service.ts` | `createExam` nhận `format`, format ≠ vocab thì `seedTemplateSections`. Thêm `applyTemplate / listSections / listQuestionsBySections / upsertSection / deleteSection (soft-delete kèm câu hỏi) / upsertQuestion (validate MCQ ≥2 lựa chọn + correctIndex hợp lệ) / deleteQuestion`. `startAttempt` tách `buildVocabAttempt` (cũ) vs `buildStructuredAttempt` (snapshot section + câu theo thứ tự). `submitAttempt` chỉ auto-chấm `kind=mcq` (score theo tỉ lệ MCQ đúng), lưu `essayAnswers` cho admin chấm tay. `getAttemptForLearner` ẩn `correctIndex` + `explanation` khi đang làm. |
| `exam.controller.ts` | Thêm `POST /exam/sections/{list,upsert,delete,applyTemplate}` + `POST /exam/questions/{upsert,delete}` (`@Roles(ADMIN)` trừ `sections/list`). Audio: `POST /exam/audio/upload` (`@Roles(ADMIN)`, `FileInterceptor("file")` → GridFS, trả `{ id, url }`) + `GET /exam/audio/:id` (`@Allowanonymous()` để thẻ `<audio>` phát được, id ObjectId nên URL khó đoán). |
| `exam.module.ts` | `TypeOrmModule.forFeature` thêm `ExamSectionEntity, ExamQuestionEntity`; import `FileModule`. |
| `app.module.ts` | Đăng ký `FileModule` (trước đây chưa được import ở đâu). |

### A. Frontend — `frontend/src`

| Vị trí | Mô tả |
| --- | --- |
| `lib/api.ts` | Thêm `apiUpload(path, file)` (multipart/form-data, vẫn gắn `x-api-key` + Bearer, unwrap envelope) + `resolveAssetUrl(url)` (ghép API origin cho audio GridFS `/api/v1/exam/audio/<id>`; URL http(s) tuyệt đối giữ nguyên) + export `API_BASE_URL`. |
| `lib/types.ts` | Thêm `ExamFormat / ExamSectionKind / ExamQuestionKind / ExamSection / ExamQuestion / ExamSectionSnapshot`; `Exam` thêm `format`; `ExamQuestionSnapshot` mở rộng; `ExamAttempt` thêm `sections` + `essayAnswers`. |
| `lib/services.ts` | `examService` thêm `format` vào create/update, `submit` nhận thêm `essayAnswers`; thêm `listSections / upsertSection / deleteSection / applyTemplate / upsertQuestion / deleteQuestion / uploadAudio`. |
| `app/admin/exams/page.tsx` | Dialog tạo/sửa có khối chọn **Cấu trúc** (4 card: vocab/toeic/ielts/custom + hint). Tạo đề cấu trúc → redirect thẳng `/admin/exams/[id]/sections`. Bảng thêm cột "Cấu trúc" (badge màu) + icon `ListChecks` mở trang soạn nội dung (chỉ đề ≠ vocab). |
| `app/admin/exams/[id]/sections/page.tsx` (mới) | Editor: header (back + tiêu đề + nút "Áp template" + "Thêm phần"). `SectionCard` (draft cục bộ, dirty-check, Lưu phần): chọn kind/code/title/instructions; Listening → upload audio (`uploadAudio`) hoặc dán URL + `<audio>` preview; reading/writing/grammar → textarea đoạn văn/đề. `QuestionList` + `QuestionCard`: kind (mcq/essay/speaking), prompt, imageUrl, MCQ thì list đáp án + radio chọn đúng + thêm/xoá đáp án, explanation. Tất cả gọi service rồi `reload()`. |
| `app/learn/exams/[id]/page.tsx` | Phát hiện `attempt.sections.length > 0` → **structured mode**: render cuộn theo từng phần (badge kind + code + title + instructions + `<audio>` + đoạn văn), câu MCQ chọn đáp án, câu essay/speaking là `<Textarea>` ghi vào `essayAnswers`. Timer sticky + đếm "đã trả lời". Submit gửi cả `answers` + `essayAnswers`, draft lưu thêm `localStorage[chiba.exam.<id>.essay]`. Done view nhóm review theo section, MCQ tô xanh/đỏ, essay hiện bài làm + "chờ admin chấm" + explanation. Đề `vocab` cũ giữ nguyên flow câu-một-câu. |
| `app/learn/exams/page.tsx` | Card catalog thêm badge `TOEIC/IELTS/CUSTOM` (màu theo format) cạnh badge cấp độ. |

### B. Admin vocabulary filter — `modules/vocabulary` + `/admin/vocabulary`

| Vị trí | Mô tả |
| --- | --- |
| `backend/modules/vocabulary/vocabulary.service.ts` | `getStatusCounts()` — `GROUP BY status` (bỏ soft-deleted), trả `{ all, pending, approved, hidden, rejected }` (zero-fill). |
| `backend/modules/vocabulary/vocabulary.controller.ts` | `POST /vocabulary/statusCounts` (`@Roles(ADMIN)`). |
| `frontend/lib/services.ts` | `vocabularyService.statusCounts()`. |
| `frontend/app/admin/vocabulary/page.tsx` | Tab trạng thái kèm số đếm (refresh sau moderate/xoá/sửa) + dải filter **Cấp độ** (gửi `level` vào `getPage`). Đổi tab/cấp độ reset `page = 1` (sửa bug giữ nguyên trang cũ → có thể rơi vào trang trống). |

### Lưu ý integration

- **Migration**: dev `synchronize: true` → TypeORM tự tạo `exam_sections` / `exam_questions` + cột `exams.format`, `exam_attempts.sections`, `exam_attempts.essayAnswers` khi boot lại. Production phải migration thủ công (CREATE TABLE + ADD COLUMN DEFAULT).
- **Chấm Writing/Speaking**: hiện chỉ lưu `essayAnswers` trên attempt — chưa có UI admin chấm tay (điểm vẫn theo % MCQ). Khi mở module chấm tay: đọc `exam_attempts.essayAnswers` + `questions[i].kind`, cập nhật `score/correctCount` thủ công.
- **Speaking**: chưa ghi âm thật — học viên nhập ghi chú/dàn ý vào textarea. Nếu cần ghi âm: thêm `MediaRecorder` client → upload qua `apiUpload` → lưu URL vào `essayAnswers[i]`.
- **Audio GridFS**: stream qua `GET /exam/audio/:id` `@Allowanonymous()`. Nếu cần bảo vệ chặt hơn: ký URL có hạn hoặc proxy qua token query-param.
- **Đổi format đề đã có**: `applyTemplate` chỉ **append** section mẫu (không xoá cũ) — UI cảnh báo admin tự dọn.

---

## 10. Convention nhanh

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

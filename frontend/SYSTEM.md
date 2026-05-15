# Frontend — System Overview

Chiba English Coach web client. Next.js 14 (App Router) on React 18, TypeScript, Tailwind CSS 3, shadcn/ui (base-nova), Zustand, Framer Motion, Socket.IO client. The visual system follows [`DESIGN.md`](./DESIGN.md) — an Apple-style design language with a single Action Blue accent, alternating light/dark full-bleed tiles, and SF-Pro-substitute typography.

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Framework | **Next.js 14** (App Router, RSC) | `src/app` directory, `--src-dir`, import alias `@/*` |
| Language | **TypeScript 5** | `strict: true`, `target: ES2022` |
| Runtime | **React 18** | Server Components + Client Components |
| Styling | **Tailwind CSS 3.4** | Theme tokens mirror `DESIGN.md` |
| UI library | **shadcn/ui** (style: `base-nova`) | All 55 components installed under `src/components/ui/` |
| Animation | **framer-motion** | Page transitions, tile reveals, sticky-bar entrance |
| State | **zustand** | Lightweight global stores; no Redux/Context boilerplate |
| Realtime | **socket.io-client** | Talks to the NestJS `SocketGateway` (`/` namespace) |
| Icons | **lucide-react** | Default icon library set by shadcn |
| Headless primitives | **@base-ui/react** | Underlies shadcn `base-nova` components |
| Fonts | **Inter** (Google Fonts, variable) | Substitute for SF Pro per `DESIGN.md` §Typography |

## Directory layout

```
frontend/
├── DESIGN.md                    # Source of truth for visual tokens
├── SYSTEM.md                    # This file
├── components.json              # shadcn config (style + aliases)
├── tailwind.config.ts           # Tokens from DESIGN.md (colors, type, spacing, radii, shadow)
├── postcss.config.mjs
├── tsconfig.json                # target ES2022, paths "@/*"
├── next.config.mjs
└── src/
    ├── app/
    │   ├── layout.tsx           # Inter font (var(--font-sans) + var(--font-display))
    │   ├── globals.css          # @tailwind base/components/utilities + shadcn HSL/OKLCH vars
    │   ├── page.tsx             # Demo landing
    │   └── fonts/               # (kept from create-next-app; not currently referenced)
    ├── components/
    │   └── ui/                  # 55 shadcn components — do not edit manually unless updating tokens
    ├── lib/
    │   ├── utils.ts             # cn() helper (clsx + tailwind-merge)
    │   └── socket.ts            # socket.io-client singleton (connect/disconnect helpers)
    └── hooks/                   # (created on first shadcn component that needs one)
```

## Design tokens (Tailwind)

Defined in [`tailwind.config.ts`](./tailwind.config.ts) — every token mirrors a `{token.ref}` from `DESIGN.md`.

### Color scales
- **shadcn variables** (`bg-background`, `text-foreground`, `bg-primary`, …) drive every shadcn component. They are HSL/OKLCH CSS variables in `globals.css`. `--primary` is mapped to Apple Action Blue `#0066cc`; `.dark` mode maps it to Sky Link Blue `#2997ff` so the accent stays readable on dark tiles.
- **`apple.*` scale** (`bg-apple-action-blue`, `bg-apple-parchment`, `text-apple-ink`, …) exposes the raw DESIGN.md hex palette for custom marketing components where you want explicit Apple colors instead of shadcn's semantic tokens.

### Typography
Use the named `text-*` utilities — they bundle size, line-height, letter-spacing, and weight from the DESIGN.md ladder:

| Utility | Maps to |
| --- | --- |
| `text-hero-display` | 56px / 600 / 1.07 / -0.28px |
| `text-display-lg` | 40px / 600 / 1.10 |
| `text-display-md` | 34px / 600 / 1.47 / -0.374px |
| `text-lead` | 28px / 400 / 1.14 |
| `text-lead-airy` | 24px / **300** / 1.5 (rare weight 300) |
| `text-tagline` | 21px / 600 |
| `text-body-strong` | 17px / 600 |
| `text-body` | 17px / 400 / 1.47 / -0.374px (default paragraph) |
| `text-dense-link` | 17px / 400 / 2.41 (footer link columns) |
| `text-caption`, `text-caption-strong` | 14px |
| `text-button-large` | 18px / **300** (store hero CTA) |
| `text-button-utility` | 14px / 400 |
| `text-fine-print`, `text-micro-legal`, `text-nav-link` | 12px / 10px / 12px |

Weight ladder is **300 / 400 / 600 / 700** — `font-medium` (500) is deliberately absent. `font-display` and `font-sans` both resolve to Inter; on macOS/iOS Safari the `system-ui` fallback resolves to actual SF Pro.

### Spacing
Custom tokens layered on top of Tailwind defaults: `xxs` 4, `xs` 8, `sm` 12, `md` 17, `lg` 24, `xl` 32, `xxl` 48, `section` 80. Tile sections use `py-section`; utility-card padding is `p-lg`.

### Radii
- **shadcn**: `rounded-lg/md/sm` driven by `--radius` (0.5rem).
- **Apple**: `rounded-apple-none | -xs | -sm | -md | -lg | -pill | -full`. Primary CTAs are `rounded-apple-pill`; utility cards are `rounded-apple-lg` (18px); dark utility buttons are `rounded-apple-sm` (8px).

### Elevation
Exactly one shadow exists: `shadow-product` (`rgba(0,0,0,0.22) 3px 5px 30px 0`). Reserve it for product imagery only — never on cards, buttons, or text (see DESIGN.md §Elevation & Depth).

### Breakpoints
Custom breakpoints follow the DESIGN.md responsive table: `xs` 420 · `sm` 641 · `md` 736 · `lg` 834 · `xl` 1024 · `2xl` 1069 · `3xl` 1441. The `container` utility centers content with max-widths matched to the analyzed surfaces; `max-w-apple-text` (980px) and `max-w-apple-grid` (1440px) cover the text-heavy vs grid-heavy cases.

## shadcn/ui

- **Style**: `base-nova` — a base-ui (not Radix) variant. Configured in `components.json`.
- **All 55 components installed** under `src/components/ui/`. Re-add a single component with `npx shadcn@latest add <name>`; refresh all with `npx shadcn@latest add --all --yes`.
- **Theming**: components consume `bg-primary`, `text-foreground`, etc. To re-theme globally, edit the OKLCH variables in `src/app/globals.css` (`:root` and `.dark`) — the shadcn primary is already remapped to Action Blue.
- **TooltipProvider**: when using `<Tooltip>`, wrap the app inside `src/app/layout.tsx` (kept out of the default layout to avoid forcing the provider where unused).
- **Calendar**: pinned to `react-day-picker@9` because the generated `calendar.tsx` references v9 class-name keys.

## State — Zustand

Place stores under `src/stores/<name>.store.ts`. Example sketch:

```ts
// src/stores/auth.store.ts
import { create } from "zustand";

type AuthState = {
  token: string | null;
  setToken: (t: string | null) => void;
};

export const useAuth = create<AuthState>((set) => ({
  token: null,
  setToken: (token) => set({ token }),
}));
```

Use stores from any client component (`"use client"`). For SSR-safe stores (rare on this codebase), prefer `zustand/middleware`'s `persist` with a custom `storage` that no-ops on the server.

## Animation — Framer Motion

Use `motion.<element>` for tile-reveal and sticky-bar entrance animations. Default easing should mirror Apple's curve — Tailwind exposes `ease-apple` (`cubic-bezier(0.28, 0, 0.27, 1)`). Active/press states stay at `transform: scale(0.95)` per DESIGN.md (use Tailwind's `active:scale-95`, not Framer, for the system micro-interaction).

## Realtime — Socket.IO

Backed by the NestJS `SocketGateway` at `backend/src/socket/socket.gateway.ts` (`/` namespace, `websocket` + `polling` transports).

### Client setup
Configured in [`src/lib/socket.ts`](./src/lib/socket.ts):

```ts
import { getSocket, connectSocket, disconnectSocket } from "@/lib/socket";

const socket = connectSocket(token); // attaches auth.token + connects if needed
socket.emit("join_room", { room: "session-123" });
socket.on("message", (m) => console.log(m));
```

- **URL**: `process.env.NEXT_PUBLIC_SOCKET_URL` (default `http://localhost:3001`). Add this to `.env.local`.
- **Singleton**: one shared `Socket` instance per browser tab. `autoConnect: false` so React StrictMode double-mounts don't open duplicate sockets.
- **Transports**: `["websocket"]` on the client (the server also accepts `polling` as a fallback).
- **Auth**: pass the JWT through `socket.auth = { token }` before `connect()`. The backend `SocketGateway` reads it on `handleConnection`.

### Known server events
From `backend/src/socket/socket.gateway.ts` `SOCKET_EVENTS`:

| Direction | Event | Payload |
| --- | --- | --- |
| C→S | `join_room` | `{ room: string }` |
| C→S | `leave_room` | `{ room: string }` |
| C→S | `send_message` | `{ room: string, content: string }` |
| C→S | `join:session` | `{ sessionId: string }` |
| C→S | `leave:session` | `{ sessionId: string }` |
| S→C | `message` | `{ from, room, content, timestamp }` |
| S→C | `user_joined` / `user_left` | `{ socketId, room }` |
| S→C | `joined:session` | `{ sessionId }` |
| S→C | `error` | `{ message }` |

When introducing new events, mirror the union of `SOCKET_EVENTS` in a shared `types/socket.ts` on the frontend so both sides stay in sync.

## Environment

`.env.local` (gitignored) — minimum keys the client expects:

```
NEXT_PUBLIC_API_URL=http://localhost:10885/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:10885
```

Any variable that must be readable in the browser MUST be prefixed `NEXT_PUBLIC_`.

## Scripts

```
npm run dev      # next dev (HMR, RSC, port 3000)
npm run build    # next build (production bundle + RSC compile)
npm run start    # next start (serves the production build)
npm run lint     # next lint (eslint-config-next)
npx tsc --noEmit # standalone typecheck
```

## Conventions

- **Server Components by default.** Add `"use client"` only when you need state, effects, browser APIs, or third-party components that require it (Framer Motion, Zustand store hooks, Socket.IO).
- **shadcn components are app-owned.** They live in `src/components/ui/` and are edited in place — that is the shadcn workflow. Do not wrap them in re-export barrels.
- **DESIGN.md is the source of truth.** Before adding ad-hoc colors or sizes, check whether a token already exists. If a value is missing, add it to `tailwind.config.ts` first.
- **No second accent color.** Action Blue (`bg-primary` / `bg-apple-action-blue`) is the only interactive color.
- **Active state is universal.** Use `active:scale-95` on every clickable element (button, link, chip).
- **No card shadows.** Cards rely on a 1px hairline border (`border-apple-hairline`); only product imagery uses `shadow-product`.

## Where to look next

- Add a new page: `src/app/<route>/page.tsx`.
- Add a new shadcn component variant: edit the file in `src/components/ui/` directly.
- Add a new Zustand store: `src/stores/<name>.store.ts`.
- Wire a new socket event: register the listener inside a client component's `useEffect` and clean it up on unmount.

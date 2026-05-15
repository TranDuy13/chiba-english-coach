# Backend — System Overview

NestJS 11 service for Chiba English Coach. TypeScript, polyglot persistence (PostgreSQL via TypeORM + MongoDB via Mongoose), Redis, Socket.IO realtime, JWT + API-key auth, Swagger docs, and a structured request-context / audit-log pipeline.

For local infrastructure setup (Docker, init scripts, troubleshooting), see [`HELP.md`](./HELP.md).

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Framework | **NestJS 11** | `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` |
| Language | **TypeScript 5.7** | `tsconfig.build.json` for prod, `nest-cli.json` watcher |
| Auth | **`@nestjs/jwt`** + **API key** | Two global guards: `ApiKeyGuard`, `JwtAuthGuard`; `@Public()` bypasses both |
| RDBMS | **PostgreSQL** via **TypeORM** (`@nestjs/typeorm`) | Pool + entity sync managed in `database/postgres` |
| NoSQL | **MongoDB** via **Mongoose** (`@nestjs/mongoose`) | Single-node replica set `rs0` (transactions enabled) |
| Cache / pub-sub | **Redis** via **ioredis** | `@Global` `RedisModule`, no per-feature re-import |
| Realtime | **Socket.IO** via `@nestjs/websockets` + `@nestjs/platform-socket.io` | Single gateway at `/` namespace |
| Validation | **class-validator** + **class-transformer** | Global `ValidationPipe` with `whitelist + transform` |
| Docs | **`@nestjs/swagger`** | Mounted at `/api/docs` outside production |
| Files | **GridFS** (MongoDB) | `modules/file/gridfs.service.ts` |
| Hashing | **bcrypt** | Password storage |
| Misc | **axios**, **uuid**, **yjs** | HTTP client, IDs, collaborative-editing primitives |

## Directory layout

```
backend/
├── .env                          # Local config (gitignored)
├── HELP.md                       # Dev environment setup (Docker, services)
├── SYSTEM.md                     # This file
├── nest-cli.json                 # Nest build config
├── tsconfig.json / tsconfig.build.json
├── package.json
├── storage/                      # On-disk artifact storage (gitignored content)
└── src/
    ├── main.ts                   # Bootstrap: prefix, CORS, pipes, interceptors, filter, swagger, socket adapter
    ├── app.module.ts             # Composition root (imports + global guards)
    ├── app.controller.ts / app.service.ts
    ├── config/
    │   ├── config.module.ts      # Wraps @nestjs/config with envs/* loaders
    │   └── envs/                 # Typed env namespaces (app, postgres, mongo, redis, jwt, ...)
    ├── database/
    │   ├── postgres/             # TypeORM module + datasource factory
    │   └── mongo/                # Mongoose module + connection factory
    ├── redis/                    # @Global ioredis module + service
    ├── socket/
    │   ├── socket.gateway.ts     # Single WebSocketGateway for all events
    │   └── socket.module.ts
    ├── common/
    │   ├── audit/                # @Global AuditLogModule (field-level audit → Mongo)
    │   ├── base/                 # Base entity/schema/repository abstractions
    │   ├── constants/
    │   ├── decorators/           # @Public, @ApiPost, @CurrentUser
    │   ├── dto/                  # Shared DTOs (pagination, envelopes)
    │   ├── entities/             # Shared TypeORM entities (e.g. BaseEntity)
    │   ├── filters/              # GlobalExceptionFilter — logs to Mongo
    │   ├── guards/               # ApiKeyGuard + JwtAuthGuard (registered via APP_GUARD)
    │   ├── interceptors/         # ResponseInterceptor — standard envelope
    │   ├── interfaces/
    │   ├── request-context/      # AsyncLocalStorage context + middleware (@Global)
    │   ├── schemas/              # Shared Mongoose schemas
    │   └── utils/
    └── modules/
        ├── file/                 # GridFS-backed file storage
        └── system-log/           # Mongo-backed runtime/error log API
```

## Bootstrap pipeline (`main.ts`)

The application boots in this exact order:

1. `NestFactory.create(AppModule)` — every logger level enabled.
2. **Global prefix** `api/v1` (every controller route is prefixed).
3. **CORS** — origin from `CORS_ORIGIN` (default `*`), allowing `Content-Type, Authorization, x-request-id, x-api-key`.
4. **`ValidationPipe`** — `whitelist`, `forbidNonWhitelisted`, `transform`, with implicit primitive conversion.
5. **`ResponseInterceptor`** — wraps every successful response in the standard envelope.
6. **`GlobalExceptionFilter`** — captures all unhandled exceptions and persists them via `SystemLogService` (MongoDB).
7. **Swagger** — only outside `production`, mounted at `/api/docs` with Bearer auth.
8. **Socket.IO adapter** — `app.useWebSocketAdapter(new IoAdapter(app))`.
9. **Listen** on `app.port` (env `PORT`, default `3000`).

## Module graph (`AppModule`)

Imports execute in declared order — Config first so every downstream module can resolve env values.

```
ConfigModule          # @nestjs/config + envs/*
  └─ JwtModule.registerAsync    # secret from config('jwt.secret')
RequestContextModule  # @Global — AsyncLocalStorage per request
PostgresModule        # TypeORM
MongoModule           # Mongoose
RedisModule           # @Global — ioredis
SystemLogModule       # Mongo-backed app log
AuditLogModule        # @Global — field-level diff log to Mongo
SocketModule          # WebSocket gateway
// feature modules added here
```

Global providers via `APP_GUARD`:

1. `ApiKeyGuard` — checks `x-api-key` against `API_KEY` env. Runs first.
2. `JwtAuthGuard` — verifies `Authorization: Bearer …` and decodes claims into the request.

Both guards honor `@Public()` on a handler/controller to skip enforcement (e.g. health checks, public endpoints).

Middleware: `RequestContextMiddleware.forRoutes("*")` runs **before guards** to soft-decode the JWT and populate `AsyncLocalStorage` so every log line carries the calling user without explicit threading.

## Persistence

### PostgreSQL — TypeORM
- Connection factory in `database/postgres/postgres.module.ts` reads `PG_*` env vars.
- Entities live near their owning feature module (or in `common/entities` for shared bases).
- Production: prefer migrations over `synchronize: true`.

### MongoDB — Mongoose
- Connection via `database/mongo/mongo.module.ts` using `MONGO_URI`.
- Replica set `rs0` is required (transactions, change streams). See `HELP.md` §MongoDB.
- Schemas live next to their owning feature (e.g. `modules/system-log/schemas/`, `common/audit/`).

### Redis — ioredis
- `@Global` module exposes `RedisService`. Inject directly anywhere; no need to re-import `RedisModule`.
- Used for caching, pub/sub, ephemeral state (rate-limit counters, session sidecars).
- See `HELP.md` §Redis for FLUSH-disabled config and AOF persistence.

### File storage — GridFS
- `modules/file/gridfs.service.ts` wraps MongoDB GridFS for binary uploads.
- `storage/` on disk is a separate sink for non-Mongo artifacts; its contents are gitignored.

## Cross-cutting concerns

### Request envelope (`ResponseInterceptor`)
Every successful response is wrapped:

```jsonc
{
  "success": true,
  "data": { /* controller return value */ },
  "timestamp": "2026-05-15T12:34:56.000Z",
  "requestId": "<uuid>"
}
```

Errors are normalized by `GlobalExceptionFilter` into the same shape with `success: false` and a structured `error` block, then persisted to the `system_logs` Mongo collection.

### Audit log (`AuditLogModule`)
Field-level diff log for sensitive entities. `@Global` so any service can inject `AuditLogService` and call `logChange({ entity, before, after, actor })`.

### Request context
`RequestContextMiddleware` populates `AsyncLocalStorage` with `{ userId, requestId, apiKeyName }`. Anywhere in the call chain (services, repositories, exception filters) you can read it without prop-drilling.

## Realtime — Socket.IO

Single gateway: [`src/socket/socket.gateway.ts`](./src/socket/socket.gateway.ts).

- **Namespace**: `/` (default).
- **Transports**: `["websocket", "polling"]`.
- **CORS**: origin from `SOCKET_CORS_ORIGIN` (default `*`), credentials enabled.
- **Lifecycle hooks**: `afterInit`, `handleConnection`, `handleDisconnect` (each logs at `LOG` level).

### Event registry (`SOCKET_EVENTS`)

| Direction | Event | Payload | Behavior |
| --- | --- | --- | --- |
| C→S | `join_room` | `{ room }` | `client.join(room)` + broadcasts `user_joined` |
| C→S | `leave_room` | `{ room }` | `client.leave(room)` + broadcasts `user_left` |
| C→S | `send_message` | `{ room, content }` | Server fan-out to room as `message` |
| C→S | `join:session` | `{ sessionId }` | Joins the session room, replies `joined:session` |
| C→S | `leave:session` | `{ sessionId }` | Leaves the session room |
| S→C | `message` | `{ from, room, content, timestamp }` | Broadcast from `send_message` |
| S→C | `user_joined` / `user_left` | `{ socketId, room }` | Broadcast on join/leave |
| S→C | `error` | `{ message }` | Per-event recoverable error |

### Utilities (callable from any service)
- `broadcast(event, data)` — every connected client
- `emitToRoom(room, event, data)` — single room
- `emitToSocket(socketId, event, data)` — single client

To push from a feature service, inject `SocketGateway` and call one of the utilities. The matching frontend client is at `frontend/src/lib/socket.ts`.

## Configuration

Environment is loaded by `ConfigModule` (`src/config/config.module.ts`) from `.env`. Typed namespaces live under `src/config/envs/`. Resolve values with `configService.get<string>("namespace.key")` — e.g. `config.get<string>("jwt.secret")`.

| Group | Keys |
| --- | --- |
| Application | `PORT`, `NODE_ENV`, `CORS_ORIGIN`, `SOCKET_CORS_ORIGIN` |
| PostgreSQL | `PG_HOST`, `PG_PORT`, `PG_USER`, `PG_PASS`, `PG_DB` |
| MongoDB | `MONGO_URI`, `MONGO_ROOT_*`, `MONGO_APP_*`, `MONGO_DB`, `MONGO_PORT` |
| Redis | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB` |
| Auth | `API_KEY`, `JWT_SECRET` |
| External | `PSC_BASE_URL` (PSC certificate service) |

Production must override every secret in `.env`. See `HELP.md` §Environment Variables for the full table.

## Auth model

Two layers, both registered as `APP_GUARD` (run on every route):

1. **`ApiKeyGuard`** — server-to-server gate. Requires `x-api-key: <API_KEY>` on every request unless the handler is `@Public()`.
2. **`JwtAuthGuard`** — user-level auth. Requires `Authorization: Bearer <token>`. Decoded claims attach to `request.user` (and propagate into `RequestContext`).

A route can opt out of both with `@Public()` (decorator at `common/decorators/public.decorator.ts`).

`@CurrentUser()` parameter decorator extracts the JWT payload inside any controller handler. `@ApiPost()` is a composite decorator combining `@Post()`, `@HttpCode(200)`, and Swagger metadata for the project's POST-as-RPC style.

## Scripts

```
yarn start          # nest start
yarn start:dev      # nest start --watch (development)
yarn start:debug    # nest start --debug --watch
yarn start:prod     # node dist/main
yarn build          # nest build
yarn format         # prettier --write src/**/*.ts test/**/*.ts
yarn lint           # eslint --fix
yarn test           # jest (unit)
yarn test:e2e       # jest --config test/jest-e2e.json
yarn test:cov       # jest --coverage
```

## Conventions

- **One feature → one module** under `src/modules/<feature>`, owning its controller, service, DTOs, entities/schemas, and (if relevant) Mongo collection.
- **Validation always at the boundary.** DTOs use `class-validator`. Internal service calls trust their inputs.
- **`@Public()` is opt-in.** Default posture is "auth required" — never expose a route without an explicit decision.
- **Errors throw, never return.** `HttpException` (or subclasses) thrown from services bubbles to `GlobalExceptionFilter`, which wraps + logs them.
- **No direct `process.env` reads outside `config/envs/*`.** All env access goes through `ConfigService` so types stay honest and tests can swap values.
- **Logs go through Nest's `Logger`.** `GlobalExceptionFilter` writes structured records to MongoDB via `SystemLogService`; do not `console.log` in handlers.
- **Single gateway for sockets.** All real-time events are funneled through `SocketGateway`. If the surface grows, split by namespace, not by gateway count.

## Where to look next

- **Add a feature module**: scaffold under `src/modules/<feature>/`, register in `AppModule.imports`.
- **Add an env var**: create/extend the relevant namespace in `src/config/envs/`, then consume via `configService.get(...)`.
- **Add a socket event**: add to `SOCKET_EVENTS` in `socket/socket.gateway.ts`, implement `@SubscribeMessage`, mirror the type on the frontend (`frontend/src/lib/socket.ts`).
- **Add a guard or interceptor**: place in `common/guards` or `common/interceptors` and register globally (`APP_GUARD` / `APP_INTERCEPTOR`) only if it must run on every route.

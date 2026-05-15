# Developer Setup Guide

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose v2)
- Node.js 20+ and Yarn

---

## Quick Start

```bash
# 1. Copy env file
cp .env.example .env

# 2. Start all services
cd docker
docker compose up -d

# 3. Verify all containers are running
docker compose ps

# 4. Install dependencies and start the app
cd ..
yarn install
yarn start:dev
```

The API will be available at `http://localhost:3000/api/v1`.

---

## Docker Services

### Structure

```
docker/
├── docker-compose.yml          # All service definitions
├── data/                       # Bind-mount data (gitignored — persists on host)
│   ├── postgres_data/          # PostgreSQL files
│   ├── mongo_data/             # MongoDB files
│   └── redis_data/             # Redis AOF + RDB files
├── mongo/
│   └── init/
│       └── 01-init.js          # MongoDB one-time setup script
└── redis/
    └── redis.conf              # Redis config (auth, persistence, memory policy)
```

### Services overview

| Container | Image | Port | Purpose |
|---|---|---|---|
| `esign_postgres` | postgres:16-alpine | 5432 | Primary relational database |
| `esign_mongo` | mongo:7 | 27017 | Activity logs, system logs (replica set rs0) |
| `esign_mongo_setup` | mongo:7 | — | One-time init: rs.initiate + app user + collections |
| `esign_redis` | redis:7-alpine | 6379 | Caching + pub/sub |

### Startup order

```
postgres  ──┐
            ├──▶ app (yarn start:dev)
mongo ──▶ mongo-setup
redis ─────┘
```

`mongo-setup` runs **once** after mongo is healthy, then exits. Docker will not restart it.

---

## MongoDB — Replica Set

MongoDB runs as a **single-node replica set (`rs0`)**, which is required for:
- Multi-document transactions
- Change streams

### Why replica set for development?

MongoDB only supports transactions inside a replica set. Even with a single node, enabling `--replSet rs0` unlocks full transaction support without needing a multi-node cluster.

### What happens on first `docker compose up`

1. `esign_mongo` starts with `--replSet rs0 --bind_ip_all`
2. `esign_mongo_setup` waits until mongo passes its healthcheck
3. The init script (`01-init.js`) runs via `mongosh`:
   - Calls `rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'localhost:27017' }] })`
   - Waits up to 30 seconds for primary election
   - Creates the app user `esign` with `readWrite + dbAdmin` on the `esign` database
   - Seeds `system_logs` and `user_activities` collections
4. `mongo-setup` container exits (this is expected — not a crash)

### Re-running setup after wiping data

```bash
cd docker

# Stop and remove containers
docker compose down

# Wipe mongo data (forces re-init on next start)
rm -rf data/mongo_data/*

# Start fresh
docker compose up -d
```

### Connecting to MongoDB manually

```bash
# As root (admin)
docker exec -it esign_mongo mongosh \
  -u root -p 'root@2024' --authenticationDatabase admin

# As app user
docker exec -it esign_mongo mongosh \
  -u esign -p 'esign@2024' --authenticationDatabase esign esign

# Check replica set status
docker exec -it esign_mongo mongosh \
  -u root -p 'root@2024' --authenticationDatabase admin \
  --eval "rs.status()"
```

### MONGO_URI format

```
mongodb://esign:esign%402024@localhost:27017/esign?authSource=esign&replicaSet=rs0
```

| Segment | Value | Notes |
|---|---|---|
| username | `esign` | App user (not root) |
| password | `esign%402024` | `@` URL-encoded as `%40` |
| host | `localhost:27017` | Docker port-mapped to host |
| database | `esign` | Default database |
| authSource | `esign` | Database where the user was created |
| replicaSet | `rs0` | Must match `--replSet` flag |

---

## PostgreSQL

### Connecting manually

```bash
# via psql inside the container
docker exec -it esign_postgres psql -U esign -d esign

# via host psql (if installed)
psql -h localhost -p 5432 -U esign -d esign
```

### Useful commands

```sql
-- List tables (after app starts and TypeORM syncs)
\dt

-- Describe a table
\d "user"

-- Exit
\q
```

### Reset data

```bash
cd docker
docker compose down
rm -rf data/postgres_data/*
docker compose up -d
```

---

## Redis

### Connecting manually

```bash
# redis-cli inside the container
docker exec -it esign_redis redis-cli -a 'redis@2024'

# Useful commands
PING                    # → PONG
KEYS *                  # list all keys
GET user:some-uuid      # get cached user
TTL user:some-uuid      # check remaining TTL
```

### Notes

- `FLUSHALL` and `FLUSHDB` are **disabled** in `redis.conf` for safety
- AOF persistence is enabled — data survives container restarts via `./data/redis_data/`
- Memory policy: `allkeys-lru` — oldest keys evicted when memory is full

---

## Environment Variables

All env vars are documented in `.env.example`. Copy it to `.env` before starting:

```bash
cp .env.example .env
```

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | NestJS listen port |
| `NODE_ENV` | `development` | Environment name |
| `PG_HOST` | `localhost` | PostgreSQL host |
| `PG_PORT` | `5432` | PostgreSQL port |
| `PG_USER` | `esign` | PostgreSQL username |
| `PG_PASS` | `esign@2024` | PostgreSQL password |
| `PG_DB` | `esign` | PostgreSQL database |
| `MONGO_URI` | see .env.example | Full MongoDB connection string |
| `MONGO_ROOT_USER` | `root` | MongoDB root (docker-compose only) |
| `MONGO_ROOT_PASS` | `root@2024` | MongoDB root password |
| `MONGO_APP_USER` | `esign` | MongoDB app user |
| `MONGO_APP_PASS` | `esign@2024` | MongoDB app password |
| `MONGO_DB` | `esign` | MongoDB database name |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | `redis@2024` | Redis password |
| `REDIS_DB` | `0` | Redis database index |

---

## Common Commands

```bash
# Start all services (detached)
docker compose up -d

# Stop all services (keep data)
docker compose down

# Stop and remove volumes (wipe all data)
docker compose down -v

# View logs
docker compose logs -f
docker compose logs -f mongo
docker compose logs -f mongo-setup   # see init output

# Check container health
docker compose ps

# Restart a single service
docker compose restart redis
```

---

## Troubleshooting

### mongo-setup exited with code 1

Check the init logs:
```bash
docker compose logs mongo-setup
```

Common causes:
- `mongo` container not yet healthy when setup ran — retry with `docker compose restart mongo-setup`
- Wrong root credentials — verify `MONGO_ROOT_USER` / `MONGO_ROOT_PASS` in `.env`

### NestJS cannot connect to MongoDB

1. Confirm mongo-setup completed successfully: `docker compose logs mongo-setup`
2. Check the replica set is up: `docker exec -it esign_mongo mongosh -u root -p 'root@2024' --authenticationDatabase admin --eval "rs.status()"`
3. Ensure `MONGO_URI` in `.env` includes `replicaSet=rs0`

### Port already in use

Edit `.env` to change the conflicting port (e.g. `PG_PORT=5433`) and restart:
```bash
docker compose down && docker compose up -d
```

### Wipe everything and start fresh

```bash
cd docker
docker compose down
rm -rf data/postgres_data/* data/mongo_data/* data/redis_data/*
docker compose up -d
```

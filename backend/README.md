# AJ Order AI — Backend (Foundation)

Enterprise-style Express + TypeScript + Prisma API foundation.

## Architecture

```
src/
  config/       Environment (Zod-validated), logger, redis config
  lib/          Singleton clients (Prisma)
  types/        Shared TypeScript types, Express augmentation
  utils/        AppError, ApiResponse, asyncHandler, jwt, password
  validators/   Zod request schemas
  middlewares/  validate, authenticate/authorize, errorHandler, notFound
  repositories/ Data access layer (only place Prisma is queried)
  services/     Business logic layer (depends on repositories)
  controllers/  Thin HTTP layer (depends on services)
  routes/       Express routers
  app.ts        Express app wiring
  server.ts     Process bootstrap + graceful shutdown
```

Request flow: `route → validate middleware → controller → service → repository → Prisma`.
Errors thrown anywhere flow to the centralized `errorHandler`.

## Getting started

```bash
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate   # creates the users table
npm run dev
```

API will run at `http://localhost:4000`, mounted under `API_PREFIX` (default `/api/v1`).

## Endpoints (foundation)

| Method | Path                | Auth required | Description          |
|--------|----------------------|---------------|-----------------------|
| GET    | `/api/v1/health`     | No            | Health check          |
| POST   | `/api/v1/auth/register` | No         | Create account         |
| POST   | `/api/v1/auth/login`    | No         | Log in, get JWT tokens |
| GET    | `/api/v1/auth/me`       | Yes (Bearer) | Current user           |

## Notes

- Only the `User` model exists in `prisma/schema.prisma` per current scope.
- Redis client is configured in `src/config/redis.ts` but not used by any
  business logic yet — ready for caching/queues/rate-limiting later.
- No business modules (orders, customers, conversations, AI, billing) are
  implemented yet by design — this is the foundation phase only.

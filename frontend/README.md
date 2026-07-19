# AJ Order AI — Frontend (Foundation)

Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui foundation.

## Architecture

```
src/
  app/
    layout.tsx                  Root layout (Providers: React Query, Theme, Toaster)
    page.tsx                    Redirects to /dashboard or /login based on auth state
    globals.css                 Tailwind + shadcn/ui design tokens (light/dark)
    (auth)/
      layout.tsx                 Centered auth layout, redirects away if already logged in
      login/page.tsx
      register/page.tsx
    (dashboard)/
      layout.tsx                 Sidebar + Navbar shell, wrapped in ProtectedRoute
      dashboard/page.tsx         Placeholder dashboard
  components/
    ui/                          shadcn/ui primitives (button, input, label, card, avatar, dropdown-menu)
    layout/                      Sidebar, Navbar, ProtectedRoute
    providers.tsx                React Query + Theme provider wiring
    theme-provider.tsx
  lib/
    api-client.ts                Axios instance, attaches JWT, normalizes errors
    utils.ts                     cn() className helper
  store/
    auth.store.ts                Zustand store (persisted), tracks hydration
  hooks/
    use-auth.ts                  TanStack Query mutations: login, register, logout
  validators/
    auth.schema.ts                Zod schemas for the auth forms
  types/
    auth.ts                       Shared types matching backend API contract
```

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev
```

Runs at `http://localhost:3000`. Set `NEXT_PUBLIC_API_BASE_URL` in `.env.local` to point
at the backend (defaults to `http://localhost:4000/api/v1`).

## Auth flow

- `POST /auth/register` and `POST /auth/login` responses are stored via Zustand
  (`useAuthStore`), persisted to `localStorage`.
- `apiClient` attaches the access token to every request and clears the session
  on a `401` response.
- `ProtectedRoute` guards the `(dashboard)` route group: it waits for the persisted
  store to hydrate, then redirects unauthenticated users to `/login`.
- The `(auth)` layout does the inverse — an already-authenticated user is redirected
  to `/dashboard`.

## Verified

This project was installed, type-checked (`tsc --noEmit`), linted (`eslint`), and
built (`next build`) end-to-end with zero errors before packaging.

## Notes

- No business modules (orders, customers, conversations, AI, reports) are implemented
  yet by design — this is the foundation phase only.
- Fonts use the system font stack (no external Google Fonts fetch at build time),
  so builds work in network-restricted/offline CI environments.

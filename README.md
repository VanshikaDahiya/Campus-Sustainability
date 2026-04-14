# Campus Sustainability Platform

A production-ready full-stack gamified campus sustainability platform with student/admin authentication, real database-backed submissions, admin approvals, points, leaderboards, contests, certificates, industrial visits, uploads, PDF export, dark mode, responsive UI, and PWA support.

## Features

- Student and admin registration/login with JWT sessions
- bcrypt password hashing
- Role-protected student and admin routes
- Real uploaded action submissions stored as pending
- Admin approve/reject flow; points are credited only on approval
- Real weekly, monthly, and all-time leaderboards
- Student profile with profile picture upload, rank, filters, benefits, and PDF export
- Admin contest creation and winner selection
- Admin certificate and industrial visit awards
- Student certificates and industrial visit pages
- Toast notifications, skeleton loaders, dark mode, animations, social sharing, PWA manifest/service worker

## Default Admin

Run the seed script to create only the admin account:

```bash
pnpm --filter @workspace/api-server run seed
```

Default credentials:

- Email: `admin@campus.edu`
- Password: `Admin@1234`

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to override these.

## Environment

Copy `.env.example` and provide values in your environment:

```bash
DATABASE_URL=postgresql://...
SESSION_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@campus.edu
ADMIN_PASSWORD=Admin@1234
```

## Database Setup

```bash
pnpm --filter @workspace/api-server run prisma:generate
pnpm --filter @workspace/api-server run prisma:push
pnpm --filter @workspace/api-server run seed
```

Prisma schema is in `artifacts/api-server/prisma/schema.prisma`. Migration SQL is included in `artifacts/api-server/prisma/migrations/0001_init/migration.sql`.

## Development

```bash
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/campus-sustainability run dev
```

In Replit, workflows run these services for you.

## API Documentation

Base path: `/api`

### Auth

- `POST /api/auth/register` — create student/admin account
- `POST /api/auth/login` — login with email, password, role
- `GET /api/auth/me` — current user

### Student Actions

- `POST /api/actions` — multipart upload action media; stores pending action
- `GET /api/actions/me` — current student's actions, supports `type` and `status`
- `GET /api/actions/:id` — action detail

### Profile

- `GET /api/dashboard/me` — dashboard summary
- `GET /api/profile/:id` — profile, actions, rank, certificates, visits
- `POST /api/profile/picture` — profile picture upload

### Leaderboard

- `GET /api/leaderboard?period=weekly|monthly|alltime`

### Admin

- `GET /api/admin/students`
- `GET /api/admin/actions?status=pending|approved|rejected`
- `PATCH /api/admin/actions/:id/approve`
- `PATCH /api/admin/actions/:id/reject`

### Contests

- `POST /api/admin/contests`
- `GET /api/contests`
- `GET /api/contests/:id`
- `POST /api/contests/:id/join`
- `POST /api/admin/contests/:id/select-winners`

### Benefits

- `POST /api/admin/award-certificate`
- `POST /api/admin/award-industrial-visit`
- `GET /api/me/certificates`
- `GET /api/me/industrial-visits`

## Deployment Notes

For Vercel/Render/Supabase-style deployment, configure:

1. PostgreSQL database connection as `DATABASE_URL`
2. Strong `SESSION_SECRET`
3. Run Prisma generate and schema push/migration before starting the API
4. Build frontend static files with `pnpm --filter @workspace/campus-sustainability run build`
5. Run backend with `pnpm --filter @workspace/api-server run start`
6. Ensure uploaded media storage is persistent in production, or replace the local Multer disk storage with durable object/cloud storage.

On Replit, use the Publish/Deploy button after verification.

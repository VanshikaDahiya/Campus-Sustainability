# Campus Sustainability Platform

## Overview

Full-stack gamified campus sustainability app for students and admins. Students register/login, submit real media-backed sustainability actions, view pending/approved/rejected activity, track points, certificates, industrial visits, contests, and leaderboard rank. Admins review submissions, approve/reject actions, create contests, select winners, and award benefits.

## Stack

- **Frontend**: React + TypeScript + Vite, TailwindCSS, shadcn-style UI components, Framer Motion, TanStack Query, Zustand, Zod, jsPDF, PWA support
- **Backend**: Node.js + Express + TypeScript
- **Auth**: JWT bearer tokens with bcrypt password hashing
- **Database**: PostgreSQL with Prisma ORM
- **Uploads**: Multer local media storage under `artifacts/api-server/uploads`, served through `/api/uploads/*`
- **API contract**: OpenAPI in `lib/api-spec/openapi.yaml` with generated client/Zod packages

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas after OpenAPI edits
- `pnpm --filter @workspace/api-server run prisma:generate` — generate Prisma client
- `pnpm --filter @workspace/api-server run prisma:push` — sync Prisma schema to development database
- `pnpm --filter @workspace/api-server run seed` — seed only the admin account
- `pnpm --filter @workspace/api-server run dev` — run backend
- `pnpm --filter @workspace/campus-sustainability run dev` — run frontend

## Seeded Admin

Default admin seed script creates:

- Email: `admin@campus.edu`
- Password: `Admin@1234`

These can be changed with `ADMIN_EMAIL` and `ADMIN_PASSWORD` before running the seed script.

## Data Rules

- No fake leaderboard, activity, contest, certificate, or industrial visit data is hardcoded.
- Student submissions are stored as `pending` with uploaded media.
- Points are credited only when an admin approves an action.
- Certificates and industrial visit invites are awarded only through admin endpoints.
- Leaderboards are calculated from real users and approved actions.

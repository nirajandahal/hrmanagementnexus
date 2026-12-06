# Nexus HRMS — Production MVP

Modern, scalable, role-based Online HR Management System built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Shadcn/UI**, **Prisma ORM**, **PostgreSQL**, and **NextAuth.js**.

## Core Modules
- **Authentication & RBAC:** Credentials + Google OAuth ready, enforcing `SUPER_ADMIN` (HR), `MANAGER`, and `EMPLOYEE` across middleware, Server Components, Server Actions, and API routes.
- **Employee Directory (HRIS) & Document Vault:** Searchable/filterable directory with slide-over drawer, full profile pages, and secure local/S3-ready document uploads.
- **Leave & Time-Off Management:** Automatic business-day calculation excluding weekends and `PublicHoliday` dates, balance validation, and atomic approval transactions.
- **Web Attendance & Payroll Handoff:** Live Clock-In/Out timer widget, daily logs, monthly attendance matrix, and HR-only CSV export.

## Quick-Start Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `DATABASE_URL` and `NEXTAUTH_SECRET` in `.env`.

3. **Start PostgreSQL (optional Docker quick-start):**
   ```bash
   docker compose up -d
   ```

4. **Generate Prisma Client, run migrations, and seed demo data:**
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   npx prisma db seed
   ```

5. **Run the development server:**
   ```bash
   npm run dev
   ```

## Seeded Demo Accounts (Password: `Password123!`)
- **HR Admin (`SUPER_ADMIN`):** `hr@nexushrms.com`
- **Manager (`MANAGER`):** `manager@nexushrms.com`
- **Employee (`EMPLOYEE`):** `employee@nexushrms.com`

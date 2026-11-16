# Overlap Mobile - Server edition

This branch prepares the server-backed version while keeping the original `main` branch unchanged.

## Architecture
- Static frontend: GitHub Pages
- Authentication and database: Supabase Auth + PostgreSQL
- Roles: `operator`, `qc`, `admin`
- Main data table: `public.seam_records`
- Audit history: `public.audit_logs`

## Initial setup
1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy the Project URL and publishable/anon key.
4. Configure those public values in the frontend configuration file when the integration step is completed.
5. Create the first account. In Supabase Authentication, find its user UUID and run:
   `update public.profiles set role = 'admin' where id = '<AUTH_USER_UUID>';`
6. Create further users; new accounts receive the `operator` role by default. Admins can change roles in the management panel once implemented.

## Security
- Row Level Security is enabled on all application tables.
- Operators can read their own measurements and create records under their own account.
- QC and administrators can read all records and update review decisions.
- Only administrators can delete records and manage profiles.
- The service_role secret must never be included in browser JavaScript.

## Current status
The SQL schema is the first backend foundation. The existing calculator has not yet been changed, and the live GitHub Pages site is not connected to a database until a Supabase project is created and its public project settings are configured.

# Lumora AI

Accessible Next.js web application for Lumora AI, an accessibility platform for blind and visually impaired people.

## Current architecture

- Next.js 16 App Router and TypeScript
- Tailwind CSS and accessible reusable React components
- Supabase Auth with `@supabase/ssr`
- Supabase PostgreSQL with Row-Level Security
- Browser-supported voice and geolocation features
- Server-side provider boundaries for vision, contact delivery, and emergency workflows
- No service-role key in browser code

## Run locally

```bash
npm install
npm run dev -- --webpack
```

Create `.env.local` with:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

## Database migrations

The repository contains both approved migrations. Do not execute them automatically from the application. Apply them once, in numeric order, in Supabase SQL Editor:

```text
supabase/migrations/002_profile_preferences_and_consent_update.sql
```

Apply this migration in Supabase SQL Editor before using persistent accessibility preferences or toggling profile consent after a relationship is already active. It does not replace or modify the Phase 1 migration.

The automated accessibility command starts a production server automatically after `npm run build`. It cannot replace manual keyboard or screen-reader testing.

## Optional server providers

Vision tools (`/assist/ocr`, `/assist/object-recognition`, `/assist/currency`, `/assist/medicine`) require a provider that accepts a multipart request with `task` and `image` fields:

```env
LUMORA_VISION_API_URL=your-server-side-provider-endpoint
LUMORA_VISION_API_KEY=your-server-side-provider-key
```

The contact form requires a server-side webhook/provider:

```env
LUMORA_CONTACT_WEBHOOK_URL=your-server-side-contact-endpoint
LUMORA_CONTACT_API_KEY=your-server-side-contact-key
```

These values must never use `NEXT_PUBLIC_` names.

## Available capability routes

- `/assist` — capability hub
- `/assist/ocr` — OCR provider workflow
- `/assist/object-recognition` — object-recognition provider workflow
- `/assist/currency` — currency provider workflow
- `/assist/medicine` — medicine-package workflow with safety warning
- `/voice` — browser speech recognition and text-to-speech
- `/location` — browser geolocation permission flow
- `/guardian-dashboard` — Supabase-RLS-aware pairing and consent UI
- `/profile` — persisted name and accessibility preferences after migration 002

## Honest feature boundaries

No fake AI, location, emergency, or notification results are generated.

Without provider configuration:

- Vision tools show a provider-not-configured error.
- Contact delivery reports that no message was sent when unconfigured; when configured, it reports only that the provider accepted the request, not final delivery.
- Emergency flow reports that no alert was sent.
- Location only displays coordinates returned by the browser after permission.
- Voice controls report unsupported-browser or permission states.

## Validation

```bash
npm run lint
npm run typecheck
npm run build
npm run test:a11y
```

# Svetlinki CRM

A management system for a children's learning centre (mental arithmetic, reading and art classes for ages 4–12), built with **React, TypeScript and Firebase**.

It covers the day-to-day running of the centre in one place: students and parents, groups and attendance, fees and payments, homework, and a separate portal where parents follow their child's progress.

> **Status:** archived. The system is being rebuilt on Laravel + Filament; this repository is kept as a reference of the Firebase version (v1.0.13).

## Features

**Admin panel**

- Students, parents, groups and attendance
- Payments with discounts, expenses and inventory; all amounts shown in BGN and EUR
- Reports with PDF and Excel export; CSV import
- Events calendar, labels, archive, administrative settings, error dashboard

**Teachers**

- Separate login with access limited to their own groups
- Homework assignment and verification

**Parent portal**

- Registration and linking to a child via QR code
- Child's progress and homework
- Game Center: tokens for completed homework, streak bonuses, leaderboard and a reward shop

**Notifications**

- Push notifications (Firebase Cloud Messaging) and e-mail notifications to parents, queued from Cloud Functions

## Security and privacy

The system stores data about children, so access control was a central concern:

- Role-based access (admin, teacher, parent) enforced in **Firestore security rules** through Firebase Auth custom claims, not only in the UI
- Parents can read only their own children's data; this is covered by dedicated isolation tests
- Content Security Policy with no `unsafe-inline` or `unsafe-eval` in `script-src`, input sanitisation (XSS tests), and protection against formula injection in Excel exports
- Audit logging of sensitive reads and rate limiting in Cloud Functions
- GDPR: privacy policy page, consent logs, hard delete of a family's data, data retention policy and record of processing activities (`docs/legal`)

## Tech stack

| Area                 | Tools                                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Frontend             | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router                                                             |
| State and data       | TanStack Query, Zustand                                                                                                           |
| Backend              | Firebase Auth, Cloud Firestore, Cloud Functions, Storage, Cloud Messaging, Hosting                                                |
| Documents and charts | jsPDF, ExcelJS, Chart.js, React Big Calendar                                                                                      |
| Quality              | Vitest, React Testing Library, MSW, Playwright, `@firebase/rules-unit-testing`, ESLint, Prettier, Husky, knip, dependency-cruiser |
| Other                | PWA (vite-plugin-pwa), QR codes                                                                                                   |

## Testing

- **Unit and integration:** 25 test files (Vitest + React Testing Library), including security tests for parent data isolation and XSS
- **Firestore rules:** tests against the Firebase emulator (`npm run test:rules`)
- **End-to-end:** 13 Playwright specs, including admin, teacher and payment flows

Type checking and formatting run on every commit through Husky and lint-staged.

## Getting started

```bash
npm ci
cp .env.example .env    # fill in the config of your own Firebase project
npm run dev
```

Useful scripts: `npm run type-check`, `npm run test:run`, `npm run test:e2e`, `npm run build`.

## Project structure

```
src/
  pages/        route-level screens (admin, teacher, parent portal)
  components/   UI components and modals
  hooks/        data access and business logic (TanStack Query)
  lib/          Firebase setup and collection names
functions/src/  Cloud Functions: notifications, password reset, GDPR delete, rate limiting
e2e/            Playwright tests
docs/           developer guide, app map, testing and notification docs
firestore.rules / storage.rules
```

## Development

Built with Claude Code as a pair programmer.

---

© 2025–2026 FlyingSD. All rights reserved. The source is published for viewing only.

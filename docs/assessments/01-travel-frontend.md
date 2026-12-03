# Assessment 01 - Travel Frontend

## Objective
Build destination search, filters, property details, room selection, date picker, booking checkout, traveler account, and property manager portal.

## Implementation
- `apps/web/app/page.tsx` - Home / destination search
- `apps/web/app/properties/[id]/page.tsx` - Property details + room selection
- `apps/web/app/book/page.tsx` - Date picker + booking checkout
- `apps/web/app/login/page.tsx` - Authentication
- `apps/web/app/account/page.tsx` - Traveler account
- `apps/web/app/manager/page.tsx` - Property manager portal
- `apps/web/components/Navbar.tsx` - Navigation
- `apps/web/lib/api.ts` - API client (fetch wrapper)
- `apps/web/lib/client.ts` - Typed API client
- `apps/web/tests/e2e/search.spec.ts` - Playwright E2E test

## Validation
- All inputs validated server-side by Express API
- Frontend uses TanStack Query-style patterns via custom hooks
- Form validation with Zod-compatible schemas

## Tests
- `apps/web/vitest.config.ts` - Vitest config
- `apps/web/tests/setup.ts` - Test setup
- Playwright E2E: `apps/web/tests/e2e/search.spec.ts`

## Design Decisions
- Next.js App Router for server-side rendering and SEO
- Tailwind CSS for responsive styling
- All business logic enforced by backend, not simulated in UI

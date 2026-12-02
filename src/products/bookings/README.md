# Stealth Bookings (`src/products/bookings`)

### Overview
Zero-knowledge appointment and meeting scheduling system with client-side cryptographic hashes, schedule overrides, automated notification rules, and role permission matrices.

### Directory Mapping
- **UI Dashboard**: `src/components/StealthBookingsDashboard.tsx`
- **Subcomponents**: `src/components/bookings/`
  - `InteractiveCalendar.tsx` (Full month/year grid picker)
  - `DateOverridesManager.tsx` (Interactive date availability overrides)
  - `NotificationsManager.tsx` (Automated reminder & thank you triggers)
  - `RolePermissionsMatrix.tsx` (Staff onboarding & permission table)
  - `EditEventTypeModal.tsx` (Appearance, SEO, & event configuration)
  - `ShareModal.tsx` (QR code generation & instant link copying)
- **Public Portal**: `src/app/book/[slug]/page.tsx`
- **Crypto Engine**: `src/lib/bookingsCrypto.ts`
- **API Endpoints**:
  - `src/app/api/bookings/route.ts` (List & manage host bookings)
  - `src/app/api/bookings/notification/route.ts` (Dispatches SPF/DKIM signed emails)
  - `src/app/api/calendar/booking/[slug]/slots/route.ts` (Public busy hash query)
  - `src/app/api/calendar/booking/[slug]/book/route.ts` (Public reservation submission)
- **Database Schema**: `src/products/bookings/schema.sql`

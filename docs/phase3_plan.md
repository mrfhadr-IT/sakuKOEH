# Phase 3 – Roadmap & Task List

**Goal**: Extend *SakuKita* with multi‑user family support, advanced budgeting tools, recipe suggestions, split‑bill, KUR‑ready financial reports, full PWA offline capability, and WhatsApp notifications.

---

## 1. Multi‑User Family (Family Groups)
- **Database**: Add `family_groups` table (id, name, owner_id) and `family_members` (group_id, user_id, role).
- **Auth**: Extend Supabase RLS to allow members of a group to read/write group data.
- **UI**: New pages:
  - `/keluarga/grup` – list & manage groups.
  - `/keluarga/grup/[groupId]/anggota` – invite/remove members (email invite link).
- **API**: Helper functions in `src/lib/supabase/family.ts`.
- **Tests**: CRUD unit tests + integration test for RLS.

## 2. Resep Hemat (Budget‑Friendly Recipes)
- **Seed Data**: Add `recipes.json` (≈30 cheap local recipes) under `public/data/`.
- **Finance Integration**: Extend `cost‑radar` to suggest recipes based on remaining budget (`dailyLimit`).
- **UI**: Component `RecipeSuggestion` displayed on dashboard when `dailyLimit` low.
- **Tests**: Verify recipe selection logic.

## 3. Split‑Bill Feature
- **Model**: New `transactions_split` table (parent_tx_id, participant_id, amount, status).
- **UI**: Modal in transaction entry to add participants and split amounts (even/ custom).
- **Logic**: Update balance calculations to include split shares.
- **Tests**: Split calculation correctness.

## 4. Laporan KUR‑Ready (Loan‑Ready Reports)
- **Reports**: Generate Income Statement & Cash Flow Statement in PDF/Excel with additional fields for loan eligibility (e.g., net profit margin, debt‑to‑income).
- **Backend**: New functions in `src/lib/finance/reports.ts`.
- **UI**: `/laporan/kurs` page with download buttons.
- **Tests**: Verify calculations and export output.

## 5. PWA Offline & Service Worker
- **Plugin**: Install `next-pwa` (requires network install – user must run `pnpm add next-pwa` manually).
- **Config**: Add `next.config.js` PWA options, generate `service-worker.js`.
- **Cache Strategy**: Cache static assets, API responses, and transaction data (IndexedDB fallback).
- **Tests**: Basic offline navigation test via Playwright (optional).

## 6. WhatsApp Notification Integration
- **Backend**: Small serverless function (`/api/wa-notify`) using Twilio/WhatsApp Business API (placeholder implementation).
- **Triggers**: Reminder for **SPP**, **Tagihan**, **Bill due**, and **Split‑Bill** pending confirmations.
- **UI**: Opt‑in toggle in profile settings.
- **Tests**: Mock API call test.

## 7. UI Polish & Accessibility
- Verify color contrast for new accent colors.
- Add ARIA labels to new interactive components.
- Refactor duplicated `MetricCard` into shared component.
- Update `tailwind.config.js` to include new colors.

## 8. Documentation & Release
- Update `README.md` with new features and deployment notes.
- Add usage screenshots (use the image the user uploaded if needed).
- Bump version to `0.2.0`.

---

### Estimated Effort (per developer)
| Feature | Approx. Days |
|---------|--------------|
| Family Groups | 4 |
| Recipe Suggestions | 2 |
| Split‑Bill | 3 |
| KUR‑Ready Reports | 3 |
| PWA Offline | 2 |
| WhatsApp Integration | 2 |
| UI Polish & Accessibility | 2 |
| Docs & Release | 1 |

**Total**: ~21 working days (~4 weeks) for a single senior engineer. Parallel work streams can halve the calendar time.

---

### Next Action
- Choose which feature to start first (or start all in parallel).
- If you want a detailed task breakdown per feature, let me know.
- When ready, I can scaffold the new tables, create initial API helpers, or set up the `next‑pwa` config.

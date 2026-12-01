# Nourish & Bloom Pharmacy — Project Scope & Delivery Summary

**Prepared:** November 30, 2026  
**Stack:** React 19 · TypeScript · Tailwind CSS · Vite · Express + Node SQLite (`node:sqlite`) · Firebase Auth & Firestore · Starter Django Backend (`django_backend/`)

---

## 1. Project Overview & Goals

**Nourish & Bloom Pharmacy** is a full-stack clinical dispensary storefront and pharmacy operations platform built to support:
- A patient-friendly online shopping experience priced in **Kenyan Shillings (KES)** with a **10% Online Advantage** over in-store list prices.
- Prescription (**Rx**) verification workflows, real-time order tracking, and loyalty rewards.
- High-volume catalog management capable of handling **200,000+ SKU pharmacy spreadsheets** both in live preview and when pulled locally into a developer Git repository.
- A strict **Model–View–Controller (MVC)** frontend structure paired with a local **Express + SQLite** backend and a **starter Django** backend/admin dashboard.

---

## 2. Functional Scope Delivered

### A. Storefront & Category Experience (`src/views/`)
- **Unified Single-Catalog Layout:** One primary catalog grid (`12` items per page across up to `4` desktop columns—roughly 2–3 scrolls per page) with numbered pagination and Previous/Next controls.
- **Department Color Themes & Hero Imagery:** Top navigation dynamically shifts the theme and department hero across **All**, **Beauty**, **Medication**, **Kids**, **Supplements**, and **Prescriptions**, without horizontal/vertical navbar scrollbars.
- **Little Bloomers Kids Care Theme:** Dedicated cheerful sky-teal, sunshine-amber, and coral theme for pediatric products featuring pediatric photography, stage quick-filters (*All Kids Care*, *Infant Drops*, *Immune Gummies*, *Gentle Fever Relief*), and **Kid-Friendly** product cards.
- **Instant Search & Autocomplete:** Live prefix-prioritized search suggestions in the toolbar (`GET /api/inventory/autocomplete`) plus category and keyword filtering.
- **Cart & 3-Gateway Checkout:** Slide-over shopping bag, prescription attachment requirement for Rx items, loyalty point redemption, and support for cards, digital wallets, and M-Pesa / local bank payments.

### B. Customer & Prescription Workflows
- **Prescription Upload Studio (`PrescriptionStudioView.tsx`):** Customers can upload script images/PDFs linked to Rx medications and track pharmacist review (`pending_review`, `approved`, `rejected`).
- **Customer Dashboard (`CustomerDashboardView.tsx`):** 5-step courier milestone order tracking (`placed` → `verified` → `preparing` → `shipped` → `delivered`), order cancellation, delivery/allergy profile settings, and loyalty tier tracking (`Bronze`, `Silver`, `Gold`, `Platinum`).
- **Verified Reviews & Alerts:** Product reviews and real-time order/promo notifications persisted in Firestore.

### C. Admin Panel & 200k+ SKU Spreadsheet Operations (`AdminDashboardView.tsx`)
- **Multi-Sheet Excel / CSV Importer (`src/services/spreadsheetService.ts`):**
  - Reads multi-tab `.xlsx`, `.xls`, and `.csv` files in non-blocking batches.
  - Automatically scans sheets to skip title/rules tabs and locate table headers.
  - Aligns imported items into **Beauty**, **Medication**, **Kids**, **Supplements**, and **Prescriptions** using explicit columns, sheet tab names, Rx flags, and pharmacy product keywords, previewing category counts before commit.
  - Streams rows in `5,000`-item chunks to SQLite (`data/inventory.db`) with optional top-200 sync to Firestore.
- **Internal KES Price Positioning Engine (`src/models/pricingModel.ts`):**
  - Applies GoodLife / Pharmaplus benchmark rules, price-band market uplifts, KES band rounding (`1`, `5`, `10`), in-store list reverse calculation (`System Price ÷ 0.90`), and `<20%` indicative margin-risk flagging.
- **Stock, Visibility, Rx & Order Operations:** Server-paginated admin inventory table, Margin-Risk filter, stock adjustments, storefront visibility toggles, Excel export, Rx approval/rejection, order status progression, and customer promo broadcasts.

---

## 3. Architecture Summary (MVC + Dual Backend Support)

### Frontend MVC (`src/`)
- **Models (`src/models/`):**
  - `types.ts` — Shared TypeScript interfaces separating public `Product` fields from admin-only `InternalPricingRecord`.
  - `catalogModel.ts` — Department themes, hero image mapping, and 15 starter KES SKUs + reviews.
  - `pricingModel.ts` — KES pricing, rounding, margin-risk, and loyalty tier math.
- **Services (`src/services/`):**
  - `firebaseService.ts` — Firebase app, Auth (Google Sign-In), and Firestore initialization.
  - `pharmacyService.ts` — Firestore CRUD and real-time listeners for orders, prescriptions, profiles, reviews, and notifications.
  - `inventoryApiService.ts` — REST client connecting storefront and admin inventory calls to `/api/*` (configurable for Express or Django).
  - `spreadsheetService.ts` — Multi-sheet Excel/CSV parser and category classifier.
- **Controllers (`src/controllers/`):**
  - `useAuthController.ts`, `useCatalogController.ts`, `useCartController.ts`, `useCustomerController.ts`, `useAdminController.ts`.
- **Views (`src/views/`):**
  - Pure UI components wired together in `src/App.tsx`.

### Local-Runnable Express + SQLite Backend (`server.ts`, `server/inventoryDb.ts`)
- Runs on port `3000` (`npm run dev` via `tsx server.ts`, or `npm run build && npm start` via Node 22 native TypeScript).
- Uses Node 22 built-in `node:sqlite` (`data/inventory.db` in WAL mode) with indexed queries for instant pagination, autocomplete, and transactional bulk imports.

### Starter Django Backend & Admin Dashboard (`django_backend/`)
- Shares the exact same `data/inventory.db` SQLite database and `/api/*` REST contract:
  - `inventory/models.py` — `Product` and `InternalPricing` ORM models (`managed = False` for seamless coexistence with `server.ts`).
  - `inventory/admin.py` — Full Django Admin (`/admin/`) with inline pricing editing, category/margin-risk filters, and bulk visibility actions.
  - `inventory/views.py` & `inventory/urls.py` — Parameterized ORM endpoints mirroring the Express API.
  - `inventory/auth.py` & `inventory/pricing.py` — Firebase ID token verification and Python KES pricing engine.

---

## 4. Security & Data Separation Highlights

- **Confidential Pricing Isolation:** `internal_pricing` (competitor names/prices, wholesale register cost, margin-risk flags) is stored separately from `products` and is never returned on public `/api/inventory*` routes or rendered in customer views.
- **Verified Admin Access:** Admin UI, Firestore rules (`firestore.rules`), Express middleware (`server.ts`), and Django decorators (`django_backend/inventory/auth.py`) enforce verified Firebase ID tokens and admin authorization (`nwangeci016@gmail.com` or Firestore `admins/{uid}`).
- **Safe Queries & Input Validation:** All SQLite (`DatabaseSync` prepared statements) and Django ORM queries are parameterized, with strict ID regex checks, pagination limits, stock bounds, and explicit local CORS origin allowlists.

---

## 5. Key Milestone Log (Work Completed So Far)

1. Resolved Firestore permissions and stabilized review/order/prescription flows.
2. Refactored the frontend into clean **MVC** layers (`models`, `services`, `controllers`, `views`).
3. Built the **Express + SQLite** backend (`server.ts`, `server/inventoryDb.ts`) to support 200,000+ SKU spreadsheets locally and in preview.
4. Fixed environment-variable prompt issues, removed top-bar scrollbars, consolidated the catalog into one 12-item paginated section, and designed the **Little Bloomers** kid-themed pediatric section.
5. Upgraded `.xlsx`/`.csv` importing for multi-tab workbooks, header auto-detection, and automatic 5-category alignment.
6. Added the **`django_backend/`** starter project, root `README.md`, `.gitignore` rules, and inline code comments across the MVC, Node, and Django modules.

---

## 6. Next Steps for Local & Production Handoff

1. **Pull into Git:** Download the project ZIP, copy it into your local Git branch (`README.md` and `.gitignore` are already configured), and commit.
2. **Import Your Full Spreadsheet:** Run `npm install && npm run dev`, sign in as `nwangeci016@gmail.com`, open **Admin Panel → Import Excel / CSV**, and upload your multi-tab `.xlsx` workbook so Sheet 2+ loads into `data/inventory.db`.
3. **Optional Django Setup:** Inside `django_backend/`, create a `.venv`, install `requirements.txt`, run `python manage.py migrate` and `createsuperuser`, and launch `python manage.py runserver 8000` (setting `DJANGO_SECRET_KEY` and `CORS_ALLOWED_ORIGINS` for any non-local deployment).

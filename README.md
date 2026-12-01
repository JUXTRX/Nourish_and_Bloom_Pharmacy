# Nourish & Bloom Pharmacy

Full-stack clinical dispensary storefront, prescription workflow, loyalty portal, and 200,000+ SKU inventory operations platform organized in an MVC structure.

## Project Structure (MVC + Backends)

- `src/models/` — Domain types, category themes, and KES price-positioning logic
- `src/services/` — Firebase Auth/Firestore, REST inventory client (`inventoryApiService.ts`), and multi-sheet `.xlsx`/`.csv` parser
- `src/controllers/` — State & business logic hooks (`useAuthController`, `useCatalogController`, `useCartController`, `useCustomerController`, `useAdminController`)
- `src/views/` — Storefront, Little Bloomers Kids corner, Rx Upload Studio, Customer Dashboard, and Admin Panel
- `server.ts` & `server/inventoryDb.ts` — Local Express + Node SQLite (`data/inventory.db`) server for 200k+ SKU pagination and bulk imports
- `django_backend/` — Starter Django ORM + Django Admin (`/admin/`) + REST backend wired to `data/inventory.db`

## Run Locally (Node.js 22+)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Sign in with `nwangeci016@gmail.com` to access the **Admin Panel**.

## Optional Django Dashboard (`django_backend/`)

See `django_backend/README.md` for running Django Admin alongside or in place of the Node inventory API.

# Nourish & Bloom Pharmacy — Starter Django Backend & Admin Dashboard

This folder connects a local **Django** server and **Django Admin Dashboard** (`/admin/`) to the exact same `../data/inventory.db` SQLite inventory database and REST contract used by the React storefront.

## Quick Local Setup

```bash
cd django_backend
python -m venv .venv
# On Windows: .venv\Scripts\activate
source .venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

## Two Ways to Use It

1. **Django Admin Dashboard alongside the Node/React app:**
   - Open `http://127.0.0.1:8000/admin/` and log in with your Django superuser.
   - Edit products, categories, stock levels, or internal competitor/margin-risk pricing—both Django and the React storefront (`http://localhost:3000`) read and write `data/inventory.db`.

2. **Point the React Storefront Directly to Django's `/api/` Endpoints:**
   - In `src/services/inventoryApiService.ts`, change:
     ```ts
     const API_BASE = 'http://127.0.0.1:8000';
     ```
   - Start Django on port `8000` and Vite (`npx vite --port 3000`) on port `3000`.
   - CORS is pre-configured for `http://localhost:3000` and `http://127.0.0.1:3000` (customize via `CORS_ALLOWED_ORIGINS` if needed).

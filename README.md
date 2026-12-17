# Pantry Tracker

A mobile-first Progressive Web App (PWA) for tracking food inventory from physical and online receipts, scanning barcodes and food photos, monitoring expirations, viewing spending/price history, and planning macro-friendly meals.

## Features

- **Receipt Scanner (Physical & Online)**: Take a photo of a paper grocery receipt or upload an online order screenshot/PDF. Gemini AI extracts store, date, prices, quantities, storage zone, estimated shelf life, and per-serving macros into an editable review sheet.
- **Food & Barcode Scanner**:
  - Live camera UPC/EAN barcode scanner (`html5-qrcode`) powered by Open Food Facts v2.
  - Food photo recognition for loose produce or unbarcoded items.
- **Pantry Inventory & Expiration Alerts**: Fridge / Freezer / Pantry zone tabs, `+/-` quantity steppers, and "Use Soon" warnings.
- **Receipts & Price History**: Searchable receipt archive with original image/PDF previews, monthly spend summary, store breakdown chart, and per-item price tracking.
- **Meals & Macros**: Daily macro progress bars, AI meal suggestions using expiring ingredients first, and one-tap logging that deducts matched pantry items.

## Quick Setup & Phone Deployment

1. **Create a Supabase Project**
   - Create a free project at [supabase.com](https://supabase.com).
   - Open **SQL Editor** and run `supabase/migrations/0001_initial_schema.sql`.
   - Copy your **Project URL** and **Publishable Key** from **Project Settings → API**.

2. **Get a Gemini API Key**
   - Create a free key in [Google AI Studio](https://aistudio.google.com/apikey).
   - Default model is `gemini-flash-latest` (override anytime via `GEMINI_MODEL`).

3. **Run Locally**
   ```bash
   cp .env.example .env.local
   # Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, GEMINI_API_KEY
   npm install
   npm run dev
   ```

4. **Deploy to Vercel (for Phone Access Everywhere + Camera HTTPS)**
   - Push this folder to GitHub and import into [vercel.com](https://vercel.com).
   - Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, and `GEMINI_MODEL=gemini-flash-latest` in Vercel Environment Variables.
   - Open your deployed `https://...vercel.app` URL on your phone and tap **Add to Home Screen** (iOS Safari) or **Install App** (Android Chrome).

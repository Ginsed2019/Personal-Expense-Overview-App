# PRD — Personal Expense Overview App

## 1. Goal
A single-user web app to track and understand my spending. Pulls expenses from receipts and bank transfers, and shows where my money goes via a dashboard.

## 2. User
Just me. No multi-user / sharing. Minimal or no login (single-user, runs locally).

## 3. Core Features (MVP)

### Dashboard
- Total spend for a period (month / custom range).
- Spend over **time** (line chart).
- Top merchants.
- Filters: date range, source.
- *(Later: spend by category once Phase 2 lands.)*

### Expense data view
- Table of all transactions: date, amount, merchant, category, source.
- Edit category, edit/delete a transaction.
- Manual add.

### Data sources
Every transaction has a `source`:
1. **Receipts** — Maxima, Rimi, manual, ... (with line items)
2. **Bank transfers** — Revolut, Luminor, cash, manual, ...

Ingestion methods:
- Manual entry (all sources).
- Bank: CSV import (export from Revolut/Luminor → upload).
- Receipts: **auto-import from email** (see Phase 3).

## 4. Data Model (Postgres)

```
categories     (id, name, parent_id)
accounts       (id, name, type)              -- revolut, luminor, cash, ...
transactions   (id, date, amount, currency, category_id,
                source, merchant, description, account_id, receipt_id)
receipts       (id, merchant, date, total, source_email_id, raw)
receipt_items  (id, receipt_id, name, qty, price, category_id)
```
- `source` ∈ {receipt, bank, cash, manual}.
- A receipt creates one `transaction` (total) + many `receipt_items`.

## 5. Tech Stack (kept simple)
- **Frontend:** React (Vite) + Recharts.
- **Backend:** FastAPI (Python) + SQLAlchemy. *(Alt: Node + Express + Prisma.)*
- **DB:** PostgreSQL.
- **Infra:** docker-compose, 3 services — `frontend`, `backend`, `db`.

```
docker-compose.yml
├── frontend  (React, port 5173)
├── backend   (FastAPI, port 8000)
└── db        (Postgres, volume for persistence)
```

## 6. API (sketch)
```
GET    /transactions          ?from&to&category&source
POST   /transactions
PATCH  /transactions/{id}
DELETE /transactions/{id}
GET    /stats/summary         ?from&to
GET    /stats/by-category     ?from&to
GET    /categories
POST   /import/bank-csv        (file upload)
POST   /import/email           (trigger receipt fetch — Phase 3)
```

## 7. Phases

**Phase 1 — Import + View (current focus)**
- Docker setup, DB schema (no categories yet — leave `category_id` nullable).
- Manual transaction entry.
- Bank CSV import: upload + parser per bank, map columns → transactions, dedupe on (date, amount, merchant).
- View: transaction table with filters (date, source) + basic dashboard: total spend, spend over time, top merchants.

**Phase 2 — Categories**
- Add/manage categories, assign to transactions.
- Spend-by-category charts.

**Phase 3 — Auto-categorization**
- Rules (merchant → category), expand from there.

**Phase 4 — Email receipts (hardest)**
- Connect via IMAP (or Gmail API).
- Fetch from known senders (Maxima, Rimi e-receipts).
- Parse per-merchant → receipt + items. Start with one merchant, expand.
- Optional: OCR for PDF/image receipts.

## 8. Out of Scope (for now)
- Multi-user, auth, mobile app.
- Open Banking API live sync (use CSV instead).
- Budgets / alerts / forecasting.

## 9. Open Questions
- Email: IMAP vs Gmail API? (Gmail API = more setup, cleaner.)
- Auto-categorization: rules (merchant → category) or manual only at first?
- Currency: single (EUR) or multi-currency handling?

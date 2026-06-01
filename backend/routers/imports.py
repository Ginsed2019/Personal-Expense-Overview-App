import csv
import io
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from database import get_db
import models

router = APIRouter(prefix="/import", tags=["import"])


def _parse_decimal(s: str) -> Optional[Decimal]:
    if not s:
        return None
    cleaned = s.strip().replace("\xa0", "").replace(" ", "").replace(",", ".")
    # Remove any non-numeric chars except minus and dot
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return None


def _parse_date(s: str) -> Optional[datetime.date]:
    s = s.strip()[:10]
    for fmt in ("%Y-%m-%d", "%d.%m.%Y", "%d/%m/%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _detect_bank(headers: list[str]) -> str:
    h = {x.strip().lower() for x in headers}
    if "started date" in h or "completed date" in h:
        return "revolut"
    if "debetas" in h or "kreditas" in h or "operacijos data" in h:
        return "luminor"
    # Generic fallback: try to detect by common column names
    if "amount" in h and ("date" in h or "transaction date" in h):
        return "generic"
    return "unknown"


def _parse_revolut(rows: list[dict]) -> list[dict]:
    txs = []
    for row in rows:
        if row.get("State", "").strip().upper() not in ("COMPLETED", ""):
            continue
        dt = _parse_date(row.get("Completed Date") or row.get("Started Date") or "")
        if not dt:
            continue
        amount = _parse_decimal(row.get("Amount") or "")
        if amount is None:
            continue
        txs.append({
            "date": dt,
            "amount": amount,
            "currency": row.get("Currency", "EUR").strip() or "EUR",
            "source": "bank",
            "merchant": (row.get("Description") or "").strip() or None,
            "description": (row.get("Description") or "").strip() or None,
        })
    return txs


def _parse_luminor(rows: list[dict]) -> list[dict]:
    txs = []
    for row in rows:
        date_val = (
            row.get("Operacijos data")
            or row.get("Date")
            or row.get("Data")
            or ""
        )
        dt = _parse_date(date_val)
        if not dt:
            continue

        debit = _parse_decimal(row.get("Debetas") or row.get("Debit") or "")
        credit = _parse_decimal(row.get("Kreditas") or row.get("Credit") or "")
        debit = debit or Decimal(0)
        credit = credit or Decimal(0)
        amount = credit - debit  # negative = expense

        if amount == 0:
            continue

        merchant = (
            row.get("Mokėtojo/Gavėjo pavadinimas")
            or row.get("Beneficiary/Payer")
            or row.get("Merchant")
            or ""
        ).strip() or None

        description = (
            row.get("Sandorio aprašymas")
            or row.get("Description")
            or ""
        ).strip() or None

        currency = (
            row.get("Valiuta") or row.get("Currency") or "EUR"
        ).strip() or "EUR"

        txs.append({
            "date": dt,
            "amount": amount,
            "currency": currency,
            "source": "bank",
            "merchant": merchant,
            "description": description,
        })
    return txs


def _parse_generic(rows: list[dict]) -> list[dict]:
    txs = []
    for row in rows:
        date_val = row.get("Date") or row.get("Transaction Date") or row.get("date") or ""
        dt = _parse_date(date_val)
        if not dt:
            continue
        amount = _parse_decimal(row.get("Amount") or row.get("amount") or "")
        if amount is None:
            continue
        merchant = (row.get("Description") or row.get("Merchant") or row.get("Payee") or "").strip() or None
        txs.append({
            "date": dt,
            "amount": amount,
            "currency": row.get("Currency", "EUR").strip() or "EUR",
            "source": "bank",
            "merchant": merchant,
            "description": merchant,
        })
    return txs


def _dedupe(new_txs: list[dict], existing: list) -> list[dict]:
    seen = {
        (str(t.date), str(t.amount), t.merchant)
        for t in existing
    }
    return [t for t in new_txs if (str(t["date"]), str(t["amount"]), t.get("merchant")) not in seen]


@router.post("/bank-csv")
async def import_bank_csv(
    file: UploadFile = File(...),
    account_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    content = await file.read()

    # Try UTF-8 with BOM, then latin-1
    for encoding in ("utf-8-sig", "utf-8", "latin-1", "cp1257"):
        try:
            text = content.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise HTTPException(400, "Could not decode file — try saving as UTF-8")

    # Detect delimiter
    sample = text[:4000]
    delimiter = ";" if sample.count(";") > sample.count(",") else ","

    rows = list(csv.DictReader(io.StringIO(text), delimiter=delimiter))
    if not rows:
        raise HTTPException(400, "CSV is empty or has no data rows")

    headers = list(rows[0].keys())
    bank = _detect_bank(headers)

    if bank == "revolut":
        parsed = _parse_revolut(rows)
    elif bank == "luminor":
        parsed = _parse_luminor(rows)
    elif bank == "generic":
        parsed = _parse_generic(rows)
    else:
        raise HTTPException(
            400,
            f"Unrecognised CSV format. Detected columns: {', '.join(headers[:8])}. "
            "Supported: Revolut, Luminor.",
        )

    if not parsed:
        raise HTTPException(400, "No valid transactions found in the CSV")

    existing = db.query(models.Transaction).filter(models.Transaction.source == "bank").all()
    unique = _dedupe(parsed, existing)

    for t in unique:
        db.add(models.Transaction(**t, account_id=account_id))
    db.commit()

    return {"imported": len(unique), "skipped": len(parsed) - len(unique), "bank": bank}

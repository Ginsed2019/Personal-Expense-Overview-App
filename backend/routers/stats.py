from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import date
from typing import Optional

from database import get_db
import models

router = APIRouter(prefix="/stats", tags=["stats"])


def _expense_query(db, from_date, to_date):
    q = db.query(models.Transaction).filter(models.Transaction.amount < 0)
    if from_date:
        q = q.filter(models.Transaction.date >= from_date)
    if to_date:
        q = q.filter(models.Transaction.date <= to_date)
    return q


@router.get("/summary")
def summary(
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    db: Session = Depends(get_db),
):
    q = _expense_query(db, from_date, to_date)
    total = q.with_entities(func.sum(models.Transaction.amount)).scalar() or 0
    count = q.count()
    avg = float(total) / count if count > 0 else 0
    return {
        "total_spend": abs(float(total)),
        "transaction_count": count,
        "avg_transaction": abs(avg),
    }


@router.get("/by-time")
def by_time(
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    db: Session = Depends(get_db),
):
    rows = (
        db.query(
            models.Transaction.date,
            func.sum(models.Transaction.amount).label("total"),
        )
        .filter(models.Transaction.amount < 0)
        .filter(*(
            [models.Transaction.date >= from_date] if from_date else []
        ))
        .filter(*(
            [models.Transaction.date <= to_date] if to_date else []
        ))
        .group_by(models.Transaction.date)
        .order_by(models.Transaction.date)
        .all()
    )
    return [{"date": str(r.date), "amount": abs(float(r.total))} for r in rows]


@router.get("/top-merchants")
def top_merchants(
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    limit: int = 10,
    db: Session = Depends(get_db),
):
    rows = (
        db.query(
            models.Transaction.merchant,
            func.sum(models.Transaction.amount).label("total"),
        )
        .filter(
            models.Transaction.amount < 0,
            models.Transaction.merchant.isnot(None),
            models.Transaction.merchant != "",
        )
        .filter(*(
            [models.Transaction.date >= from_date] if from_date else []
        ))
        .filter(*(
            [models.Transaction.date <= to_date] if to_date else []
        ))
        .group_by(models.Transaction.merchant)
        .order_by(func.sum(models.Transaction.amount))
        .limit(limit)
        .all()
    )
    return [{"merchant": r.merchant, "amount": abs(float(r.total))} for r in rows]

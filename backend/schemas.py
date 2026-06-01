from pydantic import BaseModel
from datetime import date, datetime
from decimal import Decimal
from typing import Optional


class AccountOut(BaseModel):
    id: int
    name: str
    type: str
    currency: str

    model_config = {"from_attributes": True}


class TransactionCreate(BaseModel):
    date: date
    amount: Decimal
    currency: str = "EUR"
    source: str
    merchant: Optional[str] = None
    description: Optional[str] = None
    account_id: Optional[int] = None


class TransactionUpdate(BaseModel):
    date: Optional[date] = None
    amount: Optional[Decimal] = None
    currency: Optional[str] = None
    source: Optional[str] = None
    merchant: Optional[str] = None
    description: Optional[str] = None
    account_id: Optional[int] = None
    category_id: Optional[int] = None


class TransactionOut(BaseModel):
    id: int
    date: date
    amount: Decimal
    currency: str
    source: str
    merchant: Optional[str]
    description: Optional[str]
    account_id: Optional[int]
    category_id: Optional[int]
    created_at: datetime

    model_config = {"from_attributes": True}

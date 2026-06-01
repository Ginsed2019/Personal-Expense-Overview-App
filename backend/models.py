from sqlalchemy import Column, Integer, String, Numeric, Date, ForeignKey, DateTime, Text
from sqlalchemy.sql import func
from database import Base


class Account(Base):
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False)  # revolut, luminor, cash, manual
    currency = Column(String(3), default="EUR")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)  # negative = expense
    currency = Column(String(3), default="EUR")
    source = Column(String, nullable=False)  # bank, cash, manual, receipt
    merchant = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=True)
    category_id = Column(Integer, nullable=True)   # Phase 2
    receipt_id = Column(Integer, nullable=True)    # Phase 4
    created_at = Column(DateTime(timezone=True), server_default=func.now())

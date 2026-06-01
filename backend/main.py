from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, SessionLocal, engine
import models  # noqa: F401 — registers models with Base
from routers import accounts, imports, stats, transactions


def _seed_accounts():
    db = SessionLocal()
    try:
        if db.query(models.Account).count() == 0:
            defaults = [
                models.Account(name="Revolut", type="revolut", currency="EUR"),
                models.Account(name="Luminor", type="luminor", currency="EUR"),
                models.Account(name="Cash", type="cash", currency="EUR"),
            ]
            db.add_all(defaults)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _seed_accounts()
    yield


app = FastAPI(title="PEOA API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transactions.router)
app.include_router(stats.router)
app.include_router(imports.router)
app.include_router(accounts.router)


@app.get("/health")
def health():
    return {"status": "ok"}

"""Seed 5 months of realistic rice mill transactions for an existing SKS Business account.

Usage:
    python seed_sks_rice_mill.py
    python seed_sks_rice_mill.py --reset
    python seed_sks_rice_mill.py --email owner@example.com
"""
import argparse
import random
from datetime import date
from decimal import Decimal

from sqlalchemy import delete, select

import models  # noqa: F401
from database.connection import Base, SessionLocal, engine
from models.business import Business
from models.transaction import Transaction
from models.user import User
from services.analytics_service import shift_month
from services.financial_service import today_local

REVENUE_STREAMS = {
    "Wholesale rice sales": 0.56,
    "Retail bag sales": 0.22,
    "By-product sales": 0.13,
    "Custom milling charges": 0.09,
}


def generate_rice_mill_rows(today: date, months: int = 5, seed: int = 108) -> list[dict]:
    """Generate 5 months of realistic rice mill revenue and expense transactions."""
    rng = random.Random(seed)
    current = f"{today.year:04d}-{today.month:02d}"
    rows: list[dict] = []

    for back in range(months - 1, -1, -1):
        ym = shift_month(current, -back)
        year, month = map(int, ym.split("-"))
        step = months - 1 - back  # 0 = oldest month

        monthly_revenue = 420_000 + step * 18_000 + rng.randint(-12_000, 15_000)

        # Paddy procurement rises noticeably in the most recent 2 months
        paddy_cost = 215_000 + step * 5_500 + {1: 28_000, 0: 34_000}.get(back, 0)
        expenses = {
            "Paddy procurement": paddy_cost,
            "Mill electricity": 26_000 + step * 800 + rng.randint(-1_200, 1_500),
            "Labor & wages": 48_000 + step * 1_000,
            "Transport & freight": 18_500 + rng.randint(-1_500, 2_000),
            "Packaging & sacks": 11_500 + rng.randint(-800, 1_200),
            "Machinery maintenance": 8_500 + (4_500 if back == 1 else 0),
        }

        def add(kind: str, amount: float, category: str, day: int, desc: str, method: str) -> None:
            d = date(year, month, min(day, 28))
            if d <= today:
                rows.append({
                    "type": kind,
                    "amount": round(amount, 2),
                    "category": category,
                    "description": desc,
                    "date": d,
                    "payment_method": method,
                })

        revenue_batches = {
            "Wholesale rice sales": (6, "Sona Masoori & Ponni bulk dispatch", ["Bank transfer", "RTGS", "UPI"]),
            "Retail bag sales": (8, "25kg & 10kg rice bag counter sale", ["UPI", "Cash", "Card"]),
            "By-product sales": (4, "Rice bran, husk & broken rice lot", ["Bank transfer", "UPI"]),
            "Custom milling charges": (4, "Farmer custom paddy milling fee", ["Cash", "UPI"]),
        }
        for source, share in REVENUE_STREAMS.items():
            count, label, methods = revenue_batches[source]
            total = monthly_revenue * share
            for i in range(count):
                day = 1 + int((i + rng.random() * 0.75) * 27 / count)
                add(
                    "revenue",
                    (total / count) * rng.uniform(0.88, 1.12),
                    source,
                    day,
                    f"{label} #{i + 1}",
                    rng.choice(methods),
                )

        for i, day in enumerate((2, 8, 15, 22)):
            add("expense", expenses["Paddy procurement"] / 4, "Paddy procurement", day, f"Raw paddy lot #{i + 1}", "Bank transfer")
        for i, day in enumerate((5, 19)):
            add("expense", expenses["Labor & wages"] / 2, "Labor & wages", day, f"Mill operator & loader wages #{i + 1}", "Bank transfer")
        for i, day in enumerate((6, 16, 24)):
            add("expense", expenses["Transport & freight"] / 3, "Transport & freight", day, f"Lorry paddy/rice freight #{i + 1}", "UPI")
        for i, day in enumerate((4, 18)):
            add("expense", expenses["Packaging & sacks"] / 2, "Packaging & sacks", day, f"PP & jute 25kg/50kg sacks #{i + 1}", "UPI")
        add("expense", expenses["Mill electricity"], "Mill electricity", 10, "3-phase mill power bill", "Bank transfer")
        add("expense", expenses["Machinery maintenance"], "Machinery maintenance", 14, "Huller, polisher & belt servicing", "Cash")

    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed 5 months of rice mill test data for SKS Business.")
    parser.add_argument("--email", help="Optional account email to target")
    parser.add_argument("--business-id", type=int, help="Optional business ID to target")
    parser.add_argument("--reset", action="store_true", help="Clear existing transactions for the business before inserting")
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        business = None
        if args.business_id is not None:
            business = db.scalar(select(Business).where(Business.id == args.business_id))
        elif args.email:
            user = db.scalar(select(User).where(User.email == args.email.strip().lower()))
            if user:
                business = db.scalar(select(Business).where(Business.user_id == user.id))
        else:
            business = db.scalar(select(Business).where(Business.business_name.ilike("%sks%")))

        if business is None:
            all_businesses = db.scalars(select(Business)).all()
            print("Could not find 'SKS Business'. Available businesses:")
            for b in all_businesses:
                owner = db.scalar(select(User).where(User.id == b.user_id))
                print(f"  id={b.id} | name={b.business_name!r} | type={b.business_type!r} | email={owner.email if owner else '?'}")
            return

        existing_count = db.query(Transaction).filter(Transaction.business_id == business.id).count()
        if existing_count > 0 and not args.reset:
            print(
                f"Business {business.business_name!r} (id={business.id}) already has {existing_count} transactions. "
                "Re-run with --reset to replace them."
            )
            return

        if args.reset and existing_count > 0:
            db.execute(delete(Transaction).where(Transaction.business_id == business.id))
            db.commit()

        today = today_local()
        rows = generate_rice_mill_rows(today=today, months=5)
        db.add_all(
            Transaction(
                business_id=business.id,
                type=r["type"],
                amount=Decimal(str(r["amount"])),
                category=r["category"],
                description=r["description"],
                transaction_date=r["date"],
                payment_method=r["payment_method"],
            )
            for r in rows
        )
        db.commit()

        owner = db.scalar(select(User).where(User.id == business.user_id))
        dates = [r["date"] for r in rows]
        print(
            f"Seeded {len(rows)} rice mill transactions for {business.business_name!r} "
            f"(id={business.id}, email={owner.email if owner else '?'}).\n"
            f"Date range: {min(dates)} to {max(dates)}"
        )


if __name__ == "__main__":
    main()

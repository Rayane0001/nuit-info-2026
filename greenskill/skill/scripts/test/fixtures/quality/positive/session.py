from sqlalchemy import text
from sqlalchemy.orm import Session

def prices(session: Session, sku_ids):
    result = []
    for sku_id in sku_ids:
        result.append(session.execute(text("SELECT price FROM stock WHERE id = :id"), {"id": sku_id}).scalar())
    return result

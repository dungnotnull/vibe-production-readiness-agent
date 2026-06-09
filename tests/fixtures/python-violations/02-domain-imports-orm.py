"""
VIOLATION: Domain layer importing infrastructure (BLOCKER - ARCHITECTURE)
Expected: layer-boundary-violation
"""

# src/domain/entities/product.py

# VIOLATION: Domain layer importing ORM (Infrastructure)
from sqlalchemy import Column, Integer, String, Float
from sqlalchemy.ext.declarative import declarative_base
from infrastructure.database.connection import get_session

Base = declarative_base()


class Product(Base):  # VIOLATION: ORM base class in Domain
    __tablename__ = 'products'

    id = Column(Integer, primary_key=True)  # VIOLATION: ORM column in Domain
    name = Column(String(255))
    price = Column(Float)

    # Anemic domain model — no business logic
    def __repr__(self):
        return f"<Product {self.name}>"


def get_products():
    # VIOLATION: Domain directly using database session
    session = get_session()
    return session.query(Product).all()

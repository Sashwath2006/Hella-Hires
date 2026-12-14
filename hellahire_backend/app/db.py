import os
from sqlmodel import create_engine, SQLModel, Session

# Get the database URL from the environment variable set in docker-compose
DATABASE_URL = os.environ.get("DATABASE_URL")

# Create the engine
engine = create_engine(DATABASE_URL, echo=True)

def create_db_and_tables():
    """Initializes the database and tables."""
    SQLModel.metadata.create_all(engine)

def get_session():
    """FastAPI dependency to get a database session."""
    with Session(engine) as session:
        yield session
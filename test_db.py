
import pytest
from sqlmodel import Session, SQLModel, create_engine
from hellahire_backend.app.db import get_session
from hellahire_backend.app.hellahire_models import User, Requisition

# Use an in-memory SQLite database for testing
DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

@pytest.fixture(name="session")
def session_fixture():
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    SQLModel.metadata.drop_all(engine)

def test_create_user(session: Session):
    user = User(email="test@example.com", full_name="Test User", hashed_password="password", role="recruiter")
    session.add(user)
    session.commit()
    session.refresh(user)
    assert user.id is not None
    assert user.email == "test@example.com"

def test_create_requisition(session: Session):
    user = User(email="test@example.com", full_name="Test User", hashed_password="password", role="recruiter")
    session.add(user)
    session.commit()
    session.refresh(user)

    requisition = Requisition(title="Software Engineer", jd_text='{"job_description": "test"}', owner_id=user.id, owner=user)
    session.add(requisition)
    session.commit()
    session.refresh(requisition)
    assert requisition.id is not None
    assert requisition.title == "Software Engineer"
    assert requisition.owner.email == "test@example.com"

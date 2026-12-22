import os
from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool
from app.models import Base
from app.config import database_url
from dotenv import load_dotenv

load_dotenv()
config = context.config
url = database_url(for_migrations=True)
if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=NullPool)
    with engine.connect() as connection:
        context.configure(
            connection=connection, target_metadata=Base.metadata, compare_type=True
        )
        with context.begin_transaction():
            context.run_migrations()

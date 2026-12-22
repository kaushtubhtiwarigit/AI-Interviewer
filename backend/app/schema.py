"""Non-destructive compatibility for automatically created development databases."""
from sqlalchemy import inspect, text


def upgrade_development_schema(engine):
    # create_all creates missing tables; it does not rename existing columns.
    # Keep legacy tables/data untouched. Managed deployments still use Alembic.
    with engine.begin() as connection:
        schema = inspect(connection)
        if "turns" not in schema.get_table_names():
            return
        columns = {column["name"] for column in schema.get_columns("turns")}
        if "audio_start" in columns and "elapsed_seconds" not in columns:
            connection.execute(text(
                "ALTER TABLE turns RENAME COLUMN audio_start TO elapsed_seconds"
            ))

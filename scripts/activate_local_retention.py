"""Install Alembic retention schema in a local pre-Alembic SQLite database.

Some local databases already contain *empty* retention tables from an earlier
create_all startup.  Only those empty tables are replaced.  Always make a
SQLite online backup before changing the source database.
"""

import argparse
import sqlite3
import sys
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "apps" / "api"
sys.path.insert(0, str(API))

import app.db.models  # noqa: F401
from app.db.base import Base


def prepare(database: Path) -> None:
    database = database.resolve()
    if not database.is_file():
        raise ValueError(f"Database does not exist: {database}")
    connection = sqlite3.connect(database)
    try:
        if connection.execute("PRAGMA quick_check").fetchone()[0] != "ok":
            raise ValueError("SQLite integrity check failed")
        existing = {row[0] for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        )}
        if "alembic_version" in existing:
            raise ValueError("This database already has an Alembic revision")
        retention = {table.name for table in Base.metadata.sorted_tables
                     if table.info.get("retention")}
        present = retention & existing
        for table in sorted(present):
            if connection.execute(f'SELECT 1 FROM "{table}" LIMIT 1').fetchone():
                raise ValueError(f"Retention table contains data: {table}")
        if present:
            for table in existing - retention:
                if table.startswith("sqlite_"):
                    continue
                for fk in connection.execute(f'PRAGMA foreign_key_list("{table}")'):
                    if fk[2] in present:
                        raise ValueError(f"Legacy table {table} references {fk[2]}")
            connection.execute("PRAGMA foreign_keys=OFF")
            connection.execute("BEGIN")
            for table in reversed(Base.metadata.sorted_tables):
                if table.name in present:
                    connection.execute(f'DROP TABLE "{table.name}"')
            connection.commit()
    finally:
        connection.close()

    config = Config(str(API / "alembic.ini"))
    config.set_main_option("script_location", str(API / "app" / "db" / "migrations"))
    config.attributes["database_url"] = f"sqlite:///{database.as_posix()}"
    command.stamp(config, "0002")
    command.upgrade(config, "head")
    engine = create_engine(f"sqlite:///{database.as_posix()}")
    try:
        schema = inspect(engine)
        missing = [f"{table.name}.{column.name}" for table in Base.metadata.sorted_tables
                   if table.info.get("retention") for column in table.columns
                   if not schema.has_table(table.name) or column.name not in
                   {existing_column["name"] for existing_column in schema.get_columns(table.name)}]
        if missing:
            raise ValueError(f"Incomplete retention schema: {missing}")
    finally:
        engine.dispose()
    print(f"Retention schema ready: {database}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("database", type=Path)
    args = parser.parse_args()
    prepare(args.database)

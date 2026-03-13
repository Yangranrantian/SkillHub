"""
Database base models and schema bootstrap helpers.
"""
from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, UniqueConstraint, create_engine, inspect, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.get_database_url(),
    pool_pre_ping=True,
    pool_recycle=3600,
    echo=settings.DEBUG,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class BaseModel(Base):
    __abstract__ = True

    id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _resolve_bind(bind=None):
    return bind or engine


def _load_model_metadata():
    # Import model modules so Base.metadata contains all runtime tables.
    from app.models import skill, user  # noqa: F401


def _quote_identifier(bind, identifier: str) -> str:
    return bind.dialect.identifier_preparer.quote(identifier)


def _render_default_sql(column):
    default = column.default
    if default is None or not getattr(default, 'is_scalar', False):
        return None

    value = default.arg
    if value is None:
        return 'NULL'
    if isinstance(value, bool):
        return '1' if value else '0'
    if isinstance(value, str):
        return "'" + value.replace("'", "''") + "'"
    return str(value)


def _build_add_column_sql(bind, table_name: str, column) -> str:
    pieces = [
        'ALTER TABLE',
        _quote_identifier(bind, table_name),
        'ADD COLUMN',
        _quote_identifier(bind, column.name),
        column.type.compile(dialect=bind.dialect),
    ]

    default_sql = _render_default_sql(column)
    if default_sql is not None:
        pieces.extend(['DEFAULT', default_sql])

    if not column.nullable and not column.primary_key:
        pieces.append('NOT NULL')
    else:
        pieces.append('NULL')

    return ' '.join(pieces)


def _get_existing_index_signatures(bind, table_name: str):
    inspector = inspect(bind)
    names = set()
    signatures = set()

    for index in inspector.get_indexes(table_name):
        column_names = tuple(index.get('column_names') or [])
        unique = bool(index.get('unique'))
        if index.get('name'):
            names.add(index['name'])
        signatures.add((column_names, unique))

    for constraint in inspector.get_unique_constraints(table_name):
        column_names = tuple(constraint.get('column_names') or [])
        if constraint.get('name'):
            names.add(constraint['name'])
        signatures.add((column_names, True))

    return names, signatures


def _ensure_table_columns(bind, table) -> list[str]:
    inspector = inspect(bind)
    if not inspector.has_table(table.name):
        return []

    existing_columns = {column['name'] for column in inspector.get_columns(table.name)}
    applied = []
    for column in table.columns:
        if column.name in existing_columns or column.primary_key:
            continue
        with bind.begin() as connection:
            connection.execute(text(_build_add_column_sql(bind, table.name, column)))
        existing_columns.add(column.name)
        applied.append(f'{table.name}.{column.name}')
    return applied


def _ensure_table_indexes(bind, table) -> list[str]:
    inspector = inspect(bind)
    if not inspector.has_table(table.name):
        return []

    applied = []
    existing_names, existing_signatures = _get_existing_index_signatures(bind, table.name)

    for index in sorted(table.indexes, key=lambda item: item.name or ''):
        signature = (tuple(column.name for column in index.columns), bool(index.unique))
        if index.name in existing_names or signature in existing_signatures:
            continue
        index.create(bind=bind)
        applied.append(index.name)
        existing_names.add(index.name)
        existing_signatures.add(signature)

    for constraint in table.constraints:
        if not isinstance(constraint, UniqueConstraint) or not constraint.name:
            continue

        signature = (tuple(column.name for column in constraint.columns), True)
        if constraint.name in existing_names or signature in existing_signatures:
            continue

        columns_sql = ', '.join(_quote_identifier(bind, column.name) for column in constraint.columns)
        sql = (
            f'CREATE UNIQUE INDEX {_quote_identifier(bind, constraint.name)} '
            f'ON {_quote_identifier(bind, table.name)} ({columns_sql})'
        )
        with bind.begin() as connection:
            connection.execute(text(sql))
        applied.append(constraint.name)
        existing_names.add(constraint.name)
        existing_signatures.add(signature)

    return applied


def ensure_schema_updates(bind=None):
    target_bind = _resolve_bind(bind)
    _load_model_metadata()

    applied = {'columns': [], 'indexes': []}
    for table in Base.metadata.sorted_tables:
        applied['columns'].extend(_ensure_table_columns(target_bind, table))
        applied['indexes'].extend(_ensure_table_indexes(target_bind, table))
    return applied


def init_db(bind=None):
    target_bind = _resolve_bind(bind)
    _load_model_metadata()
    Base.metadata.create_all(bind=target_bind)
    return ensure_schema_updates(bind=target_bind)


def create_default_admin():
    from app.core.security import hash_password
    from app.models.user import User

    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.work_id == settings.ADMIN_WORK_ID).first()
        if not admin:
            admin = User(
                work_id=settings.ADMIN_WORK_ID,
                name=settings.ADMIN_NAME,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                role='super_admin',
            )
            db.add(admin)
            db.commit()
    finally:
        db.close()

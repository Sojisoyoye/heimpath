"""The pass migration refuses to drop payment records (AO §147)."""

import importlib.util
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

_PATH = (
    Path(__file__).resolve().parents[2]
    / "app/alembic/versions/t9f0a1b2c3d4_add_one_time_passes.py"
)


def _migration():
    spec = importlib.util.spec_from_file_location("pass_migration", _PATH)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _op_with_rows(count: int) -> MagicMock:
    op = MagicMock()
    op.get_bind.return_value.execute.return_value.scalar.return_value = count
    return op


def test_downgrade_refuses_with_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ALLOW_PASS_LEDGER_DROP", raising=False)
    module = _migration()
    op = _op_with_rows(3)
    with patch.object(module, "op", op), pytest.raises(RuntimeError, match="AO §147"):
        module.downgrade()
    op.drop_table.assert_not_called()


def test_downgrade_allowed_with_override(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    module = _migration()
    op = _op_with_rows(3)
    with patch.object(module, "op", op):
        module.downgrade()
    op.drop_table.assert_called_once_with("pass_purchase")


def test_downgrade_of_empty_ledger_needs_no_override(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("ALLOW_PASS_LEDGER_DROP", raising=False)
    module = _migration()
    op = _op_with_rows(0)
    with patch.object(module, "op", op):
        module.downgrade()
    op.drop_table.assert_called_once()

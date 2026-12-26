"""Unit tests for hermes_cli.forge_gates (Phase Gate 0-5 domain store)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from hermes_cli.forge_gates import (
    apply_gate_review,
    default_gates_skeleton,
    get_gates_file,
    load_gates,
    save_gates,
)


def test_load_gates_synthesizes_default_skeleton_when_missing(tmp_path: Path) -> None:
    gates = load_gates(tmp_path)
    assert len(gates) == 6
    assert [g["number"] for g in gates] == [0, 1, 2, 3, 4, 5]
    assert gates[0]["status"] == "in_progress"
    assert all(g["status"] == "locked" for g in gates[1:])
    assert not get_gates_file(tmp_path).exists()


def test_apply_gate_review_approve_unlocks_next_gate_immutably() -> None:
    initial = default_gates_skeleton()
    updated, target = apply_gate_review(
        initial,
        0,
        "approve",
        feedback="Scope looks great",
        decision_ids=["DECISION-001"],
        now_iso="2026-12-20T06:00:00+00:00",
    )

    # Original list is never mutated
    assert initial[0]["status"] == "in_progress"
    assert initial[1]["status"] == "locked"
    assert initial[0]["feedback_history"] == []

    assert target["status"] == "approved"
    assert target["decision_ids"] == ["DECISION-001"]
    assert updated[0]["status"] == "approved"
    assert updated[1]["status"] == "in_progress"
    assert updated[2]["status"] == "locked"
    assert updated[0]["feedback_history"][0]["action"] == "approve"
    assert updated[0]["feedback_history"][0]["timestamp"] == "2026-12-20T06:00:00+00:00"


def test_apply_gate_review_request_changes_requires_feedback() -> None:
    initial = default_gates_skeleton()
    with pytest.raises(ValueError, match="feedback"):
        apply_gate_review(initial, 3, "request_changes", feedback="   ")


def test_apply_gate_review_request_changes_updates_status_without_unlocking() -> None:
    initial = default_gates_skeleton()
    initial[3]["status"] = "awaiting_review"
    updated, target = apply_gate_review(
        initial,
        3,
        "request_changes",
        feedback="Make Invite button electric blue and add a role tooltip",
    )
    assert target["status"] == "changes_requested"
    assert updated[3]["status"] == "changes_requested"
    assert updated[4]["status"] == "locked"
    assert len(updated[3]["feedback_history"]) == 1


def test_apply_gate_review_rejects_invalid_gate_and_action() -> None:
    initial = default_gates_skeleton()
    with pytest.raises(ValueError, match="0 and 5"):
        apply_gate_review(initial, 6, "approve")
    with pytest.raises(ValueError, match="Unsupported"):
        apply_gate_review(initial, 1, "skip")


def test_save_and_load_gates_atomic_roundtrip(tmp_path: Path) -> None:
    initial = default_gates_skeleton()
    updated, _ = apply_gate_review(initial, 0, "approve", decision_ids=["DECISION-104"])
    saved = save_gates(tmp_path, updated)

    assert saved == get_gates_file(tmp_path)
    assert saved.exists()
    raw = json.loads(saved.read_text(encoding="utf-8"))
    assert raw["version"] == 1
    assert len(raw["gates"]) == 6

    reloaded = load_gates(tmp_path)
    assert reloaded[0]["status"] == "approved"
    assert reloaded[1]["status"] == "in_progress"
    assert reloaded[0]["decision_ids"] == ["DECISION-104"]


def test_load_gates_raises_on_corrupted_json(tmp_path: Path) -> None:
    gates_file = get_gates_file(tmp_path)
    gates_file.parent.mkdir(parents=True, exist_ok=True)
    gates_file.write_text("{not valid json", encoding="utf-8")
    with pytest.raises(ValueError, match="parse"):
        load_gates(tmp_path)

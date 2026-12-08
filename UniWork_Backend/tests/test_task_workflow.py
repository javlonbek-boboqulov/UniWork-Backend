"""Unit tests for the task state machine (no database, no HTTP)."""
import itertools

import pytest

from app.models.task import TaskStatus as T
from app.models.user import UserRole
from app.services.application_workflow import TransitionConflict, TransitionForbidden
from app.services.task_workflow import (
    ALLOWED_TASK_TRANSITIONS,
    TERMINAL_TASK_STATUSES,
    TaskActor,
    check_task_deletion,
    check_task_transition,
    resolve_task_actor,
)

ALLOWED = {
    (T.open, T.cancelled),
    (T.in_progress, T.completed),
    (T.in_progress, T.cancelled),
}


@pytest.mark.parametrize(("current", "target", "actor"), list(itertools.product(T, T, TaskActor)))
def test_task_transition_matrix(current, target, actor):
    if actor == TaskActor.other:
        expected = TransitionForbidden
    elif (current, target) in ALLOWED:
        expected = None
    else:
        expected = TransitionConflict

    if expected is None:
        check_task_transition(current, target, actor=actor)
    else:
        with pytest.raises(expected):
            check_task_transition(current, target, actor=actor)


def test_rule_table_matches_spec():
    assert set(ALLOWED_TASK_TRANSITIONS) == ALLOWED
    assert all(
        actors == {TaskActor.owner, TaskActor.admin} for actors in ALLOWED_TASK_TRANSITIONS.values()
    )


@pytest.mark.parametrize("actor", [TaskActor.owner, TaskActor.admin])
def test_in_progress_only_through_accept(actor):
    with pytest.raises(TransitionConflict, match="ariza qabul qilinganda"):
        check_task_transition(T.open, T.in_progress, actor=actor)


@pytest.mark.parametrize("current", sorted(TERMINAL_TASK_STATUSES))
@pytest.mark.parametrize("target", list(T))
def test_terminal_task_states_have_no_exits(current, target):
    with pytest.raises(TransitionConflict, match="yakuniy holatda"):
        check_task_transition(current, target, actor=TaskActor.admin)


def test_stranger_gets_403_even_for_terminal_task():
    with pytest.raises(TransitionForbidden):
        check_task_transition(T.completed, T.cancelled, actor=TaskActor.other)


@pytest.mark.parametrize(
    ("user_id", "role", "expected"),
    [
        (1, UserRole.admin, TaskActor.admin),
        (10, UserRole.company, TaskActor.owner),
        (11, UserRole.company, TaskActor.other),
        (12, UserRole.student, TaskActor.other),
    ],
)
def test_resolve_task_actor(user_id, role, expected):
    assert resolve_task_actor(user_id=user_id, user_role=role, task_company_id=10) == expected


@pytest.mark.parametrize("actor", list(TaskActor))
@pytest.mark.parametrize("has_accepted", [False, True])
def test_task_deletion_rules(actor, has_accepted):
    if actor == TaskActor.other:
        expected = TransitionForbidden
    elif has_accepted:
        expected = TransitionConflict
    else:
        expected = None

    if expected is None:
        check_task_deletion(actor=actor, has_accepted_application=has_accepted)
    else:
        with pytest.raises(expected):
            check_task_deletion(actor=actor, has_accepted_application=has_accepted)

"""Unit tests for the application state machine (no database, no HTTP)."""
import itertools

import pytest

from app.models.application import ApplicationStatus as S
from app.models.task import TaskStatus
from app.models.user import UserRole
from app.services.application_workflow import (
    ALLOWED_TRANSITIONS,
    TERMINAL_STATUSES,
    Actor,
    TransitionConflict,
    TransitionForbidden,
    check_transition,
    resolve_actor,
)

OWNER_OR_ADMIN = {Actor.owner, Actor.admin}

ALLOWED = {
    (S.pending, S.accepted, Actor.owner),
    (S.pending, S.accepted, Actor.admin),
    (S.pending, S.rejected, Actor.owner),
    (S.pending, S.rejected, Actor.admin),
    (S.pending, S.withdrawn, Actor.applicant),
}


def expected_error(current, target, actor):
    """Independent restatement of the rules, used to check every combination."""
    if (current, target, actor) in ALLOWED:
        return None
    may_set_target = (
        actor in OWNER_OR_ADMIN if target in (S.accepted, S.rejected)
        else actor == Actor.applicant if target == S.withdrawn
        else False
    )
    if not may_set_target and (target != S.pending or actor == Actor.other):
        return TransitionForbidden
    return TransitionConflict


ALL_CASES = list(itertools.product(S, S, Actor))


@pytest.mark.parametrize(("current", "target", "actor"), ALL_CASES)
def test_transition_matrix(current, target, actor):
    expected = expected_error(current, target, actor)
    if expected is None:
        check_transition(current, target, actor=actor, task_status=TaskStatus.open)
    else:
        with pytest.raises(expected):
            check_transition(current, target, actor=actor, task_status=TaskStatus.open)


def test_rule_table_matches_spec():
    assert {(c, t, a) for (c, t), actors in ALLOWED_TRANSITIONS.items() for a in actors} == ALLOWED


@pytest.mark.parametrize("current", sorted(TERMINAL_STATUSES))
@pytest.mark.parametrize("target", list(S))
def test_terminal_states_have_no_exits(current, target):
    # Use an actor who is permitted to set the target, so the conflict is
    # caused by the terminal state and not by missing permission.
    actor = Actor.applicant if target == S.withdrawn else Actor.admin
    with pytest.raises(TransitionConflict, match="yakuniy holatda"):
        check_transition(current, target, actor=actor, task_status=TaskStatus.open)


def test_rejected_cannot_be_accepted_even_by_admin():
    with pytest.raises(TransitionConflict):
        check_transition(S.rejected, S.accepted, actor=Actor.admin, task_status=TaskStatus.open)


@pytest.mark.parametrize("task_status", [s for s in TaskStatus if s != TaskStatus.open])
@pytest.mark.parametrize("actor", [Actor.owner, Actor.admin])
def test_accept_requires_open_task(task_status, actor):
    with pytest.raises(TransitionConflict, match="Topshiriq ochiq emas"):
        check_transition(S.pending, S.accepted, actor=actor, task_status=task_status)


@pytest.mark.parametrize("task_status", list(TaskStatus))
def test_reject_and_withdraw_do_not_depend_on_task_status(task_status):
    check_transition(S.pending, S.rejected, actor=Actor.owner, task_status=task_status)
    check_transition(S.pending, S.withdrawn, actor=Actor.applicant, task_status=task_status)


def test_stranger_gets_403_not_state_information():
    # Even for a terminal application, an unrelated user learns nothing.
    with pytest.raises(TransitionForbidden):
        check_transition(S.accepted, S.rejected, actor=Actor.other, task_status=TaskStatus.open)


@pytest.mark.parametrize(
    ("user_id", "role", "expected"),
    [
        (1, UserRole.admin, Actor.admin),
        (10, UserRole.company, Actor.owner),
        (20, UserRole.student, Actor.applicant),
        (30, UserRole.company, Actor.other),
        (31, UserRole.student, Actor.other),
    ],
)
def test_resolve_actor(user_id, role, expected):
    actor = resolve_actor(
        user_id=user_id, user_role=role, task_company_id=10, application_student_id=20
    )
    assert actor == expected

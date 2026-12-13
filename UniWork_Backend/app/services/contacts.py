"""Who may see whose email, and when.

Before an application is accepted the two sides know each other only
through the platform: the company sees the applicant's profile (no email)
and the student sees the company's display name (no email). Once the
company accepts the application, the work has to be agreed and paid
outside UniWork, so each side gets the other's email:

- the task's company sees the accepted student's email;
- the accepted student sees the company's email.

Nobody else does: not another company, not another student, not an admin
(an admin moderates; it is not a party to the deal), and not even the two
sides while the application is pending, rejected or withdrawn.

The rule is a pure function like the workflow rules in
app.services.application_workflow: no database and no HTTP, so it is
unit tested directly and every route that returns an application asks it
the same question instead of repeating the check.
"""
from app.models.application import ApplicationStatus, TaskApplication
from app.models.user import User


def contact_email_for(application: TaskApplication, viewer: User) -> str | None:
    """The other side's email if `viewer` may see it, otherwise None."""
    if application.status != ApplicationStatus.accepted:
        return None
    if viewer.id == application.task.company_id:
        return application.student.email
    if viewer.id == application.student_id:
        return application.task.company.email
    return None

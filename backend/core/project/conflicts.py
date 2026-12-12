from rest_framework import status
from rest_framework.exceptions import APIException

STAGES = ("planning", "in-progress", "completed")


class StageConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This task was moved by someone else since you changed it."
    default_code = "stage_conflict"


def check_expected_status(instance, data):
    """
    Refuse a stage change made against an out-of-date view of the task.

    A device that changed a task while offline sends `expected_status`: the stage the task was in
    when the user moved it. If the task has since been moved somewhere else (by another person or
    device), applying the old change would silently overwrite the newer one, so it is refused with
    409 and the current stage. Requests without `expected_status` behave as before. Moving a task
    to the stage it is already in is always fine (e.g. the same change sent twice).
    """
    expected = data.get("expected_status")
    wanted = data.get("status")
    if expected not in STAGES or wanted is None:
        return
    if instance.status in (expected, wanted):
        return
    raise StageConflict({"detail": StageConflict.default_detail, "current_status": instance.status})

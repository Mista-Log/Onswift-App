from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import PersonalTask, Project, Task

User = get_user_model()


def make_user(email, role):
    return User.objects.create_user(email=email, full_name=email.split("@")[0], password="pass1234", role=role)


class StageConflictTests(TestCase):
    """A change made offline carries the stage it started from; a task moved since is not overwritten."""

    def setUp(self):
        self.creator = make_user("creator@test.com", "creator")
        self.talent = make_user("talent@test.com", "talent")
        self.project = Project.objects.create(creator=self.creator, name="Alpha")
        self.task = Task.objects.create(project=self.project, name="Design", status="planning")
        self.task.assignees.add(self.talent)
        self.url = f"/api/v2/tasks/{self.task.id}/"

    def patch(self, user, payload, url=None):
        client = APIClient()
        client.force_authenticate(user)
        return client.patch(url or self.url, payload, format="json")

    def status_now(self):
        self.task.refresh_from_db()
        return self.task.status

    def test_change_applies_when_the_task_is_where_the_user_left_it(self):
        res = self.patch(self.creator, {"status": "completed", "expected_status": "planning"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(self.status_now(), "completed")

    def test_change_is_refused_when_someone_moved_the_task_meanwhile(self):
        Task.objects.filter(id=self.task.id).update(status="in-progress")  # someone else's newer move
        res = self.patch(self.creator, {"status": "completed", "expected_status": "planning"})
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data["current_status"], "in-progress")
        self.assertEqual(self.status_now(), "in-progress")

    def test_conflict_also_stops_the_other_fields_in_the_same_request(self):
        Task.objects.filter(id=self.task.id).update(status="in-progress")
        res = self.patch(
            self.creator, {"status": "completed", "shared_with_client": True, "expected_status": "planning"}
        )
        self.assertEqual(res.status_code, 409)
        self.task.refresh_from_db()
        self.assertFalse(self.task.shared_with_client)

    def test_sending_the_same_change_twice_is_fine(self):
        Task.objects.filter(id=self.task.id).update(status="completed")
        res = self.patch(self.creator, {"status": "completed", "expected_status": "planning"})
        self.assertEqual(res.status_code, 200)

    def test_requests_without_expected_status_behave_as_before(self):
        Task.objects.filter(id=self.task.id).update(status="in-progress")
        self.assertEqual(self.patch(self.creator, {"status": "planning"}).status_code, 200)
        self.assertEqual(self.status_now(), "planning")

    def test_an_unknown_expected_status_is_ignored(self):
        res = self.patch(self.creator, {"status": "in-progress", "expected_status": "archived"})
        self.assertEqual(res.status_code, 200)

    def test_talent_may_send_expected_status_with_a_stage_change(self):
        res = self.patch(self.talent, {"status": "in-progress", "expected_status": "planning"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(self.status_now(), "in-progress")

    def test_talent_stale_change_is_refused(self):
        Task.objects.filter(id=self.task.id).update(status="in-progress")
        res = self.patch(self.talent, {"status": "planning", "expected_status": "completed"})
        self.assertEqual(res.status_code, 409)

    def test_talent_still_cannot_sneak_other_fields_in(self):
        res = self.patch(self.talent, {"status": "in-progress", "expected_status": "planning", "name": "X"})
        self.assertEqual(res.status_code, 403)

    def test_permission_is_checked_before_the_conflict(self):
        # A talent completing is not allowed at all; that answer wins over "it changed".
        Task.objects.filter(id=self.task.id).update(status="in-progress")
        res = self.patch(self.talent, {"status": "completed", "expected_status": "planning"})
        self.assertEqual(res.status_code, 403)

    def test_personal_task_stale_change_is_refused(self):
        personal = PersonalTask.objects.create(owner=self.creator, name="Call bank", status="completed")
        url = f"/api/v2/personal-tasks/{personal.id}/"
        res = self.patch(self.creator, {"status": "in-progress", "expected_status": "planning"}, url=url)
        self.assertEqual(res.status_code, 409)
        personal.refresh_from_db()
        self.assertEqual(personal.status, "completed")

        ok = self.patch(self.creator, {"status": "in-progress", "expected_status": "completed"}, url=url)
        self.assertEqual(ok.status_code, 200)
        personal.refresh_from_db()
        self.assertEqual(personal.status, "in-progress")

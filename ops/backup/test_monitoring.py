import unittest
from unittest.mock import Mock
import setup_monitoring as m

PROJECT = "proud-structure-518518-v0"
CHANNEL = "projects/example/notificationChannels/1"


class MonitoringTest(unittest.TestCase):
    def test_production_scope_and_absence(self):
        failure, absent = m.production_policies(PROJECT, CHANNEL, "succeeded")
        f = failure["conditions"][0]["conditionMatchedLog"]["filter"]
        self.assertIn('resource.labels.job_name="pediatron-db-backup"', f)
        self.assertIn('resource.labels.job_id="pediatron-db-backup-daily"', f)
        self.assertIn("BACKUP_FAILED", f)
        self.assertNotIn(m.TEST_LOG, f)
        self.assertNotIn("pediatron-restore-check", f)
        condition = absent["conditions"][0]["conditionPrometheusQueryLanguage"]
        self.assertEqual(condition["duration"], "0s")
        self.assertEqual(condition["evaluationInterval"], "300s")
        q = condition["query"]
        self.assertIn('result="succeeded"', q)
        self.assertIn('project_id="' + PROJECT + '"', q)
        self.assertIn("[26h]", q)
        self.assertIn("or vector(0)", q)
        self.assertTrue(q.endswith(" <= 0"))
        self.assertTrue(all(p["notificationChannels"] == [CHANNEL] for p in (failure, absent)))

    def test_preflight_requires_live_positive_and_negative(self):
        api = Mock()
        api.project = PROJECT
        row = lambda val, **labels: {"metric": labels, "value": [0, str(val)]}
        api.promql.side_effect = [[row(1, result="succeeded")], [row(1)], [], [row(0)], [row(0)]]
        self.assertEqual(m.preflight(api), "succeeded")
        self.assertIn("negative-control", api.promql.call_args_list[-1].args[0])
        api.promql.side_effect = [[row(0, result="succeeded")]]
        with self.assertRaises(m.SetupError):
            m.preflight(api)
        api.promql.side_effect = [[row(1, result="succeeded")], [row(1)], [row(0)]]
        with self.assertRaises(m.SetupError):
            m.preflight(api)

    def test_idempotent_and_conflict(self):
        api = Mock()
        api.parent = '/v3/projects/example'
        desired = m.production_policies(PROJECT, CHANNEL, "succeeded")[0]
        existing = {**desired, "name": "projects/example/alertPolicies/1"}
        api.list.return_value = [existing]
        self.assertEqual(m.ensure_policy(api, desired), existing)
        api.request.assert_not_called()
        api.list.return_value = [{**existing, "enabled": False}]
        with self.assertRaises(m.SetupError):
            m.ensure_policy(api, desired)
        api.list.return_value = []
        api.request.return_value = existing
        self.assertEqual(m.ensure_policy(api, desired), existing)

    def test_zero_duration_default_on_api_read(self):
        self.assertTrue(m.subset({"duration": "0s", "evaluationInterval": "300s"}, {"evaluationInterval": "300s"}))
        self.assertFalse(m.subset({"duration": "0s"}, {"duration": "300s"}))
        self.assertFalse(m.subset({"evaluationInterval": "300s"}, {}))

    def test_test_policy_isolated(self):
        p = m.test_policy(PROJECT, CHANNEL)
        self.assertEqual(p["userLabels"]["kind"], "test")
        self.assertIn("TESTE", p["displayName"])
        f = p["conditions"][0]["conditionMatchedLog"]["filter"]
        self.assertIn(m.TEST_LOG, f)
        self.assertIn(m.TEST_MESSAGE, f)
        self.assertNotIn('resource.type="cloud_run_job"', f)

if __name__ == "__main__":
    unittest.main()

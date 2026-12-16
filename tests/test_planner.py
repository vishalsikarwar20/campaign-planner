import copy
import unittest
from fastapi.testclient import TestClient

from api.index import app
from demo import DATA
from insights import inputs, validate, load_insights, MODEL_ID
from planner import summarize
from evaluate import samples
from forecast import demo_rows


class PlannerTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.base = dict(campaign="forma",budget=1000000,limit=8)

    def test_conservation(self):
        for c in DATA.values():
            for cents in (0, 1, 9999, 123456, 1_000_000, 10_000_000):
                for limit in (0, 4.99, 5, 8, 12, 100):
                    plan = summarize(c,cents,limit)
                    self.assertEqual(sum(a["amount"] for a in plan["rows"])+plan["remaining"],cents)
                    for row in plan["rows"]:
                        self.assertLessEqual(row["amount"],row["cap"]*100)
                        if row["amount"]:
                            self.assertLessEqual(row["rate"],limit)
                            self.assertGreater(row["cpa"],0)
                            self.assertLessEqual(row["range"][0],row["cpa"])
                            self.assertGreaterEqual(row["range"][1],row["cpa"])

    def test_known_plan(self):
        smallest = summarize(DATA["forma"],1,8)
        self.assertGreater(smallest["expected"],0)
        self.assertEqual(smallest["cpa"],smallest["rows"][0]["cpa"])
        result = self.client.post("/api/optimize",json=self.base).json()
        self.assertEqual([r["amount"] for r in result["rows"]],[420000,320000,260000,0,0])
        self.assertIsNone(result["rows"][-1]["rate"])
        self.assertEqual(result,self.client.post("/api/predict",json=self.base).json())

    def test_missing_evidence(self):
        c = copy.deepcopy(DATA["forma"])
        c["ads"][0]["eligible"] = False
        c["ads"][1]["reviewed"] = 0
        for r in c["ads"][2]["history"]:
            r["published"] = "2027-01-01"
        plan = summarize(c,12345,8)
        self.assertEqual(plan["remaining"],12345)
        self.assertIsNone(plan["cpa"])
        self.assertIsNone(plan["rows"][2]["cpa"])

    def test_validation(self):
        for bad in (dict(limit=101), dict(budget=-10), dict(budget=True),dict(limit="1"),dict(budget=0.1), dict(extra=1)):
            self.assertEqual(self.client.post("/api/predict",json=self.base|bad).status_code,422)
        self.assertEqual(self.client.get("/api/campaigns/abc").status_code,404)
        self.assertEqual(len(self.client.get("/api/clients").json()),3)
        self.assertEqual(self.client.get("/api/health").json(),{"status":"ok"})

    def test_compare(self):
        for ids,status in [(["forma-1","forma-2"],200),(["forma-1","orbit-1"],422),(["forma-1"]*2,422)]:
            res = self.client.post("/api/compare",json=dict(**self.base,ads=ids))
            self.assertEqual(res.status_code,status)

    def test_cache(self):
        briefs = load_insights()
        for key in DATA:
            self.assertEqual(self.client.get("/api/insights/"+key).json()["source"],MODEL_ID)
            briefs[key].pop("source")
        validate(inputs(),briefs)
        briefs["forma"]["focus"]="orbit-1"
        with self.assertRaises(ValueError):
            validate(inputs(),briefs)

    def test_no_future_evidence(self):
        rows = list(demo_rows(DATA))[:3]
        self.assertEqual(len(list(samples(rows))),1)
        rows[0]["published"]="2099-01-01"
        self.assertEqual(list(samples(rows)),[])


if __name__ == "__main__":
    unittest.main()

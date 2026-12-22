import asyncio
import json
import time
import unittest
from unittest.mock import AsyncMock

from app.blueprints import BlueprintService, template


class BlueprintSpeedTest(unittest.IsolatedAsyncioTestCase):
    def settings(self, **changes):
        return {"role":"Backend developer","description":"Build PostgreSQL order APIs", "experience":"Mid-Level", "duration":15,"interview_type":"technical","github_required":False,**changes}

    def check_plan(self, sections, duration):
        self.assertEqual(sum(section["minutes"] for section in sections),duration)
        self.assertEqual(sum(section["marks"] for section in sections),100)
        self.assertEqual((sections[0]["name"],sections[-1]["name"]),("Introduction","Closing"))
        self.assertEqual((sections[0]["marks"],sections[-1]["marks"]),(0,0))
        for section in sections:
            self.assertGreaterEqual(section["minutes"],1)
            self.assertEqual(sum(concept["marks"] for concept in section["concepts"]),section["marks"])
            self.assertFalse(section["planned_questions"])

    async def test_immediate_template_is_valid_for_every_supported_configuration(self):
        for duration in (5,10,15,20,30):
            for kind in ("technical","non-technical"):
                self.check_plan(template(self.settings(duration=duration,interview_type=kind)),duration)

    async def test_streaming_names_arrive_before_generation_completes(self):
        service=BlueprintService()
        release=asyncio.Event()
        first=asyncio.Event()
        async def model(*args,**kwargs):
            kwargs["on_delta"]('{"sections":[{"title":"PostgreSQL transactions","focus":"Order consistency and idempotency.","question_count":4},')
            first.set()
            await release.wait()
            final='{"title":"API failure scenarios","focus":"Safe retries and monitoring.","question_count":3}]}'
            kwargs["on_delta"](final)
            return '{"sections":[{"title":"PostgreSQL transactions","focus":"Order consistency and idempotency.","question_count":4},'+final
        start=time.perf_counter()
        work=service.start(self.settings(),"team",model)
        events=service.events(work)
        initial=await anext(events)
        self.assertEqual(initial["type"],"template")
        self.assertLess(time.perf_counter()-start,.1)
        await first.wait()
        self.assertFalse(work.first_ready.done())
        self.assertTrue(any(event["type"]=="section" and event["section"]["name"]=="PostgreSQL transactions" for event in work.events))
        release.set()
        await work.task
        self.check_plan(work.sections,15)
        self.assertEqual(work.sections[2]["name"],"API failure scenarios")
        await events.aclose()

    async def test_slow_model_returns_editable_plan_with_one_bounded_retry(self):
        service=BlueprintService(timeout=.04)
        async def slow(*args,**kwargs):
            await asyncio.sleep(10)
        model=AsyncMock(side_effect=slow)
        work=service.start(self.settings(),"team",model)
        start=time.perf_counter()
        first=await work.first_ready
        self.assertLess(time.perf_counter()-start,.2)
        self.check_plan(first["sections"],15)
        self.assertEqual(first["source"],"template")
        await work.task
        self.assertEqual(model.await_count,2)
        self.assertTrue(work.done)

    async def test_identical_requests_reuse_result_and_workspace_isolation(self):
        model=AsyncMock(return_value=json.dumps({"sections":[{"title":"API design","focus":"Reliable order APIs","question_count":3},{"title":"PostgreSQL","focus":"Atomic transactions","question_count":2}]}))
        service=BlueprintService()
        first=service.start(self.settings(),"one",model)
        shared=service.start(self.settings(),"one",model)
        self.assertIs(first,shared)
        await first.task
        cached=service.start(self.settings(),"one",model)
        self.assertTrue((await cached.first_ready)["cached"])
        self.assertEqual(model.await_count,1)
        other=service.start(self.settings(),"two",model)
        await other.task
        self.assertEqual(model.await_count,2)

    async def test_model_cannot_change_locked_rows_time_marks_or_rubric_totals(self):
        model=AsyncMock(return_value=json.dumps({"sections":[{"title":"API design","focus":"Order APIs","question_count":4,"minutes":999,"marks":999},{"title":"PostgreSQL","focus":"Consistency","question_count":3,"minutes":-5,"marks":0}]}))
        service=BlueprintService()
        work=service.start(self.settings(),"team",model)
        await work.task
        self.check_plan(work.sections,15)
        self.assertEqual([section["minutes"] for section in work.sections],[1,8,5,1])

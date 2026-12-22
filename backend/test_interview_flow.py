import unittest

from app.interview_flow import closing_seconds, fallback_question, next_step, topic_budget


class InterviewPacingTest(unittest.TestCase):
    def sections(self, minutes):
        return [
            {"name": "Introduction", "minutes": 1, "marks": 0, "max_follow_ups": 0},
            {"name": "API reliability", "minutes": minutes - 2, "marks": 100, "max_follow_ups": 1},
            {"name": "Closing", "minutes": 1, "marks": 0},
        ]

    def test_fifteen_minute_interview_does_not_finish_at_five_minutes(self):
        state = {"elapsed": 300, "topic_elapsed": 240, "topic_index": 1, "followups_used": 1}
        self.assertEqual(next_step(state, self.sections(15), 900), "question")

    def test_discussion_receives_unused_closing_allocation(self):
        for minutes in (5, 10, 15, 20, 30):
            sections = self.sections(minutes)
            duration = minutes * 60
            discussion = sum(topic_budget(sections, i, duration) for i in range(2))
            self.assertEqual(discussion + closing_seconds(duration), duration)

    def test_more_time_produces_more_questions_and_uses_duration(self):
        results = {}
        for minutes in (5, 15, 30):
            duration = minutes * 60
            sections = self.sections(minutes)
            state = {"elapsed": 0, "topic_elapsed": 0, "topic_index": 0, "followups_used": 0}
            questions = 1
            while True:
                # Simulate a complete spoken question and answer, including
                # short answers that exhaust follow-ups far before topic time.
                state["elapsed"] += 45
                state["topic_elapsed"] += 45
                step = next_step(state, sections, duration)
                if step == "close":
                    break
                questions += 1
                if step == "topic":
                    state.update(topic_index=state["topic_index"] + 1, topic_elapsed=0, followups_used=0)
                elif step == "follow_up":
                    state["followups_used"] += 1
                else:
                    state["followups_used"] = 0
            self.assertGreaterEqual(state["elapsed"], duration - closing_seconds(duration))
            self.assertLess(state["elapsed"], duration + 45)
            results[minutes] = questions
        self.assertGreaterEqual(results[15], results[5] * 2)
        self.assertGreaterEqual(results[30], results[15] * 1.8)

    def test_followup_limit_starts_another_main_question(self):
        sections = [{"name": "API reliability", "minutes": 15, "max_follow_ups": 0}]
        state = {"elapsed": 30, "topic_elapsed": 30, "topic_index": 0, "followups_used": 0}
        self.assertEqual(next_step(state, sections, 900), "question")
        self.assertNotEqual(fallback_question(sections[0], 0), fallback_question(sections[0], 0, question_index=1))

    def test_deadline_near_end_takes_priority_over_remaining_questions(self):
        state = {"elapsed": 885, "topic_elapsed": 1, "topic_index": 1, "followups_used": 0}
        self.assertEqual(next_step(state, self.sections(15), 900), "close")

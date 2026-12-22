import json
import logging
import os
from contextvars import ContextVar
from collections import Counter, defaultdict, deque
from threading import Lock

counts = Counter()
samples = defaultdict(lambda: deque(maxlen=4096))
lock = Lock()
log = logging.getLogger("elevatebox.metrics")
log.setLevel(logging.INFO)
if not log.handlers:
    log.addHandler(logging.StreamHandler())
log.propagate = False
interview_context = ContextVar("interview_id", default=None)
usage_by_interview = {}

if os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT"):
    from opentelemetry import metrics
    from opentelemetry.sdk.metrics import MeterProvider
    from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.exporter.otlp.proto.http.metric_exporter import (
        OTLPMetricExporter,
    )

    metrics.set_meter_provider(
        MeterProvider(
            resource=Resource.create({"service.name": "elevatebox"}),
            metric_readers=[PeriodicExportingMetricReader(OTLPMetricExporter())],
        )
    )


def record_usage(input_tokens, output_tokens):
    count("llm_input_tokens", input_tokens)
    count("llm_output_tokens", output_tokens)
    interview_id = interview_context.get()
    if interview_id:
        with lock:
            if len(usage_by_interview) > 1000:
                usage_by_interview.pop(next(iter(usage_by_interview)))
            usage = usage_by_interview.setdefault(
                interview_id,
                {"input_tokens": 0, "output_tokens": 0, "estimated_cost_usd": None},
            )
            usage["input_tokens"] += input_tokens
            usage["output_tokens"] += output_tokens
            if os.getenv("OPENAI_INPUT_USD_PER_MILLION") and os.getenv(
                "OPENAI_OUTPUT_USD_PER_MILLION"
            ):
                usage["estimated_cost_usd"] = (
                    usage["input_tokens"]
                    * float(os.environ["OPENAI_INPUT_USD_PER_MILLION"])
                    + usage["output_tokens"]
                    * float(os.environ["OPENAI_OUTPUT_USD_PER_MILLION"])
                ) / 1000000


def count(name, amount=1):
    with lock:
        counts[name] += amount


def observe(name, seconds):
    with lock:
        samples[name].append(float(seconds))
    log.info(
        json.dumps(
            {
                "metric": name,
                "seconds": round(seconds, 6),
                "interview_id": interview_context.get(),
            }
        )
    )
    try:
        from opentelemetry import metrics

        metrics.get_meter("elevatebox").create_histogram(name, unit="s").record(seconds)
    except ImportError:
        pass


def snapshot():
    with lock:
        histograms = {}
        for name, values in samples.items():
            ordered = sorted(values)
            histograms[name] = {
                "samples": len(ordered),
                **{
                    label: ordered[min(len(ordered) - 1, int((len(ordered) - 1) * p))]
                    for label, p in (("p50", 0.5), ("p95", 0.95), ("p99", 0.99))
                },
            }
        return {
            "counters": dict(counts),
            "latency_seconds": histograms,
            "interview_token_usage": dict(usage_by_interview),
        }

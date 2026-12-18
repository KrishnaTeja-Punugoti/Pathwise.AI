"""Transparent multi-assessment StudyHeatmap analytics calculations."""

from collections import defaultdict
from app.schemas.analytics import StudyHeatmapRequest


def _classify_topic(avg_accuracy: float, attempts: int) -> str:
    """Classify topic mastery without marking weak from a single assessment."""
    if attempts < 2:
        return "provisional"
    if avg_accuracy >= 80:
        return "strong"
    if avg_accuracy >= 60:
        return "average"
    return "weak"


def compute_study_heatmap(req: StudyHeatmapRequest) -> dict:
    """Aggregate assessment results into subject, topic, trend, and revision insights."""
    if not req.results:
        return {
            "formula": "Topic average accuracy = mean(score / maxScore * 100) across attempts. Weak requires >= 2 attempts with avg < 60%.",
            "overallAccuracy": 0.0,
            "totalAssessments": 0,
            "subjectPerformance": [],
            "topicHeatmap": [],
            "trend": [],
            "frequentMistakes": [],
            "revisionRecommendations": [],
        }

    subject_buckets: dict[str, list[float]] = defaultdict(list)
    subject_names: dict[str, str] = {}
    topic_buckets: dict[str, list[float]] = defaultdict(list)
    topic_meta: dict[str, dict] = {}
    mistake_counts: dict[str, int] = defaultdict(int)

    for res in req.results:
        acc = round((res.score / res.maxScore) * 100, 1) if res.maxScore > 0 else res.accuracy
        subj_key = res.subjectId
        subject_buckets[subj_key].append(acc)
        subject_names[subj_key] = res.subjectName or res.subjectId

        top_key = res.topicId or f"{res.subjectId}::general"
        topic_buckets[top_key].append(acc)
        topic_meta[top_key] = {
            "topicId": res.topicId,
            "topicName": res.topicName or "General",
            "subjectId": res.subjectId,
            "subjectName": res.subjectName or res.subjectId,
        }

        if res.incorrectQuestionNotes.strip():
            for line in res.incorrectQuestionNotes.split(","):
                cleaned = line.strip()
                if cleaned:
                    mistake_counts[cleaned] += 1

    subject_performance = [
        {
            "subjectId": sid,
            "subjectName": subject_names[sid],
            "avgAccuracy": round(sum(vals) / len(vals), 1),
            "attempts": len(vals),
        }
        for sid, vals in subject_buckets.items()
    ]

    topic_heatmap = []
    revision_recommendations = []
    for tid, vals in topic_buckets.items():
        avg_acc = round(sum(vals) / len(vals), 1)
        attempts = len(vals)
        status = _classify_topic(avg_acc, attempts)
        meta = topic_meta[tid]
        entry = {
            "topicKey": tid,
            **meta,
            "avgAccuracy": avg_acc,
            "attempts": attempts,
            "status": status,
            "needsRevision": status in ("weak", "average") or (status == "provisional" and avg_acc < 60),
        }
        topic_heatmap.append(entry)
        if entry["needsRevision"]:
            reason = (
                f"Avg {avg_acc}% across {attempts} assessments"
                if attempts >= 2
                else f"Provisional {avg_acc}% (1 assessment — take 1 more to confirm)"
            )
            revision_recommendations.append(
                {
                    "topicName": meta["topicName"],
                    "subjectName": meta["subjectName"],
                    "priority": "high" if avg_acc < 60 else "medium",
                    "reason": reason,
                }
            )

    trend = [
        {
            "index": idx + 1,
            "label": res.assessmentTitle[:22],
            "accuracy": round((res.score / res.maxScore) * 100, 1)
            if res.maxScore > 0
            else res.accuracy,
        }
        for idx, res in enumerate(req.results)
    ]

    frequent_mistakes = [
        {"questionTopic": k, "count": v}
        for k, v in sorted(mistake_counts.items(), key=lambda item: item[1], reverse=True)[:8]
    ]

    all_acc = [t["accuracy"] for t in trend]
    return {
        "formula": "Topic average accuracy = mean(score / maxScore * 100) across attempts. Weak requires >= 2 attempts with avg < 60%.",
        "overallAccuracy": round(sum(all_acc) / len(all_acc), 1),
        "totalAssessments": len(req.results),
        "subjectPerformance": subject_performance,
        "topicHeatmap": topic_heatmap,
        "trend": trend,
        "frequentMistakes": frequent_mistakes,
        "revisionRecommendations": revision_recommendations,
    }

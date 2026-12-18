"""SkillForge catalog and personalized roadmap/exercise/mini-project recommendations."""

from app.schemas.skillforge import SkillRecommendRequest

SKILL_CATALOG = [
    {
        "skillId": "acad-critical-reading",
        "skillName": "Active Recall & Note Synthesis",
        "category": "academic",
        "recommendedFor": ["beginner", "intermediate"],
        "roadmapSteps": [
            "Break chapters into 3-question recall prompts",
            "Create 1-page concept maps per topic",
            "Run spaced-repetition reviews at 1, 3, and 7 days",
            "Practice timed past-paper questions",
        ],
        "exercises": [
            "Summarize a 5-page chapter in 5 bullet points without looking",
            "Write 5 self-test questions from today's lecture",
        ],
        "miniProject": "Build a personal formula & concept cheat-sheet deck for one subject.",
    },
    {
        "skillId": "prog-python-dsa",
        "skillName": "Python & Data Structures",
        "category": "programming",
        "recommendedFor": ["beginner", "intermediate", "advanced"],
        "roadmapSteps": [
            "Master lists, dicts, sets, and time complexity",
            "Solve recursion, sorting, and binary search problems",
            "Implement trees, graphs, and BFS/DFS",
            "Practice dynamic programming patterns",
        ],
        "exercises": [
            "Implement a frequency counter and two-sum solver",
            "Write BFS shortest-path on an unweighted graph",
        ],
        "miniProject": "Create a CLI Study Task Priority Queue using Python heapq.",
    },
    {
        "skillId": "tech-react-apis",
        "skillName": "Full-Stack Web & REST APIs",
        "category": "technical",
        "recommendedFor": ["intermediate", "advanced"],
        "roadmapSteps": [
            "Design clean REST endpoints with FastAPI & Pydantic",
            "Manage React state, forms, and protected routes",
            "Integrate authentication tokens and database rules",
            "Write automated API and UI build checks",
        ],
        "exercises": [
            "Build a validated POST endpoint with Pydantic",
            "Create a reusable React form with error handling",
        ],
        "miniProject": "Build a mini flashcard API with FastAPI + React.",
    },
    {
        "skillId": "career-tech-interview",
        "skillName": "Technical Communication & Interviews",
        "category": "career",
        "recommendedFor": ["beginner", "intermediate", "advanced"],
        "roadmapSteps": [
            "Structure project explanations using Problem-Action-Impact",
            "Practice thinking aloud while solving problems",
            "Prepare 2–3 portfolio project walkthroughs",
            "Conduct timed mock Q&A sessions",
        ],
        "exercises": [
            "Record a 2-minute walkthrough of your latest project",
            "Write clear README documentation for one repository",
        ],
        "miniProject": "Publish a clean 1-page project case study with architecture diagram.",
    },
]


def get_skill_recommendations(req: SkillRecommendRequest) -> dict:
    """Filter and tailor skill roadmaps based on category, level, and goals."""
    items = []
    for skill in SKILL_CATALOG:
        if req.category != "all" and skill["category"] != req.category:
            continue
        level_match = req.currentLevel in skill["recommendedFor"]
        items.append({**skill, "levelMatch": level_match})

    items.sort(key=lambda s: s["levelMatch"], reverse=True)
    return {"skills": items}

"""Beck Hopelessness Scale (BHS): questions and scoring.

Questions are from "Beck Hopelessness Scale.pdf"; scoring from "beck-hopelessness-scale.pdf".
"""

INSTRUCTIONS = (
    "Please answer each statement by selecting TRUE or FALSE based on how you've been "
    "feeling for the past week, including today."
)

QUESTIONS = [
    "I look forward to the future with hope and enthusiasm",
    "I might as well give up because I can't make things better for myself",
    "When things are going badly, I am helped by knowing they can't stay that way forever",
    "I can't imagine what my life would be like in 10 years",
    "I have enough time to accomplish the things I most want to do",
    "In the future, I expect to succeed in what concerns me most",
    "My future seems dark to me",
    "I expect to get more good things in life than the average person",
    "I just don't get the breaks, and there's no reason to believe I will in the future",
    "My past experiences have prepared me well for the future",
    "All I can see ahead of me is unpleasantness rather than pleasantness",
    "I don't expect to get what I really want",
    "When I look ahead to the future, I expect I will be happier than I am now",
    "Things just won't work out the way I want them to",
    "I have great faith in the future",
    "I never get what I want so it's foolish to want anything",
    "It is very unlikely that I will get any real satisfaction in the future",
    "The future seems vague and uncertain to me",
    "I can look forward to more good times than bad times",
    "There's no use in really trying to get something I want because I probably won't get it",
]

QUESTION_COUNT = len(QUESTIONS)

# Items (1-based) where answering FALSE scores a point. Every other item scores a point for TRUE.
FALSE_SCORES = frozenset({1, 3, 5, 6, 8, 10, 13, 15, 19})

# (max score inclusive, severity, label)
BANDS = [
    (3, "minimal", "None or minimal"),
    (8, "mild", "Mild"),
    (14, "moderate", "Moderate"),
    (20, "severe", "Severe"),
]

LABELS = {severity: label for _, severity, label in BANDS}
SEVERITIES = tuple(LABELS)
BOOKABLE_SEVERITIES = frozenset({"moderate", "severe"})


def is_valid_answers(answers) -> bool:
    return (
        isinstance(answers, list)
        and len(answers) == QUESTION_COUNT
        and all(type(answer) is bool for answer in answers)
    )


def severity_for(total: int) -> tuple[str, str]:
    for upper, severity, label in BANDS:
        if total <= upper:
            return severity, label
    raise ValueError(f"score out of range: {total}")


def score(answers: list[bool]) -> tuple[int, str, str]:
    """Return (score 0..20, severity, label) for 20 TRUE/FALSE answers."""
    if not is_valid_answers(answers):
        raise ValueError("answers must be a list of exactly 20 booleans")
    total = 0
    for number, answer in enumerate(answers, start=1):
        if number in FALSE_SCORES:
            total += 0 if answer else 1
        else:
            total += 1 if answer else 0
    severity, label = severity_for(total)
    return total, severity, label

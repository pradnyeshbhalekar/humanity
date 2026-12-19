import pytest

from app import bhs
from tests.conftest import answers_for

REVERSED = [1, 3, 5, 6, 8, 10, 13, 15, 19]
DIRECT = [2, 4, 7, 9, 11, 12, 14, 16, 17, 18, 20]


def test_twenty_questions_in_pdf_order():
    assert len(bhs.QUESTIONS) == 20
    assert bhs.QUESTIONS[0] == "I look forward to the future with hope and enthusiasm"
    assert bhs.QUESTIONS[19] == (
        "There's no use in really trying to get something I want because I probably won't get it"
    )


def test_all_minimal_answers_score_zero():
    minimal = [number in REVERSED for number in range(1, 21)]  # TRUE on reversed items, FALSE elsewhere
    assert bhs.score(minimal) == (0, "minimal", "None or minimal")


def test_all_true_and_all_false():
    assert bhs.score([True] * 20) == (11, "moderate", "Moderate")  # the 11 direct items
    assert bhs.score([False] * 20) == (9, "moderate", "Moderate")  # the 9 reversed items


@pytest.mark.parametrize(
    "total, severity, label",
    [
        (0, "minimal", "None or minimal"),
        (3, "minimal", "None or minimal"),
        (4, "mild", "Mild"),
        (8, "mild", "Mild"),
        (9, "moderate", "Moderate"),
        (14, "moderate", "Moderate"),
        (15, "severe", "Severe"),
        (20, "severe", "Severe"),
    ],
)
def test_band_boundaries(total, severity, label):
    assert bhs.score(answers_for(total)) == (total, severity, label)


@pytest.mark.parametrize("item", REVERSED)
def test_reversed_items_score_on_false(item):
    answers = answers_for(0)
    answers[item - 1] = False
    assert bhs.score(answers)[0] == 1
    answers[item - 1] = True
    assert bhs.score(answers)[0] == 0


@pytest.mark.parametrize("item", DIRECT)
def test_direct_items_score_on_true(item):
    answers = answers_for(0)
    answers[item - 1] = True
    assert bhs.score(answers)[0] == 1


@pytest.mark.parametrize(
    "answers",
    [None, [], [True] * 19, [True] * 21, [1] * 20, ["true"] * 20, [True] * 19 + [None], {"a": 1}],
)
def test_invalid_answers_rejected(answers):
    assert not bhs.is_valid_answers(answers)
    with pytest.raises(ValueError):
        bhs.score(answers)

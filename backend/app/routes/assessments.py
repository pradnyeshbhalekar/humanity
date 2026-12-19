from flask import Blueprint, g
from sqlalchemy import select

from .. import bhs
from ..auth import auth_optional, role_required
from ..errors import ApiError
from ..extensions import db
from ..models import Assessment, assessment_dict, utcnow
from ..validation import json_body

bp = Blueprint("assessments", __name__, url_prefix="/api/assessments")


@bp.get("/questions")
def questions():
    return {
        "instructions": bhs.INSTRUCTIONS,
        "questions": [{"number": number, "text": text} for number, text in enumerate(bhs.QUESTIONS, start=1)],
    }


@bp.post("")
@auth_optional
def submit():
    user = g.user
    if user is not None and user.role != "student":
        raise ApiError(403, "Only students can submit an assessment")

    answers = json_body().get("answers")
    if not bhs.is_valid_answers(answers):
        raise ApiError(400, "answers must be a list of exactly 20 true/false values")
    score, severity, _label = bhs.score(answers)

    if user is None:
        # Anonymous (shared web link): score it, store nothing.
        return {"assessment": assessment_dict(None, score, severity, answers, utcnow())}, 201

    assessment = Assessment(student_id=user.id, answers=answers, score=score, severity=severity)
    db.session.add(assessment)
    db.session.commit()
    return {"assessment": assessment.to_dict()}, 201


@bp.get("/mine")
@role_required("student")
def mine():
    rows = db.session.execute(
        select(Assessment)
        .where(Assessment.student_id == g.user.id)
        .order_by(Assessment.created_at.desc(), Assessment.id.desc())
    ).scalars()
    return {"assessments": [assessment.to_dict() for assessment in rows]}

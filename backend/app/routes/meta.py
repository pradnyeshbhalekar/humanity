from flask import Blueprint

from ..helplines import HELPLINES

bp = Blueprint("meta", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    return {"ok": True}


@bp.get("/helplines")
def helplines():
    return {"helplines": HELPLINES}

from pathlib import Path

from flask import Flask
from flask_cors import CORS

from . import google_api
from .cli import register_cli
from .config import DEV_SECRET_KEY, load_config
from .crypto import encryption_ready
from .errors import register_error_handlers
from .extensions import db, migrate
from .routes import BLUEPRINTS


def create_app(config_overrides: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.config.from_mapping(load_config())
    if config_overrides:
        app.config.update(config_overrides)

    if not app.config.get("SQLALCHEMY_DATABASE_URI"):
        raise RuntimeError(
            "DATABASE_URL is not set. Copy .env.example to .env and paste your Neon connection string."
        )
    if app.config["SECRET_KEY"] == DEV_SECRET_KEY and not (app.debug or app.testing):
        app.logger.warning("SECRET_KEY is not set; using an insecure development key.")
    if not app.testing:
        _warn_about_google_config(app)

    app.json.sort_keys = False

    from . import models  # noqa: F401  (register models with SQLAlchemy / Alembic)

    db.init_app(app)
    migrate.init_app(app, db, directory=str(Path(app.root_path).parent / "migrations"))
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    register_error_handlers(app)
    for blueprint in BLUEPRINTS:
        app.register_blueprint(blueprint)
    register_cli(app)
    return app


def _warn_about_google_config(app: Flask) -> None:
    with app.app_context():
        if not google_api.is_configured():
            app.logger.warning("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set: Google sign-in is off.")
        elif not encryption_ready():
            app.logger.warning("TOKEN_ENCRYPTION_KEY is missing or invalid: Google Calendar sync is off.")

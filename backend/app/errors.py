import json

from flask import jsonify
from werkzeug.exceptions import HTTPException


class ApiError(Exception):
    """Raise anywhere in a request to return {"error": message} with the given status."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


HTTP_MESSAGES = {
    400: "Bad request",
    404: "Not found",
    405: "Method not allowed",
    413: "Request body is too large",
}


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def handle_api_error(error: ApiError):
        return jsonify(error=error.message), error.status

    @app.errorhandler(HTTPException)
    def handle_http_exception(error: HTTPException):
        # Keep werkzeug's headers (e.g. Allow on 405) but swap the HTML body for JSON.
        response = error.get_response()
        response.data = json.dumps({"error": HTTP_MESSAGES.get(error.code, error.name)})
        response.content_type = "application/json"
        return response

    @app.errorhandler(Exception)
    def handle_unexpected(error: Exception):
        app.logger.exception("Unhandled error")
        return jsonify(error="Something went wrong on our side. Please try again."), 500

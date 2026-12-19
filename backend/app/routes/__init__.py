from . import appointments, assessments, auth, counselors, meta

BLUEPRINTS = (meta.bp, auth.bp, assessments.bp, counselors.bp, appointments.bp)

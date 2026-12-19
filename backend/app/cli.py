import click
from sqlalchemy import select
from werkzeug.security import generate_password_hash

from .extensions import db
from .models import CounselorProfile, User

DEMO_PASSWORD = "password123"

DEMO_STUDENTS = [
    {
        "name": "Aarav Mehta",
        "email": "student@demo.in",
        "phone": "+91 98200 11111",
        "institution": "IIT Bombay",
        "degree": "B.Tech Computer Science",
        "study_year": 3,
    },
]

DEMO_COUNSELORS = [
    {
        "name": "Dr. Meera Iyer",
        "email": "counselor@demo.in",
        "phone": "+91 98200 22222",
        "institution": "IIT Bombay",
        "profile": {
            "type": "campus",
            "bio": (
                "Campus counselor at the IIT Bombay Student Wellness Centre. I work with students on "
                "academic stress, anxiety, low mood and adjusting to hostel life. Sessions are "
                "confidential and free for IIT Bombay students."
            ),
            "qualifications": "M.Phil Clinical Psychology (RCI registered)",
            "experience_years": 8,
            "languages": "English, Hindi, Marathi",
            "city": "Mumbai, Maharashtra",
            "address": "Student Wellness Centre, near Hostel 4, IIT Bombay, Powai",
            "offers_online": True,
            "offers_offline": True,
        },
    },
    {
        "name": "Rohan Kapoor",
        "email": "rohan.kapoor@demo.in",
        "phone": "+91 98110 33333",
        "institution": "Delhi University",
        "profile": {
            "type": "campus",
            "bio": (
                "Counselor at the DU Student Counselling Cell, North Campus. I help with exam pressure, "
                "relationships, homesickness and career confusion. Walk in or book a slot."
            ),
            "qualifications": "M.A. Counselling Psychology",
            "experience_years": 5,
            "languages": "English, Hindi, Punjabi",
            "city": "New Delhi, Delhi",
            "address": "Student Counselling Cell, Arts Faculty, North Campus, University of Delhi",
            "offers_online": False,
            "offers_offline": True,
        },
    },
    {
        "name": "Dr. Ananya Kulkarni",
        "email": "ananya.kulkarni@demo.in",
        "phone": "+91 98220 44444",
        "institution": None,
        "profile": {
            "type": "external",
            "bio": (
                "Clinical psychologist in private practice. I use CBT and mindfulness-based approaches "
                "for depression, anxiety and hopelessness, and have worked with college students for "
                "over a decade."
            ),
            "qualifications": "Ph.D. Clinical Psychology, RCI licensed",
            "experience_years": 12,
            "languages": "English, Marathi, Hindi",
            "city": "Pune, Maharashtra",
            "address": "2nd Floor, Lotus Clinic, North Main Road, Koregaon Park, Pune",
            "offers_online": True,
            "offers_offline": True,
        },
    },
    {
        "name": "Karthik Rao",
        "email": "karthik.rao@demo.in",
        "phone": "+91 98450 55555",
        "institution": None,
        "profile": {
            "type": "external",
            "bio": (
                "Online counselor for young adults dealing with burnout, loneliness and low motivation. "
                "Practical, structured sessions with small weekly goals."
            ),
            "qualifications": "M.Sc. Psychology, certified CBT practitioner",
            "experience_years": 6,
            "languages": "English, Kannada, Tamil, Hindi",
            "city": "Bengaluru, Karnataka",
            "address": None,
            "offers_online": True,
            "offers_offline": False,
        },
    },
    {
        "name": "Dr. Farah Siddiqui",
        "email": "farah.siddiqui@demo.in",
        "phone": "+91 98100 66666",
        "institution": None,
        "profile": {
            "type": "external",
            "bio": (
                "Psychologist offering in-person therapy for students and young professionals. Focus on "
                "grief, family conflict and building hope after setbacks."
            ),
            "qualifications": "M.Phil Clinical Psychology (RCI registered)",
            "experience_years": 10,
            "languages": "English, Hindi, Urdu",
            "city": "New Delhi, Delhi",
            "address": "Mind Space Clinic, Aurobindo Marg, Hauz Khas, New Delhi",
            "offers_online": False,
            "offers_offline": True,
        },
    },
]


def register_cli(app):
    @app.cli.command("seed")
    def seed():
        """Create demo students and counselors (skips emails that already exist)."""
        password_hash = generate_password_hash(DEMO_PASSWORD)
        created = skipped = 0
        for spec in DEMO_STUDENTS + DEMO_COUNSELORS:
            spec = dict(spec)
            if db.session.execute(select(User.id).where(User.email == spec["email"])).first():
                click.echo(f"skip    {spec['email']} (exists)")
                skipped += 1
                continue
            profile = spec.pop("profile", None)
            user = User(
                role="counselor" if profile else "student",
                password_hash=password_hash,
                counselor_profile=CounselorProfile(**profile) if profile else None,
                **spec,
            )
            db.session.add(user)
            click.echo(f"create  {spec['email']} ({user.role})")
            created += 1
        db.session.commit()
        click.echo(f"Done: {created} created, {skipped} skipped. Password for all demo users: {DEMO_PASSWORD}")

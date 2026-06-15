from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.core.security import get_password_hash
from app.models.models import User
from app.api import auth, documents, search, chat, admin

# Create tables in PostgreSQL/SQLite
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Enable CORS for Next.js frontend calls
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, lock this down to frontend origin (e.g. http://localhost:3000)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Seed default admin user on startup
@app.on_event("startup")
def startup_db_setup():
    db: Session = SessionLocal()
    try:
        # Check if default admin exists
        admin_user = db.query(User).filter(User.username == settings.ADMIN_DEFAULT_USER).first()
        if not admin_user:
            hashed_pwd = get_password_hash(settings.ADMIN_DEFAULT_PASSWORD)
            default_admin = User(
                username=settings.ADMIN_DEFAULT_USER,
                password_hash=hashed_pwd,
                role="admin",
                is_active=True
            )
            db.add(default_admin)
            db.commit()
            print(f"[*] Seeded default administrator account: {settings.ADMIN_DEFAULT_USER}")
    except Exception as e:
        print(f"[!] Error seeding admin: {str(e)}")
    finally:
        db.close()

# Mount API Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(documents.router, prefix=settings.API_V1_STR)
app.include_router(search.router, prefix=settings.API_V1_STR)
app.include_router(chat.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)

@app.get("/", tags=["Health"])
def health_check():
    """System health check endpoint."""
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": "1.0.0"
    }

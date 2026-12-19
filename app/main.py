import pathlib

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from agent.tools import BASE_DIR, PROJECT_ROOT
from app.routes import router

app = FastAPI(title="CodeCraft AI", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


# Live preview of the generated project: http://localhost:8000/preview/
# check_dir=False: the folder may not exist yet (or may be read-only).
app.mount(
    "/preview",
    StaticFiles(directory=str(PROJECT_ROOT), html=True, check_dir=False),
    name="preview",
)

# Optional custom frontend. Mounted last because "/" matches every path.
frontend_dir = BASE_DIR / "frontend"
if frontend_dir.is_dir():
    app.mount("/", StaticFiles(directory=str(frontend_dir), html=True, check_dir=False), name="frontend")

import pathlib

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from agent.tools import PROJECT_ROOT, init_project_root
from app.routes import router

init_project_root()

app = FastAPI(title="CodeCraft AI", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


# Live preview of the generated project: http://localhost:8000/preview/
app.mount(
    "/preview",
    StaticFiles(directory=str(PROJECT_ROOT), html=True),
    name="preview",
)

# Optional custom frontend. Mounted last because "/" matches every path.
frontend_dir = pathlib.Path("frontend")
if frontend_dir.is_dir():
    app.mount("/", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")

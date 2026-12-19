import threading
import time
import uuid

from fastapi import APIRouter, BackgroundTasks, HTTPException

from agent.graph import agent
from agent.tools import PROJECT_ROOT, clear_project_root, init_project_root, safe_path_for_project
from app.schemas import (
    FileContent,
    GenerateRequest,
    JobCreated,
    JobInfo,
    JobStatus,
)

router = APIRouter()

# In-memory job store. Jobs are lost when the server restarts.
jobs: dict[str, JobInfo] = {}
job_started_at: dict[str, float] = {}

# PROJECT_ROOT is global, so only one job can run at a time.
_busy = threading.Lock()

# Done or failed jobs older than this are removed from memory.
JOB_TTL_SECONDS = 60 * 60


def prune_jobs() -> None:
    """Drop finished jobs that are older than JOB_TTL_SECONDS."""
    cutoff = time.time() - JOB_TTL_SECONDS
    for job_id, started in list(job_started_at.items()):
        job = jobs.get(job_id)
        if job is None or job.status in (JobStatus.queued, JobStatus.running):
            continue
        if started < cutoff:
            jobs.pop(job_id, None)
            job_started_at.pop(job_id, None)


def list_project_files() -> list[str]:
    if not PROJECT_ROOT.exists():
        return []
    return sorted(
        str(f.relative_to(PROJECT_ROOT)).replace("\\", "/")
        for f in PROJECT_ROOT.rglob("*")
        if f.is_file()
    )


def run_job(job_id: str, req: GenerateRequest) -> None:
    """Run the agent in the background. The endpoint already holds the lock."""
    job = jobs[job_id]
    try:
        job.status = JobStatus.running
        init_project_root()
        clear_project_root()
        result = agent.invoke(
            {"user_prompt": req.prompt},
            {"recursion_limit": req.recursion_limit},
        )
        plan = result.get("plan")
        job.name = plan.name if plan else None
        job.status = JobStatus.done
    except Exception as e:
        job.error = f"{type(e).__name__}: {e}"
        job.status = JobStatus.failed
    finally:
        job.files = list_project_files()
        _busy.release()


@router.post("/generate", response_model=JobCreated, status_code=202)
def generate(req: GenerateRequest, background_tasks: BackgroundTasks):
    prune_jobs()
    if not _busy.acquire(blocking=False):
        raise HTTPException(
            status_code=409,
            detail="A generation is already running. Wait for it to finish.",
        )

    job_id = uuid.uuid4().hex[:12]
    jobs[job_id] = JobInfo(job_id=job_id, status=JobStatus.queued, prompt=req.prompt)
    job_started_at[job_id] = time.time()
    try:
        background_tasks.add_task(run_job, job_id, req)
    except Exception:
        jobs.pop(job_id, None)
        job_started_at.pop(job_id, None)
        _busy.release()
        raise
    return JobCreated(job_id=job_id, status=JobStatus.queued)


@router.get("/jobs/{job_id}", response_model=JobInfo)
def get_job(job_id: str):
    job = jobs.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    # Show files that are written while the job is still running.
    if job.status in (JobStatus.queued, JobStatus.running):
        job.files = list_project_files()
    return job


@router.get("/files", response_model=list[str])
def get_files():
    return list_project_files()


@router.get("/files/{path:path}", response_model=FileContent)
def get_file(path: str):
    try:
        p = safe_path_for_project(path)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid path")
    if not p.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    try:
        return FileContent(path=path, content=p.read_text(encoding="utf-8"))
    except UnicodeDecodeError:
        raise HTTPException(status_code=415, detail="Binary file cannot be shown")


@router.get("/health")
def health():
    return {"status": "ok", "busy": _busy.locked()}

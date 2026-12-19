from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class GenerateRequest(BaseModel):
    prompt: str = Field(
        min_length=5,
        max_length=4000,
        description="What the generated project should do",
    )
    recursion_limit: int = Field(
        default=100,
        ge=10,
        le=500,
        description="Max LangGraph steps before the run is stopped",
    )


class JobStatus(str, Enum):
    queued = "queued"
    running = "running"
    done = "done"
    failed = "failed"


class JobCreated(BaseModel):
    job_id: str
    status: JobStatus


class JobInfo(BaseModel):
    job_id: str
    status: JobStatus
    prompt: str
    name: Optional[str] = None
    files: list[str] = Field(default_factory=list)
    error: Optional[str] = None


class FileContent(BaseModel):
    path: str
    content: str

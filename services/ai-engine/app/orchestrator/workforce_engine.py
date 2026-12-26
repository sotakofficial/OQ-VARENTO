from __future__ import annotations

import asyncio
import hashlib
import json
import os
import time
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Awaitable, Callable, Protocol, Sequence

from fastapi import FastAPI, HTTPException, Request, Depends
from redis.asyncio import Redis
from pydantic import BaseModel, Field, model_validator


class EmployeeStatus(str, Enum):
    SANDBOX_MOCK = "SANDBOX_MOCK"
    BETA_STAGING = "BETA_STAGING"
    LOCKED = "LOCKED"


class WorkflowState(str, Enum):
    RECEIVED = "RECEIVED"
    VALIDATED = "VALIDATED"
    PLANNED = "PLANNED"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    RUNNING_SANDBOX = "RUNNING_SANDBOX"
    EVALUATING = "EVALUATING"
    COMPLETED = "COMPLETED"
    REJECTED = "REJECTED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class Scope(BaseModel):
    tenant_id: str = Field(min_length=1, max_length=128)
    project_id: str = Field(min_length=1, max_length=128)
    employee_id: str = Field(min_length=1, max_length=128)
    principal_id: str = Field(min_length=1, max_length=128)
    surface: str = Field(pattern="^(personal|owner)$")


class TaskSpec(BaseModel):
    task_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str = Field(min_length=1, max_length=200)
    instruction: str = Field(min_length=1, max_length=12000)
    dependencies: list[str] = Field(default_factory=list, max_length=20)
    required_tools: list[str] = Field(default_factory=list, max_length=20)
    timeout_seconds: int = Field(default=120, ge=1, le=900)
    retries: int = Field(default=1, ge=0, le=3)
    estimated_tokens: int = Field(default=4000, ge=1, le=100000)
    requires_owner_approval: bool = True


class WorkflowRequest(BaseModel):
    scope: Scope
    tasks: list[TaskSpec] = Field(min_length=1, max_length=30)
    billing_kill_lock_enabled: bool = True
    owner_approval: bool = False
    financial_approval: bool = False
    approved_paid_models: list[str] = Field(default_factory=list)
    idempotency_key: str = Field(min_length=8, max_length=128)

    @model_validator(mode="after")
    def unique_task_ids(self) -> "WorkflowRequest":
        ids = [task.task_id for task in self.tasks]
        if len(ids) != len(set(ids)):
            raise ValueError("task_id values must be unique")
        return self


@dataclass(frozen=True)
class ModelOption:
    name: str
    provider: str
    paid: bool
    local: bool
    available: bool = True


class ModelRouter:
    def __init__(self, models: Sequence[ModelOption] | None = None) -> None:
        self.models = list(models or [
            ModelOption("local-small", "local", False, True),
            ModelOption("cloudflare-ai-free-tier", "cloudflare", False, False),
        ])

    def choose(
        self,
        *,
        allow_paid: bool,
        approved_paid_models: Sequence[str],
        financial_approval: bool,
        billing_kill_lock_enabled: bool,
    ) -> ModelOption:
        available = [model for model in self.models if model.available and not model.paid]
        local = [model for model in available if model.local]
        if local:
            return local[0]
        if available:
            return available[0]
        if billing_kill_lock_enabled or not allow_paid or not financial_approval:
            raise PermissionError("NO_FREE_MODEL_AVAILABLE_AND_PAID_FALLBACK_IS_LOCKED")
        for model in self.models:
            if model.paid and model.available and model.name in approved_paid_models:
                return model
        raise PermissionError("PAID_MODEL_NOT_EXPLICITLY_ALLOWLISTED_AND_APPROVED")


class SandboxExecutor(Protocol):
    async def execute(self, task: TaskSpec, model: ModelOption, scope: Scope) -> dict[str, Any]: ...


class ApprovalVerifier(Protocol):
    async def verify(self, scope: Scope, task: TaskSpec, approval: dict[str, Any]) -> bool: ...


class WorkflowReporter(Protocol):
    async def report_to_manager(self, workflow_id: str, scope: Scope, report: dict[str, Any]) -> None: ...


class Evaluator(Protocol):
    async def evaluate(self, task: TaskSpec, result: dict[str, Any], scope: Scope) -> dict[str, Any]: ...


class MockSandbox:
    async def execute(self, task: TaskSpec, model: ModelOption, scope: Scope) -> dict[str, Any]:
        await asyncio.sleep(0)
        return {
            "mode": "SANDBOX_MOCK",
            "model": model.name,
            "task_id": task.task_id,
            "tenant_id": scope.tenant_id,
            "project_id": scope.project_id,
            "summary": "Sandbox-only execution plan; no external tools were invoked.",
            "instruction_digest": hashlib.sha256(task.instruction.encode()).hexdigest(),
        }


class BasicEvaluator:
    async def evaluate(self, task: TaskSpec, result: dict[str, Any], scope: Scope) -> dict[str, Any]:
        isolation_ok = result.get("tenant_id") == scope.tenant_id and result.get("project_id") == scope.project_id
        return {
            "passed": isolation_ok and result.get("mode") == "SANDBOX_MOCK",
            "tenant_isolation": isolation_ok,
            "mode_labelled": result.get("mode") == "SANDBOX_MOCK",
            "checks": ["scope_binding", "sandbox_label", "no_external_side_effects"],
        }


class RejectingApprovalVerifier:
    async def verify(self, scope: Scope, task: TaskSpec, approval: dict[str, Any]) -> bool:
        return False


class NullReporter:
    async def report_to_manager(self, workflow_id: str, scope: Scope, report: dict[str, Any]) -> None:
        return None


@dataclass
class WorkflowRecord:
    workflow_id: str
    state: WorkflowState
    started_at: float
    events: list[dict[str, Any]] = field(default_factory=list)
    results: dict[str, dict[str, Any]] = field(default_factory=dict)
    errors: list[dict[str, str]] = field(default_factory=list)


class WorkforceEngine:
    def __init__(
        self,
        sandbox: SandboxExecutor | None = None,
        evaluator: Evaluator | None = None,
        approval_verifier: ApprovalVerifier | None = None,
        reporter: WorkflowReporter | None = None,
        router: ModelRouter | None = None,
        max_parallel: int = 3,
    ) -> None:
        self.sandbox = sandbox or MockSandbox()
        self.evaluator = evaluator or BasicEvaluator()
        self.approval_verifier = approval_verifier or RejectingApprovalVerifier()
        self.reporter = reporter or NullReporter()
        self.router = router or ModelRouter()
        self.semaphore = asyncio.Semaphore(max(1, min(max_parallel, 8)))
        self.kill_switch = asyncio.Event()
        self.records: dict[str, WorkflowRecord] = {}
        self._idempotency: dict[str, str] = {}

    def activate_kill_switch(self) -> None:
        self.kill_switch.set()

    def reset_kill_switch_for_staging(self) -> None:
        self.kill_switch.clear()

    def _record(self, record: WorkflowRecord, event: str, **data: Any) -> None:
        record.events.append({"event": event, "at": time.time(), **data})

    def _validate_scope(self, scope: Scope, principal_scope: dict[str, str]) -> None:
        expected = {
            "tenant_id": principal_scope.get("tenant_id"),
            "project_id": principal_scope.get("project_id"),
            "principal_id": principal_scope.get("principal_id"),
            "surface": principal_scope.get("surface"),
        }
        actual = scope.model_dump()
        for key, value in expected.items():
            if value is None or actual[key] != value:
                raise PermissionError("AUTHENTICATED_SCOPE_MISMATCH")
        if scope.surface == "personal" and principal_scope.get("role") == "owner_only":
            raise PermissionError("OWNER_SESSION_CANNOT_ENTER_PERSONAL_SURFACE")
        if scope.surface == "owner" and principal_scope.get("role") != "owner":
            raise PermissionError("OWNER_SURFACE_REQUIRES_OWNER_PRINCIPAL")

    async def _run_one(
        self,
        record: WorkflowRecord,
        task: TaskSpec,
        scope: Scope,
        model: ModelOption,
        completed: dict[str, dict[str, Any]],
    ) -> dict[str, Any]:
        for dependency in task.dependencies:
            if dependency not in completed:
                raise RuntimeError(f"DEPENDENCY_NOT_COMPLETED:{dependency}")
        async with self.semaphore:
            attempts = 0
            while True:
                if self.kill_switch.is_set():
                    raise asyncio.CancelledError("WORKFORCE_KILL_SWITCH_ACTIVE")
                attempts += 1
                try:
                    execution = asyncio.create_task(self.sandbox.execute(task, model, scope))
                    kill_wait = asyncio.create_task(self.kill_switch.wait())
                    done, pending = await asyncio.wait(
                        {execution, kill_wait},
                        timeout=task.timeout_seconds,
                        return_when=asyncio.FIRST_COMPLETED,
                    )
                    if kill_wait in done and self.kill_switch.is_set():
                        execution.cancel()
                        await asyncio.gather(execution, return_exceptions=True)
                        raise asyncio.CancelledError("WORKFORCE_KILL_SWITCH_ACTIVE")
                    if execution not in done:
                        execution.cancel()
                        kill_wait.cancel()
                        await asyncio.gather(execution, kill_wait, return_exceptions=True)
                        raise TimeoutError("SANDBOX_TASK_TIMEOUT")
                    kill_wait.cancel()
                    await asyncio.gather(kill_wait, return_exceptions=True)
                    result = execution.result()
                    evaluation = await self.evaluator.evaluate(task, result, scope)
                    if not evaluation.get("passed"):
                        raise RuntimeError("INDEPENDENT_EVALUATION_FAILED")
                    return {"result": result, "evaluation": evaluation, "attempts": attempts}
                except asyncio.CancelledError:
                    raise
                except Exception:
                    if attempts > task.retries:
                        raise
                    await asyncio.sleep(min(2 ** (attempts - 1), 4))

    async def run(
        self,
        request: WorkflowRequest,
        principal_scope: dict[str, str],
        approval_payloads: dict[str, dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        if self.kill_switch.is_set():
            raise PermissionError("WORKFORCE_KILL_SWITCH_ACTIVE")
        self._validate_scope(request.scope, principal_scope)
        if request.billing_kill_lock_enabled is not True:
            raise PermissionError("BILLING_KILL_LOCK_MUST_REMAIN_ENABLED")
        existing = self._idempotency.get(request.idempotency_key)
        if existing:
            return self.records[existing].__dict__
        record = WorkflowRecord(str(uuid.uuid4()), WorkflowState.RECEIVED, time.time())
        self.records[record.workflow_id] = record
        self._idempotency[request.idempotency_key] = record.workflow_id
        self._record(record, "received", task_count=len(request.tasks))
        try:
            task_ids = {task.task_id for task in request.tasks}
            for task in request.tasks:
                if any(dep not in task_ids for dep in task.dependencies):
                    raise ValueError("UNKNOWN_TASK_DEPENDENCY")
                if task.task_id in task.dependencies:
                    raise ValueError("TASK_CANNOT_DEPEND_ON_ITSELF")
            record.state = WorkflowState.VALIDATED
            self._record(record, "scope_and_permissions_validated", surface=request.scope.surface)
            model = self.router.choose(
                allow_paid=False,
                approved_paid_models=request.approved_paid_models,
                financial_approval=request.financial_approval,
                billing_kill_lock_enabled=True,
            )
            record.state = WorkflowState.PLANNED
            self._record(record, "plan_created", model=model.name, mode="SANDBOX_MOCK")
            for task in request.tasks:
                if task.requires_owner_approval:
                    approval = (approval_payloads or {}).get(task.task_id, {})
                    if not request.owner_approval or not await self.approval_verifier.verify(request.scope, task, approval):
                        record.state = WorkflowState.AWAITING_APPROVAL
                        self._record(record, "owner_approval_required", task_id=task.task_id)
                        await self.reporter.report_to_manager(record.workflow_id, request.scope, {"state": record.state.value, "events": record.events})
                        return record.__dict__
            record.state = WorkflowState.RUNNING_SANDBOX
            self._record(record, "sandbox_execution_started")
            pending = {task.task_id: task for task in request.tasks}
            completed: dict[str, dict[str, Any]] = {}
            while pending:
                if self.kill_switch.is_set():
                    raise asyncio.CancelledError("WORKFORCE_KILL_SWITCH_ACTIVE")
                ready = [task for task in pending.values() if all(dep in completed for dep in task.dependencies)]
                if not ready:
                    raise ValueError("DEPENDENCY_CYCLE_DETECTED")
                batch = await asyncio.gather(
                    *(self._run_one(record, task, request.scope, model, completed) for task in ready),
                    return_exceptions=True,
                )
                for task, outcome in zip(ready, batch):
                    if isinstance(outcome, BaseException):
                        raise outcome
                    completed[task.task_id] = outcome
                    record.results[task.task_id] = outcome
                    pending.pop(task.task_id)
            record.state = WorkflowState.EVALUATING
            final_report = {
                "workflow_id": record.workflow_id,
                "state": "SANDBOX_MOCK_COMPLETE",
                "events": record.events,
                "results": record.results,
                "elapsed_seconds": round(time.time() - record.started_at, 3),
                "cost_usd": 0,
            }
            record.state = WorkflowState.COMPLETED
            self._record(record, "completed", result_count=len(completed))
            await self.reporter.report_to_manager(record.workflow_id, request.scope, final_report)
            return record.__dict__
        except asyncio.CancelledError as exc:
            record.state = WorkflowState.CANCELLED
            self._record(record, "cancelled", reason=str(exc))
            await self.reporter.report_to_manager(record.workflow_id, request.scope, {"state": record.state.value, "events": record.events})
            return record.__dict__
        except Exception as exc:
            record.state = WorkflowState.FAILED
            record.errors.append({"code": type(exc).__name__, "message": str(exc)[:300]})
            self._record(record, "failed", error=type(exc).__name__)
            await self.reporter.report_to_manager(record.workflow_id, request.scope, {"state": record.state.value, "errors": record.errors})
            raise


app = FastAPI(title="OQ VARENTO Workforce Engine", version="1.0.0")
engine = WorkforceEngine()


class KillSwitchRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=200)


async def require_trusted_principal(request: Request) -> dict[str, str]:
    principal = getattr(request.state, "principal", None)
    if not isinstance(principal, dict):
        raise HTTPException(status_code=401, detail="AUTHENTICATED_SERVER_PRINCIPAL_REQUIRED")
    issuer = principal.get("issuer")
    audience = principal.get("audience")
    expected_audience = "oq-owner-apps" if issuer == "oq-owner-auth" else "oq-user-apps"
    if issuer not in {"oq-owner-auth", "oq-user-auth"} or audience != expected_audience:
        raise HTTPException(status_code=401, detail="UNTRUSTED_SESSION_ISSUER_AUDIENCE")
    if not principal.get("tenant_id") or not principal.get("principal_id"):
        raise HTTPException(status_code=401, detail="INCOMPLETE_AUTHENTICATED_PRINCIPAL")
    return principal


@app.post("/internal/workforce/kill-switch")
async def enable_kill_switch(
    payload: KillSwitchRequest,
    principal: dict[str, str] = Depends(require_trusted_principal),
) -> dict[str, str]:
    owner_mfa = principal.get("issuer") == "oq-owner-auth" and principal.get("audience") == "oq-owner-apps" and principal.get("mfa_verified") == "true"
    employee_allowed = principal.get("employee_code") == "EMP-023" and principal.get("capability_security_kill_switch") == "true"
    if not (owner_mfa or employee_allowed):
        raise HTTPException(status_code=403, detail="KILL_SWITCH_REQUIRES_OWNER_MFA_OR_AUTHORIZED_EMP023")
    engine.activate_kill_switch()
    return {"status": "LOCKED", "reason": payload.reason}


@app.post("/internal/workforce/kill-switch/reset")
async def reset_kill_switch(
    principal: dict[str, str] = Depends(require_trusted_principal),
) -> dict[str, str]:
    owner_mfa = principal.get("issuer") == "oq-owner-auth" and principal.get("audience") == "oq-owner-admin" and principal.get("mfa_verified") == "true"
    if not owner_mfa or principal.get("signed_staging_approval_verified") != "true" or principal.get("environment") != "staging":
        raise HTTPException(status_code=403, detail="RESET_REQUIRES_OWNER_REAUTH_AND_SIGNED_STAGING_APPROVAL_IN_STAGING")
    engine.reset_kill_switch_for_staging()
    return {"status": "RESET_FOR_STAGING_ONLY"}


async def global_kill_switch_is_active() -> bool:
    if os.environ.get("GLOBAL_KILL_SWITCH", "false").lower() == "true":
        return True
    redis_url = os.environ.get("REDIS_URL")
    if not redis_url:
        return False
    redis = Redis.from_url(redis_url, decode_responses=True)
    try:
        value = await redis.get("oqv:global-kill-switch")
        return value in {"1", "true", "LOCKED", "active"}
    finally:
        await redis.aclose()


@app.post("/internal/workforce/run")
async def run_workforce(
    payload: WorkflowRequest,
    principal: dict[str, str] = Depends(require_trusted_principal),
) -> dict[str, Any]:
    if await global_kill_switch_is_active():
        engine.activate_kill_switch()
        raise HTTPException(status_code=423, detail="GLOBAL_KILL_SWITCH_ACTIVE")
    principal_scope = {
        "tenant_id": principal.get("tenant_id", ""),
        "project_id": principal.get("project_id", ""),
        "principal_id": principal.get("principal_id", ""),
        "surface": principal.get("surface", ""),
        "role": principal.get("role", ""),
    }
    try:
        return await engine.run(payload, principal_scope)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/health/ready")
async def health_ready() -> dict[str, object]:
    return {"ok": True, "service": "oq-varento-ai-engine", "feature_state": "SANDBOX_MOCK", "billing_kill_lock": True, "paid_fallback": False}

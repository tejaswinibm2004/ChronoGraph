"""FastAPI service exposing the temporal GraphRAG engine."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from chronograph.config import get_settings
from chronograph.graph import Neo4jStore
from chronograph.models import AskRequest, AskResponse
from chronograph.rag import TemporalRAGEngine


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    store = Neo4jStore(settings)
    store.verify_connectivity()
    store.ensure_constraints()
    app.state.store = store
    app.state.engine = TemporalRAGEngine(store, settings)
    try:
        yield
    finally:
        store.close()


app = FastAPI(
    title="ChronoGraph API",
    description="Temporal GraphRAG for enterprise forensics",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "chronograph"}


@app.post("/ask", response_model=AskResponse)
def ask(payload: AskRequest, request: Request) -> AskResponse:
    engine: TemporalRAGEngine = request.app.state.engine
    try:
        return engine.answer(payload)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/graph")
def graph(request: Request) -> dict[str, object]:
    store: Neo4jStore = request.app.state.store
    return {"stats": store.stats(), "entities": store.fetch_entity_names()}

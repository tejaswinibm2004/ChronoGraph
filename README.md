# ChronoGraph — Temporal GraphRAG for Enterprise Forensics

ChronoGraph answers the questions a vector database cannot: *why* something happened, *who* drove it, and *what changed over time*. It builds a time-stamped knowledge graph from Slack messages, GitHub PRs and Jira tickets, traverses the relevant subgraph chronologically, and returns a narrative where every claim is cited back to the original artefact.

> **Two modes, one UI**
> - **Demo mode (zero setup)** — a built-in deterministic graph engine over a synthetic 2023–2024 migration history. Runs with Node alone.
> - **Production mode** — FastAPI + Airflow + Llama 3 extraction + Neo4j + GPT-4o synthesis. Set `CHRONOGRAPH_API_URL` and the UI switches to the real pipeline.

---

## Quick start — demo (no API keys, no Docker)

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000> and ask:

> Why did we switch from AWS to GCP in 2023, and what were the main engineering concerns?

The chat returns a cited forensic report. The right-hand panel lets you inspect the **timeline**, the **temporal graph**, and the **evidence** behind every citation. Click any `[n]` marker to jump to its source.

```bash
npm run build      # production build (verified)
```

### Quick tips

- Press **/** anywhere to jump to the question box, **Enter** to send, **Shift+Enter** for a new line, or **Esc** to clear and leave the box.
- Click any inline `[n]` citation to highlight the exact Slack message, PR or ticket it came from.
- Use the **Graph** tab to filter by relationship type, and click a node to see its role and first/last appearance.
- Follow-up questions keep the previous answer's evidence in context, so "what about the security gate?" works naturally.
- Use **New investigation** in the sidebar to start a fresh conversation at any time.

---

## Quick start — production stack

```bash
cp backend/.env.example backend/.env
# fill in OPENAI_API_KEY; Neo4j/LLM defaults work with docker-compose

docker compose up -d --build

# seed the graph using the deterministic rule extractor (no LLM required)
docker compose exec api python -m chronograph.scripts.seed_mock_data --rules

# or pull a local Llama 3 first, then seed with LLM extraction
docker compose exec ollama ollama pull llama3.1
docker compose exec api python -m chronograph.scripts.seed_mock_data

curl -X POST http://localhost:8000/ask \
  -H 'Content-Type: application/json' \
  -d '{"question":"Why did we switch from AWS to GCP in 2023?"}'
```

To point the UI at the production engine:

```bash
cd frontend
CHRONOGRAPH_API_URL=http://localhost:8000 npm run dev
```

---

## Architecture

```
Slack API ─┐
GitHub PRs ├─ Airflow DAG ─ RawDocument ─ TripleExtractor (local Llama 3 via LlamaIndex)
Jira JQL  ─┘                                     │
                                                 ▼
                                   Neo4j temporal knowledge graph
                                   (node + edge timestamp, evidence provenance)
                                                 │
                          LangChain → Cypher subgraph query (time filtered)
                                                 │
                                   GPT-4o cited narrative
                                                 │
                          Next.js chat + timeline + graph + citations
```

### Repository map

| Path | Responsibility |
| --- | --- |
| `frontend/` | Next.js 15 + Tailwind chat UI, temporal graph engine, demo corpus, API routes |
| `frontend/src/lib/chronograph/graph-store.ts` | Builds nodes/edges from extracted triples, assigns timestamps and provenance |
| `frontend/src/lib/chronograph/retrieval.ts` | Temporal intent parsing, seed scoring, 2-hop traversal, evidence ranking |
| `frontend/src/lib/chronograph/narrative.ts` | Cited narrative assembly with inline `[n]` markers |
| `frontend/src/components/GraphView.tsx` | Dependency-free SVG temporal graph with hover/click inspection |
| `backend/chronograph/ingestion/` | Slack (Web API), GitHub (PyGithub), Jira (atlassian-python-api), mock connectors |
| `backend/chronograph/extraction/` | LlamaIndex + local Llama 3 extractor, prompt, auditable rule fallback |
| `backend/chronograph/graph/` | Parameterised Cypher templates + Neo4j store with `MERGE` upserts |
| `backend/chronograph/rag/` | LangChain GPT-4o synthesis, deterministic fallback, query intent parser |
| `backend/chronograph/api/main.py` | FastAPI `/ask`, `/graph`, `/health` |
| `backend/airflow/dags/` | Daily ingestion/extraction DAG + weekly graph audit DAG |
| `backend/tests/` | Pytest checks for Cypher validation, extraction provenance, corpus ordering |

### Week-by-week build plan coverage

| Week | Delivered |
| --- | --- |
| 1 · Ingestion & extraction | Three connectors, `RawDocument` model, LLM triple prompts + rule fallback, demo chat scaffold |
| 2 · Graph construction | Neo4j constraints and `MERGE` upserts with strict `timestamp` on every node/edge, graph view |
| Mid-review · Graph audit | `chronograph_graph_audit` DAG checks timestamp/provenance completeness |
| 3 · Temporal routing | LangChain intent parser → time-filtered Cypher traversal, citation cards with source links |
| 4 · Graph summarization | Community/summarisation sections in the narrative; conversation-history aware follow-ups |
| Final review | Runnable cited forensic report; architecture solves timeline + relationship limits of vector RAG |

---

## Data model

Every relationship is a first-class, time-stamped fact with provenance:

```
(:Person {name})-[:ADVOCATED_FOR {
    timestamp, context, evidence_ids, weight, confidence
}]->(:Technology {name})-[:EVIDENCED_BY]->(:Evidence {
    id, source, timestamp, author, title, text, url
})
```

Canonical relations: `ADVOCATED_FOR`, `ARGUED_AGAINST`, `RAISED_CONCERN`, `SUPPORTED`, `COMMITTED_CODE`, `CREATED_TICKET`, `DECIDED`, `MIGRATED_TO`, `MENTIONED`, `BLOCKED_BY`.

---

## API

`POST /api/ask` (Next.js route, demo or proxied production):

```json
{
  "question": "Who drove the GCP migration and who pushed back?",
  "history": [{ "role": "assistant", "content": "...", "evidenceIds": ["slack-..."] }]
}
```

Response contains `answer` (summary, chronological sections, concerns, outcome), `citations`, `subgraph` (nodes, edges, evidence, time range) and `meta` (mode, latency, engine, follow-up flag).

Other endpoints: `GET /api/graph` (index stats), `GET /api/health` (status and active mode), and, on FastAPI, `GET /health`, `GET /graph`, `POST /ask`.

---

## Tests and local checks

```bash
# Frontend
cd frontend && npm run typecheck && npm run build

# Backend (needs Python 3.10+)
cd backend
python -m venv .venv && .venv/Scripts/activate  # Windows
pip install -r requirements.txt
pytest -q
```

---

## Roadmap

- Point the UI at a live Neo4j + GPT-4o deployment with `CHRONOGRAPH_API_URL`.
- Add community summarisation so a whole month of debate becomes one paragraph.
- Extend ingestion to Slack thread replies and inline PR review comments.
- Allow exporting a forensic answer and its citation trail as Markdown.

## Notes

- The demo corpus is synthetic and mirrors the numbers in the narrative (34% AWS cost growth, 42 TB backfill, $48k egress, 19% post-cutover saving).
- Production extraction uses an OpenAI-compatible local endpoint, so Ollama, LM Studio and vLLM all work without changing code.
- If GPT-4o is unavailable, the engine automatically falls back to the deterministic summarizer, preserving citations.
- The Airflow DAGs import `chronograph` from `PYTHONPATH`; mount the backend directory at `/opt/chronograph/backend` in your Airflow environment.

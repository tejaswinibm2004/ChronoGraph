import { NextResponse } from "next/server";
import { getGraph } from "@/lib/chronograph/graph-store";
import { composeNarrative } from "@/lib/chronograph/narrative";
import { mapBackendResponse } from "@/lib/chronograph/production-adapter";
import { parseTimeRange, retrieveSubgraph } from "@/lib/chronograph/retrieval";
import type { AskResponse } from "@/lib/chronograph/types";

interface AskBody {
  question?: string;
  history?: Array<{
    role: "user" | "assistant";
    content?: string;
    evidenceIds?: string[];
  }>;
}

export async function POST(request: Request) {
  const started = Date.now();
  const body = (await request.json()) as AskBody;
  const question = (body.question ?? "").trim();

  if (!question) {
    return NextResponse.json({ error: "A question is required." }, { status: 400 });
  }

  const backendUrl = process.env.CHRONOGRAPH_API_URL;
  if (backendUrl) {
    try {
      const backend = await fetch(`${backendUrl.replace(/\/$/, "")}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
      if (!backend.ok) {
        return NextResponse.json(
          { error: `Production engine returned ${backend.status}` },
          { status: 502 },
        );
      }
      return NextResponse.json(mapBackendResponse(await backend.json()));
    } catch (error) {
      return NextResponse.json(
        { error: `Production engine unreachable: ${(error as Error).message}` },
        { status: 502 },
      );
    }
  }

  const graph = getGraph();
  const history = body.history ?? [];
  const previous = [...history].reverse().find((m) => m.role === "assistant");

  const range = parseTimeRange(question, graph);
  const result = retrieveSubgraph(question, graph, {
    range,
    priorEvidenceIds: previous?.evidenceIds ?? [],
  });
  const answer = composeNarrative(question, result, { graph });

  const response: AskResponse = {
    answer,
    citations: result.evidence,
    subgraph: result,
    meta: {
      mode: "demo",
      question,
      followUp: Boolean(previous),
      latencyMs: Date.now() - started,
      engine: "ChronoGraph temporal engine · deterministic demo adapter",
      generatedAt: new Date().toISOString(),
    },
  };

  return NextResponse.json(response);
}

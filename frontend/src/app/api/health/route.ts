import { NextResponse } from "next/server";
import { getGraph } from "@/lib/chronograph/graph-store";

export async function GET() {
  const graph = getGraph();
  return NextResponse.json({
    status: "ok",
    service: "chronograph",
    mode: process.env.CHRONOGRAPH_API_URL ? "production" : "demo",
    indexedSources: graph.sources.length,
  });
}

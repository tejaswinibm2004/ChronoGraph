import { NextResponse } from "next/server";
import { getGraph, graphStats } from "@/lib/chronograph/graph-store";

export async function GET() {
  const graph = getGraph();
  return NextResponse.json({
    stats: graphStats(graph),
    nodes: graph.nodes,
    edges: graph.edges,
    sources: graph.sources.map(({ id, type, timestamp, author, title }) => ({
      id,
      type,
      timestamp,
      author,
      title,
    })),
  });
}

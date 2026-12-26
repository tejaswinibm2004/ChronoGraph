"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { ChatPanel } from "@/components/ChatPanel";
import { Header } from "@/components/Header";
import { InsightPanel } from "@/components/InsightPanel";
import { Sidebar, type GraphStatsView } from "@/components/Sidebar";
import type { ChatMessage } from "@/lib/chronograph/chat";
import type { AskResponse, SubgraphResult } from "@/lib/chronograph/types";

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [stats, setStats] = useState<GraphStatsView | null>(null);
  const [subgraph, setSubgraph] = useState<SubgraphResult | null>(null);
  const [activeCitation, setActiveCitation] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/graph")
      .then((r) => r.json())
      .then((d) => setStats(d.stats))
      .catch(() => undefined);
  }, []);

  const ask = useCallback(
    async (question: string) => {
      if (!question.trim() || loading) return;
      setLastQuestion(question);
      setError(null);
      setLoading(true);
      setActiveCitation(null);
      setSelectedNode(null);
      setInsightsOpen(false);

      const userMessage: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: question,
        createdAt: new Date().toISOString(),
      };
      const history = messages.map((m) => ({
        role: m.role,
        content: m.text,
        evidenceIds: m.response?.answer.citations ?? [],
      }));
      setMessages((prev) => [...prev, userMessage]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, history }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error((await res.json()).error ?? "Request failed");
        const data = (await res.json()) as AskResponse;

        const assistantMessage: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          response: data,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
        setSubgraph(data.subgraph);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError((err as Error).message || "Something went wrong.");
        }
      } finally {
        setLoading(false);
        abortRef.current = null;
      }
    },
    [loading, messages],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setLoading(false);
  }, []);

  const newInvestigation = useCallback(() => {
    stop();
    setMessages([]);
    setSubgraph(null);
    setActiveCitation(null);
    setSelectedNode(null);
    setError(null);
    setSidebarOpen(false);
  }, [stop]);

  const handleCitation = useCallback((id: string) => {
    setActiveCitation(id);
    setSidebarOpen(false);
    setInsightsOpen(true);
    window.setTimeout(() => {
      document
        .getElementById(`citation-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
  }, []);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden">
      <Header
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onToggleInsights={() => setInsightsOpen((v) => !v)}
        nodeCount={stats?.nodes ?? 0}
        edgeCount={stats?.edges ?? 0}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between border-b border-rose-500/30 bg-rose-500/10 px-6 py-2 text-[12px] text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={14} /> {error}
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setError(null);
                if (lastQuestion) {
                  setMessages((prev) => prev.slice(0, -1));
                  void ask(lastQuestion);
                }
              }}
              className="rounded border border-rose-400/40 px-2 py-1 text-[11px] font-medium hover:bg-rose-500/20"
            >
              Try again
            </button>
            <button onClick={() => setError(null)} aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <Sidebar
          stats={stats}
          onSample={ask}
          onNew={newInvestigation}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          <ChatPanel
            messages={messages}
            loading={loading}
            activeCitation={activeCitation}
            onCitation={handleCitation}
            onSubmit={ask}
            onSample={ask}
            onStop={stop}
          />
        </main>

        <InsightPanel
          subgraph={subgraph}
          activeSource={activeCitation}
          selectedNode={selectedNode}
          onSelectSource={setActiveCitation}
          onSelectNode={setSelectedNode}
          open={insightsOpen}
          onClose={() => setInsightsOpen(false)}
        />
      </div>
    </div>
  );
}

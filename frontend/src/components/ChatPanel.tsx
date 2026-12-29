"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Sparkles, Square } from "lucide-react";
import { MessageBubble } from "./MessageBubble";
import { SAMPLE_QUESTIONS } from "@/lib/chronograph/mock-data";
import type { ChatMessage } from "@/lib/chronograph/chat";

interface ChatPanelProps {
  messages: ChatMessage[];
  loading: boolean;
  activeCitation: string | null;
  onCitation: (id: string) => void;
  onSubmit: (question: string) => void;
  onSample: (question: string) => void;
  onStop: () => void;
}

export function ChatPanel({
  messages,
  loading,
  activeCitation,
  onCitation,
  onSubmit,
  onSample,
  onStop,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const submit = () => {
    const value = input.trim();
    if (!value || loading) return;
    setInput("");
    onSubmit(value);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        {messages.length === 0 ? (
          <WelcomeScreen onSample={onSample} />
        ) : (
          <div className="mx-auto max-w-4xl space-y-8">
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                role={m.role}
                text={m.text}
                response={m.response}
                activeCitation={activeCitation}
                onCitation={onCitation}
              />
            ))}
            {loading && <LoadingState />}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-800/80 bg-[#0a1020]/70 px-4 py-4 backdrop-blur-md sm:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-end gap-2 rounded-xl border border-slate-700/70 bg-slate-900/70 p-2 shadow-xl shadow-black/20 focus-within:border-sky-500/50">
            <textarea
              ref={inputRef}
              id="question-input"
              aria-label="Ask a question about the project history"
              aria-describedby="question-hint"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                } else if (e.key === "Escape") {
                  setInput("");
                  e.currentTarget.blur();
                }
              }}
              rows={1}
              placeholder="Ask a question about your organization's history…"
              className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-[13px] leading-6 text-slate-100 outline-none placeholder:text-slate-600"
            />
            {loading ? (
              <button onClick={onStop} className="btn-ghost !px-2.5 !py-2" aria-label="Stop">
                <Square size={14} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={submit}
                disabled={!input.trim()}
                className="btn-primary !h-9 !w-9 !rounded-lg !p-0"
                aria-label="Send question"
              >
                <ArrowUp size={17} />
              </button>
            )}
          </div>
          <p id="question-hint" className="mt-2 text-center text-[10px] text-slate-600">
            ChronoGraph traverses a temporal knowledge graph — every answer is
            grounded in Slack, Git and Jira evidence. Enter to send · Shift+Enter for newline.
          </p>
        </div>
      </div>
    </div>
  );
}

function WelcomeScreen({ onSample }: { onSample: (q: string) => void }) {
  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col justify-center py-8">
      <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/5 px-3 py-1.5 text-[11px] text-sky-300">
        <Sparkles size={12} /> Institutional memory, reconstructed
      </div>
      <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        Ask why things happened,
        <br />
        <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-violet-400 bg-clip-text text-transparent">
          not just what happened.
        </span>
      </h2>
      <p className="mt-4 max-w-2xl text-[13px] leading-7 text-slate-400">
        Standard RAG retrieves disconnected paragraphs. ChronoGraph walks a
        time-stamped knowledge graph of your engineering history, reconstructs
        the debate in order, and cites every claim back to the original message,
        commit or ticket.
      </p>

      <div className="mt-8 grid gap-2 sm:grid-cols-2">
        {SAMPLE_QUESTIONS.slice(0, 4).map((q, i) => (
          <button
            key={q}
            onClick={() => onSample(q)}
            aria-label={`Ask: ${q}`}
            title={`Ask: ${q}`}
            className="group flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-left transition hover:border-sky-500/40 hover:bg-sky-500/[0.06]"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-slate-800 font-mono text-[10px] text-slate-400 group-hover:bg-sky-500/20 group-hover:text-sky-300">
              0{i + 1}
            </span>
            <span className="text-[12px] leading-relaxed text-slate-300 group-hover:text-white">
              {q}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2 text-[10px] text-slate-500">
        {["Slack history", "GitHub PRs", "Jira tickets", "Temporal Cypher", "Cited narrative"].map(
          (tag) => (
            <span key={tag} className="chip">
              {tag}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

function LoadingState() {
  const [step, setStep] = useState(0);
  const steps = [
    "Parsing temporal intent…",
    "Traversing Neo4j subgraph…",
    "Sorting evidence chronologically…",
    "Generating cited narrative…",
  ];
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 380);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <div className="flex gap-3">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 text-white">
        <Sparkles size={15} className="animate-pulse" />
      </div>
      <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-3"
    >
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          ))}
        </span>
        <span className="text-[12px] text-slate-400">{steps[step]}</span>
      </div>
    </div>
  );
}

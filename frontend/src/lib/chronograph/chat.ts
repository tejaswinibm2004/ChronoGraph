import type { AskResponse } from "./types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text?: string;
  response?: AskResponse;
  createdAt: string;
}

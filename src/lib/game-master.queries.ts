import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable-client";
import type { AiRecommendation } from "./types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

function textOf(parts: unknown): string {
  if (!Array.isArray(parts)) return "";
  return parts
    .map((p: unknown) => {
      const value = (p as Record<string, unknown> | null)?.["text"];
      return typeof value === "string" ? value : "";
    })
    .join("\n");
}

export const chatQuery = queryOptions({
  queryKey: ["game-master", "chat"],
  queryFn: async (): Promise<ChatMessage[]> => {
    // Row-level rules already limit this to the player; the filter is a second barrier.
    const { data: auth } = await lovable.auth.getSession();
    if (!auth) return [];
    const { data, error } = await supabase
      .from("chat_messages")
      .select("id, role, parts, created_at")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []).reverse().map((m) => ({
      id: m.id,
      role: m.role === "assistant" ? "assistant" : "user",
      text: textOf(m.parts),
    }));
  },
});

export const reportsQuery = queryOptions({
  queryKey: ["game-master", "reports"],
  queryFn: async (): Promise<AiRecommendation[]> => {
    const { data, error } = await supabase
      .from("ai_recommendations")
      .select("*")
      .eq("rec_type", "report")
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) throw error;
    return (data ?? []) as unknown as AiRecommendation[];
  },
});

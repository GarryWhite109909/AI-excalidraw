export type MindmapOptions = {
  depth?: number;
  density?: number;
  style?: string;
};

export type MindmapResponse = { generatedResponse: string };

export async function generateMindmap(
  prompt: string,
  options: MindmapOptions = {},
  signal?: AbortSignal,
): Promise<MindmapResponse> {
  const AI_BASE = (import.meta as any).env?.VITE_APP_AI_BACKEND || "http://localhost:3015";
  const res = await fetch(`${AI_BASE}/v1/ai/mindmap/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, options }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Request failed");
  }
  return res.json();
}

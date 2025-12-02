import type { Request } from "express";

export type OpenRouterOptions = {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  referer?: string;
  title?: string;
};

export const callOpenRouter = async (
  prompt: string,
  opts: OpenRouterOptions,
): Promise<string> => {
  const url = `${opts.baseUrl || "https://openrouter.ai/api/v1"}/chat/completions`;

  const body = {
    model: opts.model || "openrouter/auto",
    messages: [
      {
        role: "system",
        content:
          "你是一个只输出 Mermaid mindmap 图的助手。仅返回 Mermaid mindmap 语法，不要任何其他文本、解释、Markdown围栏或注释。根节点用用户主题，层级用缩进，不要超出 200 行。",
      },
      { role: "user", content: prompt },
    ],
  };

  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.apiKey}`,
    "Content-Type": "application/json",
  };
  if (opts.referer) headers["HTTP-Referer"] = opts.referer;
  if (opts.title) headers["X-Title"] = opts.title;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `OpenRouter error ${res.status}`);
  }

  const json: any = await res.json();
  const content: string | undefined = json?.choices?.[0]?.message?.content ?? json?.data?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("Invalid OpenRouter response");
  }

  const mermaid = extractMermaid(content);
  if (!mermaid.trim().startsWith("mindmap")) {
    throw new Error("Model did not return a Mermaid mindmap");
  }
  return mermaid.trim();
};

export const extractMermaid = (raw: string): string => {
  const fenceMermaid = /```\s*mermaid\s*([\s\S]*?)```/i;
  const fence = /```\s*([\s\S]*?)```/i;
  const mmIndex = raw.indexOf("mindmap");
  const matchMermaid = raw.match(fenceMermaid);
  if (matchMermaid) return matchMermaid[1];
  const matchFence = raw.match(fence);
  if (matchFence) {
    if (matchFence[1].includes("mindmap")) return matchFence[1];
  }
  if (mmIndex >= 0) return raw.slice(mmIndex);
  return raw;
};

export const chatCompletions = async (
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  opts: OpenRouterOptions,
): Promise<string> => {
  const url = `${opts.baseUrl || "https://openrouter.ai/api/v1"}/chat/completions`;
  const body = {
    model: opts.model || "openrouter/auto",
    messages,
  };
  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.apiKey}`,
    "Content-Type": "application/json",
  };
  if (opts.referer) headers["HTTP-Referer"] = opts.referer;
  if (opts.title) headers["X-Title"] = opts.title;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `OpenRouter error ${res.status}`);
  }
  const json: any = await res.json();
  const content: string | undefined = json?.choices?.[0]?.message?.content ?? json?.data?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("Invalid OpenRouter response");
  }
  return content.trim();
};

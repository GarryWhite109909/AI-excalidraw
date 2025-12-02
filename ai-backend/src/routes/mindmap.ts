import type { Request, Response } from "express";
import { callOpenRouter } from "../openrouter";

const MIN_PROMPT_LENGTH = 3;
const MAX_PROMPT_LENGTH = 1000;

export const mindmapHandler = async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body || {};
    if (typeof prompt !== "string") {
      res.status(400).json({ message: "Invalid request body" });
      return;
    }
    const trimmed = prompt.trim();
    if (trimmed.length < MIN_PROMPT_LENGTH) {
      res.status(400).json({ message: `Prompt too short (min ${MIN_PROMPT_LENGTH})` });
      return;
    }
    if (trimmed.length > MAX_PROMPT_LENGTH) {
      res.status(400).json({ message: `Prompt too long (max ${MAX_PROMPT_LENGTH})` });
      return;
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      res.status(500).json({ message: "OPENROUTER_API_KEY not set" });
      return;
    }

    const mermaid = await callOpenRouter(trimmed, {
      apiKey,
      model: process.env.OPENROUTER_MODEL,
      baseUrl: process.env.OPENROUTER_BASE_URL,
      referer: process.env.OPENROUTER_REFERRER || `http://localhost:${process.env.PORT || 3015}`,
      title: process.env.OPENROUTER_TITLE || "Excalidraw AI Mindmap",
    });

    res.status(200).json({ generatedResponse: mermaid });
  } catch (err: any) {
    const message = typeof err?.message === "string" ? err.message : "Generation failed";
    const status = /rate.*limit/i.test(message) ? 429 : 500;
    res.status(status).json({ message });
  }
};

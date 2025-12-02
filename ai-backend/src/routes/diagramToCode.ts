import type { Request, Response } from "express";
import { chatCompletions } from "../openrouter";

export const diagramToCodeHandler = async (req: Request, res: Response) => {
  try {
    const { texts, image, theme } = req.body || {};

    if (!Array.isArray(texts) || !texts.every((t) => typeof t === "string")) {
      res.status(400).json({ message: "Invalid request body (texts)" });
      return;
    }

    const joinedText = texts.map((t) => t.trim()).filter(Boolean).join("\n");
    if (joinedText.length < 3) {
      res.status(400).json({ message: "Prompt too short" });
      return;
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      res.status(500).json({ message: "OPENROUTER_API_KEY not set" });
      return;
    }

    const systemPrompt =
      "你是一个前端代码生成助手。只返回完整的 HTML 片段，不要任何解释或 Markdown。生成一个响应式页面，使用语义化 HTML 和简洁 CSS，适配浅/深色主题，并尽可能反映用户提供的图表文本。";

    const userPrompt = `主题: ${theme || "light"}\n如果提供了图像数据URL可忽略，仅根据以下文本生成页面:\n${joinedText}\n要求: 仅返回 <html>... 内容，包含 <style> 与 <body>。`;

    const html = await chatCompletions(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: `${userPrompt}${typeof image === "string" ? `\n(附加图像: ${image.slice(0, 128)}...)` : ""}` },
      ],
      {
        apiKey,
        model: process.env.OPENROUTER_MODEL,
        baseUrl: process.env.OPENROUTER_BASE_URL,
        referer: process.env.OPENROUTER_REFERRER || `http://localhost:${process.env.PORT || 3015}`,
        title: process.env.OPENROUTER_TITLE || "Excalidraw AI DiagramToCode",
      },
    );

    res.status(200).json({ html });
  } catch (err: any) {
    const message = typeof err?.message === "string" ? err.message : "Generation failed";
    const status = /rate.*limit/i.test(message) ? 429 : 500;
    res.status(status).json({ message });
  }
};


import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { mindmapHandler } from "./routes/mindmap";
import { textToDiagramHandler } from "./routes/textToDiagram";
import { diagramToCodeHandler } from "./routes/diagramToCode";

dotenv.config();

const app = express();

app.use(cors({
  origin: process.env.CORS_ORIGIN || "http://localhost:3000",
}));
app.use(express.json({ limit: "1mb" }));

app.post("/v1/ai/mindmap/generate", mindmapHandler);
app.post("/v1/ai/text-to-diagram/generate", textToDiagramHandler);
app.post("/v1/ai/diagram-to-code/generate", diagramToCodeHandler);

const port = Number(process.env.PORT || 3015);
app.listen(port, () => {
  process.stdout.write(`AI backend listening on http://localhost:${port}\n`);
});

import { useState, useRef, useEffect } from "react";
import { useI18n } from "../i18n";
import { Dialog } from "./Dialog";
import { useApp, useExcalidrawSetAppState } from "./App";
import { ArrowRightIcon } from "./icons";
import { InlineIcon } from "./InlineIcon";
import { generateMindmap } from "../services/api/mindmap";
import { TTDDialogOutput } from "./TTDDialog/TTDDialogOutput";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { BinaryFiles } from "../types";
import type { MermaidToExcalidrawLibProps } from "./TTDDialog/common";
import { convertMermaidToExcalidraw, insertToEditor } from "./TTDDialog/common";

export const AIMindmapDialog = () => {
  const app = useApp();
  const appState = app.state;
  if (appState.openDialog?.name !== "aiMindmap") {
    return null;
  }
  return <AIMindmapDialogBase />;
};

const AIMindmapDialogBase = () => {
  const app = useApp();
  const setAppState = useExcalidrawSetAppState();
  const { t } = useI18n();

  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string>("");
  const previewRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef<{ elements: readonly NonDeletedExcalidrawElement[]; files: BinaryFiles | null }>({ elements: [], files: null });
  const [layout, setLayout] = useState<"tree" | "flow">("tree");
  const [mermaidLib, setMermaidLib] = useState<MermaidToExcalidrawLibProps>({ loaded: false, api: import("@excalidraw/mermaid-to-excalidraw") });

  useEffect(() => {
    const fn = async () => {
      await mermaidLib.api;
      setMermaidLib((prev) => ({ ...prev, loaded: true }));
    };
    fn();
  }, [mermaidLib.api]);

  useEffect(() => {
    const rerender = async () => {
      if (!result || !mermaidLib.loaded) {
        return;
      }
      const flowDef = toFlowchart(result, layout === "tree" ? "LR" : "TD");
      await convertMermaidToExcalidraw({
        canvasRef: previewRef,
        data: dataRef,
        mermaidToExcalidrawLib: mermaidLib,
        setError: (err) => setError(err ? err.message : null),
        mermaidDefinition: flowDef,
      });
    };
    rerender();
  }, [layout, result, mermaidLib.loaded]);

  const toFlowchart = (mindmapDef: string, dir: "LR" | "TD") => {
    const lines = mindmapDef
      .split(/\r?\n/)
      .map((l) => l.replace(/\t/g, "  "));
    // find starting line "mindmap"
    const startIdx = lines.findIndex((l) => /^\s*mindmap\s*$/.test(l));
    const body = startIdx >= 0 ? lines.slice(startIdx + 1) : lines;
    const nodes: { id: string; label: string; depth: number }[] = [];
    const edges: { from: string; to: string }[] = [];
    const stack: { id: string; depth: number }[] = [];
    let idCounter = 0;
    const getId = () => `n${idCounter++}`;
    const parseLabel = (s: string) => {
      const trimmed = s.trim();
      // pattern: id followed by shape wrapper, e.g., root((文本))
      const mIdShape = trimmed.match(/^[A-Za-z0-9_-]+\s*(\(\(|\[|\{)(.*?)(\)\)|\]|\})$/);
      if (mIdShape) {
        return (mIdShape[2] || "").trim();
      }
      // whole string wrapped in shape like ((文本)) 或 [文本]
      const mWrap = trimmed.match(/^([\(\[]+)(.*?)([\)\]]+)$/);
      if (mWrap) {
        return (mWrap[2] || "").trim();
      }
      return trimmed;
    };
    for (const raw of body) {
      if (!raw.trim()) {
        continue;
      }
      const match = raw.match(/^(\s*)(.*)$/);
      if (!match) {
        continue;
      }
      const indent = match[1] || "";
      const depth = Math.floor(indent.replace(/\s/g, " ").length / 2);
      let label = parseLabel(match[2]);
      const id = getId();
      nodes.push({ id, label, depth });
      // connect to parent
      const parent = [...stack].reverse().find((s) => s.depth < depth);
      if (parent) {
        edges.push({ from: parent.id, to: id });
      }
      // maintain stack
      // remove deeper or equal depths
      while (stack.length && stack[stack.length - 1].depth >= depth) {
        stack.pop();
      }
      stack.push({ id, depth });
    }
    const direction = dir;
    const header = `flowchart ${direction}`;
    const nodeLines = nodes.map((n) => {
      const esc = n.label
        .replace(/\\/g, "")
        .replace(/\"/g, "'")
        .replace(/\[/g, "【")
        .replace(/\]/g, "】");
      return `${n.id}["${esc}"]`;
    });
    const edgeLines = edges.map((e) => `${e.from} --> ${e.to}`);
    return `${header}\n${[...nodeLines, ...edgeLines].join("\n")}`;
  };

  const onGenerate = async () => {
    if (loading) {
      return;
    }
    setError(null);
    setLoading(true);
    setResult("");
    try {
      const controller = new AbortController();
      const data = await generateMindmap(text, {}, controller.signal);
      setResult(data.generatedResponse);
      const flowDef = toFlowchart(
        data.generatedResponse,
        layout === "tree" ? "LR" : "TD",
      );
      await convertMermaidToExcalidraw({
        canvasRef: previewRef,
        data: dataRef,
        mermaidToExcalidrawLib: mermaidLib,
        setError: (err) => setError(err ? err.message : null),
        mermaidDefinition: flowDef,
      });
      setLoading(false);
    } catch (e: any) {
      setError(e?.message || t("labels.aiMindmap.error"));
      setLoading(false);
    }
  };

  return (
    <Dialog
      className="ai-mindmap-dialog"
      onCloseRequest={() => {
        setAppState({ openDialog: null });
      }}
      size={900}
      title={t("labels.aiMindmap.title")}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 12 }}>{t("labels.prompt")}</div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("labels.aiMindmap.promptPlaceholder")}
            style={{ minHeight: 180 }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={onGenerate}
              disabled={loading}
              className="sc-dialog-primary"
              aria-label={t("labels.aiMindmap.generate")}
            >
              {t("labels.aiMindmap.generate")} <InlineIcon icon={ArrowRightIcon} />
            </button>
            <button
              type="button"
              onClick={() => setAppState({ openDialog: null })}
              aria-label={t("labels.aiMindmap.cancel")}
            >
              {t("labels.aiMindmap.cancel")}
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 12 }}>布局</span>
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as any)}
              aria-label="layout"
            >
              <option value="tree">树状图（LR）</option>
              <option value="flow">流程图（TD）</option>
            </select>
            <button
              type="button"
              onClick={() => insertToEditor({ app, data: dataRef })}
              disabled={!mermaidLib.loaded}
              aria-label="插入画布"
              className="sc-dialog-primary"
            >
              插入画布 <InlineIcon icon={ArrowRightIcon} />
            </button>
          </div>
          {error && (
            <div style={{ color: "var(--color-danger-text)", background: "var(--color-danger-background)", padding: "8px 12px", borderRadius: 8 }}>
              {error}
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 12 }}>{t("labels.aiMindmap.preview")}</div>
          <TTDDialogOutput canvasRef={previewRef} loaded={mermaidLib.loaded} error={error ? new Error(error) : null} />
          <div style={{ fontSize: 11, color: "var(--color-muted)", whiteSpace: "pre-wrap" }}>{result}</div>
        </div>
      </div>
    </Dialog>
  );
};

export default AIMindmapDialog;

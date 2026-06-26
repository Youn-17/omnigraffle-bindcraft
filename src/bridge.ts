import { spawn } from "node:child_process";

function runOsascript(
  code: string,
  language: "JavaScript" | "AppleScript" = "JavaScript"
): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn("osascript", ["-l", language]);
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (exitCode) => {
      if (exitCode === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `osascript exited with code ${exitCode}`));
    });
    proc.on("error", (err) => reject(err));
    proc.stdin.write(code);
    proc.stdin.end();
  });
}

export async function evalOmniJS(code: string): Promise<string> {
  const escaped = JSON.stringify(code);
  const jxa = `var app = Application("OmniGraffle"); app.evaluateJavascript(${escaped});`;
  return runOsascript(jxa, "JavaScript");
}

export async function execJXA(code: string): Promise<string> {
  return runOsascript(code, "JavaScript");
}

export async function execAppleScript(code: string): Promise<string> {
  return runOsascript(code, "AppleScript");
}

export async function ensureRunning(): Promise<void> {
  try {
    await execJXA('Application("OmniGraffle").name()');
  } catch {
    throw new Error(
      "OmniGraffle is not running. Please open OmniGraffle first."
    );
  }
}

export async function ensureDocument(): Promise<void> {
  const count = await execJXA(
    'Application("OmniGraffle").documents.length'
  );
  if (count === "0") {
    throw new Error(
      "No document is open in OmniGraffle. Please open or create a document first."
    );
  }
}

export function canvasGetter(canvasIndex?: number): string {
  if (canvasIndex !== undefined) {
    return `var cnvs = document.portfolio.canvases[${canvasIndex}];`;
  }
  return [
    "var cnvs = (function(){",
    "  try { var c = document.windows[0].selection.canvas; if (c) return c; } catch(e){}",
    "  return document.portfolio.canvases[0];",
    "})();",
  ].join("\n");
}

export function omniColor(color?: { r: number; g: number; b: number; a?: number }): string {
  if (!color) return "";
  const a = color.a ?? 1;
  return `Color.RGB(${color.r}, ${color.g}, ${color.b}, ${a})`;
}

export async function readFileBase64(filePath: string): Promise<string> {
  const { readFile } = await import("node:fs/promises");
  const buf = await readFile(filePath);
  return buf.toString("base64");
}

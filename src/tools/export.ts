import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, ensureDocument, execJXA } from "../bridge.js";

export function registerExportTools(server: McpServer) {
  server.tool(
    "export_canvas",
    "Export the current canvas to an image file (PNG, PDF, or SVG)",
    {
      format: z.enum(["png", "pdf", "svg"]).describe("Export format"),
      output_path: z
        .string()
        .describe("Absolute path for the output file, e.g. /Users/you/Desktop/diagram.png"),
      scope: z
        .enum(["current canvas", "all canvases"])
        .optional()
        .describe('Export scope (default: "current canvas")'),
    },
    async ({ format, output_path, scope }) => {
      await ensureRunning();
      await ensureDocument();

      const formatMap: Record<string, string> = {
        png: "PNG",
        pdf: "PDF",
        svg: "SVG",
      };
      const asFormat = formatMap[format];
      const exportScope = scope ?? "current canvas";

      const jxa = `
        var app = Application("OmniGraffle");
        var doc = app.documents[0];
        app.export(doc, {
          as: ${JSON.stringify(asFormat)},
          scope: ${JSON.stringify(exportScope)},
          to: Path(${JSON.stringify(output_path)})
        });
        JSON.stringify({ exported: true, path: ${JSON.stringify(output_path)}, format: ${JSON.stringify(format)} });
      `;
      const result = await execJXA(jxa);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );
}

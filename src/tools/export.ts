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
        .enum([
          "all graphics",
          "current canvas",
          "entire document",
          "selected graphics",
        ])
        .optional()
        .describe(
          'Export scope (default: "all graphics", which auto-fits to drawn content). ' +
            '"current canvas" exports the canvas DECLARED size, which create_document ' +
            "never sets, yielding a 1x1 image - call set_canvas_size first if you need it."
        ),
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
      // "all graphics" auto-fits to drawn content and always renders.
      //
      // The previous default, "current canvas", exports the canvas's declared
      // size; create_document never sets one, so it produced a 1x1 image. The
      // only alternative offered, "all canvases", is not a member of
      // OmniGraffle's OGeA enumeration at all (valid: all graphics /
      // current canvas / entire document / selected graphics), and JXA accepts
      // invalid enum strings silently, so it no-opped without error.
      const exportScope = scope ?? "all graphics";

      const jxa = `
        var app = Application("OmniGraffle");
        var doc = app.documents[0];
        app.export(doc, {
          as: ${JSON.stringify(asFormat)},
          scope: ${JSON.stringify(exportScope)},
          to: Path(${JSON.stringify(output_path)})
        });
        var fm = $.NSFileManager.defaultManager;
        var outPath = ${JSON.stringify(output_path)};
        var exists = fm.fileExistsAtPath(outPath);
        var size = 0;
        if (exists) {
          var attrs = fm.attributesOfItemAtPathError(outPath, $());
          size = Number(ObjC.unwrap(attrs.fileSize)) || 0;
        }
        JSON.stringify({
          exported: exists && size > 0,
          path: outPath,
          format: ${JSON.stringify(format)},
          scope: ${JSON.stringify(exportScope)},
          bytes: size
        });
      `;
      const result = await execJXA(jxa);
      const parsed = JSON.parse(result);

      // Verify rather than assert. OmniGraffle's export swallows bad scope
      // values, so the old hardcoded `exported: true` reported success for
      // exports that wrote nothing at all.
      if (!parsed.exported) {
        throw new Error(
          `Export wrote no file to ${output_path}. OmniGraffle accepts invalid ` +
            `scope values silently, so this usually means the scope was rejected.`
        );
      }
      if (parsed.bytes < 1024) {
        parsed.warning =
          "Output is suspiciously small and is probably blank. If scope was " +
          '"current canvas", the document likely has no declared canvas size - ' +
          'retry with scope "all graphics".';
      }
      return {
        content: [{ type: "text" as const, text: JSON.stringify(parsed) }],
      };
    }
  );
}

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, ensureDocument, evalOmniJS, execJXA, execAppleScript, canvasGetter } from "../bridge.js";

export function registerDocumentTools(server: McpServer) {
  server.tool(
    "get_document_info",
    "Get information about the current OmniGraffle document: name, canvases, current canvas, and graphics count",
    {},
    async () => {
      await ensureRunning();
      await ensureDocument();

      const jxa = `
        var app = Application("OmniGraffle");
        var doc = app.documents[0];
        var canvases = [];
        for (var i = 0; i < doc.canvases.length; i++) {
          var c = doc.canvases[i];
          canvases.push({
            index: i,
            name: c.name(),
            graphicCount: c.graphics.length,
          });
        }
        JSON.stringify({
          name: doc.name(),
          path: doc.path() ? doc.path().toString() : null,
          canvasCount: doc.canvases.length,
          canvases: canvases,
        });
      `;
      const result = await execJXA(jxa);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "create_document",
    "Create a new OmniGraffle document, optionally from a built-in template",
    {
      template: z
        .string()
        .optional()
        .describe(
          'Template name, e.g. "图表/层级化流程图". Use get_document_info on an existing doc to discover available templates.'
        ),
    },
    async ({ template }) => {
      await ensureRunning();

      if (template) {
        const escaped = template.replace(/"/g, '\\"');
        const as = `
          tell application "OmniGraffle"
            activate
            make new document with properties {template:"${escaped}"}
            name of document 1
          end tell
        `;
        const name = await execAppleScript(as);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ created: true, name: name.trim() }),
            },
          ],
        };
      }

      const as = `
        tell application "OmniGraffle"
          activate
          make new document
          name of document 1
        end tell
      `;
      const name = await execAppleScript(as);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ created: true, name: name.trim() }),
          },
        ],
      };
    }
  );

  server.tool(
    "save_document",
    "Save the current OmniGraffle document",
    {},
    async () => {
      await ensureRunning();
      await ensureDocument();

      await execAppleScript(`
        tell application "OmniGraffle"
          save document 1
        end tell
      `);
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ saved: true }) }],
      };
    }
  );

  server.tool(
    "list_templates",
    "List all available OmniGraffle templates",
    {},
    async () => {
      await ensureRunning();

      const result = await execAppleScript(`
        tell application "OmniGraffle"
          set tNames to available templates
          set output to ""
          repeat with t in tNames
            set output to output & t & "\\n"
          end repeat
          output
        end tell
      `);
      const templates = result
        .split("\n")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ templates }) }],
      };
    }
  );

  server.tool(
    "create_canvas",
    "Create a new canvas in the current document",
    {
      name: z.string().describe("Canvas name"),
    },
    async ({ name }) => {
      await ensureRunning();
      await ensureDocument();

      const code = [
        "var cnvs = addCanvas();",
        `cnvs.name = ${JSON.stringify(name)};`,
        "JSON.stringify({ created: true, name: cnvs.name });",
      ].join("\n");
      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "list_canvases",
    "List all canvases in the current document with their graphics count",
    {},
    async () => {
      await ensureRunning();
      await ensureDocument();

      const jxa = `
        var app = Application("OmniGraffle");
        var doc = app.documents[0];
        var canvases = [];
        for (var i = 0; i < doc.canvases.length; i++) {
          canvases.push({
            index: i,
            name: doc.canvases[i].name(),
            graphicCount: doc.canvases[i].graphics.length,
          });
        }
        JSON.stringify(canvases);
      `;
      const result = await execJXA(jxa);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "switch_canvas",
    "Switch to a different canvas by index (0-based)",
    {
      index: z.number().int().min(0).describe("Canvas index (0-based)"),
    },
    async ({ index }) => {
      await ensureRunning();
      await ensureDocument();

      const jxa = `
        var app = Application("OmniGraffle");
        var doc = app.documents[0];
        if (${index} >= doc.canvases.length) {
          JSON.stringify({ error: "Canvas index out of range" });
        } else {
          app.windows[0].canvas = doc.canvases[${index}];
          JSON.stringify({ switched: true, name: doc.canvases[${index}].name() });
        }
      `;
      const result = await execJXA(jxa);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "set_canvas_size",
    "Set the size of the current canvas",
    {
      width: z.number().positive().describe("Canvas width in points"),
      height: z.number().positive().describe("Canvas height in points"),
      canvas_index: z.number().int().min(0).optional().describe("Canvas index (default: current)"),
    },
    async ({ width, height, canvas_index }) => {
      await ensureRunning();
      await ensureDocument();

      const code = [
        canvasGetter(canvas_index),
        `cnvs.size = new Size(${width}, ${height});`,
        "JSON.stringify({ width: cnvs.size.width, height: cnvs.size.height });",
      ].join("\n");
      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );
}

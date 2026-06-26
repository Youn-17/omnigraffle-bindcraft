import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, ensureDocument, evalOmniJS, execJXA, canvasGetter } from "../bridge.js";

export function registerLayoutTools(server: McpServer) {
  server.tool(
    "auto_layout",
    "Apply automatic layout to the current canvas. OmniGraffle will arrange all connected shapes.",
    {},
    async () => {
      await ensureRunning();
      await ensureDocument();

      const code = [
        canvasGetter(),
        "cnvs.layout();",
        "JSON.stringify({ layoutApplied: true });",
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "create_layer",
    "Create a new layer on the current canvas",
    {
      name: z.string().describe("Layer name"),
      visible: z.boolean().optional().describe("Layer visibility (default: true)"),
    },
    async ({ name, visible }) => {
      await ensureRunning();
      await ensureDocument();

      const lines: string[] = [
        canvasGetter(),
        "var layer = cnvs.newLayer();",
        `layer.name = ${JSON.stringify(name)};`,
      ];
      if (visible === false) lines.push("layer.visible = false;");
      lines.push(
        "JSON.stringify({ created: true, name: layer.name, index: cnvs.layers.length - 1 });"
      );

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "list_layers",
    "List all layers on the current canvas",
    {},
    async () => {
      await ensureRunning();
      await ensureDocument();

      const code = [
        canvasGetter(),
        "var layers = [];",
        "for (var i = 0; i < cnvs.layers.length; i++) {",
        "  var l = cnvs.layers[i];",
        "  layers.push({ index: i, name: l.name, visible: l.visible, locked: l.locked });",
        "}",
        "JSON.stringify(layers);",
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "group_graphics",
    "Group multiple graphics together",
    {
      ids: z.array(z.number().int()).min(2).describe("IDs of graphics to group"),
    },
    async ({ ids }) => {
      await ensureRunning();
      await ensureDocument();

      const idArgs = ids.map((id) => `app.documents[0].canvases[canvasIdx].graphics.whose({id: ${id}})[0]`).join(", ");

      const jxa = `
        var app = Application("OmniGraffle");
        var canvasIdx = 0;
        for (var i = 0; i < app.documents[0].canvases.length; i++) {
          if (app.documents[0].canvases[i].name() === app.windows[0].canvas().name()) {
            canvasIdx = i;
            break;
          }
        }
        var graphics = [];
        var ids = ${JSON.stringify(ids)};
        var canvas = app.documents[0].canvases[canvasIdx];
        for (var i = 0; i < canvas.graphics.length; i++) {
          var g = canvas.graphics[i];
          if (ids.indexOf(g.id()) !== -1) graphics.push(g);
        }
        if (graphics.length >= 2) {
          app.assemble(graphics);
          JSON.stringify({ grouped: true, count: graphics.length });
        } else {
          JSON.stringify({ error: "Need at least 2 graphics to group", found: graphics.length });
        }
      `;
      const result = await execJXA(jxa);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "ungroup",
    "Ungroup a group graphic",
    {
      id: z.number().int().describe("Group graphic ID"),
    },
    async ({ id }) => {
      await ensureRunning();
      await ensureDocument();

      const jxa = `
        var app = Application("OmniGraffle");
        var canvas = app.windows[0].canvas();
        var g = null;
        for (var i = 0; i < canvas.graphics.length; i++) {
          if (canvas.graphics[i].id() === ${id}) { g = canvas.graphics[i]; break; }
        }
        if (g) {
          app.ungroup(g);
          JSON.stringify({ ungrouped: true });
        } else {
          JSON.stringify({ error: "Graphic not found" });
        }
      `;
      const result = await execJXA(jxa);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "align_graphics",
    "Align multiple graphics relative to each other",
    {
      ids: z.array(z.number().int()).min(2).describe("IDs of graphics to align"),
      alignment: z
        .enum([
          "left",
          "center_horizontal",
          "right",
          "top",
          "center_vertical",
          "bottom",
        ])
        .describe("Alignment direction"),
    },
    async ({ ids, alignment }) => {
      await ensureRunning();
      await ensureDocument();

      const alignFn: Record<string, string> = {
        left: "minX",
        center_horizontal: "midX",
        right: "maxX",
        top: "minY",
        center_vertical: "midY",
        bottom: "maxY",
      };

      const axis = alignment.includes("top") || alignment.includes("bottom") || alignment.includes("vertical") ? "y" : "x";
      const fn = alignFn[alignment];

      const code = [
        canvasGetter(),
        `var ids = ${JSON.stringify(ids.map(String))};`,
        "var targets = [];",
        "for (var i = 0; i < cnvs.graphics.length; i++) {",
        "  if (ids.indexOf(cnvs.graphics[i].id.toString()) !== -1) targets.push(cnvs.graphics[i]);",
        "}",
        "if (targets.length < 2) { JSON.stringify({ error: 'Need at least 2 graphics' }); }",
        "else {",
      ];

      if (axis === "x") {
        if (fn === "minX") {
          code.push("  var ref = targets[0].geometry.origin.x;");
          code.push("  for (var i = 1; i < targets.length; i++) { if (targets[i].geometry.origin.x < ref) ref = targets[i].geometry.origin.x; }");
          code.push("  for (var i = 0; i < targets.length; i++) { targets[i].geometry = new Rect(ref, targets[i].geometry.origin.y, targets[i].geometry.size.width, targets[i].geometry.size.height); }");
        } else if (fn === "midX") {
          code.push("  var ref = targets[0].geometry.origin.x + targets[0].geometry.size.width / 2;");
          code.push("  for (var i = 0; i < targets.length; i++) { var w = targets[i].geometry.size.width; targets[i].geometry = new Rect(ref - w/2, targets[i].geometry.origin.y, w, targets[i].geometry.size.height); }");
        } else if (fn === "maxX") {
          code.push("  var ref = targets[0].geometry.origin.x + targets[0].geometry.size.width;");
          code.push("  for (var i = 1; i < targets.length; i++) { var r = targets[i].geometry.origin.x + targets[i].geometry.size.width; if (r > ref) ref = r; }");
          code.push("  for (var i = 0; i < targets.length; i++) { var w = targets[i].geometry.size.width; targets[i].geometry = new Rect(ref - w, targets[i].geometry.origin.y, w, targets[i].geometry.size.height); }");
        }
      } else {
        if (fn === "minY") {
          code.push("  var ref = targets[0].geometry.origin.y;");
          code.push("  for (var i = 1; i < targets.length; i++) { if (targets[i].geometry.origin.y < ref) ref = targets[i].geometry.origin.y; }");
          code.push("  for (var i = 0; i < targets.length; i++) { targets[i].geometry = new Rect(targets[i].geometry.origin.x, ref, targets[i].geometry.size.width, targets[i].geometry.size.height); }");
        } else if (fn === "midY") {
          code.push("  var ref = targets[0].geometry.origin.y + targets[0].geometry.size.height / 2;");
          code.push("  for (var i = 0; i < targets.length; i++) { var h = targets[i].geometry.size.height; targets[i].geometry = new Rect(targets[i].geometry.origin.x, ref - h/2, targets[i].geometry.size.width, h); }");
        } else if (fn === "maxY") {
          code.push("  var ref = targets[0].geometry.origin.y + targets[0].geometry.size.height;");
          code.push("  for (var i = 1; i < targets.length; i++) { var b = targets[i].geometry.origin.y + targets[i].geometry.size.height; if (b > ref) ref = b; }");
          code.push("  for (var i = 0; i < targets.length; i++) { var h = targets[i].geometry.size.height; targets[i].geometry = new Rect(targets[i].geometry.origin.x, ref - h, targets[i].geometry.size.width, h); }");
        }
      }

      code.push("  JSON.stringify({ aligned: true, count: targets.length });");
      code.push("}");

      const result = await evalOmniJS(code.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );
}

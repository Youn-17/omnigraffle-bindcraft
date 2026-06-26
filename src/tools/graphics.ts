import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, ensureDocument, evalOmniJS, omniColor, canvasGetter } from "../bridge.js";

const ColorSchema = z
  .object({
    r: z.number().min(0).max(1).describe("Red (0-1)"),
    g: z.number().min(0).max(1).describe("Green (0-1)"),
    b: z.number().min(0).max(1).describe("Blue (0-1)"),
    a: z.number().min(0).max(1).optional().describe("Alpha (0-1, default 1)"),
  })
  .describe("RGBA color with components from 0 to 1");

const ShapeType = z
  .string()
  .describe(
    'Shape type: "Rectangle", "RoundedRectangle", "Circle", "Diamond", "HorizontalCylinder", "VerticalCylinder", "RightTriangle", "Star", "Hexagon", "Octagon", "Cloud", "Arrow", "DoubleArrow", etc.'
  );

export function registerGraphicsTools(server: McpServer) {
  server.tool(
    "create_shape",
    "Create a shape on the current canvas with position, size, text, and styling",
    {
      shape_type: ShapeType,
      x: z.number().describe("X position in points"),
      y: z.number().describe("Y position in points"),
      width: z.number().positive().describe("Width in points"),
      height: z.number().positive().describe("Height in points"),
      text: z.string().optional().describe("Text label inside the shape"),
      fill_color: ColorSchema.optional(),
      stroke_color: ColorSchema.optional(),
      stroke_thickness: z.number().positive().optional().describe("Stroke width in points"),
      text_color: ColorSchema.optional(),
      font_name: z.string().optional().describe('Font name, e.g. "Helvetica-Bold"'),
      text_size: z.number().positive().optional().describe("Font size in points"),
      corner_radius: z.number().min(0).optional().describe("Corner radius (for RoundedRectangle)"),
      shadow: z.boolean().optional().describe("Draw shadow"),
      name: z.string().optional().describe("Graphic name for identification"),
      layer_index: z.number().int().min(0).optional().describe("Target layer index"),
    },
    async (args) => {
      await ensureRunning();
      await ensureDocument();

      const lines: string[] = [
        canvasGetter(),
        "var s = cnvs.newShape();",
        `s.geometry = new Rect(${args.x}, ${args.y}, ${args.width}, ${args.height});`,
        `s.shape = ${JSON.stringify(args.shape_type)};`,
      ];

      if (args.text !== undefined) lines.push(`s.text = ${JSON.stringify(args.text)};`);
      if (args.fill_color) lines.push(`s.fillColor = ${omniColor(args.fill_color)};`);
      if (args.stroke_color) lines.push(`s.strokeColor = ${omniColor(args.stroke_color)};`);
      if (args.stroke_thickness !== undefined) lines.push(`s.strokeThickness = ${args.stroke_thickness};`);
      if (args.text_color) lines.push(`s.textColor = ${omniColor(args.text_color)};`);
      if (args.font_name) lines.push(`s.fontName = ${JSON.stringify(args.font_name)};`);
      if (args.text_size !== undefined) lines.push(`s.textSize = ${args.text_size};`);
      if (args.corner_radius !== undefined) lines.push(`s.cornerRadius = ${args.corner_radius};`);
      if (args.shadow !== undefined) lines.push(`s.shadowColor = ${args.shadow ? "Color.RGB(0,0,0,0.3)" : "null"};`);
      if (args.name) lines.push(`s.name = ${JSON.stringify(args.name)};`);
      if (args.layer_index !== undefined) {
        lines.push(`s.layer = cnvs.layers[${args.layer_index}];`);
      }

      lines.push(
        "JSON.stringify({ id: s.id, name: s.name, geometry: { x: s.geometry.origin.x, y: s.geometry.origin.y, w: s.geometry.size.width, h: s.geometry.size.height } });"
      );

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "create_shapes_batch",
    "Create multiple shapes at once. Returns an array of created shape IDs. More efficient than calling create_shape multiple times.",
    {
      shapes: z
        .array(
          z.object({
            shape_type: ShapeType,
            x: z.number(),
            y: z.number(),
            width: z.number().positive(),
            height: z.number().positive(),
            text: z.string().optional(),
            fill_color: ColorSchema.optional(),
            stroke_color: ColorSchema.optional(),
            stroke_thickness: z.number().positive().optional(),
            text_color: ColorSchema.optional(),
            font_name: z.string().optional(),
            text_size: z.number().positive().optional(),
            corner_radius: z.number().min(0).optional(),
            shadow: z.boolean().optional(),
            name: z.string().optional(),
          })
        )
        .min(1)
        .describe("Array of shapes to create"),
    },
    async ({ shapes }) => {
      await ensureRunning();
      await ensureDocument();

      const lines: string[] = [
        canvasGetter(),
        "var results = [];",
      ];

      for (const s of shapes) {
        lines.push("{");
        lines.push("  var s = cnvs.newShape();");
        lines.push(`  s.geometry = new Rect(${s.x}, ${s.y}, ${s.width}, ${s.height});`);
        lines.push(`  s.shape = ${JSON.stringify(s.shape_type)};`);
        if (s.text !== undefined) lines.push(`  s.text = ${JSON.stringify(s.text)};`);
        if (s.fill_color) lines.push(`  s.fillColor = ${omniColor(s.fill_color)};`);
        if (s.stroke_color) lines.push(`  s.strokeColor = ${omniColor(s.stroke_color)};`);
        if (s.stroke_thickness !== undefined) lines.push(`  s.strokeThickness = ${s.stroke_thickness};`);
        if (s.text_color) lines.push(`  s.textColor = ${omniColor(s.text_color)};`);
        if (s.font_name) lines.push(`  s.fontName = ${JSON.stringify(s.font_name)};`);
        if (s.text_size !== undefined) lines.push(`  s.textSize = ${s.text_size};`);
        if (s.corner_radius !== undefined) lines.push(`  s.cornerRadius = ${s.corner_radius};`);
        if (s.shadow !== undefined) lines.push(`  s.shadowColor = ${s.shadow ? "Color.RGB(0,0,0,0.3)" : "null"};`);
        if (s.name) lines.push(`  s.name = ${JSON.stringify(s.name)};`);
        lines.push("  results.push({ id: s.id, name: s.name, text: s.text });");
        lines.push("}");
      }

      lines.push("JSON.stringify(results);");

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "update_graphic",
    "Update properties of an existing graphic by ID",
    {
      id: z.number().int().describe("Graphic ID"),
      x: z.number().optional().describe("New X position"),
      y: z.number().optional().describe("New Y position"),
      width: z.number().positive().optional().describe("New width"),
      height: z.number().positive().optional().describe("New height"),
      text: z.string().optional().describe("New text"),
      shape_type: z.string().optional().describe("New shape type"),
      fill_color: ColorSchema.optional(),
      stroke_color: ColorSchema.optional(),
      stroke_thickness: z.number().positive().optional(),
      text_color: ColorSchema.optional(),
      font_name: z.string().optional(),
      text_size: z.number().positive().optional(),
      corner_radius: z.number().min(0).optional(),
      name: z.string().optional(),
      rotation: z.number().optional().describe("Rotation in degrees"),
    },
    async (args) => {
      await ensureRunning();
      await ensureDocument();

      const lines: string[] = [
        canvasGetter(),
        "var g = null;",
        `var targetId = ${JSON.stringify(String(args.id))};`,
        "for (var i = 0; i < cnvs.graphics.length; i++) {",
        "  if (cnvs.graphics[i].id.toString() === targetId) { g = cnvs.graphics[i]; break; }",
        "}",
        'if (!g) { JSON.stringify({ error: "Graphic not found", id: targetId }); }',
        "else {",
      ];

      if (args.x !== undefined || args.y !== undefined || args.width !== undefined || args.height !== undefined) {
        const x = args.x !== undefined ? String(args.x) : "g.geometry.origin.x";
        const y = args.y !== undefined ? String(args.y) : "g.geometry.origin.y";
        const w = args.width !== undefined ? String(args.width) : "g.geometry.size.width";
        const h = args.height !== undefined ? String(args.height) : "g.geometry.size.height";
        lines.push(`  g.geometry = new Rect(${x}, ${y}, ${w}, ${h});`);
      }

      if (args.text !== undefined) lines.push(`  g.text = ${JSON.stringify(args.text)};`);
      if (args.shape_type) lines.push(`  g.shape = ${JSON.stringify(args.shape_type)};`);
      if (args.fill_color) lines.push(`  g.fillColor = ${omniColor(args.fill_color)};`);
      if (args.stroke_color) lines.push(`  g.strokeColor = ${omniColor(args.stroke_color)};`);
      if (args.stroke_thickness !== undefined) lines.push(`  g.strokeThickness = ${args.stroke_thickness};`);
      if (args.text_color) lines.push(`  g.textColor = ${omniColor(args.text_color)};`);
      if (args.font_name) lines.push(`  g.fontName = ${JSON.stringify(args.font_name)};`);
      if (args.text_size !== undefined) lines.push(`  g.textSize = ${args.text_size};`);
      if (args.corner_radius !== undefined) lines.push(`  g.cornerRadius = ${args.corner_radius};`);
      if (args.name) lines.push(`  g.name = ${JSON.stringify(args.name)};`);
      if (args.rotation !== undefined) lines.push(`  g.rotation = ${args.rotation};`);

      lines.push("  JSON.stringify({ updated: true, id: g.id, text: g.text });");
      lines.push("}");

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "delete_graphics",
    "Delete one or more graphics by ID",
    {
      ids: z.array(z.number().int()).min(1).describe("Array of graphic IDs to delete"),
    },
    async ({ ids }) => {
      await ensureRunning();
      await ensureDocument();

      const idSet = JSON.stringify(ids.map(String));
      const code = [
        canvasGetter(),
        `var targetIds = ${idSet};`,
        "var deleted = [];",
        "for (var i = cnvs.graphics.length - 1; i >= 0; i--) {",
        "  if (targetIds.indexOf(cnvs.graphics[i].id.toString()) !== -1) {",
        "    deleted.push(cnvs.graphics[i].id);",
        "    cnvs.graphics[i].remove();",
        "  }",
        "}",
        "JSON.stringify({ deleted: deleted });",
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "get_graphics",
    "List all graphics on the current canvas with their properties (ID, type, position, size, text, style)",
    {
      canvas_index: z.number().int().min(0).optional().describe("Canvas index (default: current)"),
    },
    async ({ canvas_index }) => {
      await ensureRunning();
      await ensureDocument();

      const code = [
        canvasGetter(canvas_index),
        "var results = [];",
        "for (var i = 0; i < cnvs.graphics.length; i++) {",
        "  var g = cnvs.graphics[i];",
        "  var info = { id: g.id, text: g.text, name: g.name };",
        "  if (g instanceof Shape) {",
        "    info.type = 'Shape';",
        "    info.shape = g.shape;",
        "  } else if (g instanceof Line) {",
        "    info.type = 'Line';",
        "  } else if (g instanceof Group) {",
        "    info.type = 'Group';",
        "  } else { info.type = 'Other'; }",
        "  info.geometry = { x: g.geometry.origin.x, y: g.geometry.origin.y, w: g.geometry.size.width, h: g.geometry.size.height };",
        "  try { info.fillColor = { r: g.fillColor.red, g: g.fillColor.green, b: g.fillColor.blue }; } catch(e) {}",
        "  try { info.strokeThickness = g.strokeThickness; } catch(e) {}",
        "  results.push(info);",
        "}",
        "JSON.stringify(results);",
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "clear_canvas",
    "Remove all graphics from the current canvas",
    {},
    async () => {
      await ensureRunning();
      await ensureDocument();

      const code = [
        canvasGetter(),
        "var count = cnvs.graphics.length;",
        "cnvs.graphics.forEach(function(g) { g.remove(); });",
        "JSON.stringify({ cleared: true, removedCount: count });",
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );
}


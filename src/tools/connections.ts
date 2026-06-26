import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, ensureDocument, evalOmniJS, omniColor, canvasGetter } from "../bridge.js";

const ColorSchema = z.object({
  r: z.number().min(0).max(1),
  g: z.number().min(0).max(1),
  b: z.number().min(0).max(1),
  a: z.number().min(0).max(1).optional(),
});

const ArrowType = z
  .string()
  .optional()
  .describe(
    'Arrow head/tail type: "FilledArrow", "Arrow", "DoubleArrow", "Bar", "FilledCircle", "Circle", "FilledDiamond", "Diamond", "Crowfoot", "StickArrow", or "" for none'
  );

export function registerConnectionTools(server: McpServer) {
  server.tool(
    "connect_shapes",
    "Connect two shapes with a line/arrow. The line automatically routes between the shapes.",
    {
      source_id: z.number().int().describe("Source shape ID"),
      target_id: z.number().int().describe("Target shape ID"),
      label: z.string().optional().describe("Text label on the line"),
      head_type: ArrowType.describe('Arrow at target end (default: "FilledArrow")'),
      tail_type: ArrowType.describe('Arrow at source end (default: "" = none)'),
      stroke_color: ColorSchema.optional(),
      stroke_thickness: z.number().positive().optional(),
      line_type: z
        .enum(["straight", "curved", "orthogonal"])
        .optional()
        .describe("Line routing style"),
    },
    async (args) => {
      await ensureRunning();
      await ensureDocument();

      const headType = args.head_type ?? "FilledArrow";
      const tailType = args.tail_type ?? "";

      const lines: string[] = [
        canvasGetter(),
        `var srcId = ${JSON.stringify(String(args.source_id))};`,
        `var dstId = ${JSON.stringify(String(args.target_id))};`,
        "var src = null, dst = null;",
        "for (var i = 0; i < cnvs.graphics.length; i++) {",
        "  var gid = cnvs.graphics[i].id.toString();",
        "  if (gid === srcId) src = cnvs.graphics[i];",
        "  if (gid === dstId) dst = cnvs.graphics[i];",
        "}",
        'if (!src || !dst) { JSON.stringify({ error: "Shape not found", srcFound: !!src, dstFound: !!dst }); }',
        "else {",
        "  var line = cnvs.connect(src, dst);",
        `  line.headType = ${JSON.stringify(headType)};`,
        `  line.tailType = ${JSON.stringify(tailType)};`,
      ];

      if (args.label) lines.push(`  line.text = ${JSON.stringify(args.label)};`);
      if (args.stroke_color) lines.push(`  line.strokeColor = ${omniColor(args.stroke_color)};`);
      if (args.stroke_thickness !== undefined) lines.push(`  line.strokeThickness = ${args.stroke_thickness};`);

      if (args.line_type === "straight") {
        lines.push("  line.lineType = LineType.Straight;");
      } else if (args.line_type === "curved") {
        lines.push("  line.lineType = LineType.Curved;");
      } else if (args.line_type === "orthogonal") {
        lines.push("  line.lineType = LineType.Orthogonal;");
      }

      lines.push("  JSON.stringify({ id: line.id, source: srcId, target: dstId });");
      lines.push("}");

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "connect_shapes_batch",
    "Connect multiple pairs of shapes at once with full styling. Supports auto-routing: when line_type is 'auto', picks straight for vertical/horizontal neighbors, orthogonal for cross-column, curved for feedback loops.",
    {
      connections: z
        .array(
          z.object({
            source_id: z.number().int().describe("Source shape ID"),
            target_id: z.number().int().describe("Target shape ID"),
            label: z.string().optional(),
            head_type: z.string().optional(),
            tail_type: z.string().optional(),
            stroke_color: ColorSchema.optional().describe("Line color {r,g,b,a?}"),
            stroke_thickness: z.number().positive().optional(),
            line_type: z
              .enum(["straight", "curved", "orthogonal", "auto"])
              .optional()
              .describe(
                '"auto" = smart routing based on shape positions; straight/curved/orthogonal = explicit'
              ),
            dashed: z.boolean().optional().describe("Use dashed stroke pattern"),
          })
        )
        .min(1)
        .describe("Array of connections to create"),
    },
    async ({ connections }) => {
      await ensureRunning();
      await ensureDocument();

      const lines: string[] = [
        canvasGetter(),
        "var graphicMap = {};",
        "for (var i = 0; i < cnvs.graphics.length; i++) {",
        "  graphicMap[cnvs.graphics[i].id.toString()] = cnvs.graphics[i];",
        "}",
        "var dashPat = StrokeDash.all[1];",
        // Auto-routing helper
        "function autoLineType(src, dst) {",
        "  var sg = src.geometry, dg = dst.geometry;",
        "  var scx = sg.x + sg.width/2, scy = sg.y + sg.height/2;",
        "  var dcx = dg.x + dg.width/2, dcy = dg.y + dg.height/2;",
        "  var dx = Math.abs(scx - dcx), dy = Math.abs(scy - dcy);",
        "  if (dcy < scy - 10) return LineType.Curved;",          // feedback (target above source)
        "  if (dx < 60) return LineType.Straight;",                // same column
        "  if (dy < 30) return LineType.Straight;",                // same row
        "  return LineType.Orthogonal;",                           // cross-column
        "}",
        "var results = [];",
      ];

      for (const conn of connections) {
        const head = conn.head_type ?? "FilledArrow";
        const tail = conn.tail_type ?? "";
        lines.push("{");
        lines.push(`  var src = graphicMap[${JSON.stringify(String(conn.source_id))}];`);
        lines.push(`  var dst = graphicMap[${JSON.stringify(String(conn.target_id))}];`);
        lines.push("  if (src && dst) {");
        lines.push("    var line = cnvs.connect(src, dst);");
        lines.push(`    line.headType = ${JSON.stringify(head)};`);
        lines.push(`    line.tailType = ${JSON.stringify(tail)};`);
        lines.push("    line.hopType = HopType.Round;");
        if (conn.label) lines.push(`    line.text = ${JSON.stringify(conn.label)};`);
        if (conn.stroke_color) lines.push(`    line.strokeColor = ${omniColor(conn.stroke_color)};`);
        if (conn.stroke_thickness !== undefined) lines.push(`    line.strokeThickness = ${conn.stroke_thickness};`);
        if (conn.dashed) lines.push("    line.strokePattern = dashPat;");

        if (conn.line_type === "auto") {
          lines.push("    line.lineType = autoLineType(src, dst);");
        } else if (conn.line_type === "straight") {
          lines.push("    line.lineType = LineType.Straight;");
        } else if (conn.line_type === "curved") {
          lines.push("    line.lineType = LineType.Curved;");
        } else if (conn.line_type === "orthogonal") {
          lines.push("    line.lineType = LineType.Orthogonal;");
        }

        lines.push("    results.push({ id: line.id, source: src.id, target: dst.id });");
        lines.push("  } else {");
        lines.push(`    results.push({ error: "not found", source: ${JSON.stringify(String(conn.source_id))}, target: ${JSON.stringify(String(conn.target_id))} });`);
        lines.push("  }");
        lines.push("}");
      }

      lines.push("JSON.stringify(results);");

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "create_line",
    "Create a standalone line between two points (not attached to shapes)",
    {
      points: z
        .array(z.object({ x: z.number(), y: z.number() }))
        .min(2)
        .describe("Array of points the line passes through"),
      head_type: ArrowType,
      tail_type: ArrowType,
      label: z.string().optional(),
      stroke_color: ColorSchema.optional(),
      stroke_thickness: z.number().positive().optional(),
    },
    async (args) => {
      await ensureRunning();
      await ensureDocument();

      const pointsStr = args.points
        .map((p) => `new Point(${p.x}, ${p.y})`)
        .join(", ");

      const lines: string[] = [
        canvasGetter(),
        `var line = cnvs.newLine();`,
        `line.points = [${pointsStr}];`,
      ];

      if (args.head_type) lines.push(`line.headType = ${JSON.stringify(args.head_type)};`);
      if (args.tail_type) lines.push(`line.tailType = ${JSON.stringify(args.tail_type)};`);
      if (args.label) lines.push(`line.text = ${JSON.stringify(args.label)};`);
      if (args.stroke_color) lines.push(`line.strokeColor = ${omniColor(args.stroke_color)};`);
      if (args.stroke_thickness !== undefined) lines.push(`line.strokeThickness = ${args.stroke_thickness};`);

      lines.push("JSON.stringify({ id: line.id });");

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "set_magnets",
    "Set magnet (connection) points on a shape. Magnets define where lines can attach.",
    {
      id: z.number().int().describe("Shape ID"),
      magnets: z
        .array(z.object({ x: z.number(), y: z.number() }))
        .describe(
          "Magnet positions relative to shape center. Use (0, -0.5) for top, (0, 0.5) for bottom, (-0.5, 0) for left, (0.5, 0) for right."
        ),
    },
    async ({ id, magnets }) => {
      await ensureRunning();
      await ensureDocument();

      const magnetStr = magnets
        .map((m) => `new Point(${m.x}, ${m.y})`)
        .join(", ");

      const code = [
        canvasGetter(),
        `var targetId = ${JSON.stringify(String(id))};`,
        "var g = null;",
        "for (var i = 0; i < cnvs.graphics.length; i++) {",
        "  if (cnvs.graphics[i].id.toString() === targetId) { g = cnvs.graphics[i]; break; }",
        "}",
        `if (g) { g.magnets = [${magnetStr}]; JSON.stringify({ ok: true }); }`,
        'else { JSON.stringify({ error: "not found" }); }',
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );
}

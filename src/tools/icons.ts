import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, ensureDocument, evalOmniJS, omniColor, readFileBase64, canvasGetter } from "../bridge.js";
import { searchIcons, listCategories, getIconPng, suggestIcons } from "../icons.js";

export function registerIconTools(server: McpServer) {
  server.tool(
    "search_icons",
    "Search IconPark icons by keyword. Returns matching icon names that can be used with insert_icon. 2658 icons available across 38 categories.",
    {
      query: z.string().describe('Search keyword, e.g. "database", "chart", "brain", "network"'),
      limit: z.number().int().min(1).max(50).optional().describe("Max results (default 20)"),
    },
    async ({ query, limit }) => {
      const results = await searchIcons(query, limit ?? 20);
      return { content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }] };
    }
  );

  server.tool(
    "list_icon_categories",
    "List all IconPark icon categories with their icon counts",
    {},
    async () => {
      const cats = await listCategories();
      return { content: [{ type: "text" as const, text: JSON.stringify(cats, null, 2) }] };
    }
  );

  server.tool(
    "suggest_icons",
    "Get icon suggestions for a scientific diagram context. Provide a description and get relevant icon names.",
    {
      context: z.string().describe('Description of the diagram element, e.g. "data processing step" or "machine learning model"'),
    },
    async ({ context }) => {
      const suggestions = suggestIcons(context);
      return { content: [{ type: "text" as const, text: JSON.stringify({ suggestions }) }] };
    }
  );

  server.tool(
    "insert_icon",
    "Insert an IconPark icon onto the OmniGraffle canvas as an image. The icon is rendered as a PNG with optional color customization.",
    {
      icon_name: z.string().describe('Icon name from search_icons, e.g. "database", "chart-line"'),
      x: z.number().describe("X position"),
      y: z.number().describe("Y position"),
      size: z.number().positive().optional().describe("Icon size in points (default 48)"),
      color: z
        .string()
        .optional()
        .describe('Icon color as hex, e.g. "#2563eb". Default is black.'),
      png_size: z.number().int().optional().describe("PNG render resolution (default 128px for crisp display)"),
    },
    async ({ icon_name, x, y, size, color, png_size }) => {
      await ensureRunning();
      await ensureDocument();

      const iconSize = size ?? 48;
      const renderSize = png_size ?? 128;

      const pngPath = await getIconPng(icon_name, renderSize, color);
      const b64 = await readFileBase64(pngPath);

      const code = [
        canvasGetter(),
        `var data = Data.fromBase64(${JSON.stringify(b64)});`,
        `var imgRef = addImage(data);`,
        `var s = cnvs.newShape();`,
        `s.geometry = new Rect(${x}, ${y}, ${iconSize}, ${iconSize});`,
        `s.strokeThickness = 0;`,
        `s.shadowColor = null;`,
        `s.image = imgRef;`,
        `s.imageSizing = ImageSizing.Stretched;`,
        `JSON.stringify({ id: s.id, icon: ${JSON.stringify(icon_name)} });`,
      ].join("\n");

      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result }] };
    }
  );

  server.tool(
    "create_node_with_icon",
    "Create a labeled shape with an icon inside — perfect for scientific diagram nodes. The icon is placed above the text label within the shape.",
    {
      icon_name: z.string().describe("IconPark icon name"),
      label: z.string().describe("Node label text"),
      x: z.number().describe("X position"),
      y: z.number().describe("Y position"),
      width: z.number().positive().optional().describe("Node width (default 160)"),
      height: z.number().positive().optional().describe("Node height (default 80)"),
      shape_type: z.string().optional().describe('Shape type (default "RoundedRectangle")'),
      fill_color: z
        .object({ r: z.number(), g: z.number(), b: z.number(), a: z.number().optional() })
        .optional(),
      text_color: z
        .object({ r: z.number(), g: z.number(), b: z.number(), a: z.number().optional() })
        .optional(),
      icon_color: z.string().optional().describe("Icon color as hex"),
      corner_radius: z.number().optional(),
      font_name: z.string().optional(),
      text_size: z.number().optional(),
    },
    async (args) => {
      await ensureRunning();
      await ensureDocument();

      const w = args.width ?? 160;
      const h = args.height ?? 80;
      const shapeType = args.shape_type ?? "RoundedRectangle";
      const iconSize = Math.min(32, h * 0.35);
      const pngRenderSize = 128;

      const pngPath = await getIconPng(args.icon_name, pngRenderSize, args.icon_color);
      const b64 = await readFileBase64(pngPath);

      const iconX = args.x + (w - iconSize) / 2;
      const iconY = args.y + h * 0.08;

      const lines: string[] = [
        canvasGetter(),
        // Main labeled shape
        `var s = cnvs.newShape();`,
        `s.geometry = new Rect(${args.x}, ${args.y}, ${w}, ${h});`,
        `s.shape = ${JSON.stringify(shapeType)};`,
        `s.text = "\\n" + ${JSON.stringify(args.label)};`,
      ];
      if (args.fill_color) lines.push(`s.fillColor = ${omniColor(args.fill_color)};`);
      if (args.text_color) lines.push(`s.textColor = ${omniColor(args.text_color)};`);
      if (args.corner_radius !== undefined) lines.push(`s.cornerRadius = ${args.corner_radius};`);
      if (args.font_name) lines.push(`s.fontName = ${JSON.stringify(args.font_name)};`);
      if (args.text_size) lines.push(`s.textSize = ${args.text_size};`);

      // Icon overlay shape
      lines.push(
        `var data = Data.fromBase64(${JSON.stringify(b64)});`,
        `var imgRef = addImage(data);`,
        `var icon = cnvs.newShape();`,
        `icon.geometry = new Rect(${iconX}, ${iconY}, ${iconSize}, ${iconSize});`,
        `icon.strokeThickness = 0;`,
        `icon.shadowColor = null;`,
        `icon.image = imgRef;`,
        `icon.imageSizing = ImageSizing.Stretched;`,
        `JSON.stringify({ shapeId: s.id, iconId: icon.id });`
      );

      const result = await evalOmniJS(lines.join("\n"));
      return { content: [{ type: "text" as const, text: result }] };
    }
  );
}

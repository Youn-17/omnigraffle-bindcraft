import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const PALETTES: Record<
  string,
  { name: string; description: string; colors: Record<string, { r: number; g: number; b: number }> }
> = {
  nature: {
    name: "Nature",
    description: "Clean, professional palette inspired by Nature journal. High contrast, print-safe.",
    colors: {
      primary: { r: 0.16, g: 0.38, b: 0.65 },
      secondary: { r: 0.31, g: 0.65, b: 0.42 },
      accent: { r: 0.85, g: 0.33, b: 0.24 },
      decision: { r: 0.95, g: 0.68, b: 0.18 },
      terminal: { r: 0.35, g: 0.35, b: 0.38 },
      background: { r: 0.95, g: 0.96, b: 0.97 },
      text_dark: { r: 0.13, g: 0.13, b: 0.15 },
      text_light: { r: 1, g: 1, b: 1 },
    },
  },
  science: {
    name: "Science",
    description: "Bold, modern palette for Science-style diagrams. Vivid but balanced.",
    colors: {
      primary: { r: 0.12, g: 0.47, b: 0.71 },
      secondary: { r: 0.17, g: 0.63, b: 0.17 },
      accent: { r: 0.84, g: 0.15, b: 0.16 },
      decision: { r: 1.0, g: 0.5, b: 0.05 },
      terminal: { r: 0.58, g: 0.4, b: 0.74 },
      background: { r: 0.97, g: 0.97, b: 0.97 },
      text_dark: { r: 0.15, g: 0.15, b: 0.15 },
      text_light: { r: 1, g: 1, b: 1 },
    },
  },
  cell: {
    name: "Cell",
    description: "Elegant muted palette for Cell-style biological diagrams.",
    colors: {
      primary: { r: 0.22, g: 0.42, b: 0.69 },
      secondary: { r: 0.44, g: 0.68, b: 0.28 },
      accent: { r: 0.75, g: 0.22, b: 0.17 },
      decision: { r: 0.86, g: 0.62, b: 0.22 },
      terminal: { r: 0.5, g: 0.38, b: 0.58 },
      background: { r: 0.96, g: 0.96, b: 0.94 },
      text_dark: { r: 0.2, g: 0.2, b: 0.2 },
      text_light: { r: 1, g: 1, b: 1 },
    },
  },
  lancet: {
    name: "Lancet",
    description: "Clinical and medical diagram palette inspired by The Lancet.",
    colors: {
      primary: { r: 0.0, g: 0.45, b: 0.7 },
      secondary: { r: 0.0, g: 0.62, b: 0.45 },
      accent: { r: 0.8, g: 0.4, b: 0.0 },
      decision: { r: 0.94, g: 0.89, b: 0.26 },
      terminal: { r: 0.34, g: 0.34, b: 0.34 },
      background: { r: 1.0, g: 1.0, b: 1.0 },
      text_dark: { r: 0.0, g: 0.0, b: 0.0 },
      text_light: { r: 1, g: 1, b: 1 },
    },
  },
  minimal: {
    name: "Minimal",
    description: "Grayscale with one accent. Maximum print compatibility.",
    colors: {
      primary: { r: 0.3, g: 0.3, b: 0.35 },
      secondary: { r: 0.55, g: 0.55, b: 0.58 },
      accent: { r: 0.2, g: 0.45, b: 0.78 },
      decision: { r: 0.75, g: 0.75, b: 0.78 },
      terminal: { r: 0.15, g: 0.15, b: 0.18 },
      background: { r: 0.98, g: 0.98, b: 0.98 },
      text_dark: { r: 0.1, g: 0.1, b: 0.1 },
      text_light: { r: 1, g: 1, b: 1 },
    },
  },
  vibrant: {
    name: "Vibrant",
    description: "High-saturation palette for presentations and posters. Eye-catching.",
    colors: {
      primary: { r: 0.15, g: 0.4, b: 0.85 },
      secondary: { r: 0.1, g: 0.72, b: 0.55 },
      accent: { r: 0.93, g: 0.26, b: 0.35 },
      decision: { r: 1.0, g: 0.76, b: 0.03 },
      terminal: { r: 0.56, g: 0.27, b: 0.68 },
      background: { r: 0.97, g: 0.97, b: 1.0 },
      text_dark: { r: 0.12, g: 0.12, b: 0.18 },
      text_light: { r: 1, g: 1, b: 1 },
    },
  },
};

const DIAGRAM_TEMPLATES: Record<
  string,
  { name: string; description: string; nodes: string[]; layout: string; suggested_palette: string; suggested_icons: Record<string, string> }
> = {
  experimental_workflow: {
    name: "Experimental Workflow",
    description: "Standard scientific experiment pipeline: hypothesis → design → execution → analysis → conclusion",
    nodes: ["Hypothesis", "Literature Review", "Experiment Design", "Data Collection", "Data Processing", "Statistical Analysis", "Results Interpretation", "Conclusion"],
    layout: "top-to-bottom",
    suggested_palette: "nature",
    suggested_icons: {
      "Hypothesis": "brain",
      "Literature Review": "book-one",
      "Experiment Design": "experiment",
      "Data Collection": "database",
      "Data Processing": "cpu",
      "Statistical Analysis": "chart-histogram",
      "Results Interpretation": "analysis",
      "Conclusion": "doc-detail",
    },
  },
  data_pipeline: {
    name: "Data Pipeline",
    description: "Data processing pipeline: ingestion → cleaning → transformation → analysis → visualization",
    nodes: ["Data Sources", "Ingestion", "Cleaning & Validation", "Transformation", "Feature Engineering", "Model Training", "Evaluation", "Deployment"],
    layout: "left-to-right",
    suggested_palette: "science",
    suggested_icons: {
      "Data Sources": "database",
      "Ingestion": "download-four",
      "Cleaning & Validation": "check-one",
      "Transformation": "process",
      "Feature Engineering": "tool",
      "Model Training": "robot",
      "Evaluation": "chart-line",
      "Deployment": "cloud-server",
    },
  },
  prisma: {
    name: "PRISMA Flow Diagram",
    description: "Preferred Reporting Items for Systematic Reviews and Meta-Analyses",
    nodes: ["Records Identified", "Duplicates Removed", "Records Screened", "Records Excluded", "Full-text Assessed", "Full-text Excluded", "Studies Included", "Meta-analysis"],
    layout: "top-to-bottom",
    suggested_palette: "lancet",
    suggested_icons: {},
  },
  system_architecture: {
    name: "System Architecture",
    description: "Software/hardware system architecture with components and data flow",
    nodes: ["Client Layer", "API Gateway", "Service A", "Service B", "Service C", "Database", "Cache", "Message Queue"],
    layout: "left-to-right",
    suggested_palette: "vibrant",
    suggested_icons: {
      "Client Layer": "computer",
      "API Gateway": "api",
      "Database": "database",
      "Cache": "cpu",
      "Message Queue": "message",
    },
  },
  ml_pipeline: {
    name: "Machine Learning Pipeline",
    description: "End-to-end ML workflow from data to deployment",
    nodes: ["Raw Data", "EDA", "Feature Engineering", "Train/Val/Test Split", "Model Selection", "Hyperparameter Tuning", "Evaluation", "Model Registry", "Serving"],
    layout: "top-to-bottom",
    suggested_palette: "science",
    suggested_icons: {
      "Raw Data": "data",
      "EDA": "chart-pie",
      "Feature Engineering": "magic-wand",
      "Model Selection": "robot",
      "Evaluation": "chart-line",
      "Model Registry": "save",
      "Serving": "api",
    },
  },
  clinical_trial: {
    name: "Clinical Trial / CONSORT",
    description: "CONSORT-style clinical trial flow: enrollment → allocation → follow-up → analysis",
    nodes: ["Assessed for Eligibility", "Excluded", "Randomized", "Allocated to Intervention", "Allocated to Control", "Lost to Follow-up", "Analyzed"],
    layout: "top-to-bottom",
    suggested_palette: "lancet",
    suggested_icons: {},
  },
};

export function registerPresetTools(server: McpServer) {
  server.tool(
    "list_palettes",
    "List available scientific color palettes (Nature, Science, Cell, Lancet, Minimal, Vibrant)",
    {},
    async () => {
      const summary = Object.entries(PALETTES).map(([key, p]) => ({
        key,
        name: p.name,
        description: p.description,
        colors: p.colors,
      }));
      return { content: [{ type: "text" as const, text: JSON.stringify(summary, null, 2) }] };
    }
  );

  server.tool(
    "get_palette",
    "Get a specific color palette with all color values ready to use",
    {
      palette: z
        .enum(["nature", "science", "cell", "lancet", "minimal", "vibrant"])
        .describe("Palette name"),
    },
    async ({ palette }) => {
      const p = PALETTES[palette];
      return { content: [{ type: "text" as const, text: JSON.stringify(p, null, 2) }] };
    }
  );

  server.tool(
    "list_diagram_templates",
    "List available scientific diagram templates with their node structures and suggested palettes/icons",
    {},
    async () => {
      const summary = Object.entries(DIAGRAM_TEMPLATES).map(([key, t]) => ({
        key,
        name: t.name,
        description: t.description,
        nodeCount: t.nodes.length,
        layout: t.layout,
        suggested_palette: t.suggested_palette,
      }));
      return { content: [{ type: "text" as const, text: JSON.stringify(summary, null, 2) }] };
    }
  );

  server.tool(
    "get_diagram_template",
    "Get full details of a diagram template including nodes, suggested icons, and palette",
    {
      template: z
        .enum([
          "experimental_workflow",
          "data_pipeline",
          "prisma",
          "system_architecture",
          "ml_pipeline",
          "clinical_trial",
        ])
        .describe("Template name"),
    },
    async ({ template }) => {
      const t = DIAGRAM_TEMPLATES[template];
      const palette = PALETTES[t.suggested_palette];
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ template: t, palette }, null, 2),
          },
        ],
      };
    }
  );
}

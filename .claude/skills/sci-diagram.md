---
name: sci-diagram
description: Create publication-quality scientific diagrams in OmniGraffle with IconPark icons, professional color palettes, and research-grade templates. Handles flowcharts, data pipelines, system architectures, PRISMA, CONSORT, and custom research diagrams.
---

# Scientific Diagram Builder for OmniGraffle

You create publication-quality scientific diagrams in OmniGraffle using the omnigraffle-mcp tools. Every diagram should look like it belongs in Nature, Science, or Cell.

## Workflow

1. **Parse the request** — identify diagram type, nodes, connections, and any special requirements
2. **Select palette** — use `get_palette` to load a journal-appropriate color scheme. Default to `nature` for general use
3. **Check templates** — use `get_diagram_template` if the request matches a known pattern (experimental_workflow, data_pipeline, prisma, etc.)
4. **Search icons** — use `search_icons` to find relevant IconPark icons for key nodes. Not every node needs an icon — use them for the 3-5 most important nodes
5. **Clear and set canvas** — `clear_canvas`, then `set_canvas_size` for the diagram scale
6. **Create shapes in batch** — use `create_shapes_batch` for all shapes at once. Include icons for key nodes via `create_node_with_icon`
7. **Connect shapes in batch** — use `connect_shapes_batch` for all connections
8. **Apply auto-layout** if connections form a clear hierarchy, then fine-tune positions with `update_graphic`
9. **Export** — `export_canvas` to PNG (for preview) and PDF (for publication)

## Design Rules

### Typography
- **Font**: `Helvetica Neue` or `Helvetica-Bold` for node labels
- **Size**: 13-16pt for node text, 10-11pt for connection labels, 18-20pt for title nodes
- Node text should be concise: 1-3 words ideal, never more than 5

### Shape Assignment
| Diagram element | Shape | Purpose |
|----------------|-------|---------|
| Process / Step | `RoundedRectangle` (corner_radius: 10-12) | Main workflow steps |
| Decision | `Diamond` | Yes/No branch points |
| Start / End | `Circle` | Terminal nodes |
| Data / Input | `HorizontalCylinder` | Data stores, databases |
| Document | `Rectangle` (no radius) | Reports, papers, files |
| Group / Module | Large `RoundedRectangle` (light fill, dashed stroke) | Container for related nodes |

### Color Strategy
- Use `primary` color for the main process flow
- Use `secondary` for parallel/alternative paths
- Use `accent` for important highlights or error paths
- Use `decision` for decision diamonds
- Use `terminal` for start/end circles
- Text on dark fills: use `text_light` (white)
- Text on light fills: use `text_dark`
- Connection labels: use `text_dark` or a muted gray

### Layout
- **Top-to-bottom**: Default for sequential workflows, flowcharts, PRISMA
- **Left-to-right**: Preferred for data pipelines, system architectures
- Spacing: 50-70pt vertical gap between nodes, 80-100pt horizontal gap
- Align center axes for vertical flows, align middle for horizontal flows
- Decision branches: "Yes" goes down (main path), "No" goes right (alternative)

### Icons (from IconPark)
- Use icons sparingly — 3-5 per diagram maximum
- Icon size: 28-36pt inside nodes, 48pt for standalone decorative icons
- Colorize icons to match their node's fill or use white on dark backgrounds
- Best icon categories for science: Charts, Datas, Connect, Edit, Hardware, Office

### Connections
- Default: `FilledArrow` head, no tail
- Line type: `orthogonal` for flowcharts, `curved` for organic diagrams
- Label important branches ("Yes"/"No", data flow names)
- Stroke thickness: 1.5-2pt for main flow, 1pt for secondary connections

## Palette Quick Reference

| Palette | Best for | Primary | Accent |
|---------|----------|---------|--------|
| `nature` | General science papers | Steel blue | Warm red |
| `science` | Bold research graphics | Bright blue | Red |
| `cell` | Biology, life sciences | Deep blue | Muted red |
| `lancet` | Clinical, medical | Ocean blue | Orange |
| `minimal` | Grayscale print | Dark gray | Blue |
| `vibrant` | Posters, presentations | Vivid blue | Pink-red |

## Template Quick Reference

| Template | Use case |
|----------|----------|
| `experimental_workflow` | Standard experiment: hypothesis → design → execution → analysis |
| `data_pipeline` | ETL / ML pipelines: sources → processing → output |
| `prisma` | Systematic review PRISMA flow diagram |
| `system_architecture` | Software/hardware system components |
| `ml_pipeline` | End-to-end machine learning workflow |
| `clinical_trial` | CONSORT clinical trial flow |

## Example: Creating a Research Flowchart

For a request like "create a flowchart showing a machine learning experiment":

1. Load `nature` palette
2. Get `experimental_workflow` template as reference
3. Search icons: "brain", "database", "chart-line", "robot"
4. Set canvas to 800×1200
5. Create nodes with colors from palette:
   - Hypothesis → primary color + brain icon
   - Data Collection → secondary color + database icon
   - Model Training → primary color + robot icon
   - Decision: "Accuracy OK?" → decision color
   - Results → accent color + chart-line icon
6. Connect all nodes with orthogonal lines
7. Export as PNG and PDF

# Demo: RAG-Enhanced LLM Pipeline

This diagram demonstrates all major features of the OmniGraffle MCP server, following the `omnigraffle-bindcraft` skill's design rules.

![RAG Pipeline](demo_rag_pipeline.png)

## Features demonstrated

| Feature | How it's used |
|---|---|
| **Nature Standard palette** | 7 semantic color categories across 10 boxes |
| **Hero node** | LLM Reasoning Core: larger (340×90), thicker stroke (2.5pt) |
| **Smart arrow routing** | Mixed straight / orthogonal / curved lines |
| **Hub magnets** | 6 distributed magnets on the central LLM Core node |
| **Feedback loops** | Dashed curved arrow from Tool Executor → LLM Core |
| **Arrow labels** | "classified", "context", "API calls", "results", "verify", "verified", "approved" |
| **Hop-over arcs** | `HopType.Round` on all connections |
| **Legend** | Color squares + arrow type explanation |
| **Title + description text** | Every box has bold title + description line |

## Color mapping

| Color | Role | Boxes |
|---|---|---|
| Blue | User / Interface | User Query, Final Response |
| Gray | Infrastructure | Query Analyzer |
| Amber | Control / Routing | Intent Router |
| Green | Data Retrieval | Knowledge Retrieval |
| Purple | Core Processing | LLM Reasoning Core (hero), Response Generator |
| Red | Verification | Evidence Checker, Safety Filter |
| Teal | External Tools | Tool Executor |

## How to recreate with Claude Code

```
You: Create a RAG pipeline diagram in OmniGraffle with 10 components:
     User Query, Query Analyzer, Intent Router, Knowledge Retrieval,
     LLM Reasoning Core (hero), Tool Executor, Evidence Checker,
     Response Generator, Safety Filter, Final Response.
     Use Nature Standard palette. Export to Desktop.
```

The `omnigraffle-bindcraft` skill will automatically:
1. Plan the layout (3-column, 5-row)
2. Assign semantic colors from the Nature Standard palette
3. Create all shapes with title + description text
4. Set magnets on the hub node (LLM Core)
5. Connect with smart routing (straight/orthogonal/curved)
6. Add legend and export

## MCP tools used

```
create_document          → new OmniGraffle document
set_canvas_size          → 1400×850 canvas
create_shapes_batch      → 11 shapes (title + 10 boxes)
set_magnets              → hub node magnets (3 calls)
run_omni_js              → 12 styled connections + legend
export_canvas            → PNG + PDF
```

## Arrow routing rules applied

| Connection | Type | Reason |
|---|---|---|
| User → Intent Router | `straight` | Same column, vertical |
| User → Query Analyzer | `orthogonal` | Cross-column diagonal |
| Retrieval → LLM Core | `orthogonal` | Cross-column |
| LLM Core → Tool Executor | `straight` | Same row |
| Tool Executor → LLM Core | `curved` + dashed | Feedback loop |
| Evidence → Response Gen | `orthogonal` | Cross-column |
| Safety → Final Response | `orthogonal` | Cross-column diagonal |

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ensureRunning, evalOmniJS, execJXA, execAppleScript } from "../bridge.js";

export function registerScriptTools(server: McpServer) {
  server.tool(
    "run_omni_js",
    "Execute arbitrary Omni Automation JavaScript inside OmniGraffle. The code runs in OmniGraffle's JS context with access to the full Omni Automation API. Use for operations not covered by other tools.",
    {
      code: z
        .string()
        .describe(
          "Omni Automation JavaScript code. Has access to `document`, `app`, `Canvas`, `Shape`, `Line`, `Color`, `Rect`, `Point`, `Size`, etc. Return a result by making the last expression a string (e.g. JSON.stringify({...}))."
        ),
    },
    async ({ code }) => {
      await ensureRunning();
      const result = await evalOmniJS(code);
      return { content: [{ type: "text" as const, text: result || "(no output)" }] };
    }
  );

  server.tool(
    "run_jxa",
    "Execute JXA (JavaScript for Automation) code via osascript. Use for operations that need the macOS scripting bridge, such as file system access combined with OmniGraffle control.",
    {
      code: z
        .string()
        .describe(
          'JXA code. Access OmniGraffle via Application("OmniGraffle"). Return a result as the last expression.'
        ),
    },
    async ({ code }) => {
      const result = await execJXA(code);
      return { content: [{ type: "text" as const, text: result || "(no output)" }] };
    }
  );

  server.tool(
    "run_applescript",
    "Execute AppleScript code. Use for operations that work better with AppleScript syntax.",
    {
      code: z.string().describe("AppleScript code to execute"),
    },
    async ({ code }) => {
      const result = await execAppleScript(code);
      return { content: [{ type: "text" as const, text: result || "(no output)" }] };
    }
  );
}

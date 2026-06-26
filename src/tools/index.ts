import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerDocumentTools } from "./document.js";
import { registerGraphicsTools } from "./graphics.js";
import { registerConnectionTools } from "./connections.js";
import { registerLayoutTools } from "./layout.js";
import { registerExportTools } from "./export.js";
import { registerScriptTools } from "./script.js";
import { registerIconTools } from "./icons.js";
import { registerPresetTools } from "./presets.js";

export function registerAllTools(server: McpServer) {
  registerDocumentTools(server);
  registerGraphicsTools(server);
  registerConnectionTools(server);
  registerLayoutTools(server);
  registerExportTools(server);
  registerScriptTools(server);
  registerIconTools(server);
  registerPresetTools(server);
}

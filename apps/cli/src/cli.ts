import { createBtsCli } from "./index";
import { startBtsMcpServer } from "./mcp";
import { maybePromptForUpdate } from "./utils/update-check";

const [, , command, ...args] = process.argv;

if (command === "mcp") {
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`Usage: leo-stack mcp

Start the Leo Stack MCP server over stdio.

This command is intended to be launched by an MCP client, for example:
  leo-stack mcp`);
    process.exit(0);
  }

  await startBtsMcpServer();
} else {
  await maybePromptForUpdate();
  await createBtsCli().run();
}

/* global process, URL */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const env = { ...process.env };
delete env.NO_COLOR;
delete env.FORCE_COLOR;
const cli = fileURLToPath(new URL("../node_modules/@playwright/test/cli.js", import.meta.url));
const result = spawnSync(process.execPath, [cli, "test"], { stdio: "inherit", env });
process.exitCode = result.status ?? 1;

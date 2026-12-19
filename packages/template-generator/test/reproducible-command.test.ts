import { expect, test } from "bun:test";

import { generateReproducibleCommand } from "../src/utils/reproducible-command";

for (const packageManager of ["bun", "pnpm", "npm"] as const) {
  test(`reproduces a ${packageManager} project with the Leo Stack CLI`, () => {
    const command = generateReproducibleCommand({
      projectName: "demo",
      relativePath: "demo",
      projectDir: "/demo",
      frontend: ["tanstack-router"],
      database: "sqlite",
      orm: "drizzle",
      auth: "better-auth",
      payments: "none",
      addons: ["turborepo", "portless"],
      theme: "violet-bloom",
      examples: [],
      git: true,
      install: false,
      dbSetup: "none",
      backend: "hono",
      runtime: "bun",
      api: "trpc",
      webDeploy: "none",
      serverDeploy: "none",
      packageManager,
    });

    expect(command).toContain("@opencoredev/leo-stack@latest create demo ");
    expect(command).toContain(`--package-manager ${packageManager}`);
    expect(command).toContain("--theme violet-bloom");
    expect(command).toContain("--addons turborepo portless");
  });
}

import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { $ } from "bun";

const ROOT = process.cwd();
const CLI_DIR = join(ROOT, "apps/cli");
const TYPES_DIR = join(ROOT, "packages/types");
const TEMPLATE_GENERATOR_DIR = join(ROOT, "packages/template-generator");
const OUT_DIR = join(ROOT, ".tmp/github-package/leo-stack");
const GITHUB_REGISTRY = "https://npm.pkg.github.com";
const PACKAGE_NAME = "@opencoredev/leo-stack";

type PackageJson = {
  name: string;
  version: string;
  description?: string;
  license?: string;
  type?: string;
  dependencies?: Record<string, string>;
};

function hasFlag(flag: string) {
  return process.argv.includes(flag);
}

function normalizeDependencies(dependencies: Record<string, string> | undefined, version: string) {
  const normalized: Record<string, string> = {};
  for (const [name, range] of Object.entries(dependencies ?? {})) {
    normalized[name] = range === "workspace:*" ? `^${version}` : range;
  }
  return normalized;
}

function mergeExternalDependencies(
  version: string,
  ...dependencyGroups: Array<Record<string, string> | undefined>
) {
  const merged: Record<string, string> = {};
  for (const dependencies of dependencyGroups) {
    for (const [name, range] of Object.entries(normalizeDependencies(dependencies, version))) {
      if (!name.startsWith("@better-t-stack/")) {
        merged[name] = range;
      }
    }
  }
  return merged;
}

async function writeBundledWorkspacePackage(
  packageDir: string,
  outPackageDir: string,
  packageJson: PackageJson & Record<string, unknown>,
  version: string,
) {
  await mkdir(outPackageDir, { recursive: true });
  await cp(join(packageDir, "dist"), join(outPackageDir, "dist"), { recursive: true });

  if (packageJson.files?.includes("templates-binary")) {
    await cp(join(packageDir, "templates-binary"), join(outPackageDir, "templates-binary"), {
      recursive: true,
    });
  }

  await writeFile(
    join(outPackageDir, "package.json"),
    `${JSON.stringify(
      {
        name: packageJson.name,
        version,
        description: packageJson.description,
        license: packageJson.license,
        type: packageJson.type,
        exports: packageJson.exports,
        dependencies: normalizeDependencies(
          packageJson.dependencies as Record<string, string> | undefined,
          version,
        ),
      },
      null,
      2,
    )}\n`,
  );
}

async function main() {
  const dryRun = hasFlag("--dry-run");
  const cliPackage = (await Bun.file(join(CLI_DIR, "package.json")).json()) as PackageJson;
  const typesPackage = (await Bun.file(join(TYPES_DIR, "package.json")).json()) as PackageJson &
    Record<string, unknown>;
  const templateGeneratorPackage = (await Bun.file(
    join(TEMPLATE_GENERATOR_DIR, "package.json"),
  ).json()) as PackageJson & Record<string, unknown>;
  const version = cliPackage.version;

  if (!dryRun && !process.env.NODE_AUTH_TOKEN && !process.env.GITHUB_TOKEN) {
    throw new Error(
      "Set NODE_AUTH_TOKEN or GITHUB_TOKEN with write:packages permission before publishing.",
    );
  }

  await $`bun run build:cli`;

  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });
  await cp(join(CLI_DIR, "dist"), join(OUT_DIR, "dist"), { recursive: true });
  await writeBundledWorkspacePackage(
    TYPES_DIR,
    join(OUT_DIR, "node_modules/@better-t-stack/types"),
    typesPackage,
    version,
  );
  await writeBundledWorkspacePackage(
    TEMPLATE_GENERATOR_DIR,
    join(OUT_DIR, "node_modules/@better-t-stack/template-generator"),
    templateGeneratorPackage,
    version,
  );
  await writeFile(
    join(OUT_DIR, "README.md"),
    `# Leo Stack\n\nOpinionated Better-T-Stack fork published for GitHub Packages.\n\n## Install\n\nConfigure the scope registry once:\n\n\`\`\`bash\nnpm config set @opencoredev:registry ${GITHUB_REGISTRY}\n\`\`\`\n\nThen install the CLI globally:\n\n\`\`\`bash\nnpm install -g ${PACKAGE_NAME}\nleo-stack create my-app\n\`\`\`\n\nOne-time execution also works after the scope registry is configured:\n\n\`\`\`bash\nnpx ${PACKAGE_NAME}@latest create my-app\n\`\`\`\n`,
  );

  const dependencies = {
    ...mergeExternalDependencies(
      version,
      typesPackage.dependencies,
      templateGeneratorPackage.dependencies,
      cliPackage.dependencies,
    ),
    "@better-t-stack/types": version,
    "@better-t-stack/template-generator": version,
  };

  const publishPackage = {
    name: PACKAGE_NAME,
    version,
    description:
      "Opinionated Better-T-Stack CLI with Portless local URLs and built-in tweakcn themes",
    keywords: [
      "leo-stack",
      "better-t-stack",
      "cli",
      "typescript",
      "fullstack",
      "portless",
      "tweakcn",
    ],
    homepage: "https://github.com/opencoredev/leo-stack",
    license: cliPackage.license ?? "MIT",
    repository: {
      type: "git",
      url: "git+https://github.com/opencoredev/leo-stack.git",
      directory: "apps/cli",
    },
    bin: {
      "leo-stack": "dist/cli.mjs",
    },
    files: ["dist", "README.md"],
    type: "module",
    exports:
      cliPackage.type === "module"
        ? {
            ".": {
              types: "./dist/index.d.mts",
              import: "./dist/index.mjs",
            },
            "./cli": {
              import: "./dist/cli.mjs",
            },
            "./virtual": {
              types: "./dist/virtual.d.mts",
              import: "./dist/virtual.mjs",
            },
          }
        : undefined,
    publishConfig: {
      registry: GITHUB_REGISTRY,
      access: "public",
    },
    bundledDependencies: Object.keys(dependencies).filter((name) => name !== "oxfmt"),
    dependencies,
  };

  await writeFile(join(OUT_DIR, "package.json"), `${JSON.stringify(publishPackage, null, 2)}\n`);
  await $`cd ${OUT_DIR} && npm install --omit=dev --ignore-scripts --package-lock=false --no-audit --no-fund`;
  await writeBundledWorkspacePackage(
    TYPES_DIR,
    join(OUT_DIR, "node_modules/@better-t-stack/types"),
    typesPackage,
    version,
  );
  await writeBundledWorkspacePackage(
    TEMPLATE_GENERATOR_DIR,
    join(OUT_DIR, "node_modules/@better-t-stack/template-generator"),
    templateGeneratorPackage,
    version,
  );

  if (dryRun) {
    await $`cd ${OUT_DIR} && npm pack --json`;
    console.log(`Dry run complete: ${OUT_DIR}`);
    return;
  }

  await $`cd ${OUT_DIR} && npm publish`;
  console.log(`Published ${PACKAGE_NAME}@${version} to ${GITHUB_REGISTRY}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

import type { ProjectConfig } from "@better-t-stack/types";

import type { VirtualFileSystem } from "../core/virtual-fs";
import { addPackageDependency } from "../utils/add-deps";

type PackageJson = {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  "lint-staged"?: Record<string, string | string[]>;
  [key: string]: unknown;
};

export function processAddonsDeps(vfs: VirtualFileSystem, config: ProjectConfig): void {
  if (!config.addons || config.addons.length === 0) return;

  const hasViteReactFrontend =
    config.frontend.includes("react-router") || config.frontend.includes("tanstack-router");
  const hasSolidFrontend = config.frontend.includes("solid");
  const hasPwaCompatibleFrontend = hasViteReactFrontend || hasSolidFrontend;

  if (config.addons.includes("turborepo")) {
    addPackageDependency({ vfs, packagePath: "package.json", devDependencies: ["turbo"] });
  }

  if (config.addons.includes("nx")) {
    addPackageDependency({ vfs, packagePath: "package.json", devDependencies: ["nx"] });
  }

  if (config.addons.includes("portless")) {
    addPackageDependency({ vfs, packagePath: "package.json", devDependencies: ["portless"] });
    applyPortlessScripts(vfs, config);
  }

  if (config.addons.includes("pwa") && hasPwaCompatibleFrontend) {
    const webPkgPath = "apps/web/package.json";
    if (vfs.exists(webPkgPath)) {
      addPackageDependency({
        vfs,
        packagePath: webPkgPath,
        dependencies: ["vite-plugin-pwa"],
        devDependencies: ["@vite-pwa/assets-generator"],
      });
      const webPkg = vfs.readJson<PackageJson>(webPkgPath);
      if (webPkg) {
        webPkg.scripts = { ...webPkg.scripts, "generate-pwa-assets": "pwa-assets-generator" };
        vfs.writeJson(webPkgPath, webPkg);
      }
    }
  }

  if (config.addons.includes("tauri")) {
    const webPkgPath = "apps/web/package.json";
    if (vfs.exists(webPkgPath)) {
      addPackageDependency({ vfs, packagePath: webPkgPath, devDependencies: ["@tauri-apps/cli"] });
      const webPkg = vfs.readJson<PackageJson>(webPkgPath);
      if (webPkg) {
        webPkg.scripts = {
          ...webPkg.scripts,
          tauri: "tauri",
          "desktop:dev": "tauri dev",
          "desktop:build": "tauri build",
        };
        vfs.writeJson(webPkgPath, webPkg);
      }
    }
  }
}

function getPortlessName(config: ProjectConfig, packagePath: string, packageName?: string) {
  const baseName = config.projectName.replace(/^@/, "").replace(/[^a-zA-Z0-9.-]+/g, "-");
  if (packagePath === "apps/web/package.json") return baseName;
  if (packagePath === "apps/server/package.json") return `api.${baseName}`;
  if (packagePath === "apps/native/package.json") return `native.${baseName}`;

  const shortName = packageName?.split("/").pop() ?? "app";
  return `${shortName}.${baseName}`.replace(/[^a-zA-Z0-9.-]+/g, "-");
}

function applyPortlessScripts(vfs: VirtualFileSystem, config: ProjectConfig) {
  for (const packagePath of [
    "apps/web/package.json",
    "apps/server/package.json",
    "apps/native/package.json",
  ]) {
    const pkgJson = vfs.readJson<PackageJson>(packagePath);
    if (!pkgJson?.scripts?.dev || pkgJson.scripts.dev === "portless") continue;

    pkgJson.scripts["dev:app"] = pkgJson.scripts["dev:app"] ?? pkgJson.scripts.dev;
    pkgJson.scripts.dev = "portless";
    pkgJson.portless = {
      ...(typeof pkgJson.portless === "object" && pkgJson.portless ? pkgJson.portless : {}),
      name: getPortlessName(config, packagePath, pkgJson.name),
      script: "dev:app",
    };

    vfs.writeJson(packagePath, pkgJson);
  }
}

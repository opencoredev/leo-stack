import { confirm, log, spinner } from "@clack/prompts";
import { execa } from "execa";
import pc from "picocolors";

import { getLatestCLIVersion } from "./get-latest-cli-version";

const PACKAGE_NAME = "@opencoredev/leo-stack";
const PACKAGE_REGISTRY = "https://npm.pkg.github.com";

type RegistryResponse = {
  "dist-tags"?: {
    latest?: string;
  };
};

function isInteractive() {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI);
}

function parseVersion(version: string) {
  const [major = 0, minor = 0, patch = 0] = version
    .replace(/^[^\d]*/, "")
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  return [major, minor, patch] as const;
}

function isNewerVersion(latest: string, current: string) {
  const latestParts = parseVersion(latest);
  const currentParts = parseVersion(current);

  for (let i = 0; i < latestParts.length; i++) {
    if (latestParts[i] > currentParts[i]) return true;
    if (latestParts[i] < currentParts[i]) return false;
  }

  return false;
}

async function fetchLatestVersion() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);

  try {
    const response = await fetch(`${PACKAGE_REGISTRY}/${encodeURIComponent(PACKAGE_NAME)}`, {
      signal: controller.signal,
      headers: { accept: "application/vnd.npm.install-v1+json" },
    });

    if (!response.ok) return null;

    const data = (await response.json()) as RegistryResponse;
    return data["dist-tags"]?.latest ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function maybePromptForUpdate() {
  if (!isInteractive()) return;
  if (process.env.LEO_STACK_UPDATE_CHECK === "0") return;

  const currentVersion = getLatestCLIVersion();
  const latestVersion = await fetchLatestVersion();

  if (!latestVersion || !isNewerVersion(latestVersion, currentVersion)) return;

  const shouldUpdate = await confirm({
    message: `A newer Leo Stack CLI is available (${currentVersion} -> ${latestVersion}). Update now?`,
    initialValue: true,
  });

  if (shouldUpdate !== true) {
    log.info(
      pc.dim(
        `Update later with: npm config set @opencoredev:registry ${PACKAGE_REGISTRY} && npm install -g ${PACKAGE_NAME}@latest`,
      ),
    );
    return;
  }

  const s = spinner();
  s.start(`Updating ${PACKAGE_NAME}...`);

  try {
    await execa("npm", ["config", "set", "@opencoredev:registry", PACKAGE_REGISTRY], {
      stdio: "ignore",
    });
    await execa("npm", ["install", "-g", `${PACKAGE_NAME}@latest`], { stdio: "ignore" });
    s.stop(`Updated ${PACKAGE_NAME} to ${latestVersion}. Restart this command to use it.`);
    process.exit(0);
  } catch {
    s.stop("Update failed");
    log.warn(
      `Run this manually: npm config set @opencoredev:registry ${PACKAGE_REGISTRY} && npm install -g ${PACKAGE_NAME}@latest`,
    );
  }
}

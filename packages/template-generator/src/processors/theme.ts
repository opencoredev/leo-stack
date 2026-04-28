import type { ProjectConfig } from "@better-t-stack/types";

import type { VirtualFileSystem } from "../core/virtual-fs";
import { DEFAULT_THEME_ID, themePresets, type ThemeStyleProps } from "../utils/theme-presets";

const THEME_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const;

function mergeStyles(
  styles: Partial<ThemeStyleProps> | undefined,
  fallback: Partial<ThemeStyleProps>,
) {
  return { ...fallback, ...styles };
}

function toVars(styles: Record<string, string>) {
  return THEME_TOKENS.map((token) => `  --${token}: ${styles[token]};`).join("\n");
}

function generateThemeCss(config: ProjectConfig) {
  const preset = themePresets[config.theme] ?? themePresets[DEFAULT_THEME_ID];
  const fallback = themePresets[DEFAULT_THEME_ID];
  const light = mergeStyles(preset.styles.light, fallback.styles.light);
  const dark = mergeStyles(preset.styles.dark, fallback.styles.dark);
  const fontSans = light["font-sans"] ?? "Inter, sans-serif";
  const fontMono = light["font-mono"] ?? "JetBrains Mono, monospace";
  const fontSerif = light["font-serif"] ?? "Source Serif 4, serif";
  const radius = light.radius ?? "0.375rem";

  return `@import 'tailwindcss';
@import 'tw-animate-css';
@import 'shadcn/tailwind.css';
@source "../../../apps/**/*.{ts,tsx}";
@source "../**/*.{ts,tsx}";

@custom-variant dark (&:is(.dark *));

:root {
${toVars(light as Record<string, string>)}
  --radius: ${radius};
}

.dark {
${toVars(dark as Record<string, string>)}
  --radius: ${dark.radius ?? radius};
}

@theme inline {
  --font-sans: ${fontSans};
  --font-mono: ${fontMono};
  --font-serif: ${fontSerif};
  --color-sidebar-ring: var(--sidebar-ring);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar: var(--sidebar);
  --color-chart-5: var(--chart-5);
  --color-chart-4: var(--chart-4);
  --color-chart-3: var(--chart-3);
  --color-chart-2: var(--chart-2);
  --color-chart-1: var(--chart-1);
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-border: var(--border);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent: var(--accent);
  --color-muted-foreground: var(--muted-foreground);
  --color-muted: var(--muted);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary: var(--secondary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary: var(--primary);
  --color-popover-foreground: var(--popover-foreground);
  --color-popover: var(--popover);
  --color-card-foreground: var(--card-foreground);
  --color-card: var(--card);
  --color-foreground: var(--foreground);
  --color-background: var(--background);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --radius-2xl: calc(var(--radius) + 8px);
  --radius-3xl: calc(var(--radius) + 12px);
  --radius-4xl: calc(var(--radius) + 16px);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply font-sans bg-background text-foreground;
  }
  html {
    @apply font-sans;
  }
}
`;
}

export function processTheme(vfs: VirtualFileSystem, config: ProjectConfig): void {
  if (!vfs.exists("packages/ui/src/styles/globals.css")) return;
  vfs.writeFile("packages/ui/src/styles/globals.css", generateThemeCss(config));
}

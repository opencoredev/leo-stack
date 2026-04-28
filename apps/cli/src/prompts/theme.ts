import { DEFAULT_THEME_ID, ThemeSchema, type Theme } from "../types";
import { UserCancelledError } from "../utils/errors";
import { isCancel, navigableSelect } from "./navigable";

function formatThemeLabel(theme: Theme) {
  return theme
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function getThemeChoice(theme?: Theme) {
  if (theme !== undefined) return theme;

  const response = await navigableSelect<Theme>({
    message: "Select theme",
    options: ThemeSchema.options.map((value) => ({
      value,
      label: formatThemeLabel(value),
      hint: value === DEFAULT_THEME_ID ? "Default opinionated theme" : value,
    })),
    initialValue: DEFAULT_THEME_ID,
  });

  if (isCancel(response)) throw new UserCancelledError({ message: "Operation cancelled" });

  return response;
}

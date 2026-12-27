import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { View, useColorScheme as useSystemColorScheme } from "react-native";
import { colorScheme as nativewindColorScheme, vars } from "nativewind";

import { SchemeColors, type ColorScheme } from "@/constants/theme";
import {
  getThemePreference,
  getEffectiveTheme,
  setThemePreference as saveThemePreference,
  type ThemeMode,
} from "@/lib/theme-preference-service";

type ThemeContextValue = {
  /** The colours on screen right now */
  colorScheme: ColorScheme;
  /** What the user picked: light, dark or follow the phone */
  themePreference: ThemeMode;
  setThemePreference: (preference: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme: ColorScheme = useSystemColorScheme() === "dark" ? "dark" : "light";
  const [themePreference, setThemePreferenceState] = useState<ThemeMode>("system");
  // Worked out from the choice and the phone setting, so it can never go stale
  const colorScheme = getEffectiveTheme(themePreference, systemScheme);

  const applyPreference = useCallback((preference: ThemeMode) => {
    // "system" removes any forced light/dark, so the app follows the phone again
    nativewindColorScheme.set(preference);
    setThemePreferenceState(preference);
  }, []);

  // Apply the saved choice on startup
  useEffect(() => {
    getThemePreference().then(applyPreference);
  }, [applyPreference]);

  const setThemePreference = useCallback(
    (preference: ThemeMode) => {
      applyPreference(preference);
      void saveThemePreference(preference);
    },
    [applyPreference]
  );

  // Web only: keep the page's CSS variables in step
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.dataset.theme = colorScheme;
    root.classList.toggle("dark", colorScheme === "dark");
    Object.entries(SchemeColors[colorScheme]).forEach(([token, value]) => {
      root.style.setProperty(`--color-${token}`, value);
    });
  }, [colorScheme]);

  const themeVariables = useMemo(
    () =>
      vars({
        "color-primary": SchemeColors[colorScheme].primary,
        "color-background": SchemeColors[colorScheme].background,
        "color-surface": SchemeColors[colorScheme].surface,
        "color-foreground": SchemeColors[colorScheme].foreground,
        "color-muted": SchemeColors[colorScheme].muted,
        "color-border": SchemeColors[colorScheme].border,
        "color-success": SchemeColors[colorScheme].success,
        "color-warning": SchemeColors[colorScheme].warning,
        "color-error": SchemeColors[colorScheme].error,
      }),
    [colorScheme]
  );

  const value = useMemo(
    () => ({
      colorScheme,
      themePreference,
      setThemePreference,
    }),
    [colorScheme, themePreference, setThemePreference]
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVariables]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeContext must be used within ThemeProvider");
  }
  return ctx;
}

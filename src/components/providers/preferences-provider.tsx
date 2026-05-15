"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";

import { copy } from "@/lib/content";
import type { Locale, Theme } from "@/lib/domain";

type PreferencesContextValue = {
  locale: Locale;
  setLocale: (value: Locale) => void;
  theme: Theme;
  setTheme: (value: Theme) => void;
  dictionary: (typeof copy)[Locale];
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const STORAGE_THEME_KEY = "atelier-theme";
const STORAGE_LOCALE_KEY = "atelier-locale";

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") {
      return "light";
    }

    const savedTheme = window.localStorage.getItem(STORAGE_THEME_KEY) as Theme | null;
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "light";
  });
  const [locale] = useState<Locale>("en");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(STORAGE_LOCALE_KEY, locale);
  }, [locale]);

  const value = useMemo(
    () => ({
      locale,
      setLocale: () => {},
      theme,
      setTheme,
      dictionary: copy[locale]
    }),
    [locale, theme]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }

  return context;
}

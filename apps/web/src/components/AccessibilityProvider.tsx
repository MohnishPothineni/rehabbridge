"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/types";

interface AccessibilityContextValue {
  largeText: boolean;
  setLargeText: (enabled: boolean) => void;
  toggleLargeText: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [largeText, setLargeText] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>("en");

  useEffect(() => {
    try {
      const savedSize = window.localStorage.getItem("rehabbridge_large_text");
      if (savedSize === "true") {
        setLargeText(true);
        document.documentElement.setAttribute("data-large-text", "true");
      }
      const savedLang = window.localStorage.getItem("rehabbridge_lang") as LanguageCode | null;
      if (savedLang && ["en", "es", "fr", "hi", "ar"].includes(savedLang)) {
        setLanguage(savedLang);
        document.documentElement.dir = savedLang === "ar" ? "rtl" : "ltr";
        document.documentElement.lang = savedLang;
      }
    } catch {
      // Storage unavailable in restricted browsing contexts.
    }
  }, []);

  const applyLargeText = (next: boolean) => {
    setLargeText(next);
    if (next) {
      document.documentElement.setAttribute("data-large-text", "true");
    } else {
      document.documentElement.removeAttribute("data-large-text");
    }
    try {
      window.localStorage.setItem("rehabbridge_large_text", String(next));
    } catch {
      // Ignore storage write errors.
    }
  };

  const toggleLargeText = () => {
    setLargeText((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.setAttribute("data-large-text", "true");
      } else {
        document.documentElement.removeAttribute("data-large-text");
      }
      try {
        window.localStorage.setItem("rehabbridge_large_text", String(next));
      } catch {
        // Ignore storage write errors.
      }
      return next;
    });
  };

  const handleSetLanguage = (lang: LanguageCode) => {
    setLanguage(lang);
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem("rehabbridge_lang", lang);
    } catch {
      // Ignore storage write errors.
    }
  };

  return (
    <AccessibilityContext.Provider
      value={{
        largeText,
        setLargeText: applyLargeText,
        toggleLargeText,
        language,
        setLanguage: handleSetLanguage,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error("useAccessibility must be used inside AccessibilityProvider");
  }
  return ctx;
}

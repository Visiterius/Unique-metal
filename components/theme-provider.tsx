"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Wraps the app with next-themes so the whole site can switch between light
 * ("day") and dark ("night"). Uses the `class` strategy: it toggles a `dark`
 * class on <html>, which Tailwind v4's dark variant keys off (see globals.css).
 */
export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}

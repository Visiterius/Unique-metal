import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { nl } from "@/lib/i18n/nl";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${nl.app.name} — ${nl.app.lab}`,
  description: nl.app.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // translate="no": the UI is already Dutch. This stops browser auto-translate
    //   (Google Translate) from rewriting text nodes, which otherwise breaks
    //   React's DOM updates ("insertBefore ... not a child of this node").
    // suppressHydrationWarning: some browser extensions inject attributes on
    //   <html>/<body> before React hydrates; this silences those harmless warnings.
    <html
      lang="nl"
      translate="no"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} notranslate h-full antialiased`}
    >
      <body
        className="min-h-full flex flex-col bg-background text-foreground"
        suppressHydrationWarning
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          {/* Toast notifications (status changed, errors, etc.) */}
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";

import { ThemeSync } from "@/components/ThemeSync";
import { themeInitScript } from "@/lib/settings";

import "./globals.css";

export const metadata: Metadata = {
  title: "Trakko · Traccia le tue spedizioni",
  description: "Incolla il codice di una spedizione: Trakko riconosce il corriere e ti mostra dove si trova il pacco.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f11" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="it"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}

import { SafeHTML } from "@/components/ui/safe-html";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/providers/query-provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Ofijan CMS",
  description: "Content Management System for Ofijan Educational Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  if (typeof window !== 'undefined') {
                    if (!window.matchMedia) {
                      window.matchMedia = function(query) {
                        return {
                          matches: false,
                          media: query,
                          onchange: null,
                          addListener: function() {},
                          removeListener: function() {},
                          addEventListener: function() {},
                          removeEventListener: function() {},
                          dispatchEvent: function() { return false; },
                        };
                      };
                    } else {
                      var originalMatchMedia = window.matchMedia;
                      window.matchMedia = function(query) {
                        var mql = originalMatchMedia(query);
                        if (!mql) {
                          return {
                            matches: false,
                            media: query,
                            onchange: null,
                            addListener: function() {},
                            removeListener: function() {},
                            addEventListener: function() {},
                            removeEventListener: function() {},
                            dispatchEvent: function() { return false; },
                          };
                        }
                        if (!mql.addListener) {
                          mql.addListener = function(listener) { mql.addEventListener("change", listener); };
                          mql.removeListener = function(listener) { mql.removeEventListener("change", listener); };
                        }
                        return mql;
                      };
                    }
                    console.log("[Polyfill] matchMedia/addListener early-patched");
                  }
                } catch(e) { console.error("[Polyfill] early-patch failed", e); }
              })();
            `
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased`}
      >
        <QueryProvider>
          {children}
          <Toaster />
        </QueryProvider>
      </body>
    </html>
  );
}

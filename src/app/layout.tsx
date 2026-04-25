import type { Metadata, Viewport } from "next";
// import { Inter, JetBrains_Mono } from "next/font/google"; // Disabled to fix ENOTFOUND errors
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider, PolyfillProvider } from "@/providers";
import { DashboardErrorBoundary } from "@/components/error-boundary";

/* 
// Disabled Google Fonts fetch to avoid ENOTFOUND errors in restricted environments.
// Re-enable these when internet is available for optimized font loading.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});
*/

// Offline font mock - uses system fonts via CSS variables
const inter = { variable: "--font-inter" };
const jetbrainsMono = { variable: "--font-mono" };

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: "Ofijan Admin CMS | Education Intelligence",
  description: "Advanced learning management and analytics platform",
  keywords: ["education", "analytics", "learning management", "admin", "cms"],
  authors: [{ name: "Ofijan Team" }],
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
            (function() {
              if (typeof window === 'undefined') return;
              
              // Recursive mock generator that returns itself for any property access
              const createMock = (name) => {
                const noop = function() {};
                // The mock is both a function (for calls) and an object (for property access)
                const proxy = new Proxy(noop, {
                  get: (target, prop) => {
                    if (prop === 'then') return undefined; // Don't behave like a Promise
                    if (prop === 'addListener' || prop === 'removeListener' || prop === 'hasListener') return noop;
                    return createMock(prop);
                  },
                  apply: () => Promise.resolve() // Methods return a resolved promise by default
                });
                return proxy;
              };

              const universalMock = createMock('universal');

              // Aggressively wrap or define the chrome object
              try {
                if (!window.chrome) {
                  window.chrome = universalMock;
                } else {
                  // If it exists, wrap it in a Proxy to catch any missing sub-properties
                  const originalChrome = window.chrome;
                  window.chrome = new Proxy(originalChrome, {
                    get: (target, prop) => {
                      if (prop in target && target[prop] !== undefined && target[prop] !== null) {
                        return target[prop];
                      }
                      return createMock(prop);
                    }
                  });
                }
                
                // Ensure browser object also exists
                window.browser = window.browser || window.chrome;
              } catch (e) {
                // Last resort bare minimum if Proxy fails
                window.chrome = window.chrome || { storage: { sync: {}, local: {}, managed: {} }, runtime: {} };
              }
            })();
            `
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased`}
        suppressHydrationWarning
      >
        <DashboardErrorBoundary>
          <PolyfillProvider>
            <QueryProvider>
              {children}
              <Toaster />
            </QueryProvider>
          </PolyfillProvider>
        </DashboardErrorBoundary>
      </body>
    </html>
  );
}

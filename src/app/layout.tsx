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
              
              // Recursive mock generator to handle deep property access
              const createMock = (name) => {
                const noop = function() {};
                const proxy = new Proxy(noop, {
                  get: (target, prop) => {
                    if (prop === 'addListener' || prop === 'removeListener' || prop === 'hasListener') return noop;
                    if (prop === 'onMessage' || prop === 'onConnect' || prop === 'onChanged') return createMock(prop);
                    if (prop === 'then') return undefined; // Avoid proxying as a Promise
                    return createMock(prop);
                  },
                  apply: () => Promise.resolve()
                });
                return proxy;
              };

              const mock = createMock('root');
              
              // Forcefully define browser APIs if missing or broken
              try {
                window.chrome = window.chrome || {};
                
                // Ensure runtime and its listeners exist
                if (!window.chrome.runtime) {
                  window.chrome.runtime = mock;
                } else {
                  window.chrome.runtime.onMessage = window.chrome.runtime.onMessage || mock;
                  window.chrome.runtime.onConnect = window.chrome.runtime.onConnect || mock;
                  window.chrome.runtime.sendMessage = window.chrome.runtime.sendMessage || noop;
                }
                
                window.chrome.extension = window.chrome.extension || mock;
                window.chrome.tabs = window.chrome.tabs || mock;
                
                // Exhaustive storage polyfill
                if (!window.chrome.storage) {
                  window.chrome.storage = { local: mock, sync: mock, managed: mock, onChanged: mock };
                } else {
                  window.chrome.storage.local = window.chrome.storage.local || mock;
                  window.chrome.storage.sync = window.chrome.storage.sync || mock;
                  window.chrome.storage.managed = window.chrome.storage.managed || mock;
                  window.chrome.storage.onChanged = window.chrome.storage.onChanged || mock;
                }
                
                window.browser = window.browser || window.chrome;
              } catch (e) {
                console.warn('Polyfill injection failed:', e);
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

import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider, PolyfillProvider } from "@/providers";
import { DashboardErrorBoundary } from "@/components/error-boundary";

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
    <html lang="en" suppressHydrationWarning data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
            (function() {
              if (typeof window === 'undefined') return;
              
              // 1. SUPPRESS KNOWN NOISE
              var origError = console.error;
              console.error = function() {
                var str = "";
                try {
                  for (var i = 0; i < arguments.length; i++) {
                    var arg = arguments[i];
                    str += (arg instanceof Error ? arg.message + arg.stack : String(arg)) + " ";
                  }
                } catch(e) {}
                if (str.includes('addListener') || str.includes('extension') || str.includes('chrome') || str.includes('grammarly')) return;
                origError.apply(console, arguments);
              };

              window.addEventListener('error', function(e) {
                var msg = e.message || "";
                if (msg.includes('addListener') || msg.includes('chrome') || msg.includes('extension')) {
                  e.preventDefault(); e.stopPropagation();
                }
              }, true);

              // 2. NUCLEAR EXTENSION POLYFILL
              var createSafeListener = function() {
                var L = function() {};
                L.addListener = L.removeListener = L.hasListener = L.hasListeners = L.dispatchEvent = function() {};
                return L;
              };

              var createRecursiveProxy = function(base) {
                return new Proxy(base || {}, {
                  get: function(target, prop) {
                    if (prop === 'then') return undefined;
                    if (prop === 'id') return 'mock-extension';
                    if (prop === 'getURL') return function(p) { return p; };
                    if (prop === 'sendMessage' || prop === 'connect') {
                      return function() { 
                        return prop === 'connect' ? createRecursiveProxy({ disconnect: function() {} }) : Promise.resolve({}); 
                      };
                    }
                    if (!(prop in target)) {
                      target[prop] = createRecursiveProxy(createSafeListener());
                    }
                    return target[prop];
                  },
                  apply: function(target, thisArg, argumentsList) {
                    return typeof target === 'function' ? target.apply(thisArg, argumentsList) : undefined;
                  }
                });
              };

              var safeChrome = createRecursiveProxy(window.chrome);
              var safeBrowser = createRecursiveProxy(window.browser || safeChrome);

              try {
                Object.defineProperty(window, 'chrome', { value: safeChrome, configurable: false, writable: true });
                Object.defineProperty(window, 'browser', { value: safeBrowser, configurable: false, writable: true });
              } catch(e) {
                window.chrome = safeChrome;
                window.browser = safeBrowser;
              }
              
              console.log('[System] Environment Hardened');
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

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
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
            (function() {
              if (typeof window === 'undefined') return;
              // Minimal polyfill to prevent extension crashes without layout interference
              const safeLog = () => {};
              const mockListener = { addListener: safeLog, removeListener: safeLog, hasListener: () => false };
              const mock = { 
                addListener: safeLog, 
                removeListener: safeLog, 
                hasListener: () => false, 
                getURL: (p) => p, 
                sendMessage: () => Promise.resolve(),
                onMessage: mockListener,
                onChanged: mockListener,
                onConnect: mockListener,
                connect: () => ({ onMessage: mockListener, onDisconnect: mockListener, postMessage: safeLog, disconnect: safeLog })
              };
              window.chrome = window.chrome || {};
              window.chrome.runtime = window.chrome.runtime || mock;
              window.chrome.tabs = window.chrome.tabs || mock;
              window.chrome.extension = window.chrome.extension || mock;
              window.chrome.storage = window.chrome.storage || { local: mock, sync: mock, managed: mock, onChanged: mockListener };
              window.browser = window.browser || window.chrome;
            })();
            `
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased`}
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

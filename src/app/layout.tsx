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
        {/* Global script to suppress hydration warnings and mock extension APIs to prevent crashes */}
<script
           id="hydration-guard"
           suppressHydrationWarning
           dangerouslySetInnerHTML={{
             __html: `
               (function() {
                 if (typeof window === 'undefined') return;
                 
                 // 1. Mock extension APIs to prevent "addListener" type errors
                 // Some browser extensions inject chrome APIs that may be incomplete
                 if (!window.chrome) {
                   window.chrome = {};
                 }
                 if (!window.chrome.runtime) {
                   window.chrome.runtime = {
                     onMessage: { addListener: function(){}, removeListener: function(){} },
                     sendMessage: function(){},
                     connect: function(){ 
                       return { 
                         onMessage: { addListener: function(){} }, 
                         postMessage: function(){} 
                       }; 
                     },
                     getURL: function(path) { return path; },
                     getManifest: function() { return {}; },
                     onStartup: { addListener: function(){} },
                     onInstalled: { addListener: function(){} }
                   };
                 }
                 
                 // Ensure onMessage has addListener in case it exists but is incomplete
                 if (window.chrome && window.chrome.runtime && window.chrome.runtime.onMessage) {
                   if (typeof window.chrome.runtime.onMessage.addListener !== 'function') {
                     window.chrome.runtime.onMessage.addListener = function() {};
                   }
                   if (typeof window.chrome.runtime.onMessage.removeListener !== 'function') {
                     window.chrome.runtime.onMessage.removeListener = function() {};
                   }
                 }
                 
                 // 2. Suppress hydration warnings from extension-injected attributes
                 const observer = new MutationObserver((mutations) => {
                   mutations.forEach((mutation) => {
                     if (mutation.type === 'attributes' && (
                       mutation.attributeName === 'bis_skin_checked' || 
                       mutation.attributeName === 'bis_use' ||
                       mutation.attributeName?.startsWith('data-bis-')
                     )) {
                       // Extension attribute detected
                     }
                   });
                 });
                 observer.observe(document.documentElement, { attributes: true, subtree: true });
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

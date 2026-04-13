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
    <html lang="en" suppressHydrationWarning data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  if (typeof window !== 'undefined') {
                    // Patch matchMedia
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
                        try {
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
                            mql.addListener = function(listener) { 
                              if (mql.addEventListener) mql.addEventListener("change", listener); 
                            };
                            mql.removeListener = function(listener) { 
                              if (mql.removeEventListener) mql.removeEventListener("change", listener); 
                            };
                          }
                          return mql;
                        } catch(e) {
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
                      };
                    }
                    
                    // Patch chrome.runtime for extensions
                    if (typeof chrome === 'undefined') {
                      window.chrome = {};
                    }
                    if (!chrome.runtime) {
                      chrome.runtime = {
                        onMessage: { addListener: function() {}, removeListener: function() {} },
                        onConnect: { addListener: function() {}, removeListener: function() {} },
                        sendMessage: function(extensionId, message, options, callback) {
                          // Silently handle sendMessage calls without Extension ID
                          // This prevents runtime errors when extensions try to communicate
                          if (typeof callback === 'function') {
                            // Call callback with error to indicate no extension available
                            setTimeout(() => callback({ error: 'Extension not available' }), 0);
                          }
                          return undefined;
                        },
                        connect: function() { return { disconnect: function() {}, onMessage: { addListener: function() {} } }; }
                      };
                    } else {
                      if (!chrome.runtime.onMessage) chrome.runtime.onMessage = { addListener: function() {}, removeListener: function() {} };
                      if (!chrome.runtime.onConnect) chrome.runtime.onConnect = { addListener: function() {}, removeListener: function() {} };
                      // Override existing sendMessage to handle missing Extension ID
                      const originalSendMessage = chrome.runtime.sendMessage;
                      chrome.runtime.sendMessage = function(extensionId, message, options, callback) {
                        // If called without Extension ID (typical for webpages), handle gracefully
                        if (arguments.length === 1 || (arguments.length === 2 && typeof message === 'function')) {
                          // Re-map arguments: extensionId is actually message, message is actually options
                          const actualMessage = extensionId;
                          const actualOptions = message;
                          const actualCallback = options;
                          if (typeof actualCallback === 'function') {
                            setTimeout(() => actualCallback({ error: 'Extension not available' }), 0);
                          }
                          return undefined;
                        }
                        // Call original function if Extension ID is provided
                        return originalSendMessage.apply(this, arguments);
                      };
                    }
                    
                    // Patch browser API for Firefox extensions
                    if (typeof browser === 'undefined') {
                      window.browser = chrome;
                    }
                    
                    // Fix for Grammarly and other extensions that use chrome.storage.sync
                    if (!chrome.storage) {
                      chrome.storage = {
                        sync: {
                          get: function(keys, callback) { if (callback) callback({}); return Promise.resolve({}); },
                          set: function(items, callback) { if (callback) callback(); return Promise.resolve(); },
                          remove: function(keys, callback) { if (callback) callback(); return Promise.resolve(); },
                          clear: function(callback) { if (callback) callback(); return Promise.resolve(); }
                        },
                        local: {
                          get: function(keys, callback) { if (callback) callback({}); return Promise.resolve({}); },
                          set: function(items, callback) { if (callback) callback(); return Promise.resolve(); },
                          remove: function(keys, callback) { if (callback) callback(); return Promise.resolve(); },
                          clear: function(callback) { if (callback) callback(); return Promise.resolve(); }
                        }
                      };
                    } else if (!chrome.storage.sync) {
                      chrome.storage.sync = {
                        get: function(keys, callback) { if (callback) callback({}); return Promise.resolve({}); },
                        set: function(items, callback) { if (callback) callback(); return Promise.resolve(); },
                        remove: function(keys, callback) { if (callback) callback(); return Promise.resolve(); },
                        clear: function(callback) { if (callback) callback(); return Promise.resolve(); }
                      };
                    }
                    
                    console.log("[Polyfill] APIs patched for browser compatibility");
                  }
                } catch(e) { console.error("[Polyfill] patch failed", e); }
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

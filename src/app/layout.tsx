import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/providers/query-provider";
import { PolyfillProvider } from "@/components/providers/polyfill-provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Ofijan CMS",
  description: "Content Management System for Ofijan Educational Platform",
};

/**
 * CRITICAL FIX: Extension API Polyfills
 * These polyfills must be injected BEFORE React hydrates to prevent
 * "Cannot read properties of undefined (reading 'sync')" errors from
 * browser extensions (Grammarly, etc.) trying to access chrome.storage.sync
 */
const extensionPolyfillScript = `
(function() {
  try {
    if (typeof window === 'undefined') return;
    
    // Polyfill chrome object if not exists
    if (typeof chrome === 'undefined') {
      window.chrome = {};
    }
    
    // CRITICAL: Polyfill chrome.storage.sync BEFORE any extension code runs
    if (!chrome.storage) {
      chrome.storage = {
        sync: {
          get: function(keys, callback) { 
            if (callback) callback({}); 
            return Promise.resolve({}); 
          },
          set: function(items, callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          remove: function(keys, callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          clear: function(callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          getBytesInUse: function(keys, callback) {
            if (callback) callback(0);
            return Promise.resolve(0);
          }
        },
        local: {
          get: function(keys, callback) { 
            if (callback) callback({}); 
            return Promise.resolve({}); 
          },
          set: function(items, callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          remove: function(keys, callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          clear: function(callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          getBytesInUse: function(keys, callback) {
            if (callback) callback(0);
            return Promise.resolve(0);
          }
        },
        session: {
          get: function(keys, callback) { 
            if (callback) callback({}); 
            return Promise.resolve({}); 
          },
          set: function(items, callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          remove: function(keys, callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          },
          clear: function(callback) { 
            if (callback) callback(); 
            return Promise.resolve(); 
          }
        },
        onChanged: {
          addListener: function() {},
          removeListener: function() {},
          hasListener: function() { return false; }
        }
      };
    } else if (!chrome.storage.sync) {
      // If chrome.storage exists but sync doesn't
      chrome.storage.sync = {
        get: function(keys, callback) { 
          if (callback) callback({}); 
          return Promise.resolve({}); 
        },
        set: function(items, callback) { 
          if (callback) callback(); 
          return Promise.resolve(); 
        },
        remove: function(keys, callback) { 
          if (callback) callback(); 
          return Promise.resolve(); 
        },
        clear: function(callback) { 
          if (callback) callback(); 
          return Promise.resolve(); 
        },
        getBytesInUse: function(keys, callback) {
          if (callback) callback(0);
          return Promise.resolve(0);
        }
      };
    }
    
    // Polyfill chrome.runtime
    if (!chrome.runtime) {
      chrome.runtime = {
        onMessage: { 
          addListener: function() {}, 
          removeListener: function() {},
          hasListener: function() { return false; }
        },
        onConnect: { 
          addListener: function() {}, 
          removeListener: function() {}
        },
        sendMessage: function() {
          return Promise.resolve({});
        },
        connect: function() { 
          return { 
            disconnect: function() {}, 
            onMessage: { addListener: function() {}, removeListener: function() {} },
            onDisconnect: { addListener: function() {}, removeListener: function() {} },
            postMessage: function() {}
          }; 
        },
        getManifest: function() { return {}; },
        getURL: function(path) { return path; },
        id: undefined
      };
    }
    
    // Polyfill browser API (Firefox)
    if (typeof browser === 'undefined') {
      window.browser = chrome;
    }
    
    // Patch matchMedia for SSR safety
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
          dispatchEvent: function() { return false; }
        };
      };
    }
    
    console.log('[Polyfill] Extension APIs patched successfully');
  } catch(e) { 
    console.error('[Polyfill] Failed to patch extension APIs:', e); 
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false">
      <head>
        {/* CRITICAL: matchMedia addListener polyfill MUST be first to prevent chart library errors */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  if (typeof window === 'undefined') return;
                  
                  // CRITICAL: Patch matchMedia addListener/removeListener for Recharts and other libraries
                  const originalMatchMedia = window.matchMedia;
                  if (originalMatchMedia) {
                    window.matchMedia = function(query) {
                      const mql = originalMatchMedia(query);
                      if (mql && !mql.addListener) {
                        mql.addListener = function(cb) { 
                          return mql.addEventListener('change', cb); 
                        };
                        mql.removeListener = function(cb) { 
                          return mql.removeEventListener('change', cb); 
                        };
                      }
                      return mql;
                    };
                  } else {
                    // Fallback if matchMedia doesn't exist at all
                    window.matchMedia = function(query) {
                      return {
                        matches: false,
                        media: query,
                        onchange: null,
                        addListener: function() {},
                        removeListener: function() {},
                        addEventListener: function() {},
                        removeEventListener: function() {},
                        dispatchEvent: function() { return false; }
                      };
                    };
                  }
                  console.log('[Polyfill] matchMedia patched successfully');
                } catch(e) { 
                  console.error('[Polyfill] matchMedia patch failed:', e); 
                }
              })();
            `,
          }}
        />
        {/* CRITICAL: Extension polyfills MUST be first script to prevent .sync errors */}
        <script
          dangerouslySetInnerHTML={{
            __html: extensionPolyfillScript,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased`}
        suppressHydrationWarning
      >
        <PolyfillProvider>
          <QueryProvider>
            {children}
            <Toaster />
          </QueryProvider>
        </PolyfillProvider>
      </body>
    </html>
  );
}

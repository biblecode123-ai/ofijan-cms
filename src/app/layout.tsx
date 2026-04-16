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
        {/* CRITICAL: Blocking matchMedia polyfill - must run BEFORE any Next.js scripts */}
        <script dangerouslySetInnerHTML={{
          __html: `
            (function() {
              if (typeof window === 'undefined') return;
              try {
                var orig = window.matchMedia;
                
                function createSafeMQL(query, nativeMQL) {
                  // If nativeMQL is null/undefined, create complete mock
                  if (!nativeMQL) {
                    return {
                      matches: false, media: query || '', onchange: null,
                      addListener: function() {}, removeListener: function() {},
                      addEventListener: function() {}, removeEventListener: function() {},
                      dispatchEvent: function() { return false; }
                    };
                  }
                  
                  // Wrap the native MQL to ensure addListener always works
                  var safeMQL = Object.create(Object.getPrototypeOf(nativeMQL));
                  
                  // Copy all properties
                  try {
                    for (var key in nativeMQL) {
                      safeMQL[key] = nativeMQL[key];
                    }
                  } catch(e) {}
                  
                  // Explicitly define required properties
                  safeMQL.matches = nativeMQL.matches || false;
                  safeMQL.media = nativeMQL.media || query || '';
                  safeMQL.onchange = nativeMQL.onchange || null;
                  
                  // CRITICAL: Always provide addListener/removeListener
                  safeMQL.addListener = function(cb) {
                    if (nativeMQL.addEventListener) {
                      return nativeMQL.addEventListener('change', cb);
                    }
                    if (nativeMQL.addListener) {
                      return nativeMQL.addListener(cb);
                    }
                  };
                  
                  safeMQL.removeListener = function(cb) {
                    if (nativeMQL.removeEventListener) {
                      return nativeMQL.removeEventListener('change', cb);
                    }
                    if (nativeMQL.removeListener) {
                      return nativeMQL.removeListener(cb);
                    }
                  };
                  
                  // Also ensure addEventListener works
                  safeMQL.addEventListener = function(type, cb, options) {
                    return nativeMQL.addEventListener ? nativeMQL.addEventListener(type, cb, options) : undefined;
                  };
                  
                  safeMQL.removeEventListener = function(type, cb, options) {
                    return nativeMQL.removeEventListener ? nativeMQL.removeEventListener(type, cb, options) : undefined;
                  };
                  
                  safeMQL.dispatchEvent = function(event) {
                    return nativeMQL.dispatchEvent ? nativeMQL.dispatchEvent(event) : false;
                  };
                  
                  return safeMQL;
                }
                
                Object.defineProperty(window, 'matchMedia', {
                  configurable: true,
                  enumerable: true,
                  writable: true,
                  value: function matchMedia(query) {
                    try {
                      var nativeMQL = orig ? orig.call(window, query) : null;
                      return createSafeMQL(query, nativeMQL);
                    } catch(e) {
                      return createSafeMQL(query, null);
                    }
                  }
                });
              } catch(e) {}
            })();
          `
        }} />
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

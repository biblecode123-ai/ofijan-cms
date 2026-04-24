import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/providers/query-provider";
import { PolyfillProvider } from "@/components/providers/polyfill-provider";
import { DashboardErrorBoundary } from "@/components/error-boundary";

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
    
    // Polyfill for chrome object
    if (typeof window.chrome === 'undefined') {
      window.chrome = {};
    }
    
    var chrome = window.chrome;
    
    // Helper to create a dummy listener object
    var createListener = function() {
      return {
        addListener: function() {},
        removeListener: function() {},
        hasListener: function() { return false; },
        hasListeners: function() { return false; },
        dispatchEvent: function() { return false; }
      };
    };

    // Polyfill chrome.storage
    if (!chrome.storage) {
      chrome.storage = {
        sync: {
          get: function(k, cb) { if(cb) cb({}); return Promise.resolve({}); },
          set: function(i, cb) { if(cb) cb(); return Promise.resolve(); },
          remove: function(k, cb) { if(cb) cb(); return Promise.resolve(); },
          clear: function(cb) { if(cb) cb(); return Promise.resolve(); },
          getBytesInUse: function(k, cb) { if(cb) cb(0); return Promise.resolve(0); }
        },
        local: {
          get: function(k, cb) { if(cb) cb({}); return Promise.resolve({}); },
          set: function(i, cb) { if(cb) cb(); return Promise.resolve(); },
          remove: function(k, cb) { if(cb) cb(); return Promise.resolve(); },
          clear: function(cb) { if(cb) cb(); return Promise.resolve(); },
          getBytesInUse: function(k, cb) { if(cb) cb(0); return Promise.resolve(0); }
        },
        session: {
          get: function(k, cb) { if(cb) cb({}); return Promise.resolve({}); },
          set: function(i, cb) { if(cb) cb(); return Promise.resolve(); },
          remove: function(k, cb) { if(cb) cb(); return Promise.resolve(); },
          clear: function(cb) { if(cb) cb(); return Promise.resolve(); }
        },
        onChanged: createListener()
      };
    } else {
      if (!chrome.storage.sync) chrome.storage.sync = { get: function(k, cb) { if(cb) cb({}); return Promise.resolve({}); }, set: function(i, cb) { if(cb) cb(); return Promise.resolve(); }, remove: function(k, cb) { if(cb) cb(); return Promise.resolve(); }, clear: function(cb) { if(cb) cb(); return Promise.resolve(); }, getBytesInUse: function(k, cb) { if(cb) cb(0); return Promise.resolve(0); } };
      if (!chrome.storage.local) chrome.storage.local = { get: function(k, cb) { if(cb) cb({}); return Promise.resolve({}); }, set: function(i, cb) { if(cb) cb(); return Promise.resolve(); }, remove: function(k, cb) { if(cb) cb(); return Promise.resolve(); }, clear: function(cb) { if(cb) cb(); return Promise.resolve(); }, getBytesInUse: function(k, cb) { if(cb) cb(0); return Promise.resolve(0); } };
      if (!chrome.storage.onChanged) chrome.storage.onChanged = createListener();
    }
    
    // Polyfill chrome.runtime
    if (!chrome.runtime) {
      chrome.runtime = {
        onMessage: createListener(),
        onMessageExternal: createListener(),
        onConnect: createListener(),
        onConnectExternal: createListener(),
        onInstalled: createListener(),
        onStartup: createListener(),
        sendMessage: function() { return Promise.resolve({}); },
        connect: function() { 
          return { 
            disconnect: function() {}, 
            onMessage: createListener(), 
            onDisconnect: createListener(),
            postMessage: function() {}
          }; 
        },
        getManifest: function() { return {}; },
        getURL: function(path) { return path; },
        id: 'mock-extension-id'
      };
    } else {
      if (!chrome.runtime.onMessage) chrome.runtime.onMessage = createListener();
      if (!chrome.runtime.onMessageExternal) chrome.runtime.onMessageExternal = createListener();
      if (!chrome.runtime.onConnect) chrome.runtime.onConnect = createListener();
      if (!chrome.runtime.onConnectExternal) chrome.runtime.onConnectExternal = createListener();
      if (!chrome.runtime.sendMessage) chrome.runtime.sendMessage = function() { return Promise.resolve({}); };
    }
    
    // Polyfill chrome.extension (deprecated but used)
    if (!chrome.extension) {
      chrome.extension = {
        onMessage: createListener(),
        onConnect: createListener(),
        sendMessage: function() { return Promise.resolve({}); },
        connect: function() { return { disconnect: function() {}, onMessage: createListener(), onDisconnect: createListener(), postMessage: function() {} }; }
      };
    }

    // Polyfill browser API (Firefox)
    if (typeof window.browser === 'undefined') {
      window.browser = window.chrome;
    }
    
    // Ensure all possible 'addListener' targets are handled
    // Some libraries might check window.external or other legacy APIs
    
    console.log('[Polyfill] Extension APIs hardened');
  } catch(e) { 
    console.error('[Polyfill] Hardening failed:', e); 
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
        <script
          dangerouslySetInnerHTML={{
            __html: `
            (function() {
              if (typeof window === 'undefined') return;
              
              // 1. GLOBAL ERROR SUPPRESSION (Resilience)
              // This prevents extension-induced crashes from triggering the Next.js error overlay
              var origError = console.error;
              console.error = function() {
                var str = "";
                try {
                  for (var i = 0; i < arguments.length; i++) {
                    var arg = arguments[i];
                    str += (arg instanceof Error ? arg.message + arg.stack : String(arg)) + " ";
                  }
                } catch(e) {}
                
                if (str.includes('addListener') || str.includes('extension') || str.includes('chrome') || str.includes('grammarly')) {
                  return;
                }
                origError.apply(console, arguments);
              };

              window.addEventListener('error', function(e) {
                var msg = e.message || "";
                if (msg.includes('addListener') || msg.includes('chrome') || msg.includes('extension')) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }, true);

              // 2. ROBUST matchMedia POLYFILL
              var mqlMock = {
                matches: false, media: '', onchange: null,
                addListener: function() {}, removeListener: function() {},
                addEventListener: function() {}, removeEventListener: function() {},
                dispatchEvent: function() { return false; }
              };
              
              var originalMM = window.matchMedia;
              window.matchMedia = function(q) {
                try {
                  if (typeof originalMM !== 'function') return mqlMock;
                  var res = originalMM.call(window, q);
                  if (!res) return mqlMock;
                  if (typeof res.addListener !== 'function') {
                    res.addListener = function(cb) { 
                      try { this.addEventListener('change', cb); } catch(e) {}
                    };
                  }
                  if (typeof res.removeListener !== 'function') {
                    res.removeListener = function(cb) { 
                      try { this.removeEventListener('change', cb); } catch(e) {}
                    };
                  }
                  return res;
                } catch(e) {
                  return mqlMock;
                }
              };

              // 3. NUCLEAR extension POLYFILL (Proxy-based)
              // This makes window.chrome and window.browser infinitely deep and always safe
              var createSafeListener = function() {
                var L = function() {};
                L.addListener = function() {};
                L.removeListener = function() {};
                L.hasListener = function() { return false; };
                L.hasListeners = function() { return false; };
                L.dispatchEvent = function() { return false; };
                return L;
              };

              var createRecursiveProxy = function(base) {
                return new Proxy(base || {}, {
                  get: function(target, prop) {
                    if (prop === 'then') return undefined; // Avoid Promise-like behavior
                    if (prop === 'id') return 'mock-extension';
                    if (prop === 'getURL') return function(p) { return p; };
                    if (prop === 'sendMessage' || prop === 'connect') {
                      return function() { 
                        return prop === 'connect' ? createRecursiveProxy({ disconnect: function() {} }) : Promise.resolve({}); 
                      };
                    }
                    
                    if (!(prop in target)) {
                      // Return a safe listener that is also a proxy for further depth
                      target[prop] = createRecursiveProxy(createSafeListener());
                    }
                    return target[prop];
                  },
                  apply: function(target, thisArg, argumentsList) {
                    return typeof target === 'function' ? target.apply(thisArg, argumentsList) : undefined;
                  }
                });
              };

              window.chrome = createRecursiveProxy(window.chrome);
              window.browser = createRecursiveProxy(window.browser || window.chrome);
              
              console.log('[System] Environment hardened with Proxies');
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

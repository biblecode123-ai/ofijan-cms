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

                  // 0. Polyfill matchMedia for environments where it's missing or broken
                  if (!window.matchMedia) {
                    var _mockMql = {
                      matches: false,
                      media: '',
                      onload: null,
                      addListener: function(){},
                      removeListener: function(){},
                      addEventListener: function(){},
                      removeEventListener: function(){},
                      dispatchEvent: function(){ return false; }
                    };
                    window.matchMedia = function() { return _mockMql; };
                  }

                  // 0b. Catch uncaught "addListener" errors from minified library bundles
                  // Some libraries (recharts, framer-motion, etc.) call .addListener() on
                  // objects that may be undefined in certain environments. This prevents
                  // those errors from crashing the entire page.
                  window.addEventListener('error', function(e) {
                    if (e && e.message && e.message.indexOf("addListener") !== -1) {
                      e.preventDefault();
                      console.warn('[ErrorBoundary] Suppressed addListener error:', e.message);
                      return false;
                    }
                  }, true);

                  // 1. Mock extension APIs to prevent "addListener" type errors
                  // Some browser extensions inject chrome APIs that may be incomplete
                  if (!window.chrome) {
                    window.chrome = {};
                  }
                  
                  // Helper to create a mock event emitter
                  function createMockEvent() {
                    return {
                      addListener: function(){},
                      removeListener: function(){},
                      hasListener: function(){ return false; },
                      hasListeners: function(){ return false; }
                    };
                  }

                  // Helper to ensure an event object exists and has addListener
                  function ensureEvent(obj, prop) {
                    if (!obj[prop]) {
                      obj[prop] = createMockEvent();
                    }
                  }
                  
                  // Mock chrome.runtime comprehensively
                  if (!window.chrome.runtime) {
                    window.chrome.runtime = {};
                  }
                  var runtimeEvents = [
                    'onMessage', 'onConnect', 'onConnectExternal', 'onStartup', 
                    'onInstalled', 'onSuspend', 'onUpdateAvailable', 'onBrowserUpdateAvailable'
                  ];
                  for (var i = 0; i < runtimeEvents.length; i++) {
                    ensureEvent(window.chrome.runtime, runtimeEvents[i]);
                  }
                  if (typeof window.chrome.runtime.sendMessage !== 'function') {
                    window.chrome.runtime.sendMessage = function(){};
                  }
                  if (typeof window.chrome.runtime.connect !== 'function') {
                    window.chrome.runtime.connect = function(){ 
                      return { 
                        onMessage: createMockEvent(),
                        onDisconnect: createMockEvent(),
                        postMessage: function(){} 
                      }; 
                    };
                  }
                  if (typeof window.chrome.runtime.connectNative !== 'function') {
                    window.chrome.runtime.connectNative = function(){ return null; };
                  }
                  if (typeof window.chrome.runtime.sendNativeMessage !== 'function') {
                    window.chrome.runtime.sendNativeMessage = function(){};
                  }
                  if (typeof window.chrome.runtime.getURL !== 'function') {
                    window.chrome.runtime.getURL = function(path) { return path; };
                  }
                  if (typeof window.chrome.runtime.getManifest !== 'function') {
                    window.chrome.runtime.getManifest = function() { return {}; };
                  }
                  if (!window.chrome.runtime.id) {
                    window.chrome.runtime.id = 'mock-extension-id';
                  }

                  // Mock chrome.extension
                  if (!window.chrome.extension) {
                    window.chrome.extension = {};
                  }
                  var extensionEvents = ['onRequest', 'onRequestExternal', 'onMessage'];
                  for (var i = 0; i < extensionEvents.length; i++) {
                    ensureEvent(window.chrome.extension, extensionEvents[i]);
                  }
                  if (typeof window.chrome.extension.sendMessage !== 'function') {
                    window.chrome.extension.sendMessage = function(){};
                  }
                  if (typeof window.chrome.extension.sendRequest !== 'function') {
                    window.chrome.extension.sendRequest = function(){};
                  }
                  if (typeof window.chrome.extension.connect !== 'function') {
                    window.chrome.extension.connect = function(){ 
                      return { 
                        onMessage: createMockEvent(),
                        onDisconnect: createMockEvent(),
                        postMessage: function(){} 
                      }; 
                    };
                  }
                  
                  // Mock chrome.storage
                  if (!window.chrome.storage) {
                    window.chrome.storage = {
                      local: {
                        get: function(keys, cb) { cb && cb({}); },
                        set: function(items, cb) { cb && cb(); },
                        remove: function(keys, cb) { cb && cb(); },
                        clear: function(cb) { cb && cb(); },
                        getBytesInUse: function(keys, cb) { cb && cb(0); }
                      },
                      sync: {
                        get: function(keys, cb) { cb && cb({}); },
                        set: function(items, cb) { cb && cb(); },
                        remove: function(keys, cb) { cb && cb(); },
                        clear: function(cb) { cb && cb(); },
                        getBytesInUse: function(keys, cb) { cb && cb(0); }
                      },
                      managed: {
                        get: function(keys, cb) { cb && cb({}); }
                      },
                      session: {
                        get: function(keys, cb) { cb && cb({}); },
                        set: function(items, cb) { cb && cb(); },
                        remove: function(keys, cb) { cb && cb(); },
                        clear: function(cb) { cb && cb(); }
                      },
                      onChanged: createMockEvent()
                    };
                  } else {
                    if (!window.chrome.storage.local) {
                      window.chrome.storage.local = {
                        get: function(keys, cb) { cb && cb({}); },
                        set: function(items, cb) { cb && cb(); },
                        remove: function(keys, cb) { cb && cb(); },
                        clear: function(cb) { cb && cb(); },
                        getBytesInUse: function(keys, cb) { cb && cb(0); }
                      };
                    }
                    ensureEvent(window.chrome.storage, 'onChanged');
                  }
                  
                  // Mock chrome.tabs
                  if (!window.chrome.tabs) {
                    window.chrome.tabs = {
                      onCreated: createMockEvent(),
                      onUpdated: createMockEvent(),
                      onRemoved: createMockEvent(),
                      onActivated: createMockEvent(),
                      query: function(queryInfo, cb) { cb && cb([]); },
                      get: function(tabId, cb) { cb && cb({}); },
                      create: function(createProperties, cb) { cb && cb({}); },
                      remove: function(tabIds, cb) { cb && cb(); },
                      update: function(tabId, updateProperties, cb) { cb && cb({}); },
                      sendMessage: function(tabId, message, options, cb) { cb && cb(); }
                    };
                  } else {
                    var tabsEvents = ['onCreated', 'onUpdated', 'onRemoved', 'onActivated'];
                    for (var i = 0; i < tabsEvents.length; i++) {
                      ensureEvent(window.chrome.tabs, tabsEvents[i]);
                    }
                  }
                  
                  // Ensures all chrome event objects have addListener
                  var chromeKeys = ['runtime', 'storage', 'tabs', 'webNavigation', 'windows', 
                                    'bookmarks', 'history', 'downloads', 'commands', 'contextMenus',
                                    'notifications', 'browserAction', 'pageAction', 'action',
<<<<<<< HEAD
                                    'management', 'sessions', 'topSites', 'omnibox', 'extension'];
                  for (var i = 0; i < chromeKeys.length; i++) {
                    var key = chromeKeys[i];
                    if (window.chrome[key]) {
                      patchEvents(window.chrome[key]);
                    }
                  }
=======
                                    'management', 'sessions', 'topSites', 'omnibox'];
                  var _patchVisited = new WeakSet();
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
                  function patchEvents(obj) {
                    if (typeof obj !== 'object' || obj === null || _patchVisited.has(obj)) return;
                    _patchVisited.add(obj);
                    for (var prop in obj) {
                      if (obj.hasOwnProperty && !obj.hasOwnProperty(prop)) continue;
                      if (typeof obj[prop] === 'object' && obj[prop] !== null) {
                        if (prop.startsWith('on') && typeof obj[prop].addListener !== 'function') {
                          obj[prop].addListener = function(){};
                          obj[prop].removeListener = function(){};
                        } else {
                          patchEvents(obj[prop]);
                        }
                      }
                    }
                  }
                  for (var i = 0; i < chromeKeys.length; i++) {
                    var key = chromeKeys[i];
                    if (window.chrome[key]) {
                      patchEvents(window.chrome[key]);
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

// Extend Window interface to include our custom property
declare global {
  interface Window {
    _authTokenListenerAttached?: boolean;
  }
}

export {};

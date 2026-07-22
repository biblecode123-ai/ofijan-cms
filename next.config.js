/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  
  // Exclude browser-only packages from SSR to prevent 'Cannot read properties of undefined' errors
  serverExternalPackages: ['quill', 'react-quill'],
  
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ]
      }
    ]
  },
  
  // API proxy to Laravel backend
  async rewrites() {
    const rawUrl = process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com';
    const backendUrl = rawUrl.replace(/\/api\/?$/, '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
  
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-*'],
  },
  
  compress: true,
  generateEtags: true,
  poweredByHeader: false,
  
  compiler: {
    // Keep console.error/warn for production debugging
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },
  
  // Turbopack empty config to silence the webpack warning
  turbopack: {},
  
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Prevent quill/react-quill from being bundled server-side (they use browser globals)
      config.externals = [...(config.externals || []), 'quill', 'react-quill'];
    }
    return config;
  },
};

module.exports = nextConfig;

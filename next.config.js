/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()'
          }
        ]
      },
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          }
        ]
      }
    ]
  },
  
  // Image optimization configuration
  images: {
    // Allow images from external domains
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
    // Enable modern image formats
    formats: ['image/avif', 'image/webp'],
    // Minimum cache duration for optimized images
    minimumCacheTTL: 60 * 60 * 24, // 24 hours
  },
  
  // Enable experimental optimizations
  experimental: {
    // Optimize package imports
    optimizePackageImports: ['lucide-react', 'recharts', '@radix-ui/react-*'],
  },
  
  // Use environment-based backend rewrites (using same variables as Laravel backend)
  async rewrites() {
    const apiUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 
      'https://ofijan.barakaagroplc.com'; // Default to production backend
    
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
  
  // Reduce bundle size by disabling certain features
  compress: true,
  
  // Generate ETags for caching
  generateEtags: true,
  
  // Remove powered by header for security
  poweredByHeader: false,
  
  // Webpack configuration for security
  webpack: (config, { dev, isServer }) => {
    // Security: Prevent webpack from exposing internal paths in production
    config.devtool = dev ? 'eval-source-map' : false;
    
    // Add security-related webpack plugins
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
        stream: false,
        url: false,
        zlib: false,
        http: false,
        https: false,
        assert: false,
        os: false,
        path: false,
      };
    }
    
    return config;
  },
  
  // Compiler configuration
  compiler: {
    // Remove console logs in production for security
    removeConsole: process.env.NODE_ENV === 'production',
  },
};

module.exports = nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  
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
  
  // Use production backend rewrites
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'https://ofijan.barakaagroplc.com/api/:path*',
      },
    ];
  },
  
  // Reduce bundle size by disabling certain features
  compress: true,
  
  // Generate ETags for caching
  generateEtags: true,
};

module.exports = nextConfig;

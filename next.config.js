/** @type {import('next').NextConfig} */
const nextConfig = {
  // Generate a self-contained Node.js deployment package for cPanel.
  output: 'standalone',
  reactStrictMode: true,
  output: 'standalone',
  
  async redirects() {
    return [
      // Area roots have no index page. Send them to their dashboards.
      { source: '/admin', destination: '/admin/dashboard', permanent: false },
      // The standalone quiz manager is now the one Quizzes page.
      { source: '/admin/standalone-quizzes', destination: '/admin/quizzes', permanent: false },
      { source: '/admin/standalone-quizzes/:path*', destination: '/admin/quizzes', permanent: false },
      { source: '/teacher', destination: '/teacher/dashboard', permanent: false },
      { source: '/encoder', destination: '/encoder/dashboard', permanent: false },
      { source: '/promoter', destination: '/promoter/dashboard', permanent: false },
      { source: '/student', destination: '/student/dashboard', permanent: false },
      {
        source: '/admin/live',
        destination: '/admin/quizzes',
        permanent: false,
      },
      {
        source: '/admin/live/:path*',
        destination: '/admin/quizzes',
        permanent: false,
      },
      {
        source: '/quizzes',
        destination: '/admin/quizzes',
        permanent: false,
      },
      {
        source: '/live',
        destination: '/',
        permanent: false,
      },
      {
        source: '/live/:path*',
        destination: '/',
        permanent: false,
      },
      {
        source: '/verify-email',
        destination: '/login',
        permanent: false,
      },
      // Teacher pages that have no dedicated route yet.
      {
        source: '/teacher/exams/:id/results',
        destination: '/teacher/results',
        permanent: false,
      },
      {
        source: '/teacher/exams/:id/results/:studentId',
        destination: '/teacher/results',
        permanent: false,
      },
      {
        source: '/teacher/exams/:id/questions/upload',
        destination: '/teacher/exams/:id/questions',
        permanent: false,
      },
      {
        source: '/teacher/study-materials/upload',
        destination: '/teacher/study-materials',
        permanent: false,
      },
      {
        source: '/teacher/study-materials/:id/edit',
        destination: '/teacher/study-materials',
        permanent: false,
      },
      {
        source: '/teacher/students/:id(\\d+)',
        destination: '/teacher/students',
        permanent: false,
      },
    ];
  },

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
            // HSTS applies to this host only; do not force every subdomain
            // onto HTTPS until all subdomains have been independently verified.
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000'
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
    // Allow images from trusted external domains
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '2019api.ofijan.com',
      },
      {
        protocol: 'https',
        hostname: 'ofijan.com',
      },
      {
        protocol: 'https',
        hostname: '*.ofijan.com',
      },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
      },
    ],
    // Enable modern image formats
    formats: ['image/avif', 'image/webp'],
    // Minimum cache duration for optimized images
    minimumCacheTTL: 60 * 60 * 24, // 24 hours
  },
  
  // Enable experimental optimizations
  experimental: {
    // Optimize package imports for tree-shaking
    optimizePackageImports: ['lucide-react', 'recharts', 'date-fns', 'framer-motion', 'zod', '@radix-ui/react-*'],
  },
  
  // Note: API routes are handled by App Router at src/app/api/[...path]/route.ts
  // No rewrites needed - proxy handles forwarding to Laravel backend
  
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
  
  // Turbopack empty config to silence the webpack warning
  turbopack: {},
};

module.exports = nextConfig;

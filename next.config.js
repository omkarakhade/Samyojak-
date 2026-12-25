/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'api.qrserver.com' }],
  },
  async redirects() {
    return [
      {
        // the old vercel.app address must never be where people sign in (sessions are per-domain)
        source: '/:path*',
        has: [{ type: 'host', value: 'samyojak.vercel.app' }],
        destination: 'https://www.samyojak-erp.com/:path*',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [
          {
            type: 'header',
            key: 'x-forwarded-proto',
            value: 'http',
          },
        ],
        destination: 'https://www.samyojak-erp.com/:path*',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        // tool pages and the API are never for search engines or AI crawlers
        source: '/:path(debug|debug-payment|admin|api)/:rest*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, noimageindex' }],
      },
      {
        // the service worker must always be re-checked so a new version reaches phones
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Service-Worker-Allowed', value: '/' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=(), browsing-topics=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vercel.live",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com data:",
              "img-src 'self' data: https: blob:",
              "connect-src 'self' https://*.supabase.co https://api.qrserver.com https://api.groq.com https://api.dodopayments.com https://test.dodopayments.com wss://*.supabase.co",
              "frame-src 'self' https://*.dodopayments.com https://checkout.dodopayments.com https://test.checkout.dodopayments.com",
              "frame-ancestors 'self'",
            ].join('; '),
          },
        ],
      },
    ]
  },
}
module.exports = nextConfig

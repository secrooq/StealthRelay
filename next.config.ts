import type { NextConfig } from "next";

if (process.env.NODE_ENV === 'development') {
  process.env.WRANGLER_HOME = process.env.WRANGLER_HOME || (process.cwd() + '/.wrangler_home');
  process.env.XDG_CONFIG_HOME = process.env.XDG_CONFIG_HOME || (process.cwd() + '/.wrangler_home/.config');
  try {
    const { setupDevPlatform } = require('@cloudflare/next-on-pages/next-dev');
    setupDevPlatform();
  } catch (e) {
    console.warn("setupDevPlatform failed or skipped:", e);
  }
}

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1', '127.0.0.1:3030', 'localhost', 'localhost:3030'],
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    proxyClientMaxBodySize: '50mb',
  },
  async redirects() {
    return [
      {
        source: '/stealthshare',
        destination: '/stealthvanish',
        permanent: true,
      },
      {
        source: '/share',
        destination: '/stealthvanish',
        permanent: true,
      },
      {
        source: '/products/share',
        destination: '/stealthvanish',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/',
          has: [{ type: 'header', key: 'accept', value: '.*[tT]ext/[mM]arkdown.*' }],
          destination: '/api/agent-markdown?path=/',
        },
        {
          source: '/:path((?!api/|_next/|\\.well-known/|auth\\.md|llms\\.txt|llms-full\\.txt|robots\\.txt|sitemap\\.xml|openapi\\.json|mcp|favicon\\.ico).+)',
          has: [{ type: 'header', key: 'accept', value: '.*[tT]ext/[mM]arkdown.*' }],
          destination: '/api/agent-markdown?path=/:path',
        },
      ],
    };
  },
  async headers() {
    return [
      {
        // Embed routes: allow embedding in iframes from any origin
        source: '/embed/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google-analytics.com https://www.clarity.ms https://*.clarity.ms; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://challenges.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://challenges.cloudflare.com; img-src 'self' blob: data: https://challenges.cloudflare.com https://images.unsplash.com https://*.clarity.ms; media-src 'self' blob: data:; frame-src 'self' blob: data: https://challenges.cloudflare.com *.stripe.com; frame-ancestors * http: https: file:; connect-src 'self' ws: wss: blob: data: *.stripe.com https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google-analytics.com https://www.clarity.ms https://*.clarity.ms",
          },
        ],
      },
      {
        // Public booking portals: allow embedding in external widgets & iframe overlays
        source: '/book/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google-analytics.com https://www.clarity.ms https://*.clarity.ms; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://challenges.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://challenges.cloudflare.com; img-src 'self' blob: data: https://challenges.cloudflare.com https://images.unsplash.com https://*.clarity.ms; media-src 'self' blob: data:; frame-src 'self' blob: data: https://challenges.cloudflare.com *.stripe.com; frame-ancestors * http: https: file:; connect-src 'self' ws: wss: blob: data: *.stripe.com https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google-analytics.com https://www.clarity.ms https://*.clarity.ms",
          },
        ],
      },
      {
        // Standard routes: enforce strict clickjacking protection + RFC 8288 agent discovery Link headers
        source: '/((?!embed|book|api|_next).*)',
        headers: [
          {
            key: 'Link',
            value:
              '</.well-known/api-catalog>; rel="api-catalog", </openapi.json>; rel="service-desc", </.well-known/mcp/server-card.json>; rel="service-desc", </llms.txt>; rel="service-doc"; type="text/markdown", </llms-full.txt>; rel="describedby"; type="text/markdown", </.well-known/agent-skills/index.json>; rel="agent-skills", </sitemap.xml>; rel="sitemap"',
          },
          {
            key: 'Vary',
            value: 'Accept',
          },
          {
            key: 'Content-Signal',
            value: 'ai-train=yes, search=yes, ai-input=yes',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.clarity.ms https://*.clarity.ms; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://challenges.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://challenges.cloudflare.com; img-src 'self' blob: data: https://challenges.cloudflare.com https://images.unsplash.com https://*.clarity.ms https://*.google-analytics.com https://*.doubleclick.net https://www.google.com https://*.google.com https://www.googleadservices.com; media-src 'self' blob: data:; frame-src 'self' blob: data: https://challenges.cloudflare.com *.stripe.com https://www.googletagmanager.com https://*.doubleclick.net; frame-ancestors 'none'; connect-src 'self' ws: wss: blob: data: *.stripe.com https://challenges.cloudflare.com https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com https://*.google.com https://*.doubleclick.net https://www.googleadservices.com https://www.clarity.ms https://*.clarity.ms",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

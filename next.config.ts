import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "microphone=(), geolocation=(), payment=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
      {
        source: "/offline.html",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
          },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
  outputFileTracingIncludes: {
    "/api/scan": [
      "./scripts/scan.mjs",
      "./node_modules/@tesseract.js-data/eng/**",
      "./node_modules/tesseract.js*/**",
      "./node_modules/pdfjs-dist/**",
    ],
    "/api/reports": ["./node_modules/pdfmake/fonts/Roboto/*.ttf"],
  },
  serverExternalPackages: ["pdfmake", "exceljs", "nodemailer", "web-push"],
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/scan": [
      "./scripts/scan.mjs",
      "./node_modules/@tesseract.js-data/eng/**",
      "./node_modules/tesseract.js*/**",
      "./node_modules/pdfjs-dist/**",
    ],
    "/api/reports": ["./node_modules/pdfmake/fonts/Roboto/*.ttf"],
  },
  serverExternalPackages: ["pdfmake", "exceljs", "nodemailer"],
};

export default nextConfig;

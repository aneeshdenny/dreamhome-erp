import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/reports": ["./node_modules/pdfmake/fonts/Roboto/*.ttf"],
  },
  serverExternalPackages: ["pdfmake", "exceljs"],
};

export default nextConfig;

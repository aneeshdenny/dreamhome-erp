import { Language } from "@/components/mobile/language";
import { DeviceProvider } from "@/components/mobile/device";
import { currentProject } from "@/services/finance/service";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/auth";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

import { TooltipProvider } from "@/components/ui/tooltip";

import { AppHeader } from "@/components/app-header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#075e58",
};
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "DreamHome", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png", icon: "/dream-192.png" },
  title: "DreamHome ERP",
  description: "Construction and Financial ERP System",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await currentUser();
  const project = user ? await currentProject() : null;
  const language =
    user?.language ??
    ((await cookies()).get("dream_language")?.value === "ml" ? "ml" : "en");
  return (
    <html
      lang={language}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased ${user?.theme === "dark" ? "dark" : ""}`}
    >
      <body data-role={user?.role} className="min-h-full flex flex-col">
        <Language language={language}>
          <DeviceProvider user={user}>
            <TooltipProvider>
              {user && <AppHeader user={user} projectId={project?.id} />}
              <div
                className={
                  user ? "flex min-w-0 flex-1 flex-col xl:ml-60" : "contents"
                }
              >
                {children}
              </div>
            </TooltipProvider>
          </DeviceProvider>
        </Language>
      </body>
    </html>
  );
}

import { currentUser } from "@/lib/auth";
import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "DreamHome ERP",
  description: "Construction and Financial ERP System",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await currentUser();
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body data-role={user?.role} className="min-h-full flex flex-col">
        <TooltipProvider>
          {user && <AppHeader email={user.email} role={user.role} />}
          <div
            className={
              user ? "flex min-w-0 flex-1 flex-col xl:ml-60" : "contents"
            }
          >
            {children}
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}

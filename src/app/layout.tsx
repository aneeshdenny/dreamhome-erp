import { currentUser } from "@/lib/auth";
import { AccessForm } from "@/components/access";
import Link from "next/link";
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
          {user && (
            <>
              <AppHeader />
              <div className="flex flex-wrap items-center justify-end gap-4 border-b px-6 py-2 text-sm">
                {user.email} · {user.role}
                {user.role === "ADMIN" && (
                  <Link className="underline" href="/admin">
                    Administration
                  </Link>
                )}
                <AccessForm path="session" label="Sign out" />
              </div>
            </>
          )}
          {children}
        </TooltipProvider>
      </body>
    </html>
  );
}

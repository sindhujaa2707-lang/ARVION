import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ThemeProvider } from "@/components/v0/theme-provider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "Arvion – GovTech Project Monitoring",
  description: "AI-powered platform for monitoring industrial development projects",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen font-sans">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <ToastProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                className: "dark:bg-card dark:border dark:border-border dark:text-foreground",
                duration: 5000,
              }}
            />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

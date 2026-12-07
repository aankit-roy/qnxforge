import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AgentStatusProvider } from "@/components/agent/agent-status-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/theme/theme-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QNXForge — QNX SDP 8.0 Development Workspace",
  description:
    "Build. Analyze. Debug. Simplify QNX Development. Web-based engineering workspace for QNX SDP 8.0 on Windows 11.",
};

const THEME_INIT_SCRIPT = `(function(){try{var k="qnxforge-theme";var t=localStorage.getItem(k);var r=t==="light"||t==="dark"?t:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");if(!t)r="dark";document.documentElement.setAttribute("data-theme",r);}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-canvas text-ink font-sans">
        <ThemeProvider>
          <AgentStatusProvider>
            <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </AgentStatusProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

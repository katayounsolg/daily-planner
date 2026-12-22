import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { AccountBar, AuthGate, type PublicAuthConfig } from "@/components/auth/auth-gate";

// Load two Google fonts. Each gives us a CSS variable we can use.
// Note: the variable is "--font-sans" so it matches globals.css.
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// This is the text shown in the browser tab.
export const metadata: Metadata = {
  title: "Daily Planner",
  description: "Plan your day, stay focused, and get more done.",
};

// Pass only a public browser key to the client. Never use a secret/service role key.
function publicAuthConfig(): PublicAuthConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    if (new URL(url).protocol !== "https:") return null;
    if (key.startsWith("sb_publishable_")) return { url, key };
    const claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
    return claims.role === "anon" ? { url, key } : null;
  } catch { return null; }
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthGate config={publicAuthConfig()}>
          <div className="flex min-h-screen flex-col md:flex-row">
            <AppSidebar />
            <main className="flex-1 overflow-y-auto p-4 md:p-8">
              <AccountBar />
              {children}
            </main>
          </div>
        </AuthGate>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}

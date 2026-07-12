import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { MotionConfig } from "framer-motion";

// Runs before paint to apply the saved theme with no flash-of-wrong-theme.
// Inline in <head> is the supported pre-hydration pattern; next-themes' own script
// injection is incompatible with React 19 in Next 16, so we do this ourselves.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('transitops-theme');if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})();`;

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TransitOps — Smart Transport Operations",
  description:
    "Centralized fleet, driver, trip, maintenance and cost operations with automatic, atomic business-rule enforcement.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* reducedMotion="user" honours prefers-reduced-motion for all Framer Motion (§14). */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}

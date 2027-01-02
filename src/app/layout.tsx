import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AppSplash } from "@/components/AppSplash";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://talk2me-self.vercel.app"),
  title: "Talk2Me — Accent Practice, Interviews & Teleprompter Studio",
  description:
    "Practice speaking English out loud with native accents, AI mock interviews, and scrolling TV & airline teleprompter scripts.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Talk2Me — English Speaking Practice",
    description:
      "Practice speaking English out loud with native accents, mock interviews, teleprompter scripts, and 100% offline drills.",
    siteName: "Talk2Me",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Talk2Me — English Speaking Practice",
    description:
      "Practice speaking English out loud with native accents, mock interviews, teleprompter scripts, and 100% offline drills.",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Talk2Me",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F3EC" },
    { media: "(prefers-color-scheme: dark)", color: "#050914" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('talk2me_theme_v1');
    var isDark = saved === 'dark';
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    var meta = document.querySelector('meta[name="theme-color"][data-talk2me-theme="1"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      meta.setAttribute('data-talk2me-theme', '1');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', isDark ? '#050914' : '#F6F3EC');
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plusJakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh bg-[#F6F3EC] font-sans text-[#0B1324] antialiased transition-colors duration-200 selection:bg-[#EFE4C6] selection:text-[#0B162C] dark:bg-[#050914] dark:text-[#F4F2EC] dark:selection:bg-[#C9A962]/25 dark:selection:text-[#F6EED9]">
        <AppSplash />
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { ThemeProvider } from "@/src/components/providers/theme-provider";
import { ToastProvider } from "@/src/components/providers/toast-provider";
import { AuthProvider } from "@/src/components/providers/auth-provider";
import { ElsorySplashLoader } from "@/src/components/ui/elsory-splash-loader";
import { ElsoryCustomCursor } from "@/src/components/ui/elsory-custom-cursor";
import {
  SITE_DEFAULT_DESCRIPTION,
  SITE_DEFAULT_TITLE,
  SITE_LOGO_ICON,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from "@/src/config/site-metadata";
import "./globals.css";

const arabicFont = IBM_Plex_Sans_Arabic({
  variable: "--font-elsory",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0F19" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_DEFAULT_TITLE,
    template: "%s | ELSORY STORE",
  },
  description: SITE_DEFAULT_DESCRIPTION,
  keywords: [
    "ELSORY STORE",
    "السوري ستور",
    "موبايلات",
    "هواتف ذكية",
    "منتجات Apple",
    "آيفون",
    "إكسسوارات موبايلات",
    "صيانة هواتف",
    "نظام إدارة المتجر",
    "نقاط البيع POS",
  ],
  authors: [{ name: "ELSORY STORE" }],
  creator: "ELSORY STORE",
  publisher: "ELSORY STORE",
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
  icons: {
    icon: [
      { url: SITE_LOGO_ICON, type: "image/png" },
    ],
    shortcut: [SITE_LOGO_ICON],
    apple: [
      { url: SITE_LOGO_ICON, type: "image/png" },
    ],
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_DEFAULT_TITLE,
    description: SITE_DEFAULT_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_DEFAULT_TITLE,
    description: SITE_DEFAULT_DESCRIPTION,
    images: [SITE_OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${arabicFont.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full font-sans">
        <ThemeProvider>
          <AuthProvider>
            <ElsorySplashLoader />
            <ElsoryCustomCursor />
            {children}
            <ToastProvider />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

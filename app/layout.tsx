import type { Metadata, Viewport } from "next";
import { Nunito, Quicksand } from "next/font/google";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";
import "./christmas.css";

const quicksand = Quicksand({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Niks — Routine chăm sóc bản thân",
  description: "Lịch chăm sóc da mặt, tóc và cơ thể theo chu kỳ 2 tuần, kèm nhật ký da.",
  manifest: "/manifest.webmanifest",
  applicationName: "Niks",
  appleWebApp: { capable: true, title: "Niks", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#FFF7E6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${quicksand.variable} ${nunito.variable}`}>
      <body><ServiceWorker />{children}</body>
    </html>
  );
}

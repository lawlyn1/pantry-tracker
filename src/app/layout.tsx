import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { PantryDataProvider } from "@/components/PantryDataProvider";

export const metadata: Metadata = {
  title: "Pantry Tracker",
  description:
    "Mobile-first food inventory, receipt & barcode scanner, expiration tracker, and macro meal planner.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Pantry",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#020617",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-slate-950 text-slate-100 antialiased">
        <PantryDataProvider>
          <div className="mx-auto min-h-dvh max-w-xl pb-24">{children}</div>
          <BottomNav />
        </PantryDataProvider>
      </body>
    </html>
  );
}

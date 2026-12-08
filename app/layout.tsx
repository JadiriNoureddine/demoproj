import type { Metadata, Viewport } from "next";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "GMC – HSE | Démonstration",
    template: "%s · GMC – HSE",
  },
  description: "Démonstration de gestion des observations HSE sur chantier — GMC.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#112d3e",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full">
        <div className="min-h-screen print:hidden">
          <Sidebar />
          <div className="flex min-h-screen flex-col lg:pl-[248px]">
            <Header />
            <main className="flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">{children}</main>
          </div>
        </div>
        <Toaster />
      </body>
    </html>
  );
}

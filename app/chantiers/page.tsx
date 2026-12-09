import type { Metadata } from "next";
import { SitesPage } from "@/components/sites/sites-page";

export const metadata: Metadata = { title: "Chantiers & équipes" };

export default function ChantiersRoute() {
  return <SitesPage />;
}

import type { Metadata } from "next";
import { HseDashboard } from "@/components/dashboard/hse-dashboard";

export const metadata: Metadata = { title: "Indicateurs clés HSE" };

export default function IndicateursRoute() {
  return <HseDashboard />;
}

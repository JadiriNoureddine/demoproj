import type { Metadata } from "next";
import { EquipmentPage } from "@/components/equipment/equipment-page";

export const metadata: Metadata = { title: "Équipements et inspections" };

export default function EquipementsPage() {
  return <EquipmentPage />;
}

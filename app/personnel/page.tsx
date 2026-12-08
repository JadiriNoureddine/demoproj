import type { Metadata } from "next";
import { PersonnelPage } from "@/components/personnel/personnel-page";

export const metadata: Metadata = { title: "Personnel et formations" };

export default function PersonnelRoute() {
  return <PersonnelPage />;
}

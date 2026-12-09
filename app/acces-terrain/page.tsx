import { Suspense } from "react";
import type { Metadata } from "next";
import { FieldObservationPage } from "@/components/field/field-observation-page";

export const metadata: Metadata = { title: "Accès terrain" };

/** Route minimale ouverte par le QR code d'un chantier : /acces-terrain?site=<identifiant>. */
export default function AccesTerrainRoute() {
  return (
    <Suspense fallback={<div className="mx-auto mt-4 h-64 max-w-xl animate-pulse rounded-[15px] bg-white" aria-label="Chargement" />}>
      <FieldObservationPage />
    </Suspense>
  );
}

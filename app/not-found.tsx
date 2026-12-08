import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center rounded-[14px] border border-line bg-white px-6 py-16 text-center shadow-card">
      <p className="text-sm font-semibold text-brand-teal">Erreur 404</p>
      <h1 className="mt-2 text-2xl font-bold">Page introuvable</h1>
      <p className="mt-2 text-sm text-ink-muted">La page demandée n&apos;existe pas dans la démonstration.</p>
      <Link href="/observations" className={buttonVariants({ className: "mt-6" })}>
        Retour aux observations
      </Link>
    </div>
  );
}

import { cn } from "@/lib/utils";

/** Logo typographique provisoire GMC (à remplacer par le logo officiel). */
export function GmcLogo({ className }: { className?: string }) {
  return (
    <div className={cn("inline-flex flex-col select-none", className)} aria-label="GMC — La Générale des Mines et Carrières">
      <span className="text-[44px] leading-none font-light tracking-[-0.12em] text-gmc-grey sm:text-[52px]" aria-hidden>
        G<b className="font-bold text-gmc-green">M</b>C
      </span>
      <span className="mt-1 bg-gmc-green px-1.5 py-0.5 text-center text-[7px] font-semibold tracking-[0.08em] whitespace-nowrap text-white" aria-hidden>
        LA GÉNÉRALE DES MINES ET CARRIÈRES
      </span>
    </div>
  );
}

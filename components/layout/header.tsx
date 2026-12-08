"use client";

import { LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { GmcLogo } from "@/components/layout/gmc-logo";
import { MobileNav } from "@/components/layout/mobile-nav";

export function Header() {
  return (
    <header className="print:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line-soft bg-white px-4 py-3.5 sm:px-6 lg:px-9">
        <div className="flex min-w-0 items-center gap-2">
          <MobileNav />
          <nav aria-label="Fil d'Ariane" className="truncate text-sm text-ink-muted">
            <span>GMC</span>
            <span className="mx-2.5 text-ink-faint">/</span>
            <span className="font-medium text-ink">Pilotage HSE</span>
          </nav>
        </div>
        <div className="flex items-center gap-1 sm:gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal">
              <UserRound className="size-[18px]" />
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-semibold text-ink">Administrateur</span>
              <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                <span className="size-1.5 rounded-full bg-status-closed" aria-hidden /> En ligne
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => toast.info("Déconnexion indisponible dans la version de démonstration.")}
            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            aria-label="Se déconnecter"
            title="Se déconnecter"
          >
            <LogOut className="size-[18px]" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white px-4 py-5 sm:px-6 lg:px-9">
        <GmcLogo />
        <div className="flex items-center gap-4 rounded-[14px] border border-safety-line bg-safety-bg p-3 pr-5 text-brand-green sm:p-4 sm:pr-6">
          <div
            lang="ar"
            dir="rtl"
            className="rounded-[20px] bg-brand-green px-3.5 py-2.5 text-center text-lg leading-tight font-bold text-white sm:px-4 sm:py-3 sm:text-xl"
          >
            السلامة
            <br />
            أولاً
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] uppercase">Notre engagement</p>
            <p className="my-0.5 text-lg font-bold sm:text-[22px]">Sécurité d&apos;abord</p>
            <p className="text-xs sm:text-[13px]">Prendre soin de chacun, chaque jour.</p>
          </div>
        </div>
      </div>
    </header>
  );
}

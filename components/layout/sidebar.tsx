"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { APP_VERSION } from "@/data/config";
import { NAV_ITEMS } from "@/data/navigation";
import { cn } from "@/lib/utils";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col">
      <div className="px-1">
        <p className="text-[40px] leading-none font-bold tracking-tight text-white">HSE</p>
        <p className="mt-1.5 text-sm text-navy-text">Observations &amp; reporting</p>
      </div>
      <hr className="my-5 border-navy-line" />
      <div className="mb-4 flex items-center gap-3 px-1">
        <span className="flex size-11 items-center justify-center rounded-xl bg-brand-green text-white">
          <ShieldCheck className="size-5" />
        </span>
        <span className="text-[11px] leading-tight font-semibold tracking-[0.18em] text-navy-text">
          ADMINISTRATION
          <br />
          GMC
        </span>
      </div>
      <nav aria-label="Navigation principale" className="flex-1">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const href = `/${item.slug}`;
            const active = pathname === href || pathname.startsWith(`${href}/`);
            const Icon = item.icon;
            return (
              <li key={item.slug}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-[9px] px-3 py-3 text-[14.5px] transition-colors",
                    active ? "bg-brand-teal font-semibold text-white" : "text-navy-text hover:bg-navy-light hover:text-white",
                  )}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {!item.implemented ? (
                    <span className="rounded bg-navy-line/60 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-navy-text uppercase group-hover:bg-navy-line">
                      Bientôt
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="mt-6 rounded-lg border border-navy-line px-3 py-2 text-[11px] text-navy-text/80">
        Version de démonstration · données fictives · v{APP_VERSION}
      </p>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] overflow-y-auto bg-navy px-4 py-6 lg:block print:hidden">
      <SidebarContent />
    </aside>
  );
}

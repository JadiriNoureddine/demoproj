import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Construction } from "lucide-react";
import { NAV_ITEMS, findNavItem } from "@/data/navigation";
import { buttonVariants } from "@/components/ui/button";

export const dynamicParams = false;

export function generateStaticParams() {
  return NAV_ITEMS.filter((item) => !item.implemented && !item.hasRoute).map((item) => ({ module: item.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[module]">): Promise<Metadata> {
  const { module } = await params;
  return { title: findNavItem(module)?.label ?? "Module" };
}

export default async function ModulePlaceholder({ params }: PageProps<"/[module]">) {
  const { module } = await params;
  const item = findNavItem(module);
  if (!item || item.implemented || item.hasRoute) notFound();
  const Icon = item.icon;

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-[34px]">{item.label}</h1>
      <div className="mt-8 flex flex-col items-center rounded-[14px] border border-line bg-white px-6 py-14 text-center shadow-card">
        <span className="relative flex size-16 items-center justify-center rounded-2xl bg-brand-teal/10 text-brand-teal">
          <Icon className="size-7" />
          <span className="absolute -right-2 -bottom-2 flex size-8 items-center justify-center rounded-full border-4 border-white bg-amber-100 text-warning">
            <Construction className="size-3.5" />
          </span>
        </span>
        <h2 className="mt-6 text-xl font-bold">Module à venir</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
          {item.description} Ce module n&apos;est pas inclus dans la version de démonstration.
        </p>
        <Link href="/observations" className={buttonVariants({ className: "mt-7" })}>
          Aller aux observations <ArrowRight />
        </Link>
      </div>
    </div>
  );
}

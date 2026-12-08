"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Menu, X } from "lucide-react";
import { SidebarContent } from "@/components/layout/sidebar";

/** Tiroir de navigation pour mobile et tablette. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger className="-ml-1 rounded-lg p-2 text-ink hover:bg-surface-muted lg:hidden" aria-label="Ouvrir le menu">
        <Menu className="size-5" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/55 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:hidden" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] overflow-y-auto bg-navy px-4 py-6 shadow-modal data-[state=open]:animate-in data-[state=open]:slide-in-from-left lg:hidden">
          <DialogPrimitive.Title className="sr-only">Menu de navigation</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Modules de l&apos;application HSE</DialogPrimitive.Description>
          <DialogPrimitive.Close className="absolute top-4 right-3 rounded-lg p-2 text-navy-text hover:bg-navy-light hover:text-white" aria-label="Fermer le menu">
            <X className="size-5" />
          </DialogPrimitive.Close>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

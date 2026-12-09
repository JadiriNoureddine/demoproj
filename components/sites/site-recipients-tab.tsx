"use client";

import { useState } from "react";
import { Info, MailPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSiteRecipients } from "@/hooks/use-sites";
import { addSiteRecipient, removeSiteRecipient, updateSiteRecipient } from "@/lib/sites/site-actions";
import { validateRecipientEmail } from "@/lib/sites/site-logic";
import type { ConstructionSite, SiteRecipient } from "@/types/site";

export function SiteRecipientsTab({ site, onClose }: { site: ConstructionSite; onClose: () => void }) {
  const all = useSiteRecipients().items;
  const recipients = all.filter((r) => r.siteId === site.id);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; value: string; error: string | null } | null>(null);
  const [removing, setRemoving] = useState<SiteRecipient | null>(null);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const problem = validateRecipientEmail(email, site.id, all);
    setError(problem);
    if (problem) return;
    try {
      const saved = addSiteRecipient(site.id, email);
      toast.success("Destinataire ajouté", { description: saved.email });
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ajout impossible.");
    }
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const problem = validateRecipientEmail(editing.value, site.id, all, editing.id);
    if (problem) {
      setEditing({ ...editing, error: problem });
      return;
    }
    try {
      updateSiteRecipient(editing.id, editing.value);
      toast.success("Adresse modifiée");
      setEditing(null);
    } catch (err) {
      setEditing({ ...editing, error: err instanceof Error ? err.message : "Modification impossible." });
    }
  }

  return (
    <>
      <DialogBody>
        <h3 className="font-bold">Destinataires des notifications</h3>
        <p className="mt-2 flex gap-2 rounded-lg bg-[#eef5f3] px-3 py-2.5 text-[13px] text-[#4f6c66]">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          Les destinataires sont enregistrés pour les futures notifications du chantier. Aucun e-mail réel n&apos;est envoyé dans cette version de démonstration.
        </p>
        {recipients.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">Aucun destinataire enregistré.</p>
        ) : (
          <ul className="mt-3">
            {recipients.map((r) => (
              <li key={r.id} className="border-b border-line-soft py-3">
                {editing?.id === r.id ? (
                  <form onSubmit={saveEdit} noValidate className="flex flex-wrap items-start gap-2">
                    <div className="min-w-[220px] flex-1">
                      <Input type="email" aria-label="Adresse e-mail" value={editing.value} autoFocus aria-invalid={editing.error ? true : undefined}
                        aria-describedby={editing.error ? `rec-err-${r.id}` : undefined}
                        onChange={(e) => setEditing({ ...editing, value: e.target.value, error: null })} />
                      {editing.error ? <p id={`rec-err-${r.id}`} role="alert" className="mt-1 text-xs font-medium text-danger">{editing.error}</p> : null}
                    </div>
                    <Button type="submit" size="sm" className="mt-1">Enregistrer</Button>
                    <Button type="button" size="sm" variant="secondary" className="mt-1" onClick={() => setEditing(null)}>Annuler</Button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-[200px] flex-1 font-medium break-all">{r.email}</p>
                    <Button type="button" size="sm" variant="secondary" onClick={() => setEditing({ id: r.id, value: r.email, error: null })}
                      aria-label={`Modifier ${r.email}`}>Modifier</Button>
                    <Button type="button" size="sm" variant="destructive-outline" onClick={() => setRemoving(r)} aria-label={`Retirer ${r.email}`}>Retirer</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={add} noValidate className="mt-6 rounded-xl border border-line bg-surface-subtle p-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <Field label="Nouvelle adresse e-mail" htmlFor="rec-new" error={error ?? undefined}>
              <Input id="rec-new" type="email" value={email} placeholder="responsable@example.com" aria-invalid={error ? true : undefined}
                onChange={(e) => { setEmail(e.target.value); setError(null); }} />
            </Field>
            <Button type="submit"><MailPlus className="size-4" aria-hidden /> Ajouter</Button>
          </div>
        </form>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onClose}>Fermer</Button>
      </DialogFooter>
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Retirer ce destinataire ?"
        description={removing ? `${removing.email} ne sera plus enregistré pour les notifications de ce chantier.` : ""}
        confirmLabel="Retirer"
        onConfirm={() => {
          if (removing) {
            removeSiteRecipient(removing.id);
            toast.success("Destinataire retiré");
          }
          setRemoving(null);
        }}
      />
    </>
  );
}

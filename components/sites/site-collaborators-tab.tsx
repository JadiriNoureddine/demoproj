"use client";

import { useState } from "react";
import { TriangleAlert, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { usePersonnel } from "@/hooks/use-personnel";
import { useSiteMembers, useSiteName } from "@/hooks/use-sites";
import { comparePeople, fullName, isActive } from "@/lib/personnel/personnel-logic";
import { addSiteMember, removeSiteMember, updateSiteMemberRole } from "@/lib/sites/site-actions";
import { isSelectable } from "@/lib/sites/site-logic";
import { SITE_ROLES, type ConstructionSite, type SiteMember, type SiteRole } from "@/types/site";

export function SiteCollaboratorsTab({ site, onClose }: { site: ConstructionSite; onClose: () => void }) {
  const members = useSiteMembers().items.filter((m) => m.siteId === site.id);
  const people = usePersonnel().items;
  const siteName = useSiteName();
  const [personId, setPersonId] = useState("");
  const [role, setRole] = useState<SiteRole>("Collaborateur");
  const [removing, setRemoving] = useState<SiteMember | null>(null);
  const assignable = isSelectable(site);
  const byId = new Map(people.map((p) => [p.id, p]));
  const assigned = new Set(members.map((m) => m.personId));
  const candidates = people.filter((p) => isActive(p) && !assigned.has(p.id)).sort(comparePeople);
  const onSite = candidates.filter((p) => p.siteId === site.id);
  const elsewhere = candidates.filter((p) => p.siteId !== site.id);
  const staffCount = people.filter((p) => isActive(p) && p.siteId === site.id).length;

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!personId) {
      toast.error("Sélectionnez une personne du module Personnel.");
      return;
    }
    try {
      addSiteMember(site.id, personId, role);
      const p = byId.get(personId);
      toast.success("Collaborateur ajouté", { description: p ? `${fullName(p)} · ${role}` : role });
      setPersonId("");
      setRole("Collaborateur");
    } catch (error) {
      toast.error("Ajout impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  function changeRole(member: SiteMember, next: SiteRole) {
    try {
      updateSiteMemberRole(member.id, next);
      toast.success("Rôle mis à jour", { description: next });
    } catch (error) {
      toast.error("Modification impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  return (
    <>
      <DialogBody>
        <h3 className="font-bold">Collaborateurs du chantier</h3>
        <p className="mt-1 text-[13px] text-ink-muted">
          Responsables et interlocuteurs affectés à la gestion du chantier ({members.length}), distincts des {staffCount}{" "}
          {staffCount > 1 ? "personnes rattachées" : "personne rattachée"} à ce chantier dans Personnel et formations. Rôles informatifs :
          aucun contrôle d&apos;accès n&apos;est appliqué dans cette démonstration.
        </p>
        {members.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">
            Aucun collaborateur affecté à ce chantier.
          </p>
        ) : (
          <ul className="mt-3">
            {members.map((m) => {
              const p = byId.get(m.personId);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 border-b border-line-soft py-3">
                  <div className="min-w-[180px] flex-1">
                    <p className="font-semibold">{p ? fullName(p) : "Personne introuvable"}</p>
                    <p className="text-xs text-ink-muted">
                      {p ? [p.jobTitle, p.company, siteName(p.siteId)].filter(Boolean).join(" · ") : `Fiche ${m.personId} absente du module Personnel`}
                      {p && !isActive(p) ? " · fiche dans la corbeille" : ""}
                    </p>
                  </div>
                  <NativeSelect aria-label={`Rôle de ${p ? fullName(p) : m.personId}`} value={m.role} wrapperClassName="w-[200px]"
                    onChange={(e) => changeRole(m, e.target.value as SiteRole)}>
                    {SITE_ROLES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </NativeSelect>
                  <Button type="button" variant="destructive-outline" size="sm" onClick={() => setRemoving(m)}
                    aria-label={`Retirer ${p ? fullName(p) : m.personId}`}>
                    Retirer
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={add} className="mt-6 rounded-xl border border-line bg-surface-subtle p-4">
          <h4 className="flex items-center gap-2 font-semibold"><UserPlus className="size-4" aria-hidden /> Ajouter un collaborateur</h4>
          {!assignable ? (
            <p role="status" className="mt-3 flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              Chantier inactif : aucune nouvelle affectation n&apos;est possible. Réactivez-le dans l&apos;onglet « Informations ».
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
              <Field label="Personne (module Personnel)" htmlFor="sm-person">
                <NativeSelect id="sm-person" value={personId} onChange={(e) => setPersonId(e.target.value)}>
                  <option value="">{candidates.length ? "Sélectionner une personne" : "Aucune personne disponible"}</option>
                  {onSite.length ? (
                    <optgroup label="Personnel de ce chantier">
                      {onSite.map((p) => (
                        <option key={p.id} value={p.id}>{fullName(p)} — {p.jobTitle}</option>
                      ))}
                    </optgroup>
                  ) : null}
                  {elsewhere.length ? (
                    <optgroup label="Personnel des autres chantiers">
                      {elsewhere.map((p) => (
                        <option key={p.id} value={p.id}>{fullName(p)} — {p.jobTitle} ({siteName(p.siteId)})</option>
                      ))}
                    </optgroup>
                  ) : null}
                </NativeSelect>
              </Field>
              <Field label="Rôle" htmlFor="sm-role">
                <NativeSelect id="sm-role" value={role} onChange={(e) => setRole(e.target.value as SiteRole)}>
                  {SITE_ROLES.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Button type="submit">Ajouter</Button>
            </div>
          )}
        </form>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onClose}>Fermer</Button>
      </DialogFooter>
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Retirer ce collaborateur ?"
        description="Seule l'affectation au chantier est retirée : la fiche du personnel, ses formations et les responsabilités déjà enregistrées sont conservées."
        confirmLabel="Retirer"
        onConfirm={() => {
          if (!removing) return;
          try {
            removeSiteMember(removing.id);
            toast.success("Collaborateur retiré du chantier");
          } catch (error) {
            toast.error("Retrait impossible", { description: error instanceof Error ? error.message : undefined });
          }
          setRemoving(null);
        }}
      />
    </>
  );
}

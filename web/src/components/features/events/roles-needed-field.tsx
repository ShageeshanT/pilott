"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import type { RoleNeeded } from "@/db/schema";
import { useFieldError } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Hint, Input } from "@/components/ui/input";
import { OC_ROLES } from "@/lib/constants";

const MAX_JOBS = 12;

/** How many people a job usually takes, so a quick pick starts from something sensible. */
const USUAL: Record<string, number> = { "Registration desk": 4, Usher: 4, Photographer: 2 };

/** `was` is the name it had when the form opened, so the people already in a job move along when it is renamed. */
type Row = { id: number; role: string; slots: string; was?: string; fresh?: boolean };

/** "Volunteers needed": a job and how many people, as many rows as the event needs. */
export function RolesNeededField({ defaultValue }: { defaultValue: RoleNeeded[] }) {
  const [rows, setRows] = React.useState<Row[]>(() => defaultValue.map((r, id) => ({ id, role: r.role, was: r.role, slots: String(r.slots) })));
  const nextId = React.useRef(defaultValue.length);
  const error = useFieldError("rolesNeeded");

  const add = (role: string) => setRows((now) => [...now, { id: nextId.current++, role, slots: String(USUAL[role] ?? 1), fresh: !role }]);
  const edit = (id: number, patch: Partial<Row>) => setRows((now) => now.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const used = new Set(rows.map((r) => r.role.trim().toLowerCase()));
  const quick = OC_ROLES.filter((r) => r !== "Volunteer" && !used.has(r.toLowerCase()));
  const full = rows.length >= MAX_JOBS;

  return (
    <div role="group" aria-labelledby="roles-needed">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-medium text-ink-secondary">
        <span id="roles-needed">Volunteers needed</span>
        <span className="text-[11.5px] font-normal text-ink-muted">Optional</span>
      </div>
      {rows.length ? (
        <ul className="mb-2 space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <input type="hidden" name="roleWas" value={r.was ?? ""} />
              <div className="min-w-0 flex-1">
                <Input
                  name="roleName"
                  value={r.role}
                  onChange={(e) => edit(r.id, { role: e.target.value })}
                  onKeyDown={(e) => {
                    // Enter here means "next job", not "send the whole form".
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (!full && r.role.trim()) add("");
                  }}
                  autoFocus={r.fresh}
                  maxLength={60}
                  placeholder="What they do"
                  aria-label="Job"
                />
              </div>
              <div className="w-20 shrink-0">
                <Input name="roleSlots" type="number" inputMode="numeric" min={1} max={200} required value={r.slots} onChange={(e) => edit(r.id, { slots: e.target.value })} aria-label={`People needed${r.role ? ` for ${r.role}` : ""}`} />
              </div>
              <Button variant="ghost" size="icon-sm" onClick={() => setRows((now) => now.filter((x) => x.id !== r.id))} aria-label={`Remove ${r.role || "this job"}`}>
                <X />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {full ? null : (
        <div className="flex flex-wrap gap-1.5">
          {quick.map((r) => (
            <Button key={r} variant="soft" size="xs" onClick={() => add(r)} aria-label={`Add ${r}`}>
              <Plus /> {r}
            </Button>
          ))}
          <Button variant="ghost" size="xs" onClick={() => add("")} aria-label="Add something else">
            <Plus /> Something else
          </Button>
        </div>
      )}
      {error ? <p className="mt-1.5 text-[11.5px] font-medium text-danger-dark">{error}</p> : <Hint>{full ? `${MAX_JOBS} jobs is the most.` : "Pick a job, then say how many people. Volunteers choose one when they ask to join."}</Hint>}
    </div>
  );
}

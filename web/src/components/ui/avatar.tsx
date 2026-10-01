/* eslint-disable @next/next/no-img-element */
import { BadgeCheck } from "lucide-react";
import { cn, initials, pickColor } from "@/lib/utils";

const tones = [
  "bg-chip-sky-bg text-chip-sky-text",
  "bg-chip-seafoam-bg text-chip-seafoam-text",
  "bg-chip-sand-bg text-chip-sand-text",
  "bg-chip-peach-bg text-chip-peach-text",
  "bg-chip-mint-bg text-chip-mint-text",
  "bg-chip-aqua-bg text-chip-aqua-text",
  "bg-chip-indigo-bg text-chip-indigo-text",
  "bg-chip-magenta-bg text-chip-magenta-text",
  "bg-chip-purple-bg text-chip-purple-text",
  "bg-chip-cyan-bg text-chip-cyan-text",
  "bg-chip-orange-bg text-chip-orange-text",
] as const;

const sizes = {
  xs: { box: "size-5", text: "text-[9px]", ring: "p-[1.5px]", gap: "p-[1px]", check: "size-2.5 -right-0.5 -bottom-0.5" },
  sm: { box: "size-7", text: "text-[11px]", ring: "p-[2px]", gap: "p-[1.5px]", check: "size-3 -right-0.5 -bottom-0.5" },
  md: { box: "size-9", text: "text-xs", ring: "p-[2px]", gap: "p-[2px]", check: "size-3.5 -right-0.5 -bottom-0.5" },
  lg: { box: "size-12", text: "text-base", ring: "p-[2.5px]", gap: "p-[2px]", check: "size-4 -right-0.5 -bottom-0.5" },
  xl: { box: "size-20", text: "text-2xl", ring: "p-[3px]", gap: "p-[3px]", check: "size-6 right-0 bottom-0" },
  "2xl": { box: "size-24", text: "text-3xl", ring: "p-[3px]", gap: "p-[3px]", check: "size-7 right-0.5 bottom-0.5" },
} as const;

export type AvatarUser = {
  id?: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl?: string | null;
  email?: string;
  /** Verified IEEE member (linked to the roster). Shows the blue check. */
  verifiedAt?: Date | string | null;
  /** Membership paid and active. Shows the brand ring. */
  isPaid?: boolean | null;
  /** Roster status synced onto the account; "active" means paid. */
  memberStatus?: string | null;
};

/** Just the fields an avatar needs, for handing a user row to a client component without the rest of it. */
export function avatarFields(u: { id: string; firstName: string; lastName: string; avatarUrl: string | null; verifiedAt: Date | null; memberStatus: string }): AvatarUser {
  return { id: u.id, firstName: u.firstName, lastName: u.lastName, avatarUrl: u.avatarUrl, verifiedAt: u.verifiedAt, memberStatus: u.memberStatus };
}

export function isPaidUser(u: { isPaid?: boolean | null; memberStatus?: string | null }) {
  return u.isPaid ?? u.memberStatus === "active";
}

export function Avatar({
  user,
  size = "md",
  className,
  ring,
  check,
  title,
}: {
  user: AvatarUser;
  size?: keyof typeof sizes;
  className?: string;
  /** Force the brand ring on/off; defaults to `user.isPaid`. */
  ring?: boolean;
  /** Force the verified check on/off; defaults to verified AND paid. */
  check?: boolean;
  title?: string;
}) {
  const s = sizes[size];
  const key = user.id ?? user.email ?? `${user.firstName}${user.lastName}`;
  const tone = pickColor(tones, key);
  const paid = isPaidUser(user);
  const showRing = ring ?? paid;
  const showCheck = check ?? (!!user.verifiedAt && paid);

  const face = user.avatarUrl ? (
    <img src={user.avatarUrl} alt="" className="size-full rounded-full object-cover" draggable={false} />
  ) : (
    <span aria-hidden className={cn("flex size-full select-none items-center justify-center rounded-full font-mono font-medium tracking-tight", tone, s.text)}>
      {initials(user)}
    </span>
  );

  return (
    <span className={cn("relative inline-flex shrink-0", s.box, className)} title={title}>
      {showRing ? (
        <span className={cn("ring-pro inline-flex size-full rounded-full", s.ring)}>
          <span className={cn("inline-flex size-full rounded-full bg-surface", s.gap)}>{face}</span>
        </span>
      ) : (
        <span className="inline-flex size-full rounded-full ring-2 ring-surface">{face}</span>
      )}
      {showCheck ? (
        <span className={cn("absolute z-[1] inline-flex items-center justify-center rounded-full bg-surface text-brand-blue", s.check)} aria-label="Verified IEEE member">
          <BadgeCheck className="size-full fill-brand-blue text-surface" strokeWidth={2.2} />
        </span>
      ) : null}
    </span>
  );
}

export function AvatarStack({
  users,
  max = 4,
  size = "sm",
  className,
}: {
  users: AvatarUser[];
  max?: number;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <span className={cn("inline-flex items-center -space-x-1.5", className)}>
      {shown.map((u, i) => (
        <Avatar key={u.id ?? i} user={u} size={size} ring={false} check={false} />
      ))}
      {rest > 0 ? (
        <span className={cn("inline-flex items-center justify-center rounded-full bg-hover font-medium text-ink-secondary ring-2 ring-surface", sizes[size].box, sizes[size].text)}>
          +{rest}
        </span>
      ) : null}
    </span>
  );
}

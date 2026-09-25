"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { GitHubIcon, GlobeIcon, InstagramIcon, LinkedInIcon, XIcon } from "@/components/ui/social-icons";
import { SOCIALS, socialHandle, type SocialKind } from "@/lib/socials";

const ICONS: Record<SocialKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  linkedin: LinkedInIcon,
  github: GitHubIcon,
  twitter: XIcon,
  instagram: InstagramIcon,
};

/** Social links as handles: the site sits in front of the box, people only type their name there. */
export function SocialFields({
  values,
}: {
  values: { linkedinUrl: string | null; githubUrl: string | null; twitterUrl: string | null; instagramUrl: string | null; websiteUrl: string | null };
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {SOCIALS.map((s) => {
        const Icon = ICONS[s.kind];
        return (
          <Field key={s.kind} name={s.field} label={s.label} optional>
            <div className="flex h-10 items-center overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary-ring/60 hover:border-line-strong">
              <span className="flex h-full shrink-0 items-center gap-1.5 border-r border-line bg-canvas px-2.5 text-[12px] text-ink-muted">
                <Icon className="size-3.5 text-ink-secondary" />
                <span className="hidden sm:inline">{s.prefix}</span>
              </span>
              <Input defaultValue={socialHandle(s.kind, values[s.field])} placeholder="yourname" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-full rounded-none border-0 px-2.5 focus:ring-0" />
            </div>
          </Field>
        );
      })}
      <Field name="websiteUrl" label="Website" optional className="sm:col-span-2">
        <div className="flex h-10 items-center overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary-ring/60 hover:border-line-strong">
          <span className="flex h-full shrink-0 items-center border-r border-line bg-canvas px-2.5 text-ink-secondary">
            <GlobeIcon className="size-3.5" />
          </span>
          <Input defaultValue={values.websiteUrl ?? ""} placeholder="yoursite.com" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-full rounded-none border-0 px-2.5 focus:ring-0" />
        </div>
      </Field>
    </div>
  );
}

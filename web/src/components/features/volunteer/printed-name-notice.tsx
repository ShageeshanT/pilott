import { Languages } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import type { PrintedName } from "@/lib/pdf-text";

/** Shown wherever someone can open a PDF about themselves, when it cannot print their name as they wrote it. */
export function PrintedNameNotice({ name, what, className }: { name: PrintedName; what: string; className?: string }) {
  if (!name.changed) return null;
  return (
    <Notice className={className} icon={<Languages />} title={`${what} will say ${name.full}`}>
      They can only print English letters. To change this, set your name or username in your profile.
    </Notice>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { joinBranch } from "@/actions/roles";
import { ActionForm } from "@/components/ui/action-form";

export function JoinRedirect({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <ActionForm
      action={joinBranch}
      onSuccess={(s) => {
        if (s.data?.path) router.push(s.data.path);
      }}
    >
      {children}
    </ActionForm>
  );
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { safely } from "@/lib/safely";
import { Button, type ButtonProps } from "./button";

/**
 * Fires a server action (with optional hidden payload) after a native confirm().
 * Good for destructive one-click actions: remove member, delete task, cancel event.
 */
export function ConfirmButton({
  action,
  payload,
  confirm: confirmText,
  children,
  onDone,
  ...props
}: ButtonProps & {
  action: (formData: FormData) => Promise<ActionState>;
  payload?: Record<string, string>;
  confirm?: string;
  onDone?: () => void;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      {...props}
      disabled={pending || props.disabled}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        start(async () => {
          const fd = new FormData();
          for (const [k, v] of Object.entries(payload ?? {})) fd.set(k, v);
          const res = await safely(() => action(fd));
          if (res?.ok) {
            if (res.message) toast.success(res.message);
            onDone?.();
          } else if (res?.error) toast.error(res.error);
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : null}
      {children}
    </Button>
  );
}

"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  size = "md",
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const widths = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-xl" };
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim/50 backdrop-blur-[3px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-2rem)] max-sm:w-[calc(100%-1rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-[24px] bg-surface shadow-[var(--shadow-pop)] outline-none data-[state=open]:animate-pop data-[state=closed]:animate-pop-out",
          widths[size],
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3 max-sm:px-4">
          <div>
            <DialogPrimitive.Title className="text-[19px] font-semibold leading-tight tracking-[-0.01em]">{title}</DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-1 text-[13px] text-ink-secondary">{description}</DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close className="flex size-8 shrink-0 items-center justify-center rounded-full bg-raised touch:size-10 text-ink-secondary transition-colors hover:bg-line-strong hover:text-ink" aria-label="Close">
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
        <div className="scrollbar-thin overflow-y-auto px-6 pb-6 pt-1 max-sm:px-4">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** How the button that opens a dialog looks and reads. */
export type Opener = Pick<ButtonProps, "variant" | "size" | "className" | "title" | "aria-label"> & {
  label: React.ReactNode;
  /** Words only, without the look of a button. */
  plain?: boolean;
};

/**
 * The button that opens a dialog. A page passes its look and label, never a finished button: one made
 * on the server can still be on its way when the dialog wants to attach itself to it, and then the
 * whole page fails to render.
 */
export function DialogOpener({ label, plain, className, ...props }: Opener) {
  if (plain) return <DialogTrigger className={className} title={props.title} aria-label={props["aria-label"]}>{label}</DialogTrigger>;
  return (
    <DialogTrigger asChild>
      <Button className={className} {...props}>
        {label}
      </Button>
    </DialogTrigger>
  );
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-5 flex flex-wrap items-center justify-end gap-2", className)} {...props} />;
}

"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFieldProps } from "./field-context";

const base =
  "w-full text-ellipsis rounded-[var(--radius-control)] border border-line-strong bg-raised/70 px-3.5 text-[13.5px] text-ink placeholder:text-ink-muted transition-[border-color,box-shadow,background-color] duration-200 hover:border-ink-muted focus:border-primary focus:bg-raised focus:outline-none focus:ring-[3px] focus:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20 light:bg-surface light:focus:bg-surface";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const p = useFieldProps(props);
  return <input className={cn(base, "h-10 touch:h-11", className)} {...p} />;
}

/** Password input with a show/hide toggle. */
export function PasswordInput({ className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const p = useFieldProps(props);
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} className={cn(base, "h-10 pr-10 touch:h-11 touch:pr-12", className)} {...p} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 touch:right-0.5 touch:size-10 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-line-strong hover:text-ink"
        aria-label={show ? "Hide password" : "Show password"}
        tabIndex={-1}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const p = useFieldProps(props);
  return <textarea className={cn(base, "min-h-20 py-2.5 leading-relaxed", className)} {...p} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const p = useFieldProps(props);
  return (
    <div className="relative">
      <select className={cn(base, "h-10 appearance-none pr-9 touch:h-11", className)} {...p}>
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[13px] font-medium text-ink-secondary", className)} {...props} />;
}

export function Hint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("mt-1.5 text-[12px] text-ink-muted", className)} {...props} />;
}

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const p = useFieldProps(props);
  return (
    <input
      type="checkbox"
      className={cn("size-4 shrink-0 cursor-pointer rounded-[5px] touch:size-5 border border-line-strong accent-primary focus:outline-none focus:ring-[3px] focus:ring-primary/25", className)}
      {...p}
    />
  );
}

/** Pill-style toggle switch bound to a hidden checkbox. */
export function Switch({ className, label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label?: React.ReactNode }) {
  const p = useFieldProps(props);
  return (
    <label className={cn("inline-flex cursor-pointer select-none items-center gap-2.5 text-[13px] touch:min-h-10 touch:text-[14px]", className)}>
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" {...p} />
        <span className="h-5 w-9 rounded-full bg-line-strong transition-colors duration-200 peer-checked:bg-primary peer-focus-visible:ring-[3px] peer-focus-visible:ring-primary/30" />
        <span className="absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-[var(--ease-glide)] peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
  );
}

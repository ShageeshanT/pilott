import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Buttons read like switches on a panel: mono caps, square corners, and a trailing arrow that
// slides a little on hover.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] font-mono font-medium uppercase tracking-[0.08em] transition-[background-color,box-shadow,transform,color,border-color] duration-200 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[14px] [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300 [&_svg]:ease-[var(--ease-glide)] hover:[&_svg.lucide-arrow-right]:translate-x-0.5",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white hover:bg-primary-hover",
        // The one call to action on a page: a light key on the dark panel.
        gradient: "bg-ink text-canvas hover:bg-white",
        secondary: "bg-primary-bg text-primary-text hover:bg-primary-ring/70 hover:text-ink",
        outline: "border border-line-strong bg-transparent text-ink hover:border-ink-muted hover:bg-hover",
        ghost: "text-ink-secondary hover:bg-hover hover:text-ink",
        soft: "bg-hover text-ink hover:bg-line-strong/70",
        danger: "bg-danger-bg text-danger-dark hover:bg-danger/25 hover:text-ink",
        dark: "border border-line-strong bg-raised text-ink hover:bg-hover",
        warm: "brand-gradient-warm text-canvas hover:brightness-105",
      },
      size: {
        xs: "h-7 gap-1.5 px-2.5 text-[10px]",
        sm: "h-8 gap-1.5 px-3 text-[10.5px]",
        md: "h-9 px-3.5 text-[11px]",
        lg: "h-10 px-4 text-[11.5px]",
        xl: "h-12 px-6 text-[12.5px]",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-xs": "size-7",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

type ButtonLinkProps = React.ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

export function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

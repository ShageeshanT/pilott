import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] font-semibold transition-[background-color,box-shadow,transform,color,border-color] duration-200 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[15px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-[var(--shadow-glow)] hover:bg-primary-hover",
        gradient: "brand-gradient-cool text-white shadow-[var(--shadow-glow)] hover:brightness-105",
        secondary: "bg-primary-bg text-primary-text hover:bg-primary-ring/70",
        outline: "border border-line bg-surface text-ink shadow-[var(--shadow-card)] hover:border-line-strong hover:bg-hover",
        ghost: "text-ink-secondary hover:bg-hover hover:text-ink",
        soft: "bg-hover text-ink hover:bg-line",
        danger: "bg-danger-bg text-danger-dark hover:bg-[#fecaca]",
        dark: "bg-ink text-white hover:bg-zinc-800",
        warm: "brand-gradient-warm text-ink hover:brightness-105",
      },
      size: {
        xs: "h-7 px-2.5 text-[11.5px] rounded-md",
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-3.5 text-[13px]",
        lg: "h-10 px-5 text-sm rounded-xl",
        xl: "h-12 px-7 text-[15px] rounded-xl",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-xs": "size-7 rounded-md",
      },
      pill: { true: "rounded-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, pill, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size, pill }), className)} {...props} />;
}

type ButtonLinkProps = React.ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

export function ButtonLink({ className, variant, size, pill, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size, pill }), className)} {...props} />;
}

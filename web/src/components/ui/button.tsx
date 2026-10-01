import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Soft pills: a filled blue one for the main action, grey fills for everything else. The light
// theme squares them off a little and draws the quiet ones as white with a hairline.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full light:rounded-[10px] font-medium transition-[background-color,box-shadow,transform,color] duration-200 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300 [&_svg]:ease-[var(--ease-glide)] hover:[&_svg.lucide-arrow-right]:translate-x-0.5",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white hover:bg-primary-hover",
        // The one call to action on a page.
        gradient: "bg-primary text-white hover:bg-primary-hover",
        secondary: "bg-primary-bg text-primary-text hover:bg-primary-ring hover:text-ink",
        outline: "bg-raised text-ink hover:bg-line-strong light:bg-surface light:shadow-[inset_0_0_0_1px_var(--color-line-strong)] light:hover:bg-raised",
        ghost: "text-ink-secondary hover:bg-raised hover:text-ink",
        soft: "bg-raised text-ink hover:bg-line-strong light:bg-surface light:shadow-[inset_0_0_0_1px_var(--color-line-strong)] light:hover:bg-raised",
        danger: "bg-danger-bg text-danger-dark hover:bg-danger/30 hover:text-ink",
        dark: "bg-raised text-ink hover:bg-line-strong light:bg-surface light:shadow-[inset_0_0_0_1px_var(--color-line-strong)] light:hover:bg-raised",
        warm: "brand-gradient-warm text-canvas hover:brightness-105",
      },
      size: {
        xs: "h-7 gap-1.5 px-3 text-[12.5px] [&_svg]:size-3.5",
        sm: "h-8 gap-1.5 px-3.5 text-[13px] [&_svg]:size-3.5",
        md: "h-9 px-4 text-[13.5px]",
        lg: "h-10 px-5 text-[14px]",
        xl: "h-12 px-7 text-[15px]",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-xs": "size-7 [&_svg]:size-3.5",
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

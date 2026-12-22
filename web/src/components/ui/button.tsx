import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Pills. The main action is plain ink on the page (white on ash, black on white), so there is never
// a doubt which one it is; the quiet ones are drawn with a hairline.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,box-shadow,transform,color] duration-200 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300 [&_svg]:ease-[var(--ease-glide)] hover:[&_svg.lucide-arrow-right]:translate-x-0.5",
  {
    variants: {
      variant: {
        primary: "bg-action text-on-action hover:bg-action-hover",
        // Kept as a name for the one call to action on a page.
        gradient: "bg-action text-on-action hover:bg-action-hover",
        secondary: "bg-primary-bg text-primary-text hover:bg-primary-ring hover:text-ink",
        outline: "bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-line-strong light:bg-surface light:hover:bg-raised",
        ghost: "text-ink-secondary hover:bg-raised hover:text-ink",
        soft: "bg-raised text-ink hover:bg-line-strong light:hover:bg-line",
        danger: "bg-danger-bg text-danger-dark hover:bg-danger/30 hover:text-ink",
        dark: "bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-line-strong light:bg-surface light:hover:bg-raised",
        warm: "brand-gradient-warm text-[#2b1a08] hover:brightness-105",
      },
      size: {
        xs: "h-7 gap-1.5 px-3 text-[12.5px] [&_svg]:size-3.5 touch:h-10 touch:px-3.5 touch:text-[13.5px]",
        sm: "h-8 gap-1.5 px-3.5 text-[13px] [&_svg]:size-3.5 touch:h-10 touch:text-[14px]",
        md: "h-9 px-4 text-[13.5px] touch:h-11 touch:text-[14.5px]",
        lg: "h-10 px-5 text-[14px] touch:h-11 touch:text-[15px]",
        xl: "h-12 px-7 text-[15px]",
        icon: "size-9 touch:size-11",
        "icon-sm": "size-8 touch:size-10",
        "icon-xs": "size-7 [&_svg]:size-3.5 touch:size-10",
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

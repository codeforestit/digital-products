import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44ED90] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-r from-[#0A5A57] via-[#0E7A6D] to-[#44ED90] text-white shadow-sm shadow-[#0A5A57]/25 hover:from-[#084A47] hover:to-[#36D67D] [text-shadow:0_1px_1px_rgba(0,0,0,0.2)]",
        emerald:
          "bg-gradient-to-r from-[#0A5A57] to-[#44ED90] text-white shadow-sm shadow-[#0A5A57]/25 hover:from-[#084A47] hover:to-[#36D67D] [text-shadow:0_1px_1px_rgba(0,0,0,0.2)]",
        mint: "border border-[#44ED90]/70 bg-[#44ED90]/15 text-[#0A5A57] hover:border-[#0A5A57] hover:bg-[#0A5A57] hover:text-white",
        sky: "border border-sky-200 bg-sky-50 text-sky-700 hover:border-sky-600 hover:bg-sky-600 hover:text-white",
        amber:
          "border border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-500 hover:bg-amber-500 hover:text-white",
        violet:
          "border border-violet-200 bg-violet-50 text-violet-700 hover:border-violet-600 hover:bg-violet-600 hover:text-white",
        softDanger:
          "border border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-600 hover:bg-rose-600 hover:text-white",
        destructive:
          "bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-sm shadow-rose-500/20 hover:from-rose-400 hover:to-red-500",
        outline: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
        secondary: "bg-slate-100 text-slate-800 hover:bg-slate-200/70",
        ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        link: "text-[#0A5A57] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-lg px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

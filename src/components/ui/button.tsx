import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-white hover:bg-accent-hover border border-transparent shadow-xs",
  secondary:
    "bg-elevated text-ink hover:bg-elevated/80 border border-border-subtle",
  outline:
    "bg-transparent text-ink hover:bg-elevated/75 border border-border-subtle hover:border-border-strong",
  ghost:
    "bg-transparent text-ink-secondary hover:text-ink hover:bg-elevated/65 border border-transparent",
  danger:
    "bg-error/15 text-error hover:bg-error/25 border border-error/35",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8.5 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm font-medium gap-2 rounded-lg",
  lg: "h-11 px-5 text-base font-medium gap-2 rounded-xl",
  icon: "h-9.5 w-9.5 rounded-lg justify-center",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap font-medium transition-all duration-150 cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
          "disabled:pointer-events-none disabled:opacity-50",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        /** Primary marketing CTAs: gradient, pill, soft glow (dashboard, library, connect) */
        cta: [
          "relative h-10 overflow-hidden rounded-full border border-white/20",
          "bg-gradient-to-r from-primary via-sky-500 to-cyan-500/90 text-primary-foreground",
          "!px-5 font-semibold tracking-wide",
          "shadow-[0_1px_0_0_hsla(0,0%,100%,0.15)_inset,0_4px_20px_-4px_hsl(215_90%_50%_/_0.5)]",
          "transition-all duration-200",
          "hover:brightness-110",
          "hover:shadow-[0_1px_0_0_hsla(0,0%,100%,0.2)_inset,0_8px_32px_-4px_hsl(215_90%_55%_/_0.55)]",
          "active:scale-[0.98] active:brightness-100",
          "focus-visible:ring-primary/50",
        ].join(" "),
        /** Secondary CTA: glass + thin brand ring (e.g. “Add platform”) */
        ctaSubtle: [
          "!h-9 !rounded-full border border-primary/35",
          "bg-primary/[0.08] text-foreground backdrop-blur-sm",
          "!px-4 text-sm font-medium",
          "shadow-sm shadow-black/20",
          "transition-all duration-200",
          "hover:border-primary/50 hover:bg-primary/[0.14] hover:shadow-md hover:shadow-primary/15",
          "active:scale-[0.98]",
          "focus-visible:ring-primary/40",
        ].join(" "),
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };

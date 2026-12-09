import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { Button as Base } from "@ui-sdk/react/button"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 ease-out motion-safe:active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-teal-700 text-white hover:bg-teal-800",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        outline:
          "border border-[var(--motion-field-edge)] bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-sm px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 rounded-sm gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-sm px-6 has-[>svg]:px-4",
        icon: "size-9 relative hit-area",
        "icon-xs": "size-6 relative hit-area rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 relative hit-area",
        "icon-lg": "size-10 relative hit-area",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/**
 * A button on ui-sdk's Button, so an agent can find and press it and a running
 * press shows as busy. Unlike ui-sdk's default, a button with no `type` submits
 * its form, as a native button does. `asChild` keeps Radix's Slot for links.
 */
function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  type = "submit",
  ...props
}: Omit<React.ComponentProps<typeof Base>, "className"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    className?: string
  }) {
  const classes = cn(buttonVariants({ variant, size, className }))
  if (asChild) {
    return (
      <Slot.Root
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={classes}
        {...(props as React.ComponentProps<typeof Slot.Root>)}
      />
    )
  }
  return <Base data-variant={variant} data-size={size} type={type} className={classes} {...props} />
}

export { Button, buttonVariants }

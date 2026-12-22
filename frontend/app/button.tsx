"use client";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ButtonHTMLAttributes } from "react";

const buttonVariants = cva("button", {
  variants: {
    variant: { primary: "primary", secondary: "secondary", plain: "" },
  },
  defaultVariants: { variant: "plain" },
});
type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;
export function Button({
  className,
  variant,
  type = "button",
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={twMerge(clsx(buttonVariants({ variant }), className))}
      {...props}
    />
  );
}

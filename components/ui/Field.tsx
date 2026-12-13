import * as React from "react";
import { cn } from "@/lib/cn";

/* -------------------------------------------------------------------------
   Form primitives.

   Every control here is label-associated by construction: Field generates an
   id and wires htmlFor/aria-describedby, so a control cannot be rendered
   without an accessible name unless someone works at it.
   ------------------------------------------------------------------------- */

const baseControl = cn(
  "w-full bg-surface-inset text-text placeholder:text-text-faint",
  "border border-line rounded-md",
  "transition-colors duration-(--dur-fast)",
  "hover:border-line-strong",
  "focus:border-accent-line focus:outline-none focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2",
  "disabled:cursor-not-allowed disabled:opacity-50"
);

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(baseControl, "h-10 px-3 text-base sm:text-sm", className)}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(baseControl, "px-3 py-2.5 text-base sm:text-sm resize-none", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("label-mono text-text-subtle block", className)}
      {...props}
    />
  );
}

export interface FieldProps {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  /** Receives id + aria wiring. */
  children: (props: {
    id: string;
    "aria-describedby": string | undefined;
    "aria-invalid": boolean | undefined;
  }) => React.ReactNode;
}

export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = React.useId();
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && <Label htmlFor={id}>{label}</Label>}
      {children({
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-critical">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-text-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

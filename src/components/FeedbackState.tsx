import type { ReactNode } from "react";
import { ClipboardList, LoaderCircle } from "lucide-react";

interface FeedbackStateProps {
  variant: "loading" | "empty";
  children: ReactNode;
  compact?: boolean;
}

export default function FeedbackState({
  variant,
  children,
  compact = false,
}: FeedbackStateProps) {
  const Icon = variant === "loading" ? LoaderCircle : ClipboardList;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`ui-feedback${compact ? " ui-feedback--compact" : ""}`}
    >
      <Icon
        aria-hidden="true"
        className={`h-5 w-5 ${variant === "loading" ? "animate-spin text-primary" : "text-secondary/70"}`}
      />
      <p>{children}</p>
    </div>
  );
}

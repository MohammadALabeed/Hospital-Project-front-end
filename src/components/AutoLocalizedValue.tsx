import { useAutoLocalizedText } from "../i18n.js";

interface AutoLocalizedValueProps {
  text: string;
  className?: string;
  inline?: boolean;
}

export default function AutoLocalizedValue({
  text,
  className = "",
  inline = false,
}: AutoLocalizedValueProps) {
  const localizedText = useAutoLocalizedText(text);
  return (
    <span dir="auto" className={`${inline ? "inline" : "block"} ${className}`}>
      {localizedText}
    </span>
  );
}

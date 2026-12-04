import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  disabled?: boolean;
}

export function AuthPasswordField({ label, value, onChange, autoComplete, minLength, disabled }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = visible ? "Masquer" : "Afficher";
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase text-muted-foreground">
        {label} <span className="text-mada-red">*</span>
      </label>
      <div className="relative">
        <input id={id} required type={visible ? "text" : "password"} value={value}
          onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete}
          minLength={minLength} disabled={disabled}
          className="w-full rounded-xl border border-border bg-background py-3 pl-4 pr-12 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        <Button type="button" variant="ghost" size="icon" disabled={disabled}
          onClick={() => setVisible((previous) => !previous)} aria-label={`${action} ${label.toLowerCase()}`}
          aria-pressed={visible} title={`${action} ${label.toLowerCase()}`}
          className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground">
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
    </div>
  );
}
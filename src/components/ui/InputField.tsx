"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type InputFieldProps = {
  icon: ReactNode;
  /** Shown under the field and announced to screen readers; also turns the border red. */
  error?: string;
} & InputHTMLAttributes<HTMLInputElement>;

// Reusable input field; extra props (name, required, autoComplete...) go to the <input>.
// type="password" gets a show/hide (eye) toggle.
function InputField({ icon, error, type = "text", className, ...inputProps }: InputFieldProps) {
  const [visible, setVisible] = useState(false);
  const errorId = useId();
  const isPassword = type === "password";

  return (
    <div className={className}>
      <div
        className={cn(
          "flex items-center gap-2 rounded-lg border bg-white/[0.03] px-3 py-2 transition-colors focus-within:border-white/70",
          error ? "border-[#ff6670] focus-within:border-[#ff6670]" : "border-white/35"
        )}
      >
        <span className="shrink-0 text-white/60">{icon}</span>
        <input
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
          className="w-full bg-transparent text-base text-white placeholder-white/60 outline-none sm:text-sm"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((shown) => !shown)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className="shrink-0 rounded text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-white"
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1 px-1 text-xs text-[#ff8a92]">
          {error}
        </p>
      )}
    </div>
  );
}

export default InputField;

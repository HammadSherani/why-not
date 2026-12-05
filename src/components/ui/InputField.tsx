import type { InputHTMLAttributes, ReactNode } from "react";

// Reusable input field component; extra props (name, required, autoComplete...) go to the <input>.
function InputField({
  icon,
  type = "text",
  ...inputProps
}: { icon: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/35 bg-white/[0.03] px-3 py-2">
      <span className="text-white/50">{icon}</span>
      <input
        type={type}
        {...inputProps}
        className="w-full bg-transparent text-sm text-white placeholder-white/50 outline-none"
      />
    </div>
  );
}

export default InputField;

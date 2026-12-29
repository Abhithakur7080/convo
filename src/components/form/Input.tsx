"use client";

import { useState, type ChangeEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input as ShadcnInput } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormInputProps {
  label?: string;
  type?: string;
  id?: string;
  name?: string;
  value?: string;
  onChange?: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  errors?: string[];
  Varient?: "input" | "textarea";
  disabled?: boolean;
}

const Input = ({
  label = "",
  type = "text",
  id = "",
  name = "",
  value = "",
  onChange = () => {},
  errors = [],
  Varient = "input",
  disabled = false,
}: FormInputProps) => {
  const [showPassword, setShowPassword] = useState(false);

  const hasError =
    errors.length > 0 && (errors.includes(name) || value.length === 0);
  const isPassword = type === "password";
  const resolvedType = isPassword
    ? showPassword
      ? "text"
      : "password"
    : type;

  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={id}
        className="text-xs font-medium capitalize text-muted-foreground"
      >
        {label}
      </Label>
      <div className="relative">
        {Varient === "textarea" ? (
          <Textarea
            id={id}
            name={name}
            value={value}
            onChange={onChange}
            disabled={disabled}
            placeholder={`Enter your ${label}`}
            autoComplete="off"
            className={cn(
              "border-wa-divider bg-wa-panel/50 text-foreground focus-visible:border-wa-green focus-visible:ring-wa-green/40",
              hasError && "border-destructive focus-visible:ring-destructive"
            )}
          />
        ) : (
          <ShadcnInput
            type={resolvedType}
            id={id}
            name={name}
            value={value}
            onChange={onChange}
            disabled={disabled}
            placeholder={`Enter your ${label}`}
            autoComplete="off"
            className={cn(
              "border-wa-divider bg-wa-panel/50 text-foreground focus-visible:border-wa-green focus-visible:ring-wa-green/40",
              isPassword && "pr-10",
              hasError && "border-destructive focus-visible:ring-destructive"
            )}
          />
        )}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-wa-icon transition-colors hover:text-foreground"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
      {hasError && (
        <p className="text-xs text-destructive">{`${label} is required`}</p>
      )}
    </div>
  );
};

export default Input;

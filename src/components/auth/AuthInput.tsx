import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormField } from "../shared/FormField.tsx";
import "./passwordToggle.css";

type AuthInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled: boolean;
  type?: "text" | "email" | "password";
  autoComplete: string;
  autoCapitalize?: "words" | "none";
};

export const AuthInput = ({
  label,
  value,
  onChange,
  onSubmit,
  disabled,
  type = "text",
  autoComplete,
  autoCapitalize,
}: AuthInputProps) => {
  const { t } = useTranslation();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = type === "password";
  const input = (
    <input
      className={isPassword ? "auth-input auth-input-password" : "auth-input"}
      type={isPassword && passwordVisible ? "text" : type}
      value={value}
      disabled={disabled}
      autoComplete={autoComplete}
      autoCapitalize={autoCapitalize}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          onSubmit();
        }
      }}
    />
  );
  return (
    <FormField label={label}>
      {isPassword ? (
        <div className="auth-password-field">
          {input}
          <button
            type="button"
            className="auth-password-toggle"
            disabled={disabled}
            aria-label={t(passwordVisible ? "auth.hidePassword" : "auth.showPassword")}
            aria-pressed={passwordVisible}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            <span className={`mdi ${passwordVisible ? "mdi-eye-off-outline" : "mdi-eye-outline"}`} aria-hidden="true" />
          </button>
        </div>
      ) : (
        input
      )}
    </FormField>
  );
};

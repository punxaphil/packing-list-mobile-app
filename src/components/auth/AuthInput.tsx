import { cloneElement, useState } from "react";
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
        <PasswordField
          input={input}
          disabled={disabled}
          visible={passwordVisible}
          toggleLabel={t(passwordVisible ? "auth.hidePassword" : "auth.showPassword")}
          onToggle={() => setPasswordVisible((visible) => !visible)}
        />
      ) : (
        input
      )}
    </FormField>
  );
};

type PasswordFieldProps = {
  id?: string;
  input: React.ReactElement<{ id?: string }>;
  disabled: boolean;
  visible: boolean;
  toggleLabel: string;
  onToggle: () => void;
};

// FormField clones its child with the label's target id; forward it to the
// actual input so the label keeps naming and focusing the password field.
const PasswordField = ({ id, input, disabled, visible, toggleLabel, onToggle }: PasswordFieldProps) => (
  <div className="auth-password-field">
    {cloneElement(input, { id })}
    <button
      type="button"
      className="auth-password-toggle"
      disabled={disabled}
      aria-label={toggleLabel}
      aria-pressed={visible}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
    >
      <span className={`mdi ${visible ? "mdi-eye-off-outline" : "mdi-eye-outline"}`} aria-hidden="true" />
    </button>
  </div>
);

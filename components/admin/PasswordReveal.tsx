"use client";

import { Eye, EyeOff } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

/** Payload's password inputs: Password, and Confirm Password (user page, new user, reset). */
const FIELDS = [
  { id: "field-password", label: "Show password" },
  { id: "field-confirm-password", label: "Show confirmed password" },
] as const;

/** Re-reads the page whenever it changes: password fields appear and disappear (Change Password). */
const subscribe = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
};

/**
 * An eye button inside a password input that shows or hides what was typed. Payload's
 * password fields offer no slot in the field itself, so the button is placed next to the
 * input with a portal. Its name comes from hidden text, not aria-label, so only the input
 * matches the field's label.
 */
function Reveal({ id, label }: { id: string; label: string }) {
  const input = useSyncExternalStore(subscribe, () => document.getElementById(id) as HTMLInputElement | null, () => null);
  const [shown, setShown] = useState(false);
  // After a pointer click, typing continues at the end of the password.
  const refocus = useRef(false);

  // React sets type="password" again on every render of the field (each keystroke),
  // so while shown, put "text" back whenever it does.
  useEffect(() => {
    const field = document.getElementById(id) as HTMLInputElement | null;
    if (!field) return;
    field.type = shown ? "text" : "password";
    if (refocus.current) {
      refocus.current = false;
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
    if (!shown) return;
    const observer = new MutationObserver(() => {
      if (field.type !== "text") field.type = "text";
    });
    observer.observe(field, { attributes: true, attributeFilter: ["type"] });
    return () => observer.disconnect();
  }, [id, input, shown]);

  if (!input?.parentElement) return null;
  return createPortal(
    <button
      type="button"
      className="password-reveal"
      aria-pressed={shown}
      aria-controls={id}
      title={shown ? label.replace("Show", "Hide") : label}
      onClick={(event) => {
        // detail is 0 for a keyboard press: keyboard users keep focus on the button.
        refocus.current = event.detail > 0;
        setShown((value) => !value);
      }}
    >
      {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      <span className="password-reveal__label">{label}</span>
    </button>,
    input.parentElement,
  );
}

/**
 * Eye buttons for every password field on any admin page: login, a user's Change Password,
 * a new user, password reset, and first-user setup (admin.components.providers).
 * Covered by tests/e2e/login-password.spec.ts.
 */
export function PasswordReveal({ children }: { children?: ReactNode }) {
  const present = useSyncExternalStore(
    subscribe,
    () => FIELDS.filter((field) => document.getElementById(field.id)).map((field) => field.id).join(" "),
    () => "",
  );
  return (
    <>
      {children}
      {FIELDS.filter((field) => present.split(" ").includes(field.id)).map((field) => (
        <Reveal key={field.id} {...field} />
      ))}
    </>
  );
}

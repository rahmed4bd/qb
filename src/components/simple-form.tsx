"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequestError, api, errorText } from "@/lib/client";

type Field = {
  name: string;
  label: string;
  type?: string;
  hint?: string;
  autoComplete?: string;
  defaultValue?: string;
};

const COOKIES_BLOCKED =
  "অ্যাকাউন্ট ঠিক আছে, কিন্তু এই ব্রাউজার লগইন ধরে রাখতে দিচ্ছে না। ব্রাউজারের সেটিংসে কুকি (cookies) চালু করে অথবা Chrome-এ খুলে আবার লগইন করুন।";

/** কুকি আটকে থাকলে চুপচাপ লগইন পাতায় ফেরত না পাঠিয়ে কারণটি জানানোর জন্য */
async function staysSignedIn(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    return !res.ok || (await res.json()).signedIn !== false;
  } catch {
    return true;
  }
}

/** লগইন, সাইনআপ ও অ্যাকাউন্ট সেটিংয়ের সাধারণ ফর্ম */
export function SimpleForm({
  endpoint,
  method = "POST",
  fields,
  submitLabel,
  redirectTo,
  success,
}: {
  endpoint: string;
  method?: "POST" | "PATCH";
  fields: Field[];
  submitLabel: string;
  redirectTo?: string;
  success?: string;
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setErrors({});
    setFormError("");
    setDone(false);
    try {
      await api(endpoint, method, Object.fromEntries(new FormData(form)));
      if (redirectTo) {
        if (!(await staysSignedIn())) {
          setFormError(COOKIES_BLOCKED);
          setBusy(false);
          return;
        }
        // পুরো পেজ নতুন করে খোলা হয়, যাতে মেনুসহ সবকিছু নতুন লগইন অনুযায়ী আসে
        window.location.replace(redirectTo);
        return;
      }
      setDone(true);
      form.querySelectorAll<HTMLInputElement>("input[type=password]").forEach((i) => {
        i.value = "";
      });
      router.refresh();
    } catch (error) {
      const found = error instanceof RequestError ? error.fields : {};
      setErrors(found);
      if (Object.keys(found).length === 0) setFormError(errorText(error));
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {fields.map((f) => (
        <div key={f.name}>
          <label className="label" htmlFor={`${endpoint}-${f.name}`}>
            {f.label}
          </label>
          <input
            id={`${endpoint}-${f.name}`}
            name={f.name}
            type={f.type ?? "text"}
            autoComplete={f.autoComplete}
            defaultValue={f.defaultValue}
            className="field"
            aria-invalid={errors[f.name] ? true : undefined}
            aria-describedby={errors[f.name] || f.hint ? `${endpoint}-${f.name}-note` : undefined}
          />
          {(errors[f.name] || f.hint) && (
            <p
              id={`${endpoint}-${f.name}-note`}
              className={`mt-1 text-sm ${errors[f.name] ? "font-medium text-wrong" : "text-muted"}`}
            >
              {errors[f.name] || f.hint}
            </p>
          )}
        </div>
      ))}
      <div aria-live="polite">
        {formError && <p className="font-medium text-wrong">{formError}</p>}
        {done && <p className="font-medium text-correct">{success}</p>}
      </div>
      <button type="submit" disabled={busy} className="btn btn-primary justify-self-start">
        {busy ? "একটু অপেক্ষা করুন…" : submitLabel}
      </button>
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        className="btn btn-line"
        onClick={async () => {
          try {
            await api("/api/auth/logout", "POST");
            router.push("/");
            router.refresh();
          } catch (e) {
            setError(errorText(e));
          }
        }}
      >
        লগআউট
      </button>
      {error && <p className="mt-2 text-sm font-medium text-wrong">{error}</p>}
    </>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/components/Wordmark";

export function UploadLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/upload/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error || "Wrong password");
        return;
      }
      setPassword("");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="upload-login">
      <form className="box" onSubmit={submit}>
        <div className="brand">
          <Wordmark size="kitchen" />
          <span className="k">Upload</span>
        </div>
        <h1>Trait upload</h1>
        <p>Enter the upload password to add, edit and remove traits.</p>
        <label className="field">
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Upload password"
          />
        </label>
        {error ? (
          <p className="err" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn" disabled={busy || password.length === 0}>
          {busy ? "Checking…" : "Unlock upload"}
        </button>
      </form>
    </div>
  );
}

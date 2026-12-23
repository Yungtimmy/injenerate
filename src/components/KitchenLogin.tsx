"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/components/Wordmark";

export function KitchenLogin({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!configured || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/kitchen/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error || "Sign-in failed");
        return;
      }
      router.refresh();
    } catch {
      setError("Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="kitchen-login">
      <form className="box" onSubmit={(event) => void onSubmit(event)}>
        <div className="brand">
          <Wordmark size="kitchen" />
          <span className="k">Kitchen</span>
        </div>
        <h1>Sign in to Kitchen</h1>
        <p>Only admins can see saved characters.</p>
        {configured ? (
          <>
            <label className="field">
              Admin email
              <input
                type="email"
                autoComplete="username"
                placeholder="admin@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="field">
              Admin password
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error ? <p className="err">{error}</p> : null}
            <button type="submit" className="btn primary" disabled={busy}>
              Sign in
            </button>
          </>
        ) : (
          <p>Kitchen is not configured on this deployment. The studio still works.</p>
        )}
      </form>
    </div>
  );
}

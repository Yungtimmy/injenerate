"use client";

import { useEffect, useRef, useState } from "react";
import type { Asset } from "@/lib/manifest";
import type { ResolvedBackground } from "@/lib/backgrounds";
import { Preview } from "@/components/Preview";
import { Icon } from "@/components/Icon";

export function SaveDialog({
  open,
  layers,
  background,
  busy,
  onCancel,
  onSave,
}: {
  open: boolean;
  layers: Asset[];
  background: ResolvedBackground;
  busy: boolean;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="save-scrim" role="presentation" onClick={onCancel}>
      <div
        className="save-dlg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="save-pv">
          <Preview layers={layers} background={background} compact />
        </div>
        <h2 id="save-title">Save this character</h2>
        <p>It goes to Kitchen so the team can see it. No account needed.</p>
        <label className="save-field">
          Name <span>(optional)</span>
          <input
            ref={inputRef}
            value={name}
            maxLength={80}
            placeholder="Late night leather"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="save-acts">
          <button
            type="button"
            className="btn sec"
            onClick={() => {
              setName("");
              onCancel();
            }}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn pri"
            onClick={() => {
              onSave(name);
              setName("");
            }}
            disabled={busy}
          >
            <Icon name="save" />
            Save character
          </button>
        </div>
      </div>
    </div>
  );
}

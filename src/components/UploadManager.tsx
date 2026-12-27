"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import type { Asset, Category, Manifest } from "@/lib/manifest";
import { previewPublicPath } from "@/lib/paths";

type ApiResponse = { ok?: boolean; manifest?: Manifest; warning?: string | null; error?: string };
type Notice = { kind: "ok" | "warn" | "err"; text: string };

const TIERS = ["", "common", "rare", "epic", "legendary", "primordial"] as const;

function sortCategories(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id));
}

function assetsOf(manifest: Manifest, categoryId: string): Asset[] {
  return manifest.assets
    .filter((asset) => asset.category === categoryId)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.id.localeCompare(b.id));
}

function tierLabel(value: string): string {
  return value === "" ? "Not set" : value[0].toUpperCase() + value.slice(1);
}

function TraitCount({ count }: { count: number }) {
  return <span className="count">{count === 1 ? "1 trait" : `${count} traits`}</span>;
}

function Collapsible({
  className,
  title,
  defaultOpen = false,
  children,
}: {
  className: string;
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <details
      className={className}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{title}</summary>
      {children}
    </details>
  );
}

function Icon({ name }: { name: "up" | "down" | "trash" }) {
  if (name === "up") {
    return (
      <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    );
  }
  if (name === "down") {
    return (
      <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v14M19 12l-7 7-7-7" />
      </svg>
    );
  }
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </svg>
  );
}

function TraitRow({
  asset,
  index,
  count,
  previewSrc,
  version,
  busy,
  onSave,
  onReplace,
  onMove,
  onDelete,
}: {
  asset: Asset;
  index: number;
  count: number;
  previewSrc: string;
  version: number;
  busy: boolean;
  onSave: (id: string, input: { name: string; tier: string }) => void;
  onReplace: (id: string, file: File) => void;
  onMove: (id: string, dir: "up" | "down") => void;
  onDelete: (asset: Asset) => void;
}) {
  const [name, setName] = useState(asset.name);
  const [tier, setTier] = useState(asset.tier ?? "");
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = name.trim() !== asset.name || tier !== (asset.tier ?? "");

  return (
    <article className="trait-row">
      <div className="trait-thumb">
        {/* Plain img: the preview is a local file, not an optimized remote image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${previewSrc}?v=${version}`} alt={`${asset.name} preview`} loading="lazy" />
      </div>
      <div className="trait-main">
        <div className="trait-fields">
          <label className="fld">
            <span>Trait name</span>
            <input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} disabled={busy} />
          </label>
          <label className="fld">
            <span>Rarity</span>
            <select value={tier} onChange={(event) => setTier(event.target.value)} disabled={busy}>
              {TIERS.map((value) => (
                <option key={value} value={value}>
                  {tierLabel(value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="trait-actions">
          <button
            type="button"
            className="btn-sm pri"
            disabled={busy || !dirty || name.trim().length === 0}
            onClick={() => onSave(asset.id, { name, tier })}
          >
            Save
          </button>
          <button type="button" className="btn-sm" disabled={busy} onClick={() => fileRef.current?.click()}>
            Replace image
          </button>
          <div className="trait-tools">
            <button
              type="button"
              className="icon-btn"
              disabled={busy || index === 0}
              aria-label={`Move ${asset.name} up`}
              title="Move up"
              onClick={() => onMove(asset.id, "up")}
            >
              <Icon name="up" />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={busy || index === count - 1}
              aria-label={`Move ${asset.name} down`}
              title="Move down"
              onClick={() => onMove(asset.id, "down")}
            >
              <Icon name="down" />
            </button>
            <button
              type="button"
              className="icon-btn danger"
              disabled={busy}
              aria-label={`Delete ${asset.name}`}
              title="Delete"
              onClick={() => onDelete(asset)}
            >
              <Icon name="trash" />
            </button>
          </div>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onReplace(asset.id, file);
        }}
      />
    </article>
  );
}

function CategoryEditor({
  category,
  busy,
  onSave,
  onDelete,
}: {
  category: Category;
  busy: boolean;
  onSave: (id: string, input: { label: string; layer: string }) => void;
  onDelete: (category: Category) => void;
}) {
  const [label, setLabel] = useState(category.label);
  const [layer, setLayer] = useState(String(category.layer));
  const dirty = label.trim() !== category.label || layer.trim() !== String(category.layer);

  return (
    <div className="cat-editor">
      <label className="fld">
        <span>Category name</span>
        <input value={label} maxLength={30} onChange={(event) => setLabel(event.target.value)} disabled={busy} />
      </label>
      <label className="fld layer">
        <span>Draw layer</span>
        <input type="number" min={0} max={500} value={layer} onChange={(event) => setLayer(event.target.value)} disabled={busy} />
      </label>
      <button
        type="button"
        className="btn-sm pri"
        disabled={busy || !dirty || label.trim().length === 0}
        onClick={() => onSave(category.id, { label, layer })}
      >
        Save
      </button>
      <button type="button" className="btn-sm danger" disabled={busy} onClick={() => onDelete(category)}>
        Delete category
      </button>
    </div>
  );
}

export function UploadManager({ initialManifest }: { initialManifest: Manifest }) {
  const [manifest, setManifest] = useState<Manifest>(initialManifest);
  const [activeId, setActiveId] = useState<string>(() => {
    const list = sortCategories(initialManifest.categories);
    return list.find((category) => category.id === "hair")?.id ?? list[0]?.id ?? "";
  });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [assetVersion, setAssetVersion] = useState(0);

  const [newCategoryLabel, setNewCategoryLabel] = useState("");
  const [newCategoryLayer, setNewCategoryLayer] = useState(() =>
    String(Math.max(0, ...initialManifest.categories.map((category) => category.layer ?? 0)) + 10),
  );
  const newCatRef = useRef<HTMLDetailsElement>(null);

  const [addName, setAddName] = useState("");
  const [addTier, setAddTier] = useState("");
  const [addFile, setAddFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const sortedCategories = useMemo(() => sortCategories(manifest.categories), [manifest.categories]);
  const activeCategory =
    sortedCategories.find((category) => category.id === activeId) ?? sortedCategories[0] ?? null;
  const activeAssets = activeCategory ? assetsOf(manifest, activeCategory.id) : [];
  const activeAssetCount = activeAssets.length;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.kind === "err" ? 8000 : 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const send = async (
    url: string,
    init: RequestInit,
    successText: string | ((next: Manifest) => string),
  ): Promise<boolean> => {
    setBusy(true);
    try {
      const response = await fetch(url, init);
      const payload = (await response.json().catch(() => null)) as ApiResponse | null;
      if (!response.ok || !payload?.ok || !payload.manifest) {
        setNotice({ kind: "err", text: payload?.error || "Could not save this change" });
        return false;
      }
      setManifest(payload.manifest);
      setAssetVersion((value) => value + 1);
      const text = typeof successText === "function" ? successText(payload.manifest) : successText;
      setNotice(
        payload.warning
          ? { kind: "warn", text: `${text} ${payload.warning}` }
          : { kind: "ok", text },
      );
      return true;
    } catch {
      setNotice({ kind: "err", text: "Could not reach the server. Try again." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addCategory = async (event: FormEvent) => {
    event.preventDefault();
    const label = newCategoryLabel.trim();
    if (!label) {
      setNotice({ kind: "err", text: "Enter a name for the new category, for example Hair" });
      return;
    }
    const ok = await send(
      "/api/upload/categories",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, layer: newCategoryLayer }),
      },
      `Added the ${label} category. Now upload its first trait.`,
    );
    if (ok) {
      setNewCategoryLabel("");
      if (newCatRef.current) newCatRef.current.open = false;
      const slug = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (slug) setActiveId(slug);
    }
  };

  const saveCategory = async (id: string, input: { label: string; layer: string }) => {
    await send(
      `/api/upload/categories/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
      "Category updated.",
    );
  };

  const deleteCategory = async (category: Category) => {
    const count = assetsOf(manifest, category.id).length;
    const message =
      count > 0
        ? `Delete "${category.label}" and its ${count === 1 ? "1 trait" : `${count} traits`}? Their images are removed too.`
        : `Delete the empty "${category.label}" category?`;
    if (!window.confirm(message)) return;
    const ok = await send(
      `/api/upload/categories/${encodeURIComponent(category.id)}`,
      { method: "DELETE" },
      `Deleted the ${category.label} category.`,
    );
    if (ok && activeId === category.id) {
      const next = sortedCategories.find((item) => item.id !== category.id);
      setActiveId(next?.id ?? "");
    }
  };

  const addTrait = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeCategory) return;
    const name = addName.trim();
    if (!name) {
      setNotice({ kind: "err", text: "Enter a trait name, for example Afro" });
      return;
    }
    if (activeAssets.some((asset) => asset.name.toLowerCase() === name.toLowerCase())) {
      setNotice({ kind: "err", text: `A trait called "${name}" already exists in ${activeCategory.label}` });
      return;
    }
    if (!addFile) {
      setNotice({ kind: "err", text: "Choose a PNG image for this trait" });
      return;
    }
    const form = new FormData();
    form.set("category", activeCategory.id);
    form.set("name", name);
    form.set("tier", addTier);
    form.set("image", addFile);
    const ok = await send(
      "/api/upload/traits",
      { method: "POST", body: form },
      `Added "${name}" to ${activeCategory.label}. Reload the studio to see it.`,
    );
    if (ok) {
      setAddName("");
      setAddTier("");
      setAddFile(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const saveTrait = async (id: string, input: { name: string; tier: string }) => {
    await send(
      `/api/upload/traits/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
      "Trait updated. Reload the studio to see the change.",
    );
  };

  const replaceTraitImage = async (id: string, file: File) => {
    const form = new FormData();
    form.set("image", file);
    await send(
      `/api/upload/traits/${encodeURIComponent(id)}`,
      { method: "PATCH", body: form },
      "Trait image replaced. Reload the studio to see the change.",
    );
  };

  const moveTrait = async (id: string, dir: "up" | "down") => {
    await send(
      `/api/upload/traits/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ move: dir }),
      },
      "Trait order updated.",
    );
  };

  const deleteTrait = async (asset: Asset) => {
    if (!window.confirm(`Delete "${asset.name}"? Its image and preview are removed too.`)) return;
    await send(
      `/api/upload/traits/${encodeURIComponent(asset.id)}`,
      { method: "DELETE" },
      `Deleted "${asset.name}".`,
    );
  };

  const logout = async () => {
    await fetch("/api/upload/logout", { method: "POST" }).catch(() => undefined);
    window.location.reload();
  };

  return (
    <div className="upload-shell">
      <header className="upload-top">
        <Wordmark size="studio" />
        <span className="k">Upload</span>
        <div className="sp" />
        <Link className="btn sec" href="/studio" target="_blank" rel="noreferrer">
          <span className="wide">Open studio</span>
          <span className="short">Studio</span>
        </Link>
        <button type="button" className="btn sec" onClick={() => void logout()}>
          Log out
        </button>
      </header>

      <main className="upload-main">
        <div className="upload-head">
          <h1>Traits</h1>
          <p>Add, edit and remove the trait images the studio uses.</p>
        </div>

        {notice ? (
          <div className={`upload-toast ${notice.kind}`} role={notice.kind === "err" ? "alert" : "status"}>
            <span>{notice.text}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)}>
              ×
            </button>
          </div>
        ) : null}

        <div className="upload-cols">
          <aside className="upload-cats">
            <h2>Categories</h2>
            <nav aria-label="Trait categories">
              {sortedCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={category.id === activeCategory?.id ? "cat on" : "cat"}
                  aria-current={category.id === activeCategory?.id ? "true" : undefined}
                  onClick={() => setActiveId(category.id)}
                >
                  <span className="nm">{category.label}</span>
                  <span className="ct">{assetsOf(manifest, category.id).length}</span>
                </button>
              ))}
            </nav>
            <details className="new-cat" ref={newCatRef}>
              <summary>New category</summary>
              <form className="new-cat-form" onSubmit={addCategory}>
                <label className="fld">
                  <span>Name</span>
                  <input
                    value={newCategoryLabel}
                    maxLength={30}
                    placeholder="Hair"
                    onChange={(event) => setNewCategoryLabel(event.target.value)}
                    disabled={busy}
                  />
                </label>
                <label className="fld">
                  <span>Draw layer</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={newCategoryLayer}
                    onChange={(event) => setNewCategoryLayer(event.target.value)}
                    disabled={busy}
                  />
                </label>
                <p className="hint">Higher layers draw on top.</p>
                <button type="submit" className="btn-sm pri" disabled={busy || newCategoryLabel.trim().length === 0}>
                  Add category
                </button>
              </form>
            </details>
          </aside>

          <section className="upload-traits">
            {activeCategory ? (
              <>
                <div className="cat-panel">
                  <div className="cat-title">
                    <h2>{activeCategory.label}</h2>
                    <TraitCount count={activeAssetCount} />
                  </div>
                  <details className="cat-settings" key={activeCategory.id}>
                    <summary>Category settings</summary>
                    <CategoryEditor
                      key={`${activeCategory.id}:${activeCategory.label}:${activeCategory.layer}`}
                      category={activeCategory}
                      busy={busy}
                      onSave={(id, input) => void saveCategory(id, input)}
                      onDelete={(category) => void deleteCategory(category)}
                    />
                    <p className="hint">Higher layers draw on top. Deleting the category removes all its traits.</p>
                  </details>
                </div>

                <Collapsible
                  className="add-panel"
                  key={`add:${activeCategory.id}`}
                  title="Add a trait"
                  defaultOpen={activeAssetCount === 0}
                >
                  <form className="add-form" onSubmit={addTrait}>
                    <div className="add-grid">
                      <label className="fld">
                        <span>Trait name</span>
                        <input
                          value={addName}
                          maxLength={60}
                          placeholder="Afro"
                          onChange={(event) => setAddName(event.target.value)}
                          disabled={busy}
                        />
                      </label>
                      <label className="fld">
                        <span>Rarity</span>
                        <select value={addTier} onChange={(event) => setAddTier(event.target.value)} disabled={busy}>
                          {TIERS.map((value) => (
                            <option key={value} value={value}>
                              {tierLabel(value)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="fld">
                        <span>PNG image</span>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/png"
                          onChange={(event) => setAddFile(event.target.files?.[0] ?? null)}
                          disabled={busy}
                        />
                      </label>
                      <button type="submit" className="btn pri" disabled={busy}>
                        {busy ? "Saving…" : "Upload trait"}
                      </button>
                    </div>
                    <p className="hint">Square PNG with a transparent background, 256 px or larger.</p>
                  </form>
                </Collapsible>

                <div className="trait-list" key={`${activeCategory.id}:${assetVersion}`}>
                  {activeAssetCount === 0 ? (
                    <p className="empty">No traits here yet. Upload the first image above.</p>
                  ) : null}
                  {activeAssets.map((asset, index) => (
                    <TraitRow
                      key={`${asset.id}:${asset.name}:${asset.tier ?? ""}:${assetVersion}`}
                      asset={asset}
                      index={index}
                      count={activeAssetCount}
                      previewSrc={previewPublicPath(asset.file)}
                      version={assetVersion}
                      busy={busy}
                      onSave={(id, input) => void saveTrait(id, input)}
                      onReplace={(id, file) => void replaceTraitImage(id, file)}
                      onMove={(id, dir) => void moveTrait(id, dir)}
                      onDelete={(assetToDelete) => void deleteTrait(assetToDelete)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="empty">No categories yet. Add one above.</p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

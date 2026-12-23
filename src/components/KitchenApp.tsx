"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/components/Wordmark";
import { Icon } from "@/components/Icon";
import { previewPublicPath } from "@/lib/paths";
import { encodeConfig } from "@/lib/url";
import { visitorLabel } from "@/lib/kitchen-access";
import {
  characterTitle,
  formatSavedAt,
  kitchenStats,
  matchesKitchenSearch,
  traitLabel,
  traitThumbFile,
  traitUsage,
} from "@/lib/kitchen-stats";
import type { SavedCharacter } from "@/lib/saved-store";
import { KitchenThumb } from "@/components/KitchenThumb";

type CategoryFilter = "all" | "body" | "clothing" | "face" | "mask" | "background";

const FILTERS: Array<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "body", label: "Body" },
  { id: "clothing", label: "Clothing" },
  { id: "face", label: "Face" },
  { id: "mask", label: "Mask" },
  { id: "background", label: "Background" },
];

function previewSrc(row: SavedCharacter): string | null {
  return row.hasPreview ? `/api/kitchen/preview/${row.id}` : null;
}

function Detail({
  row,
  onDownload,
}: {
  row: SavedCharacter;
  onDownload: (row: SavedCharacter) => void;
}) {
  const traits = [
    ["body", "Body"],
    ["clothing", "Clothing"],
    ["face", "Face"],
    ["mask", "Mask"],
    ["background", "Background"],
  ] as const;
  const studioHref = `/studio?c=${encodeConfig({ pick: row.pick, backgroundId: row.backgroundId })}`;
  return (
    <>
      <div className="img">
        <KitchenThumb row={row} />
      </div>
      <h2>{characterTitle(row)}</h2>
      <div className="when">
        Saved {formatSavedAt(row.updatedAt)} · visitor {visitorLabel(row.visitorId)} ·{" "}
        {row.source === "save" ? "Save" : "Download"}
      </div>
      <div className="rows">
        {traits.map(([id, label]) => {
          const value = id === "background" ? row.backgroundId : row.pick[id];
          const file = traitThumbFile(id, value);
          return (
            <div className="row" key={id}>
              <span
                className="th"
                style={file ? { backgroundImage: `url('${previewPublicPath(file)}')` } : undefined}
              />
              <span className="c">{label}</span>
              <span>{traitLabel(id, value)}</span>
            </div>
          );
        })}
      </div>
      <div className="acts">
        <button type="button" className="btn" onClick={() => onDownload(row)}>
          <Icon name="dl" />
          Download
        </button>
        <Link className="btn primary" href={studioHref}>
          Open in studio
        </Link>
      </div>
    </>
  );
}

export function KitchenApp({
  rows,
  view,
}: {
  rows: SavedCharacter[];
  view: "characters" | "traits";
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const [selectedId, setSelectedId] = useState<string | null>(rows[0]?.id ?? null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const stats = useMemo(() => kitchenStats(rows), [rows]);
  const usage = useMemo(() => traitUsage(rows).slice(0, 12), [rows]);
  const visible = useMemo(() => {
    const next = rows.filter((row) => matchesKitchenSearch(row, query, filter));
    next.sort((a, b) => {
      const delta = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      return order === "newest" ? -delta : delta;
    });
    return next;
  }, [rows, query, filter, order]);
  const selected = visible.find((row) => row.id === selectedId) ?? visible[0] ?? null;
  const maxUsage = usage[0]?.count ?? 1;

  const download = (row: SavedCharacter) => {
    const href = previewSrc(row);
    if (!href) return;
    const link = document.createElement("a");
    link.href = href;
    link.download = `injenerate-${row.configHash}.webp`;
    link.click();
  };

  const signOut = async () => {
    await fetch("/api/kitchen/logout", { method: "POST" });
    router.refresh();
  };

  return (
    <div className="kitchen-shell">
      <aside className="kitchen-side">
        <div className="brand">
          <Wordmark size="kitchen" />
          <span className="k">Kitchen</span>
        </div>
        <nav className="nav">
          <Link className={view === "characters" ? "on" : undefined} href="/kitchen">
            <Icon name="grid" />
            Saved characters
            <span className="n">{rows.length}</span>
          </Link>
          <Link className={view === "traits" ? "on" : undefined} href="/kitchen/traits">
            <Icon name="chart" />
            Trait usage
          </Link>
        </nav>
        <div className="foot">
          <span className="av">A</span>
          Admin
          <button type="button" className="out" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="kitchen-main">
        {view === "traits" ? (
          <>
            <div className="head">
              <div>
                <h1>Trait usage</h1>
                <p>How often each trait appears in saved characters.</p>
              </div>
            </div>
            <div className="tally">
              <h3>Most saved traits</h3>
              {usage.length === 0 ? <p className="empty">No saved characters yet.</p> : null}
              {usage.map((item) => (
                <div className="bar" key={`${item.category}-${item.name}`}>
                  <span>
                    {item.name}
                    <small>{item.category}</small>
                  </span>
                  <i>
                    <b style={{ width: `${Math.round((item.count / maxUsage) * 100)}%` }} />
                  </i>
                  <span className="n">{item.count}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="head">
              <div>
                <h1>Saved characters</h1>
                <p>Every character a visitor saved from the studio.</p>
              </div>
            </div>
            <div className="stats">
              <div className="stat lead">
                <div className="l">Saved characters</div>
                <div className="v">{stats.total}</div>
              </div>
              <div className="stat">
                <div className="l">Today</div>
                <div className="v">{stats.today}</div>
              </div>
              <div className="stat">
                <div className="l">Visitors</div>
                <div className="v">{stats.visitors}</div>
              </div>
              <div className="stat">
                <div className="l">Most saved mask</div>
                <div className="v mask">{stats.mostSavedMask}</div>
              </div>
            </div>
            <div className="tools">
              <label className="search">
                <Icon name="search" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by name or trait"
                />
              </label>
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={filter === item.id ? "chip on" : "chip"}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
              <div className="seg">
                <button type="button" className={order === "newest" ? "on" : undefined} onClick={() => setOrder("newest")}>
                  Newest
                </button>
                <button type="button" className={order === "oldest" ? "on" : undefined} onClick={() => setOrder("oldest")}>
                  Oldest
                </button>
              </div>
            </div>
            <div className="cols">
              <div>
                <div className="grid">
                  {visible.map((row, index) => (
                    <article
                      key={row.id}
                      className={selected?.id === row.id ? "card on" : "card"}
                      onClick={() => {
                        setSelectedId(row.id);
                        setSheetOpen(true);
                      }}
                    >
                      <div className="img">
                        <KitchenThumb row={row} />
                      </div>
                      <div className="card-meta">
                        <div className="nm">{characterTitle(row)}</div>
                        <div className="sub">
                          <span>{formatSavedAt(row.updatedAt)}</span>
                          <span>
                            {row.source === "save" ? "Save" : "Download"} · #{String(visible.length - index).padStart(3, "0")}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                {visible.length === 0 ? <p className="empty">No saved characters match that search.</p> : null}
                <div className="tally">
                  <h3>Most saved traits</h3>
                  {usage.slice(0, 5).map((item) => (
                    <div className="bar" key={`${item.category}-${item.name}`}>
                      <span>{item.name}</span>
                      <i>
                        <b style={{ width: `${Math.round((item.count / maxUsage) * 100)}%` }} />
                      </i>
                      <span className="n">{item.count}</span>
                    </div>
                  ))}
                </div>
              </div>
              {selected ? (
                <aside className="detail">
                  <Detail row={selected} onDownload={download} />
                </aside>
              ) : null}
            </div>
          </>
        )}
      </main>
      {view === "characters" && selected && sheetOpen ? (
        <div className="sheet-wrap">
          <button type="button" className="scrim" aria-label="Close details" onClick={() => setSheetOpen(false)} />
          <div className="sheet detail">
            <div className="grab" />
            <Detail row={selected} onDownload={download} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

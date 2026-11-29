"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  assetById,
  assetsInCategory,
  categoryById,
  groupKey,
  groupsOf,
  type Asset,
} from "@/lib/manifest";
import { cap, displayName, showTierBesideVariant, tierOf } from "@/lib/format";
import { thumbStyle } from "@/lib/paths";
import { swatchColor } from "@/lib/draw";
import { Icon } from "@/components/Icon";
import { Rarity } from "@/components/Rarity";

function useWidth(fallback: number, token: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || fallback);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [fallback, token]);
  return [ref, width] as const;
}

function VariantSwatch({ asset, on, onPick }: { asset: Asset; on: boolean; onPick: (id: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let cancelled = false;
    swatchColor(asset.file).then((color) => {
      if (!cancelled && ref.current) ref.current.style.background = color;
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [asset.file]);
  return (
    <button
      ref={ref}
      type="button"
      className={on ? "sw on" : "sw"}
      title={asset.variant}
      aria-label={asset.variant ?? asset.name}
      onClick={() => onPick(asset.id)}
    />
  );
}

export function TraitPanel({
  activeId,
  pick,
  stack,
  onCycle,
  onSet,
  onReset,
}: {
  activeId: string;
  pick: Record<string, string | null>;
  stack: Asset[];
  onCycle: (categoryId: string, dir: -1 | 1) => void;
  onSet: (categoryId: string, assetId: string | null) => void;
  onReset: (categoryId: string) => void;
}) {
  const category = categoryById(activeId);
  const [gridRef, gridWidth] = useWidth(280, activeId);
  const [heroRef, heroWidth] = useWidth(120, `${activeId}:${pick[activeId] ?? "none"}`);
  if (!category) return null;

  const current = assetById(pick[category.id]);
  const groups = groupsOf(category.id);
  const currentKey = current ? groupKey(current) : null;
  const groupIndex = Math.max(0, groups.indexOf(currentKey));
  const variants =
    current?.group != null
      ? assetsInCategory(category.id).filter((asset) => asset.group === current.group && asset.variant)
      : [];
  const body = assetById(pick.body) ?? assetsInCategory("body")[0] ?? null;
  const tile = Math.max(48, (gridWidth - 24) / 4);
  const tier = tierOf(current);
  const metaBits = current
    ? [current.variant ? cap(current.variant) : null, showTierBesideVariant(current.variant, tier) && tier ? cap(tier) : null].filter(
        (bit): bit is string => Boolean(bit),
      )
    : [];
  const hiddenLabels = categoriesHidden(pick, stack);

  const thumbFiles = (asset: Asset | null) => {
    const files: string[] = [];
    if (asset) files.push(asset.file);
    if (category.id !== "body" && body && asset?.id !== body.id) files.push(body.file);
    return files;
  };

  return (
    <aside className="panel" id="panel">
      <div className="ph2">
        <h2>{category.label}</h2>
        <span className="mono">
          {groupIndex + 1} of {groups.length}
        </span>
      </div>
      <div className="cycler">
        <button type="button" className="ab" aria-label="Previous" onClick={() => onCycle(category.id, -1)}>
          <Icon name="l" />
        </button>
        <div className="pick">
          {current ? (
            <div ref={heroRef} className="big th" style={thumbStyle(category.id, thumbFiles(current), heroWidth)} />
          ) : (
            <div className="big none">
              <Icon name="none" />
            </div>
          )}
          <b>{current ? displayName(current.name) : "None"}</b>
          <span className="tier">
            <Rarity item={current} />
            {current ? metaBits.join(" · ") || "No variant" : category.required ? "Required" : "Optional"}
          </span>
        </div>
        <button type="button" className="ab" aria-label="Next" onClick={() => onCycle(category.id, 1)}>
          <Icon name="r" />
        </button>
      </div>
      {variants.length > 0 ? (
        <div>
          <div className="lbl">{category.id === "body" ? "Variant" : "Material"}</div>
          <div className="vars">
            {variants.map((variant) => (
              <VariantSwatch key={variant.id} asset={variant} on={variant.id === current?.id} onPick={(id) => onSet(category.id, id)} />
            ))}
          </div>
        </div>
      ) : null}
      <div>
        <div className="lbl">All {category.label.toLowerCase()}</div>
        <div className="grid" ref={gridRef}>
          {groups.map((group) => {
            const asset = representative(category.id, group, current);
            const on = currentKey === group;
            if (!asset) {
              return (
                <button
                  type="button"
                  key="none"
                  className={on ? "tile none on" : "tile none"}
                  title="None"
                  onClick={() => onSet(category.id, null)}
                >
                  <Icon name="none" />
                </button>
              );
            }
            return (
              <button
                type="button"
                key={group}
                className={on ? "tile th on" : "tile th"}
                title={displayName(asset.name)}
                style={thumbStyle(category.id, thumbFiles(asset), tile)}
                onClick={() => onSet(category.id, asset.id)}
              >
                <Rarity item={asset} />
              </button>
            );
          })}
        </div>
      </div>
      <button type="button" className="btn ghost" style={{ alignSelf: "flex-start" }} onClick={() => onReset(category.id)}>
        <Icon name="reset" />
        Reset {category.label.toLowerCase()}
      </button>
      <div className="meta">
        <div className="kv">
          <span>Layer</span>
          <span>{current?.layer != null ? `${current.layer} (asset override)` : category.layer}</span>
        </div>
        <div className="kv">
          <span>Rule</span>
          <span>{category.required ? "required, has a default" : "optional, can be empty"}</span>
        </div>
        {current?.hides ? (
          <div className="kv">
            <span>Hides</span>
            <span>{current.hides.join(", ")}</span>
          </div>
        ) : null}
        {hiddenLabels.length > 0 ? (
          <div className="kv">
            <span>Hidden now</span>
            <span>{hiddenLabels.join(", ")}</span>
          </div>
        ) : null}
        <div className="kv">
          <span>Rarity</span>
          <span>{tier ? cap(tier) : "not set"}</span>
        </div>
        <div className="kv">
          <span>File</span>
          <span>{current ? current.file : "none"}</span>
        </div>
        <div className="kv">
          <span>Shortcuts</span>
          <span>← → cycle · ↑ ↓ category</span>
        </div>
      </div>
    </aside>
  );
}

function representative(categoryId: string, group: string | null, current: Asset | null): Asset | null {
  if (group == null) return null;
  const options = assetsInCategory(categoryId).filter((asset) => groupKey(asset) === group);
  if (current?.variant) {
    const match = options.find((asset) => asset.variant === current.variant);
    if (match) return match;
  }
  return options[0] ?? null;
}

function categoriesHidden(pick: Record<string, string | null>, stack: Asset[]): string[] {
  const visible = new Set(stack.map((asset) => asset.id));
  const labels: string[] = [];
  for (const [categoryId, assetId] of Object.entries(pick)) {
    if (!assetId || visible.has(assetId)) continue;
    const category = categoryById(categoryId);
    if (category) labels.push(category.label.toLowerCase());
  }
  return labels;
}

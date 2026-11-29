"use client";

import { assetById, categories, type Category } from "@/lib/manifest";
import { cap, displayName } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { Rarity } from "@/components/Rarity";

const SECTION: Record<string, string> = {
  body: "Traits",
  clothing: "Traits",
  eyes: "Traits",
  horns: "Traits",
};

function selectionLabel(assetId: string | null): string {
  const asset = assetById(assetId);
  if (!asset) return "None";
  const name = displayName(asset.name);
  return asset.variant ? `${name} · ${cap(asset.variant)}` : name;
}

export function CategoryRail({
  activeId,
  pick,
  onActive,
  onCycle,
}: {
  activeId: string;
  pick: Record<string, string | null>;
  onActive: (categoryId: string) => void;
  onCycle: (categoryId: string, dir: -1 | 1) => void;
}) {
  const rows = categories.flatMap((category, index) => {
    const nextSection = SECTION[category.id] ?? "More";
    const previousId = index > 0 ? categories[index - 1].id : "";
    const previousSection = previousId ? (SECTION[previousId] ?? "More") : "";
    const showHeading = nextSection !== previousSection;
    const asset = assetById(pick[category.id]);
    const label = selectionLabel(pick[category.id]);
    const row = (
      <div
        key={category.id}
        className={activeId === category.id ? "cat on" : "cat"}
        role="button"
        tabIndex={0}
        onClick={() => onActive(category.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onActive(category.id);
          }
        }}
      >
        <div className="min-w-0">
          <div className="n">{category.label}</div>
          <div className="p">
            <Rarity item={asset} />
            <span className="min-w-0 truncate" title={label}>
              {label}
            </span>
          </div>
        </div>
        <div className="ar">
          <button
            type="button"
            className="ab"
            aria-label={`Previous ${category.label}`}
            onClick={(event) => {
              event.stopPropagation();
              onCycle(category.id, -1);
            }}
          >
            <Icon name="l" />
          </button>
          <button
            type="button"
            className="ab"
            aria-label={`Next ${category.label}`}
            onClick={(event) => {
              event.stopPropagation();
              onCycle(category.id, 1);
            }}
          >
            <Icon name="r" />
          </button>
        </div>
      </div>
    );
    return showHeading
      ? [
          <h3 key={`${category.id}-section`}>{nextSection}</h3>,
          row,
        ]
      : [row];
  });
  return (
    <nav className="rail" id="rail" aria-label="Trait categories">
      {rows}
    </nav>
  );
}

export function CategoryChips({
  activeId,
  onActive,
}: {
  activeId: string;
  onActive: (categoryId: string) => void;
}) {
  return (
    <div className="chips" id="chips">
      {categories.map((category: Category) => (
        <button
          type="button"
          key={category.id}
          className={activeId === category.id ? "chip on" : "chip"}
          onClick={() => onActive(category.id)}
        >
          {category.label}
        </button>
      ))}
    </div>
  );
}

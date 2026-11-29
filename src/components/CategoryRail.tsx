"use client";

import { assetById, categories, type Category } from "@/lib/manifest";
import {
  BACKGROUND_CATEGORY_ID,
  backgroundById,
  backgroundChoiceLabel,
} from "@/lib/backgrounds";
import { cap, displayName } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { Rarity } from "@/components/Rarity";

const SECTION: Record<string, string> = {
  background: "Traits",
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

type RailEntry = { id: string; label: string };

function railEntries(): RailEntry[] {
  return [
    { id: BACKGROUND_CATEGORY_ID, label: "Background" },
    ...categories.map((category) => ({ id: category.id, label: category.label })),
  ];
}

export function CategoryRail({
  activeId,
  pick,
  backgroundId,
  onActive,
  onCycle,
}: {
  activeId: string;
  pick: Record<string, string | null>;
  backgroundId: string;
  onActive: (categoryId: string) => void;
  onCycle: (categoryId: string, dir: -1 | 1) => void;
}) {
  const entries = railEntries();
  const rows = entries.flatMap((category, index) => {
    const nextSection = SECTION[category.id] ?? "More";
    const previousId = index > 0 ? entries[index - 1].id : "";
    const previousSection = previousId ? (SECTION[previousId] ?? "More") : "";
    const showHeading = nextSection !== previousSection;
    const asset = category.id === BACKGROUND_CATEGORY_ID ? backgroundById(backgroundId) : assetById(pick[category.id]);
    const label = category.id === BACKGROUND_CATEGORY_ID ? backgroundChoiceLabel(backgroundId) : selectionLabel(pick[category.id]);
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
  const entries: Category[] = [
    { id: BACKGROUND_CATEGORY_ID, label: "Background", layer: 0, displayOrder: 0, required: true, allowNone: false },
    ...categories,
  ];
  return (
    <div className="chips" id="chips">
      {entries.map((category: Category) => (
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

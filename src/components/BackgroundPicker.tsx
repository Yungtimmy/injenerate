"use client";

import { pickerBackgrounds } from "@/lib/backgrounds";
import { cap, displayName, tierOf } from "@/lib/format";
import { previewPublicPath } from "@/lib/paths";
import { Icon } from "@/components/Icon";

export function BackgroundPicker({
  activeId,
  uploadActive,
  onPick,
  onUpload,
}: {
  activeId: string;
  uploadActive: boolean;
  onPick: (id: string) => void;
  onUpload: () => void;
}) {
  const items = pickerBackgrounds();
  const plain = items.filter((item) => item.kind !== "image");
  const images = items.filter((item) => item.kind === "image");

  return (
    <div className="bgpick" id="bgpick" role="radiogroup" aria-label="Background">
      {plain.map((item) => {
        const on = !uploadActive && activeId === item.id;
        const color = item.kind === "color" ? item.value : undefined;
        return (
          <button
            type="button"
            key={item.id}
            role="radio"
            aria-checked={on}
            aria-label={item.name}
            title={item.name}
            className={item.kind === "transparent" ? (on ? "sw tr on" : "sw tr") : on ? "sw on" : "sw"}
            style={color ? { background: color } : undefined}
            onClick={() => onPick(item.id)}
          />
        );
      })}
      {images.length > 0 ? <span className="div" /> : null}
      {images.map((item) => {
        const on = !uploadActive && activeId === item.id;
        const tier = tierOf(item);
        const title = `${displayName(item.name)}${tier ? ` · ${cap(tier)}` : ""}`;
        return (
          <button
            type="button"
            key={item.id}
            role="radio"
            aria-checked={on}
            aria-label={title}
            title={title}
            className={on ? "sw on" : "sw"}
            style={{
              backgroundImage: item.value ? `url('${previewPublicPath(item.value)}')` : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
            onClick={() => onPick(item.id)}
          />
        );
      })}
      <span className="div" />
      <button
        type="button"
        className={uploadActive ? "sw up on" : "sw up"}
        role="radio"
        aria-checked={uploadActive}
        title="Upload image"
        aria-label="Upload image"
        onClick={onUpload}
      >
        <Icon name="img" />
      </button>
    </div>
  );
}

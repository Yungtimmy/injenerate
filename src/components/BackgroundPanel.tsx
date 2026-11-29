"use client";

import {
  backgroundChoiceLabel,
  backgroundOptions,
  type BackgroundChoice,
} from "@/lib/backgrounds";
import { cap, displayName, tierOf } from "@/lib/format";
import { previewPublicPath } from "@/lib/paths";
import { Icon } from "@/components/Icon";
import { Rarity } from "@/components/Rarity";

function tileStyle(option: BackgroundChoice, uploadUrl: string | null): Record<string, string> | undefined {
  if (option.kind === "image" && option.value) {
    return {
      backgroundImage: `url('${previewPublicPath(option.value)}')`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  if (option.kind === "upload" && uploadUrl) {
    return { backgroundImage: `url('${uploadUrl}')`, backgroundSize: "cover", backgroundPosition: "center" };
  }
  if (option.kind === "color" && option.value) return { background: option.value };
  return undefined;
}

export function BackgroundPanel({
  backgroundId,
  uploadUrl,
  onCycle,
  onSet,
  onReset,
  onUpload,
}: {
  backgroundId: string;
  uploadUrl: string | null;
  onCycle: (dir: -1 | 1) => void;
  onSet: (id: string) => void;
  onReset: () => void;
  onUpload: () => void;
}) {
  const options = backgroundOptions();
  const index = Math.max(0, options.findIndex((option) => option.id === backgroundId));
  const current = options[index] ?? options[0];
  const label = current.kind === "upload" && uploadUrl ? "Your image" : backgroundChoiceLabel(current.id);
  const tier = tierOf(current);

  return (
    <aside className="panel" id="panel">
      <div className="ph2">
        <h2>Background</h2>
        <span className="mono">
          {index + 1} of {options.length}
        </span>
      </div>
      <div className="cycler">
        <button type="button" className="ab" aria-label="Previous" onClick={() => onCycle(-1)}>
          <Icon name="l" />
        </button>
        <div className="pick">
          <div
            className={current.kind === "transparent" || (current.kind === "upload" && !uploadUrl) ? "big tr" : "big th"}
            style={tileStyle(current, uploadUrl)}
          >
            {current.kind === "upload" && !uploadUrl ? <Icon name="img" /> : null}
          </div>
          <b>{label}</b>
          <span className="tier">
            <Rarity item={current} />
            {tier ? cap(tier) : current.kind === "upload" ? "Your file" : current.kind === "transparent" ? "No fill" : "Solid"}
          </span>
        </div>
        <button type="button" className="ab" aria-label="Next" onClick={() => onCycle(1)}>
          <Icon name="r" />
        </button>
      </div>
      <div>
        <div className="lbl">All backgrounds</div>
        <div className="grid">
          {options.map((option) => {
            const on = option.id === current.id;
            const name = option.kind === "upload" ? "Upload" : displayName(option.name);
            const checker = option.kind === "transparent" || (option.kind === "upload" && !uploadUrl);
            return (
              <button
                type="button"
                key={option.id}
                className={checker ? (on ? "tile tr on" : "tile tr") : on ? "tile th on" : "tile th"}
                title={name}
                style={tileStyle(option, uploadUrl)}
                onClick={() => (option.kind === "upload" ? onUpload() : onSet(option.id))}
              >
                {option.kind === "upload" && !uploadUrl ? <Icon name="img" /> : <Rarity item={option} />}
              </button>
            );
          })}
        </div>
      </div>
      {current.kind === "upload" ? (
        <button type="button" className="btn ghost" style={{ alignSelf: "flex-start" }} onClick={onUpload}>
          <Icon name="img" />
          Choose image
        </button>
      ) : null}
      <button type="button" className="btn ghost" style={{ alignSelf: "flex-start" }} onClick={onReset}>
        <Icon name="reset" />
        Reset background
      </button>
      <div className="meta">
        <div className="kv">
          <span>Layer</span>
          <span>0 (behind the character)</span>
        </div>
        <div className="kv">
          <span>Rule</span>
          <span>drawn first, full frame</span>
        </div>
        <div className="kv">
          <span>Rarity</span>
          <span>{tier ? cap(tier) : "not set"}</span>
        </div>
        <div className="kv">
          <span>File</span>
          <span>{current.kind === "image" && current.value ? current.value : current.kind}</span>
        </div>
        <div className="kv">
          <span>Shortcuts</span>
          <span>← → cycle · ↑ ↓ category</span>
        </div>
      </div>
    </aside>
  );
}

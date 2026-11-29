"use client";

import {
  backgroundChoiceById,
  backgroundChoiceLabel,
  backgroundChoiceName,
  backgroundOptions,
  plainBackgrounds,
  sceneBackgrounds,
  type BackgroundChoice,
} from "@/lib/backgrounds";
import { cap, tierOf } from "@/lib/format";
import { previewPublicPath } from "@/lib/paths";
import { Icon } from "@/components/Icon";
import { Rarity } from "@/components/Rarity";

function ChoiceTile({
  option,
  on,
  onPick,
}: {
  option: BackgroundChoice;
  on: boolean;
  onPick: () => void;
}) {
  const plain = option.kind !== "image";
  const name = option.kind === "upload" ? "Upload image" : backgroundChoiceLabel(option.id);
  return (
    <button
      type="button"
      className={plain ? (on ? "tile none on" : "tile none") : on ? "tile th on" : "tile th"}
      title={name}
      style={option.kind === "image" ? tileStyle(option, null) : undefined}
      onClick={onPick}
    >
      {option.kind === "upload" ? <Icon name="img" /> : null}
      {option.kind === "transparent" ? <Icon name="none" /> : null}
      {option.kind === "image" ? <Rarity item={option} /> : null}
    </button>
  );
}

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
  const cycle = backgroundOptions();
  const plain = plainBackgrounds();
  const scenes = sceneBackgrounds();
  const index = cycle.findIndex((option) => option.id === backgroundId);
  const current = backgroundChoiceById(backgroundId) ?? cycle[0];
  const uploaded = current.kind === "upload";
  const label = uploaded && uploadUrl ? "Your image" : backgroundChoiceName(current.id);
  const tier = tierOf(current.kind === "upload" ? null : current);

  return (
    <aside className="panel" id="panel">
      <div className="ph2">
        <h2>Background</h2>
        <span className="mono">{uploaded ? "Your image" : `${index + 1} of ${cycle.length}`}</span>
      </div>
      <div className="cycler">
        <button type="button" className="ab" aria-label="Previous" onClick={() => onCycle(-1)}>
          <Icon name="l" />
        </button>
        <div className="pick">
          <div
            className={current.kind === "transparent" || (uploaded && !uploadUrl) ? "big none" : "big th"}
            style={tileStyle(current, uploadUrl)}
          >
            {current.kind === "transparent" ? <Icon name="none" /> : null}
            {uploaded && !uploadUrl ? <Icon name="img" /> : null}
          </div>
          <b>{label}</b>
          <span className="tier">
            <Rarity item={current} />
            {tier ? cap(tier) : uploaded ? "Uploaded, not saved" : "No background"}
          </span>
        </div>
        <button type="button" className="ab" aria-label="Next" onClick={() => onCycle(1)}>
          <Icon name="r" />
        </button>
      </div>
      <div>
        <div className="lbl">Plain</div>
        <div className="grid">
          {plain.map((option) => (
            <ChoiceTile
              key={option.id}
              option={option}
              on={option.id === current.id}
              onPick={() => (option.kind === "upload" ? onUpload() : onSet(option.id))}
            />
          ))}
        </div>
      </div>
      <div>
        <div className="lbl">Scenes</div>
        <div className="grid">
          {scenes.map((option) => (
            <ChoiceTile
              key={option.id}
              option={option}
              on={option.id === current.id}
              onPick={() => onSet(option.id)}
            />
          ))}
        </div>
      </div>
      <button type="button" className="btn ghost" style={{ alignSelf: "flex-start" }} onClick={onReset}>
        <Icon name="reset" />
        Reset background
      </button>
      <div className="meta">
        <div className="kv">
          <span>Layer</span>
          <span>0 (always behind)</span>
        </div>
        <div className="kv">
          <span>Rule</span>
          <span>optional, defaults to transparent</span>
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

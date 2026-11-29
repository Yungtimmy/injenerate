"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { categories } from "@/lib/manifest";
import { resolveBackground, UPLOAD_BACKGROUND_ID } from "@/lib/backgrounds";
import { resolveRenderStack } from "@/lib/layers";
import { assetById, assetsInCategory, groupKey, groupsOf } from "@/lib/manifest";
import { loadPreview } from "@/lib/draw";
import { compositePngBlob } from "@/lib/draw";
import { displayName } from "@/lib/format";
import { exportFilename } from "@/lib/export";
import { initialStudioState, selectionReducer, type ExportSize, type StudioAction, type StudioState } from "@/lib/selection";
import { decodeConfig, encodeConfig } from "@/lib/url";
import { BackgroundPicker } from "@/components/BackgroundPicker";
import { CategoryChips, CategoryRail } from "@/components/CategoryRail";
import { DownloadButton } from "@/components/DownloadButton";
import { Icon } from "@/components/Icon";
import { Preview } from "@/components/Preview";
import { TraitPanel } from "@/components/TraitPanel";

function useStudio() {
  const [state, setState] = useState<StudioState>(initialStudioState);
  const [ready, setReady] = useState(false);
  const dispatch = useCallback((action: StudioAction) => {
    setState((current) => selectionReducer(current, action));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("c");
    let next = initialStudioState();
    if (encoded) {
      const decoded = decodeConfig(encoded);
      if (decoded) next = decoded;
    }
    const active = params.get("active");
    if (active && categories.some((category) => category.id === active)) {
      next = { ...next, activeId: active };
    }
    // Static HTML is the default character. ?c= is external state, applied after mount so hydration matches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(next);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    params.delete("active");
    params.set("c", encodeConfig(state));
    const query = params.toString();
    const next = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.replaceState(null, "", next);
  }, [ready, state]);

  return { state, dispatch, ready };
}

export function Studio() {
  const { state, dispatch } = useStudio();
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  const stack = useMemo(() => resolveRenderStack(state.pick), [state.pick]);
  const background = useMemo(
    () => resolveBackground(state.backgroundId, uploadUrl),
    [state.backgroundId, uploadUrl],
  );

  useEffect(() => {
    for (const category of categories) {
      const groups = groupsOf(category.id);
      if (groups.length === 0) continue;
      const current = assetById(state.pick[category.id]);
      const key = current ? groupKey(current) : null;
      const index = Math.max(0, groups.indexOf(key));
      for (const dir of [-1, 1] as const) {
        const neighbour = groups[(index + dir + groups.length) % groups.length];
        if (!neighbour) continue;
        const asset = assetsInCategory(category.id).find((item) => groupKey(item) === neighbour);
        if (asset) void loadPreview(asset.file).catch(() => undefined);
      }
    }
  }, [state.pick]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const index = categories.findIndex((category) => category.id === state.activeId);
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        dispatch({ type: "cycle", categoryId: state.activeId, dir: event.key === "ArrowLeft" ? -1 : 1 });
        event.preventDefault();
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const next = categories[(index + (event.key === "ArrowUp" ? -1 : 1) + categories.length) % categories.length];
        if (next) dispatch({ type: "active", categoryId: next.id });
        event.preventDefault();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dispatch, state.activeId]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const onUpload = () => fileRef.current?.click();

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return url;
    });
    dispatch({ type: "background", backgroundId: UPLOAD_BACKGROUND_ID });
  };

  const onDownload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await compositePngBlob({
        size: state.exportSize,
        layers: stack,
        background,
      });
      const name = exportFilename(state.pick, background.id);
      const file = new File([blob], name, { type: "image/png" });
      const mobile = window.matchMedia("(max-width: 760px)").matches;
      if (mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      showToast(`Saved ${name} · ${state.exportSize} × ${state.exportSize}`);
    } catch (error) {
      console.error(error);
      showToast("Could not export the PNG");
    } finally {
      setBusy(false);
    }
  };

  const toggleSize = () => {
    const exportSize: ExportSize = state.exportSize === 2048 ? 1024 : 2048;
    dispatch({ type: "size", exportSize });
  };

  const bgName = background.objectUrl
    ? "your image"
    : `${displayName(background.name).toLowerCase()}${background.tier ? ` · ${background.tier}` : ""}`;

  return (
    <div className="app">
      <header className="top">
        <div className="mark">
          <i>
            <b />
          </i>
          INJENERATE
        </div>
        <div className="sp" />
        <button
          type="button"
          className="btn sec"
          title="Randomize"
          onClick={() => dispatch({ type: "randomize", rng: Math.random })}
        >
          <Icon name="shuffle" />
          <span className="t">Randomize</span>
        </button>
        <button
          type="button"
          className="btn sec"
          id="resetAll"
          title="Reset all"
          onClick={() => {
            dispatch({ type: "resetAll" });
            showToast("Back to the default character");
          }}
        >
          <Icon name="reset" />
          <span className="t">Reset all</span>
        </button>
        <DownloadButton id="dlTop" className="btn pri" label="Download character" busy={busy} onClick={() => void onDownload()} />
      </header>
      <div className="main">
        <CategoryRail
          activeId={state.activeId}
          pick={state.pick}
          onActive={(categoryId) => dispatch({ type: "active", categoryId })}
          onCycle={(categoryId, dir) => dispatch({ type: "cycle", categoryId, dir })}
        />
        <section className="stage">
          <Preview layers={stack} background={background} />
          <div className="stagemeta">
            <BackgroundPicker
              activeId={state.backgroundId}
              uploadActive={state.backgroundId === UPLOAD_BACKGROUND_ID && Boolean(uploadUrl)}
              onPick={(backgroundId) => dispatch({ type: "background", backgroundId })}
              onUpload={onUpload}
            />
            <div className="sp" />
            <span className="mono res">
              PNG ·{" "}
              <button type="button" className="szb" id="szb" title="Export size" onClick={toggleSize}>
                {state.exportSize} × {state.exportSize}
              </button>{" "}
              · <span id="bgname">{bgName}</span>
            </span>
          </div>
        </section>
        <CategoryChips activeId={state.activeId} onActive={(categoryId) => dispatch({ type: "active", categoryId })} />
        <TraitPanel
          activeId={state.activeId}
          pick={state.pick}
          stack={stack}
          onCycle={(categoryId, dir) => dispatch({ type: "cycle", categoryId, dir })}
          onSet={(categoryId, assetId) => dispatch({ type: "set", categoryId, assetId })}
          onReset={(categoryId) => dispatch({ type: "reset", categoryId })}
        />
      </div>
      <div className="mfoot">
        <button
          type="button"
          className="btn sec"
          id="resetCatM"
          title="Reset this category"
          onClick={() => dispatch({ type: "reset", categoryId: state.activeId })}
        >
          <Icon name="reset" />
        </button>
        <DownloadButton id="dlM" className="btn pri" label="Download character" busy={busy} onClick={() => void onDownload()} />
      </div>
      <input
        ref={fileRef}
        type="file"
        id="bgfile"
        accept="image/*"
        hidden
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <div className={toast ? "toast on" : "toast"} id="toast" role="status">
        {toast}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Footer } from "@/components/Footer";
import { Wordmark } from "@/components/Wordmark";
import { resolveRenderStack } from "@/lib/layers";
import { assetById, assetsInCategory, groupKey, groupsOf, hydrateManifest } from "@/lib/manifest";
import {
  BACKGROUND_CATEGORY_ID,
  backgroundOptions,
  resolveBackground,
  studioCategoryIds,
  UPLOAD_BACKGROUND_ID,
} from "@/lib/backgrounds";
import { loadPreview } from "@/lib/draw";
import { compositePngBlob } from "@/lib/draw";
import { exportFilename } from "@/lib/export";
import { persistCharacter } from "@/lib/persist-character";
import { initialStudioState, selectionReducer, type StudioAction, type StudioState } from "@/lib/selection";
import { decodeConfig, encodeConfig } from "@/lib/url";
import { BackgroundPanel } from "@/components/BackgroundPanel";
import { CategoryChips, CategoryRail } from "@/components/CategoryRail";
import { DownloadButton } from "@/components/DownloadButton";
import { Icon } from "@/components/Icon";
import { Preview } from "@/components/Preview";
import { SaveDialog } from "@/components/SaveDialog";
import { TraitPanel } from "@/components/TraitPanel";

function useStudio() {
  const [state, setState] = useState<StudioState>(initialStudioState);
  const [ready, setReady] = useState(false);
  const dispatch = useCallback((action: StudioAction) => {
    setState((current) => selectionReducer(current, action));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const apply = () => {
      const params = new URLSearchParams(window.location.search);
      const encoded = params.get("c");
      let next = initialStudioState();
      if (encoded) {
        const decoded = decodeConfig(encoded);
        if (decoded) next = decoded;
      }
      const active = params.get("active");
      if (active && studioCategoryIds().includes(active)) {
        next = { ...next, activeId: active };
      }
      // Static HTML is the default character. ?c= is external state, applied after mount so hydration matches.
      setState(next);
      setReady(true);
    };
    // Load the trait list the server has now (it includes traits added in Upload).
    fetch("/api/traits", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((fresh) => {
        if (fresh) hydrateManifest(fresh);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) apply();
      });
    return () => {
      cancelled = true;
    };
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
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  const stack = useMemo(() => resolveRenderStack(state.pick), [state.pick]);
  const background = useMemo(
    () => resolveBackground(state.backgroundId, uploadUrl),
    [state.backgroundId, uploadUrl],
  );

  useEffect(() => {
    const scenes = backgroundOptions().filter((option) => option.kind === "image" && option.value);
    const sceneIndex = scenes.findIndex((option) => option.id === state.backgroundId);
    if (sceneIndex >= 0) {
      for (const dir of [-1, 1] as const) {
        const neighbour = scenes[(sceneIndex + dir + scenes.length) % scenes.length];
        if (neighbour.value) void loadPreview(neighbour.value).catch(() => undefined);
      }
    }
    for (const categoryId of studioCategoryIds()) {
      if (categoryId === BACKGROUND_CATEGORY_ID) continue;
      const groups = groupsOf(categoryId);
      if (groups.length === 0) continue;
      const current = assetById(state.pick[categoryId]);
      const key = current ? groupKey(current) : null;
      const index = Math.max(0, groups.indexOf(key));
      for (const dir of [-1, 1] as const) {
        const neighbour = groups[(index + dir + groups.length) % groups.length];
        if (!neighbour) continue;
        const asset = assetsInCategory(categoryId).find((item) => groupKey(item) === neighbour);
        if (asset) void loadPreview(asset.file).catch(() => undefined);
      }
    }
  }, [state.pick, state.backgroundId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const ids = studioCategoryIds();
      const index = ids.indexOf(state.activeId);
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        dispatch({ type: "cycle", categoryId: state.activeId, dir: event.key === "ArrowLeft" ? -1 : 1 });
        event.preventDefault();
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const next = ids[(index + (event.key === "ArrowUp" ? -1 : 1) + ids.length) % ids.length];
        if (next) dispatch({ type: "active", categoryId: next });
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
    setUploadFile(file);
    dispatch({ type: "background", backgroundId: UPLOAD_BACKGROUND_ID });
  };

  const currentKey = `${JSON.stringify(state.pick)}|${state.backgroundId}|${uploadUrl ?? ""}`;
  const saved = savedKey === currentKey;

  const persist = async (source: "save" | "download", name?: string | null) => {
    const result = await persistCharacter({
      pick: state.pick,
      background,
      layers: stack,
      source,
      name,
      uploadFile,
    });
    if (result.ok && source === "save") setSavedKey(currentKey);
    return result;
  };

  const onDownload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await compositePngBlob({
        layers: stack,
        background,
      });
      const name = exportFilename(state.pick, background.id);
      const file = new File([blob], name, { type: "image/png" });
      const mobile = window.matchMedia("(max-width: 760px)").matches;
      if (mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          void persist("download");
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
      showToast(`Saved ${name}`);
      void persist("download");
    } catch (error) {
      console.error(error);
      showToast("Could not export the PNG");
    } finally {
      setBusy(false);
    }
  };

  const onSave = async (name: string) => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await persist("save", name);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      setSaveOpen(false);
      showToast("Saved to Kitchen");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="studio-page">
    <div className="app">
      <header className="top">
        <Wordmark size="studio" />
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
        <button
          type="button"
          className="btn sec"
          id="saveTop"
          title={saved ? "Saved" : "Save character"}
          onClick={() => setSaveOpen(true)}
        >
          <Icon name={saved ? "check" : "save"} />
          <span className="t">{saved ? "Saved" : "Save character"}</span>
        </button>
        <DownloadButton id="dlTop" className="btn pri" label="Download character" busy={busy} onClick={() => void onDownload()} />
      </header>
      <div className="main">
        <CategoryRail
          activeId={state.activeId}
          pick={state.pick}
          backgroundId={state.backgroundId}
          onActive={(categoryId) => dispatch({ type: "active", categoryId })}
          onCycle={(categoryId, dir) => dispatch({ type: "cycle", categoryId, dir })}
        />
        <section className="stage">
          <Preview layers={stack} background={background} />
        </section>
        <CategoryChips activeId={state.activeId} onActive={(categoryId) => dispatch({ type: "active", categoryId })} />
        {state.activeId === BACKGROUND_CATEGORY_ID ? (
          <BackgroundPanel
            backgroundId={state.backgroundId}
            uploadUrl={uploadUrl}
            onCycle={(dir) => dispatch({ type: "cycle", categoryId: BACKGROUND_CATEGORY_ID, dir })}
            onSet={(id) => dispatch({ type: "set", categoryId: BACKGROUND_CATEGORY_ID, assetId: id })}
            onReset={() => dispatch({ type: "reset", categoryId: BACKGROUND_CATEGORY_ID })}
            onUpload={onUpload}
          />
        ) : (
          <TraitPanel
            activeId={state.activeId}
            pick={state.pick}
            stack={stack}
            onCycle={(categoryId, dir) => dispatch({ type: "cycle", categoryId, dir })}
            onSet={(categoryId, assetId) => dispatch({ type: "set", categoryId, assetId })}
            onReset={(categoryId) => dispatch({ type: "reset", categoryId })}
          />
        )}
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
        <button
          type="button"
          className="btn sec"
          id="saveM"
          title={saved ? "Saved" : "Save character"}
          onClick={() => setSaveOpen(true)}
        >
          <Icon name={saved ? "check" : "save"} />
          {saved ? "Saved" : "Save"}
        </button>
        <DownloadButton id="dlM" className="btn pri" label="Download" busy={busy} onClick={() => void onDownload()} />
      </div>
      <SaveDialog
        open={saveOpen}
        layers={stack}
        background={background}
        busy={saving}
        onCancel={() => setSaveOpen(false)}
        onSave={(name) => void onSave(name)}
      />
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
    <Footer aboutHref="/#about" />
    </div>
  );
}

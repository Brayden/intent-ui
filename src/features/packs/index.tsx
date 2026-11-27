import { DesktopIcon, MoonIcon, SunIcon, SwatchesIcon } from "@phosphor-icons/react";
import { createContext, useContext, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { ExtraCommandsContext, type Command } from "../command";
import { ComponentBindingsProvider, type CatalogComponent } from "../renderer";
import { useComponentBindings } from "../renderer/bindings";

/*
 * Component packs: the same catalog rendered by different UI libraries. A pack supplies React
 * implementations for some catalog types (RFC 0003 §7.3) plus a Shell (its theme); types it
 * doesn't bind render with Kumo. The colour mode (light, dark, or the system setting) is set here
 * too, as `data-mode` on <html>, which Kumo and the MUI theme both follow. Both choices are per
 * browser and only change how pages look: documents, data and actions are the same in every pack.
 */

export type PackId = "kumo" | "mui";
export type ColorMode = "system" | "light" | "dark";
type Pack = { bindings: Partial<Record<string, CatalogComponent>>; Shell: ComponentType<{ mode: ColorMode; children: ReactNode }> };

export const PACKS: { id: PackId; label: string; load?: () => Promise<Pack> }[] = [
  { id: "kumo", label: "Kumo" },
  { id: "mui", label: "MUI", load: () => import("./mui").then((m) => m.pack) },
];

export const COLOR_MODES: { id: ColorMode; label: string; Icon: typeof SunIcon }[] = [
  { id: "light", label: "Light", Icon: SunIcon },
  { id: "dark", label: "Dark", Icon: MoonIcon },
  { id: "system", label: "System", Icon: DesktopIcon },
];

const STORAGE_KEY = "intent-ui:pack";
const MODE_KEY = "intent-ui:mode";
const isPackId = (value: unknown): value is PackId => PACKS.some((pack) => pack.id === value);
const isColorMode = (value: unknown): value is ColorMode => COLOR_MODES.some((mode) => mode.id === value);

function stored<T>(key: string, valid: (value: unknown) => value is T, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: the choice lasts for this visit.
  }
}

const systemDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

/** Sets `data-mode` on <html> (light or dark, resolving "system"), and follows system changes. */
function useColorModeAttribute(mode: ColorMode) {
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.mode = mode === "system" ? (systemDark() ? "dark" : "light") : mode;
    };
    apply();
    if (mode !== "system") return;
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener("change", apply);
    return () => media?.removeEventListener("change", apply);
  }, [mode]);
}

type PackState = { pack: PackId; setPack: (pack: PackId) => void; loading: boolean; mode: ColorMode; setMode: (mode: ColorMode) => void };
const PackContext = createContext<PackState>({ pack: "kumo", setPack: () => {}, loading: false, mode: "system", setMode: () => {} });
export const usePack = () => useContext(PackContext);

export function PackProvider({ children }: { children: ReactNode }) {
  const [pack, setPackState] = useState<PackId>(() => stored(STORAGE_KEY, isPackId, "kumo"));
  const [mode, setModeState] = useState<ColorMode>(() => stored(MODE_KEY, isColorMode, "system"));
  useColorModeAttribute(mode);
  const [loaded, setLoaded] = useState<Partial<Record<PackId, Pack>>>({});
  const parent = useComponentBindings();

  useEffect(() => {
    const load = PACKS.find((entry) => entry.id === pack)?.load;
    if (!load || loaded[pack]) return;
    let cancelled = false;
    load()
      .then((loadedPack) => !cancelled && setLoaded((current) => ({ ...current, [pack]: loadedPack })))
      .catch((error: unknown) => {
        console.error(`Couldn't load the ${pack} component pack`, error);
        if (!cancelled) setPackState("kumo");
      });
    return () => {
      cancelled = true;
    };
  }, [pack, loaded]);

  const active = pack === "kumo" ? undefined : loaded[pack];
  const loading = pack !== "kumo" && !active;
  // The attribute switches the token bridge (index.css) only once the pack's theme is in place.
  useEffect(() => {
    document.documentElement.dataset.pack = active ? pack : "kumo";
  }, [active, pack]);

  const setPack = (next: PackId) => {
    setPackState(next);
    store(STORAGE_KEY, next);
  };
  const setMode = (next: ColorMode) => {
    setModeState(next);
    store(MODE_KEY, next);
  };
  const state = useMemo(() => ({ pack, setPack, loading, mode, setMode }), [pack, loading, mode]);
  const bindings = useMemo(() => (active ? { ...active.bindings, ...parent } : parent), [active, parent]);

  const commands = usePackCommands(state);
  const content = (
    <ExtraCommandsContext.Provider value={commands}>
      <ComponentBindingsProvider bindings={bindings}>{children}</ComponentBindingsProvider>
    </ExtraCommandsContext.Provider>
  );
  return <PackContext.Provider value={state}>{active ? <active.Shell mode={mode}>{content}</active.Shell> : content}</PackContext.Provider>;
}

/** ⌘K commands for the same switches as the floating toggle. */
function usePackCommands({ pack, setPack, mode, setMode }: PackState): Command[] {
  return useMemo(() => {
    const dark = mode === "dark" || (mode === "system" && systemDark());
    return [
      {
        id: "pack",
        title: pack === "kumo" ? "Show components in MUI" : "Show components in Kumo",
        description: "Same page, rendered with another component library",
        icon: <SwatchesIcon />,
        run: () => setPack(pack === "kumo" ? "mui" : "kumo"),
      },
      { id: "mode", title: dark ? "Switch to light mode" : "Switch to dark mode", icon: dark ? <SunIcon /> : <MoonIcon />, run: () => setMode(dark ? "light" : "dark") },
    ];
  }, [pack, setPack, mode, setMode]);
}

/**
 * A small floating switch between packs and colour modes, to compare the same page in each
 * library, light and dark.
 */
export function PackToggle() {
  const { pack, setPack, loading, mode, setMode } = usePack();
  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-1 rounded-full border border-kumo-hairline bg-kumo-base p-1 text-xs shadow-md">
      <span className="px-2 text-kumo-subtle">Components</span>
      <div role="radiogroup" aria-label="Component library" className="flex items-center gap-1">
      {PACKS.map((entry) => {
        const selected = entry.id === pack;
        return (
          <button
            key={entry.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPack(entry.id)}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${selected ? "bg-kumo-contrast text-kumo-inverse" : "text-kumo-default hover:bg-kumo-tint"}`}
          >
            {entry.label}
            {selected && loading ? "…" : ""}
          </button>
        );
      })}
      </div>
      <span aria-hidden className="mx-1 h-4 w-px bg-kumo-hairline" />
      <div role="radiogroup" aria-label="Colour mode" className="flex items-center gap-0.5">
        {COLOR_MODES.map(({ id, label, Icon }) => {
          const selected = id === mode;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={label}
              title={label}
              onClick={() => setMode(id)}
              className={`grid size-6 place-items-center rounded-full transition-colors ${selected ? "bg-kumo-contrast text-kumo-inverse" : "text-kumo-subtle hover:bg-kumo-tint"}`}
            >
              <Icon size={14} weight={selected ? "bold" : "regular"} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

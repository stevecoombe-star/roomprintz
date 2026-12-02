"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { VibodeButton } from "@/components/ui/VibodeButton";

const EXPECTED_WORDMARK_SHA256 = "baa87f2bd03f718ff36166f512e9580a0a8119f6dfd0cb0f082d0ac225510da9";
const WORDMARK_URL = "/dev/design-studio/wordmark";

const WORDMARK_MASK: CSSProperties = {
  maskImage: `url(${WORDMARK_URL})`,
  WebkitMaskImage: `url(${WORDMARK_URL})`,
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
  maskPosition: "center",
  WebkitMaskPosition: "center",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskMode: "alpha",
};

const WORDMARK_TREATMENTS = [
  { id: "black-on-white", label: "Original black on White", surface: "bg-canvas", ink: "bg-black" },
  { id: "charcoal-on-warm-white", label: "Charcoal on Warm White", surface: "bg-canvas-warm", ink: "bg-ink" },
  { id: "teal-on-white", label: "Deep Teal on White", surface: "bg-canvas", ink: "bg-ink-secondary" },
  { id: "white-on-teal", label: "White on Deep Teal", surface: "bg-ink-secondary", ink: "bg-canvas" },
] as const;

export type LoadStatus = "pending" | "loading" | "loaded" | "unavailable" | "error" | "system";

type ComparisonId = "arial" | "dm-sans" | "inter" | "lato" | "geist";
type HeadingWeight = 500 | 600;
type BodySize = 12 | 14 | 16;
type Surface = "white" | "warm-white";
type Numerals = "proportional" | "tabular";
type OpticalSizing = "auto" | "none";

type FaceSpec = {
  id: string;
  family: string;
  weight: string;
  url: string;
  checks: string[];
};

export const INITIAL_FACES: FaceSpec[] = [
  {
    id: "quicksand-500",
    family: "Vibode Quicksand",
    weight: "500",
    url: "/dev/design-studio/fonts/quicksand-medium.woff2",
    checks: ['500 16px "Vibode Quicksand"'],
  },
  {
    id: "quicksand-600",
    family: "Vibode Quicksand",
    weight: "600",
    url: "/dev/design-studio/fonts/quicksand-semibold.woff2",
    checks: ['600 16px "Vibode Quicksand"'],
  },
  {
    id: "dm-sans",
    family: "Vibode DM Sans",
    weight: "100 1000",
    url: "/dev/design-studio/fonts/dm-sans.woff2",
    checks: ['400 16px "Vibode DM Sans"', '500 16px "Vibode DM Sans"', '600 16px "Vibode DM Sans"'],
  },
];

export const ON_DEMAND_FACES: Record<"inter" | "lato", FaceSpec[]> = {
  inter: [
    {
      id: "inter",
      family: "Vibode Inter",
      weight: "100 1000",
      url: "/dev/design-studio/fonts/inter-variable.woff2",
      checks: ['400 16px "Vibode Inter"', '500 16px "Vibode Inter"', '600 16px "Vibode Inter"'],
    },
  ],
  lato: [
    {
      id: "lato-400",
      family: "Vibode Lato",
      weight: "400",
      url: "/dev/design-studio/fonts/lato-regular.ttf",
      checks: ['400 16px "Vibode Lato"'],
    },
    {
      id: "lato-500",
      family: "Vibode Lato",
      weight: "500",
      url: "/dev/design-studio/fonts/lato-medium.ttf",
      checks: ['500 16px "Vibode Lato"'],
    },
    {
      id: "lato-600",
      family: "Vibode Lato",
      weight: "600",
      url: "/dev/design-studio/fonts/lato-semibold.ttf",
      checks: ['600 16px "Vibode Lato"'],
    },
  ],
};

const COMPARISONS: { id: ComparisonId; label: string }[] = [
  { id: "arial", label: "Arial — current baseline" },
  { id: "dm-sans", label: "Quicksand + DM Sans — preferred and default" },
  { id: "inter", label: "Quicksand + Inter" },
  { id: "lato", label: "Quicksand + Lato" },
  { id: "geist", label: "Quicksand + Geist" },
];

const ROLE_SPECS = [
  { id: "marketing-hero", name: "Marketing hero", text: "MAKE ROOM FOR IDEAS", source: "quicksand", size: 48, weight: 500, lineHeight: 1.1 },
  { id: "mobile-hero", name: "Mobile marketing hero", text: "MAKE ROOM FOR IDEAS", source: "quicksand", size: 30, weight: 500, lineHeight: 1.15 },
  { id: "page-heading", name: "Page heading", text: "My Rooms", source: "quicksand", size: 28, weight: 600, lineHeight: 1.2 },
  { id: "section-heading", name: "Section heading", text: "Library", source: "quicksand", size: 20, weight: 600, lineHeight: 1.25 },
  { id: "dialog-heading", name: "Dialog heading", text: "Start New Room", source: "quicksand", size: 18, weight: 600, lineHeight: 1.3 },
  { id: "card-title", name: "Card title", text: "Contemporary Lounge Chair", source: "companion", size: 16, weight: 500, lineHeight: 1.35 },
  { id: "large-body", name: "Large body", text: "See it in your room before you buy.", source: "companion", size: 16, weight: 400, lineHeight: 1.5 },
  { id: "standard-body", name: "Standard body", text: "Interactive Room Visualization Platform", source: "companion", size: 14, weight: 400, lineHeight: 1.45, usesBodySize: true },
  { id: "navigation", name: "Navigation", text: "My Rooms", source: "companion", size: 14, weight: 500, lineHeight: 1.3 },
  { id: "button-label", name: "Large and standard button", text: "Start New Room", source: "companion", size: 14, weight: 600, lineHeight: 1 },
  { id: "compact-button", name: "Compact button", text: "Move", source: "companion", size: 12, weight: 600, lineHeight: 1 },
  { id: "input-text", name: "Input text", text: "Living room", source: "companion", size: 14, weight: 400, lineHeight: 1.4, usesBodySize: true },
  { id: "input-label", name: "Input label", text: "Room name", source: "companion", size: 12, weight: 500, lineHeight: 1.3 },
  { id: "supporting", name: "Supporting text", text: "Updated yesterday", source: "companion", size: 12, weight: 400, lineHeight: 1.4 },
  { id: "technical-11", name: "Technical controls", text: "Room Scale", source: "companion", size: 11, weight: 500, lineHeight: 1.3 },
  { id: "technical-12", name: "Technical controls", text: "Room Scale", source: "companion", size: 12, weight: 600, lineHeight: 1.3 },
  { id: "figures-14", name: "Dimensions and prices", text: "$1,249.00", source: "companion", size: 14, weight: 500, lineHeight: 1.3 },
  { id: "figures-12", name: "Dimensions and prices", text: "0.825 m", source: "companion", size: 12, weight: 500, lineHeight: 1.3 },
] as const;

const STAGE_LABELS = ["Move", "Rotate", "Size", "Room Scale", "Undo", "Redo", "Catalog", "My Furniture"] as const;
const VALUE_SETS = [
  ["0.825 m", "0.780 m", "0.910 m"],
  ["1.250 m", "0.640 m", "0.880 m"],
  ["2.000 m", "1.000 m", "0.250 m"],
] as const;
const STATIC_FIGURES = ["0.25", "1.00", "2.00", "90°", "180°", "100%", "$1,249.00", "$12,499.99", "0123456789", "0 O / 1 I l"] as const;
const LONG_ROOM_NAME = "North-facing contemporary lounge with the original bay window and reading chair";
const LONG_FURNITURE_NAME = "Contemporary Lounge Chair in Sand Performance Linen, Three-Seat";

const CONTROL_CLASS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const TYPE_SYSTEM_ROLES = [
  ["hero", "type-hero", "MAKE ROOM FOR IDEAS", "Marketing hero 48px / 500 / 1.10"],
  ["hero-mobile", "type-hero-mobile", "MAKE ROOM FOR IDEAS", "Mobile hero 30px / 500 / 1.15"],
  ["page-heading", "type-page-heading", "My Rooms", "Page heading 28px / 600 / 1.20"],
  ["section-heading", "type-section-heading", "Library", "Section heading 20px / 600 / 1.25"],
  ["dialog-heading", "type-dialog-heading", "Start New Room", "Dialog heading 18px / 600 / 1.30"],
  ["card-title", "type-card-title", "Contemporary Lounge Chair", "Card title 16px / 500 / 1.35"],
  ["body-large", "type-body-large", "See it in your room before you buy.", "Large body 16px / 400 / 1.50"],
  ["body", "type-body", "Interactive Room Visualization Platform", "Standard body 14px / 400 / 1.45"],
  ["navigation", "type-navigation", "My Rooms", "Navigation 14px / 500 / 1.30"],
  ["button", "type-button", "Start New Room", "Button 14px / 600 / 1.00"],
  ["button-compact", "type-button-compact", "Move", "Compact button 12px / 600 / 1.00"],
  ["input", "type-input", "Living room", "Input text 14px / 400 / 1.40"],
  ["input-label", "type-input-label", "Room name", "Input label 12px / 500 / 1.30"],
  ["supporting", "type-supporting", "Updated yesterday", "Supporting text 12px / 400 / 1.40"],
  ["technical-label", "type-technical-label", "Room Scale", "Technical label 11px / 500 / 1.30"],
  ["technical-control", "type-technical-control", "Room Scale", "Technical control 12px / 600 / 1.30"],
  ["numeric", "type-numeric", "$1,249.00", "Price 14px / 500 / 1.30"],
  ["numeric-compact", "type-numeric-compact", "0.825 m", "Dimension 12px / 500 / 1.30"],
] as const;

type FaceStatusMap = Record<string, LoadStatus>;

type WidthRow = {
  family: string;
  label: string;
  size: number;
  width: number;
};

function initialStatuses(): FaceStatusMap {
  return {
    "quicksand-500": "pending",
    "quicksand-600": "pending",
    "dm-sans": "pending",
    inter: "pending",
    "lato-400": "pending",
    "lato-500": "pending",
    "lato-600": "pending",
    geist: "pending",
    arial: "system",
  };
}

function statusCopy(id: string, status: LoadStatus): string {
  if (status === "loaded") return "Loaded";
  if (status === "loading") return "Loading";
  if (status === "system") return "System font. Not downloaded.";
  if (status === "error") return "Error. Showing Arial fallback.";
  if (status === "unavailable") return "Unavailable. Showing Arial fallback.";
  return id === "inter" || id.startsWith("lato") ? "Not requested." : "Checking font load.";
}

function combine(statuses: LoadStatus[]): LoadStatus {
  if (statuses.some((status) => status === "error")) return "error";
  if (statuses.some((status) => status === "loading")) return "loading";
  if (statuses.every((status) => status === "loaded" || status === "system")) return "loaded";
  if (statuses.some((status) => status === "unavailable")) return "unavailable";
  if (statuses.every((status) => status === "pending")) return "pending";
  return "unavailable";
}

async function loadFace(spec: FaceSpec, cancelled: () => boolean): Promise<LoadStatus | "cancelled"> {
  try {
    const face = new FontFace(spec.family, `url(${spec.url})`, {
      weight: spec.weight,
      style: "normal",
      display: "swap",
    });
    const ready = await face.load();
    if (cancelled()) return "cancelled";
    if (ready.status !== "loaded") return "error";
    const registered = [...document.fonts].some(
      (existing) => existing.family === ready.family && existing.weight === ready.weight && existing.status === "loaded",
    );
    if (!registered) document.fonts.add(ready);
    return spec.checks.every((check) => document.fonts.check(check)) ? "loaded" : "unavailable";
  } catch {
    return cancelled() ? "cancelled" : "error";
  }
}

function measureWidth(text: string, style: CSSProperties): number {
  const span = document.createElement("span");
  span.textContent = text;
  span.style.position = "absolute";
  span.style.left = "-9999px";
  span.style.top = "0";
  span.style.whiteSpace = "nowrap";
  span.style.fontFamily = String(style.fontFamily ?? "Arial");
  span.style.fontSize = String(style.fontSize ?? "16px");
  span.style.fontWeight = String(style.fontWeight ?? "400");
  span.style.fontVariantNumeric = String(style.fontVariantNumeric ?? "normal");
  span.style.lineHeight = "1";
  document.body.appendChild(span);
  const width = span.getBoundingClientRect().width;
  span.remove();
  return Math.round(width * 100) / 100;
}

function formatPx(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
}

export function TypographyLab() {
  const rootRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);
  const [comparison, setComparison] = useState<ComparisonId>("dm-sans");
  const [headingWeight, setHeadingWeight] = useState<HeadingWeight>(500);
  const [bodySize, setBodySize] = useState<BodySize>(14);
  const [surface, setSurface] = useState<Surface>("white");
  const [numerals, setNumerals] = useState<Numerals>("proportional");
  const [optical, setOptical] = useState<OpticalSizing>("auto");
  const [statuses, setStatuses] = useState<FaceStatusMap>(initialStatuses);
  const [geistFamily, setGeistFamily] = useState("");
  const [computedOptical, setComputedOptical] = useState("pending");
  const [widths, setWidths] = useState<WidthRow[]>([]);
  const [digitWidths, setDigitWidths] = useState<WidthRow[]>([]);
  const [overflow, setOverflow] = useState("pending");
  const [clippedControls, setClippedControls] = useState<string[]>([]);
  const [valueIndex, setValueIndex] = useState(0);
  const [stageTool, setStageTool] = useState<(typeof STAGE_LABELS)[number]>("Move");
  const [metrics, setMetrics] = useState<Record<string, string>>({});
  const [wordmarkStatus, setWordmarkStatus] = useState<"pending" | "loaded" | "error">("pending");

  useEffect(() => {
    let cancelled = false;
    const probe = new Image();
    probe.onload = () => {
      if (!cancelled) setWordmarkStatus("loaded");
    };
    probe.onerror = () => {
      if (!cancelled) setWordmarkStatus("error");
    };
    probe.src = WORDMARK_URL;
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const stop = () => cancelled;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setStatuses((current) => ({
        ...current,
        "quicksand-500": "loading",
        "quicksand-600": "loading",
        "dm-sans": "loading",
      }));
      const results = await Promise.all(INITIAL_FACES.map(async (spec) => [spec.id, await loadFace(spec, stop)] as const));
      if (cancelled) return;
      const committed = results.filter((entry): entry is [string, LoadStatus] => entry[1] !== "cancelled");
      if (committed.length === 0) return;
      setStatuses((current) => ({ ...current, ...Object.fromEntries(committed) }));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (comparison !== "inter" && comparison !== "lato") return;
    const faces = ON_DEMAND_FACES[comparison];
    void (async () => {
      await Promise.resolve();
      if (!aliveRef.current) return;
      setStatuses((current) => ({
        ...current,
        ...Object.fromEntries(faces.map((spec) => [spec.id, current[spec.id] === "loaded" ? "loaded" : "loading"])),
      }));
      const results = await Promise.all(faces.map(async (spec) => [spec.id, await loadFace(spec, () => !aliveRef.current)] as const));
      if (!aliveRef.current) return;
      const committed = results.filter((entry): entry is [string, LoadStatus] => entry[1] !== "cancelled");
      if (committed.length === 0) return;
      setStatuses((current) => ({ ...current, ...Object.fromEntries(committed) }));
    })();
  }, [comparison]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      const probe = document.createElement("span");
      probe.style.fontFamily = "var(--font-geist-sans)";
      probe.textContent = "Geist";
      document.body.appendChild(probe);
      const resolved = getComputedStyle(probe).fontFamily.split(",")[0]?.trim() ?? "";
      probe.remove();
      const available = resolved !== "" && document.fonts.check(`400 16px ${resolved}`);
      if (cancelled) return;
      setGeistFamily(resolved);
      setStatuses((current) => ({ ...current, geist: available ? "loaded" : "unavailable" }));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const quicksandStatus = statuses[headingWeight === 500 ? "quicksand-500" : "quicksand-600"] ?? "pending";
  const latoStatus = combine([statuses["lato-400"], statuses["lato-500"], statuses["lato-600"]]);
  const companionStatus: LoadStatus =
    comparison === "arial"
      ? statuses.arial
      : comparison === "dm-sans"
        ? statuses["dm-sans"]
        : comparison === "inter"
          ? statuses.inter
          : comparison === "lato"
            ? latoStatus
            : statuses.geist;
  const headingStatus: LoadStatus = comparison === "arial" ? statuses.arial : quicksandStatus;
  const opticalApplies = comparison === "dm-sans" || comparison === "inter";
  const numeralFeature =
    comparison === "dm-sans" || comparison === "inter" || comparison === "lato"
      ? "The acquired file includes tabular figures."
      : comparison === "geist"
        ? "Geist tabular support is reported from the measured digit widths."
        : "Arial tabular support is reported from the measured digit widths.";

  const companionFamily =
    comparison === "dm-sans"
      ? '"Vibode DM Sans", Arial, Helvetica, sans-serif'
      : comparison === "inter"
        ? '"Vibode Inter", Arial, Helvetica, sans-serif'
        : comparison === "lato"
          ? '"Vibode Lato", Arial, Helvetica, sans-serif'
          : comparison === "geist" && geistFamily
            ? `${geistFamily}, Arial, Helvetica, sans-serif`
            : "Arial, Helvetica, sans-serif";
  const headingFamily = comparison === "arial" ? "Arial, Helvetica, sans-serif" : '"Vibode Quicksand", Arial, Helvetica, sans-serif';
  const appliedHeading = headingStatus === "loaded" || headingStatus === "system" ? headingFamily : "Arial, Helvetica, sans-serif";
  const appliedCompanion = companionStatus === "loaded" || companionStatus === "system" ? companionFamily : "Arial, Helvetica, sans-serif";
  const variantNumeric = numerals === "tabular" ? "tabular-nums" : "proportional-nums";

  function textStyle(source: "quicksand" | "companion", size: number, weight: number, lineHeight: number): CSSProperties {
    const family = source === "quicksand" ? appliedHeading : appliedCompanion;
    const actualWeight = source === "quicksand" && comparison !== "arial" ? headingWeight : weight;
    return {
      fontFamily: family,
      fontSize: `${size}px`,
      fontWeight: actualWeight,
      lineHeight,
      fontVariantNumeric: variantNumeric,
      fontOpticalSizing: source === "companion" && opticalApplies ? optical : "auto",
    };
  }

  function buttonStyle(): CSSProperties {
    return {
      fontFamily: appliedCompanion,
      fontVariantNumeric: variantNumeric,
      fontOpticalSizing: opticalApplies ? optical : "auto",
    };
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      if (cancelled) return;
    const next: Record<string, string> = {};
    for (const node of root.querySelectorAll<HTMLElement>("[data-role]")) {
      const id = node.dataset.role;
      if (!id) continue;
      const computed = getComputedStyle(node);
      next[id] = `${computed.fontFamily} · ${computed.fontSize} · ${computed.fontWeight} · line-height ${computed.lineHeight}`;
    }
    setMetrics(next);
    const probe = root.querySelector<HTMLElement>("[data-optical-probe]");
    setComputedOptical(probe ? getComputedStyle(probe).fontOpticalSizing : "unavailable");
    setOverflow(root.scrollWidth > root.clientWidth + 1 ? "overflow" : "contained");
    setClippedControls(
      [...root.querySelectorAll<HTMLElement>("[data-stage-control]")]
        .filter((node) => node.scrollWidth > node.clientWidth + 1)
        .map((node) => node.dataset.stageControl ?? "control"),
    );

    const families: { id: string; family: string; status: LoadStatus }[] = [
      { id: "arial", family: "Arial", status: statuses.arial },
      { id: "quicksand", family: '"Vibode Quicksand"', status: combine([statuses["quicksand-500"], statuses["quicksand-600"]]) },
      { id: "dm-sans", family: '"Vibode DM Sans"', status: statuses["dm-sans"] },
      { id: "inter", family: '"Vibode Inter"', status: statuses.inter },
      { id: "lato", family: '"Vibode Lato"', status: latoStatus },
      { id: "geist", family: geistFamily, status: statuses.geist },
    ];
    const nextWidths: WidthRow[] = [];
    const nextDigits: WidthRow[] = [];
    for (const entry of families) {
      if ((entry.status !== "loaded" && entry.status !== "system") || entry.family === "") continue;
      for (const size of [11, 12]) {
        for (const label of STAGE_LABELS) {
          nextWidths.push({
            family: entry.id,
            label,
            size,
            width: measureWidth(label, { fontFamily: entry.family, fontSize: `${size}px`, fontWeight: 600 }),
          });
        }
      }
      for (const sample of ["1111111111", "8888888888"]) {
        for (const mode of ["proportional-nums", "tabular-nums"] as const) {
          nextDigits.push({
            family: `${entry.id}:${mode}`,
            label: sample,
            size: 14,
            width: measureWidth(sample, {
              fontFamily: entry.family,
              fontSize: "14px",
              fontWeight: 500,
              fontVariantNumeric: mode,
            }),
          });
        }
      }
    }
    setWidths(nextWidths);
    setDigitWidths(nextDigits);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [appliedCompanion, appliedHeading, bodySize, companionStatus, geistFamily, headingStatus, headingWeight, latoStatus, numerals, optical, opticalApplies, statuses, surface, valueIndex]);

  const values = VALUE_SETS[valueIndex] ?? VALUE_SETS[0];
  const surfaceClass = surface === "white" ? "bg-canvas" : "bg-canvas-warm";
  const referenceFonts = {
    ...(statuses["quicksand-500"] === "loaded" && statuses["quicksand-600"] === "loaded"
      ? { "--font-vibode-quicksand": '"Vibode Quicksand"' }
      : {}),
    ...(statuses["dm-sans"] === "loaded" ? { "--font-vibode-dm-sans": '"Vibode DM Sans"' } : {}),
  } as CSSProperties;

  return (
    <div ref={rootRef} className="min-w-0 max-w-full space-y-6" data-typography-lab="interactive" data-comparison={comparison} data-lab-overflow={overflow}>
      <section className="min-w-0 space-y-3" aria-label="Official wordmark" data-wordmark-status={wordmarkStatus} data-wordmark-sha={EXPECTED_WORDMARK_SHA256}>
        {wordmarkStatus === "pending" ? <p className="text-sm text-ink-secondary">Checking official wordmark.</p> : null}
        {wordmarkStatus === "error" ? (
          <p className="break-words text-sm text-ink-secondary">
            Official wordmark could not be loaded. Expected SHA-256 {EXPECTED_WORDMARK_SHA256}.
          </p>
        ) : (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {WORDMARK_TREATMENTS.map((treatment) => (
            <figure key={treatment.id} className="min-w-0" data-wordmark-treatment={treatment.id}>
              <div className={`rounded-[8px] border border-line p-4 ${treatment.surface}`}>
                <div
                  role={treatment.id === "black-on-white" ? "img" : undefined}
                  aria-label={treatment.id === "black-on-white" ? "Vibode wordmark" : undefined}
                  aria-hidden={treatment.id === "black-on-white" ? undefined : true}
                  className={`w-full ${treatment.ink}`}
                  style={{ aspectRatio: "2058 / 764", ...WORDMARK_MASK }}
                />
              </div>
              <figcaption className="mt-2 text-[11px] text-ink-secondary">{treatment.label}</figcaption>
            </figure>
          ))}
        </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <fieldset className="space-y-2 rounded-[8px] border border-line px-4 py-3">
          <legend className="px-1 text-sm font-semibold text-ink">Comparison</legend>
          {COMPARISONS.map((option) => (
            <label key={option.id} className="flex items-start gap-2 text-sm text-ink">
              <input
                className={CONTROL_CLASS}
                type="radio"
                name="typography-comparison"
                value={option.id}
                checked={comparison === option.id}
                onChange={() => setComparison(option.id)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        <div className="space-y-3">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-ink">Quicksand heading weight</legend>
            {[500, 600].map((weight) => (
              <label key={weight} className="mr-4 inline-flex items-center gap-2 text-sm text-ink">
                <input
                  className={CONTROL_CLASS}
                  type="radio"
                  name="typography-heading-weight"
                  value={weight}
                  checked={headingWeight === weight}
                  onChange={() => setHeadingWeight(weight as HeadingWeight)}
                />
                {weight}
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-ink">Companion body size</legend>
            {[12, 14, 16].map((size) => (
              <label key={size} className="mr-4 inline-flex items-center gap-2 text-sm text-ink">
                <input
                  className={CONTROL_CLASS}
                  type="radio"
                  name="typography-body-size"
                  value={size}
                  checked={bodySize === size}
                  onChange={() => setBodySize(size as BodySize)}
                />
                {size}px
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-ink">Specimen surface</legend>
            <label className="mr-4 inline-flex items-center gap-2 text-sm text-ink">
              <input className={CONTROL_CLASS} type="radio" name="typography-surface" value="white" checked={surface === "white"} onChange={() => setSurface("white")} />
              White
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <input className={CONTROL_CLASS} type="radio" name="typography-surface" value="warm-white" checked={surface === "warm-white"} onChange={() => setSurface("warm-white")} />
              Warm White
            </label>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-ink">Numerals</legend>
            <label className="mr-4 inline-flex items-center gap-2 text-sm text-ink">
              <input className={CONTROL_CLASS} type="radio" name="typography-numerals" value="proportional" checked={numerals === "proportional"} onChange={() => setNumerals("proportional")} />
              Proportional
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <input className={CONTROL_CLASS} type="radio" name="typography-numerals" value="tabular" checked={numerals === "tabular"} onChange={() => setNumerals("tabular")} />
              Tabular
            </label>
          </fieldset>
          <fieldset className="space-y-2" disabled={!opticalApplies}>
            <legend className="text-sm font-semibold text-ink">DM Sans optical sizing</legend>
            <label className="mr-4 inline-flex items-center gap-2 text-sm text-ink">
              <input className={CONTROL_CLASS} type="radio" name="typography-optical" value="auto" checked={optical === "auto"} onChange={() => setOptical("auto")} />
              Auto
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <input className={CONTROL_CLASS} type="radio" name="typography-optical" value="none" checked={optical === "none"} onChange={() => setOptical("none")} />
              None
            </label>
            <p id="optical-note" className="text-[11px] text-ink-secondary">
              {opticalApplies
                ? "Applies to the companion face. Quicksand has no optical-size axis."
                : "This companion has no lab optical-size control. The control stays available for DM Sans and Inter."}
            </p>
          </fieldset>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2" data-font-statuses="true">
        {(["quicksand-500", "quicksand-600", "dm-sans", "inter", "lato-400", "lato-500", "lato-600", "geist", "arial"] as const).map((id) => (
          <p
            key={id}
            className="text-[11px] text-ink-secondary"
            data-font-group={id}
            data-font-status={statuses[id]}
            data-font-weight={id === "quicksand-500" ? 500 : id === "quicksand-600" ? 600 : undefined}
          >
            {id}: {statusCopy(id, statuses[id])}
          </p>
        ))}
      </div>
      <p className="text-[11px] text-ink-secondary" data-quicksand-numerals="proportional-only">
        The acquired Quicksand files have no tabular-figure feature. Quicksand number specimens stay proportional.
        {` ${numeralFeature}`}
      </p>
      <p className="text-[11px] text-ink-secondary" data-optical-computed={computedOptical} data-optical-applies={opticalApplies ? "yes" : "no"}>
        Computed companion optical sizing: {computedOptical}.
      </p>

      <div className={`min-w-0 space-y-8 rounded-[8px] border border-line px-4 py-4 ${surfaceClass}`} data-surface={surface}>
        <section className="min-w-0 space-y-3" aria-label="Proposed hierarchy">
          <h3 className="text-sm font-semibold text-ink">Proposed hierarchy</h3>
          {ROLE_SPECS.map((role) => {
            const size = "usesBodySize" in role && role.usesBodySize ? bodySize : role.size;
            const style = textStyle(role.source, size, role.weight, role.lineHeight);
            const status = role.source === "quicksand" ? headingStatus : companionStatus;
            return (
              <div key={role.id} className="min-w-0 space-y-1">
                <p className="text-[11px] text-ink-secondary">
                  {role.name}. Proposed {role.size}px / {role.weight}. Provisional line-height {role.lineHeight}.
                </p>
                <p className="max-w-full break-words text-ink" data-role={role.id} data-font-status={status} style={style}>
                  {role.text}
                </p>
                <p className="text-[11px] text-ink-secondary" data-role-metrics={role.id} data-metrics-source={metrics[role.id] ? "computed" : "intended"}>
                  {metrics[role.id] ?? `${style.fontFamily} · ${size}px · ${style.fontWeight} · line-height ${formatPx(size * role.lineHeight)}`}
                </p>
              </div>
            );
          })}
        </section>

        <section className="min-w-0 space-y-3" aria-label="Brand and marketing">
          <h3 className="text-sm font-semibold text-ink">Brand and marketing</h3>
          <p className="max-w-full break-words text-ink" style={textStyle("quicksand", 48, 500, 1.1)}>
            MAKE ROOM FOR IDEAS
          </p>
          <p className="max-w-full break-words text-ink" data-optical-probe="companion" style={textStyle("companion", 16, 400, 1.5)}>
            See it in your room before you buy.
          </p>
          <p className="max-w-full break-words text-ink" style={textStyle("companion", bodySize, 400, 1.45)}>
            Interactive Room Visualization Platform
          </p>
          <p className="max-w-full break-words text-ink" style={textStyle("companion", bodySize, 400, 1.45)}>
            Vibode helps you visualize furniture in real rooms before you buy. This paragraph is specimen copy for the lab.
          </p>
          <VibodeButton size="large" type="button" style={buttonStyle()}>
            Start New Room
          </VibodeButton>
        </section>

        <section className="min-w-0 space-y-3" aria-label="Consumer application">
          <h3 className="max-w-full break-words text-ink" style={textStyle("quicksand", 28, 600, 1.2)}>
            My Rooms
          </h3>
          <VibodeButton size="large" type="button" style={buttonStyle()}>
            Start New Room
          </VibodeButton>
          <article className="min-w-0 max-w-sm space-y-1 rounded-[8px] border border-line bg-canvas p-3">
            <h4 className="break-words text-ink" style={textStyle("companion", 16, 500, 1.35)}>
              {LONG_ROOM_NAME}
            </h4>
            <p className="truncate text-ink-secondary" title="Updated yesterday · 3 items" style={textStyle("companion", 12, 400, 1.4)}>
              Updated yesterday · 3 items · north light
            </p>
          </article>
          <nav aria-label="Library navigation" className="flex flex-wrap gap-4">
            {["My Rooms", "Catalog", "My Furniture"].map((item) => (
              <span key={item} className="text-ink" style={textStyle("companion", 14, 500, 1.3)}>
                {item}
              </span>
            ))}
          </nav>
          <div className="max-w-sm space-y-3">
            <label className="block space-y-1">
              <span className="block text-ink" style={textStyle("companion", 12, 500, 1.3)}>
                Email
              </span>
              <input
                className={`w-full min-w-0 rounded-[8px] border border-line bg-canvas px-3 py-2 text-ink ${CONTROL_CLASS}`}
                style={textStyle("companion", bodySize, 400, 1.4)}
                type="email"
                autoComplete="off"
                defaultValue="you@vibode.com"
                aria-label="Specimen email"
              />
            </label>
            <label className="block space-y-1">
              <span className="block text-ink" style={textStyle("companion", 12, 500, 1.3)}>
                Password
              </span>
              <input
                className={`w-full min-w-0 rounded-[8px] border border-line bg-canvas px-3 py-2 text-ink ${CONTROL_CLASS}`}
                style={textStyle("companion", bodySize, 400, 1.4)}
                type="password"
                autoComplete="off"
                aria-label="Specimen password"
              />
            </label>
          </div>
          <article className="min-w-0 max-w-sm space-y-1">
            <h4 className="break-words text-ink" style={textStyle("companion", 16, 500, 1.35)}>
              {LONG_FURNITURE_NAME}
            </h4>
            <p className="break-words text-ink" style={textStyle("companion", bodySize, 400, 1.45)}>
              Contemporary Lounge Chair
            </p>
            <p className="text-ink" style={textStyle("companion", 14, 500, 1.3)}>
              $1,249.00
            </p>
          </article>
        </section>

        <section className="min-w-0 space-y-3" aria-label="STAGE precision interface">
          <h3 className="text-sm font-semibold text-ink">STAGE precision interface</h3>
          <p className="text-ink" style={textStyle("companion", 12, 600, 1.3)}>
            Move · Rotate · Size
          </p>
          <div className="flex flex-wrap gap-2">
            {(["Move", "Rotate", "Size"] as const).map((label) => (
              <VibodeButton
                key={label}
                size="compact"
                type="button"
                variant={stageTool === label ? "tool" : "outline"}
                selected={stageTool === label}
                style={buttonStyle()}
                data-stage-control={label}
                onClick={() => setStageTool(label)}
              >
                {label}
              </VibodeButton>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {(["Room Scale", "Undo", "Redo", "Catalog", "My Furniture"] as const).map((label) => (
              <VibodeButton key={label} size="compact" type="button" variant="outline" style={buttonStyle()} data-stage-control={label}>
                {label}
              </VibodeButton>
            ))}
          </div>
          <p className="text-[11px] text-ink-secondary" data-clipped-controls={clippedControls.join(",") || "none"}>
            {clippedControls.length === 0 ? "No clipped stage labels in this viewport." : `Clipped: ${clippedControls.join(", ")}`}
          </p>
          <p className="text-ink" style={textStyle("companion", 12, 500, 1.3)}>
            0.825 m · 0.780 m · 0.910 m
          </p>
          <p className="text-ink" style={textStyle("companion", 14, 500, 1.3)}>
            $1,249.00 · 100% · 1.25
          </p>
        </section>

        <section className="min-w-0 space-y-3" aria-label="Numerical specimens">
          <h3 className="text-sm font-semibold text-ink">Numerical specimens</h3>
          <button
            type="button"
            className={`rounded-[8px] border border-line bg-canvas px-3 py-1 text-sm text-ink ${CONTROL_CLASS}`}
            onClick={() => setValueIndex((index) => (index + 1) % VALUE_SETS.length)}
          >
            Change values
          </button>
          <div className="grid max-w-xs grid-cols-2 gap-x-6">
            <div>
              {values.map((value) => (
                <p key={value} className="text-ink" style={textStyle("companion", 14, 500, 1.3)}>
                  {value}
                </p>
              ))}
            </div>
            <div>
              {STATIC_FIGURES.map((value) => (
                <p key={value} className="text-ink" style={textStyle("companion", 14, 500, 1.3)}>
                  {value}
                </p>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section className="min-w-0 space-y-2" aria-label="STAGE label widths">
        <h3 className="text-sm font-semibold text-ink">STAGE label widths</h3>
        <p className="text-[11px] text-ink-secondary">
          Widths are measured at weight 600 after the face is loaded. Unloaded comparison fonts are omitted.
        </p>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left text-[11px] text-ink">
            <caption className="sr-only">Measured STAGE label widths against Arial</caption>
            <thead>
              <tr>
                <th className="border-b border-line py-1 pr-3 font-semibold">Label</th>
                {["arial", "quicksand", "dm-sans", "inter", "lato", "geist"].map((family) => (
                  <th key={family} className="border-b border-line py-1 pr-3 font-semibold">
                    {family} 11 / 12
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STAGE_LABELS.map((label) => (
                <tr key={label}>
                  <th className="py-1 pr-3 font-medium">{label}</th>
                  {["arial", "quicksand", "dm-sans", "inter", "lato", "geist"].map((family) => {
                    const eleven = widths.find((row) => row.family === family && row.label === label && row.size === 11);
                    const twelve = widths.find((row) => row.family === family && row.label === label && row.size === 12);
                    return (
                      <td key={family} className="py-1 pr-3" data-measure={`${family}:${label}`}>
                        {eleven ? eleven.width : "—"} / {twelve ? twelve.width : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-1" data-digit-widths="true">
          {digitWidths.map((row) => (
            <p key={`${row.family}:${row.label}`} className="text-[11px] text-ink-secondary" data-digit-width={`${row.family}:${row.label}`}>
              {row.family} {row.label}: {row.width}
            </p>
          ))}
        </div>
      </section>
      <section className="min-w-0 space-y-3" aria-label="Typography System V1.0" data-typography-system="v1" style={referenceFonts}>
        <h3 className="text-sm font-semibold text-ink">Typography System V1.0</h3>
        <p className="text-sm text-ink-secondary">Read-only approved roles. Typography System V1.0 is active on the Landing and Login pages. Adoption across remaining product screens is progressive.</p>
        {TYPE_SYSTEM_ROLES.map(([id, className, sample, note]) => (
          <div key={id} className="min-w-0">
            <p className={className} data-role={`v1-${id}`}>{sample}</p>
            <p className="text-[11px] text-ink-secondary">{note}</p>
            <p className="break-words text-[11px] text-ink-secondary" data-type-metric={id}>{metrics[`v1-${id}`] ?? "Measuring role."}</p>
          </div>
        ))}
        <div className="min-w-0">
          <p className="type-numeric type-figures-proportional" data-role="v1-numeric-proportional">0.825 m</p>
          <p className="text-[11px] text-ink-secondary">Proportional numerals</p>
          <p className="break-words text-[11px] text-ink-secondary" data-type-metric="numeric-proportional">{metrics["v1-numeric-proportional"] ?? "Measuring role."}</p>
        </div>
        <div className="min-w-0">
          <p className="type-numeric type-figures-tabular" data-role="v1-numeric-tabular">0.825 m</p>
          <p className="text-[11px] text-ink-secondary">Tabular numerals</p>
          <p className="break-words text-[11px] text-ink-secondary" data-type-metric="numeric-tabular">{metrics["v1-numeric-tabular"] ?? "Measuring role."}</p>
        </div>
      </section>
    </div>
  );
}

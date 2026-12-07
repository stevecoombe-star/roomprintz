"use client";

import { useEffect, useRef, useState } from "react";

import {
  FURNITURE_VIEW_LABELS,
  FURNITURE_VIEW_SLOT_ORDER,
  furnitureInputMode,
  previewUrlsToRevoke,
  validateFurniturePhotoPixels,
  type FurnitureViewSlot,
} from "@/lib/vibode-furniture/generator/images";
import { FURNITURE_PHOTO_MAX_OUTPUT_BYTES } from "@/lib/vibode-furniture/generator/photo-limits";
import {
  createPhotoPreparationGate,
  FURNITURE_PHOTO_MESSAGES,
  FurniturePhotoPreparationError,
  prepareFurniturePhoto,
} from "@/lib/vibode-furniture/generator/prepare-photo";
import { isSupportedStillImageFile, SUPPORTED_STILL_IMAGE_ACCEPT_ATTR } from "@/lib/uploadImageFileTypes";
import { CandidatePreviewEntry } from "@/components/stage/CandidatePreviewEntry";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import {
  allowanceBalanceLine,
  betaSubmissionKey,
  canOfferBetaGeneration,
  claimBetaSubmission,
  customerJobCopy,
  initialRecoveredSelection,
  mergeRecentGenerationResponse,
  nextPollDelayMs,
  readyCandidateExpired,
  recentGenerationBlocksNew,
  recentGenerationLabel,
  RECENT_GENERATION_CHECK_FAILED,
  rememberRecoverableJob,
  shouldApplyGenerationRead,
  shouldRefreshAllowance,
  snapshotFromRecent,
  submissionKeyAfterOutcome,
  submissionKeyAfterRestore,
  type CustomerEntitlement,
  type CustomerJobSnapshot,
  type RecoverableGeneration,
} from "@/lib/vibode-furniture/generator/beta-generation";
import {
  readBetaEntitlement,
  readBetaGeneration,
  readGenerationAccessToken,
  readRecentBetaGenerations,
  submitBetaGeneration,
} from "@/lib/vibode-furniture/generator/beta-generation-client";
import { requestCandidatePreview } from "@/lib/vibode-furniture/generator/candidate-preview";
import type { GlbPreviewRequest } from "@/lib/vibode-furniture/generator/preview";
import {
  generatorCapabilities,
  MESHY_REMESH_POLYCOUNT_MAX,
  MESHY_REMESH_POLYCOUNT_MIN,
  MESHY_TEXTURE_PROMPT_MAX,
  MESHY_V1_AI_MODEL,
  type FurnitureGeneratorSettings,
  type MeshyGeometryResolution,
  type MeshyTextureModelChoice,
  type MeshyTextureResolution,
} from "@/lib/vibode-furniture/generator/settings";
import {
  capabilityMode,
  initialFurnitureGeneratorUi,
  reduceFurnitureGenerator,
  type FurnitureGeneratorAction,
  type FurnitureGeneratorUiState,
} from "@/lib/vibode-furniture/generator/ui-state";

const BETA_PRESET_LOCKED = true;

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const FIELD =
  `type-input w-full min-w-0 rounded-md border border-line bg-canvas px-2 py-1.5 text-ink outline-none disabled:cursor-not-allowed disabled:text-ink-secondary/60 ${FOCUS}`;

const GEOMETRY_OPTIONS: readonly { value: MeshyGeometryResolution; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "2k", label: "2K Ultra" },
  { value: "4k", label: "4K Ultra" },
];

const TEXTURE_RESOLUTION_OPTIONS: readonly { value: MeshyTextureResolution; label: string }[] = [
  { value: "2k", label: "2K" },
  { value: "4k", label: "4K" },
  { value: "8k", label: "8K" },
];

const TEXTURE_MODEL_OPTIONS: readonly { value: MeshyTextureModelChoice; label: string }[] = [
  { value: "default", label: "Meshy 7 (default)" },
  { value: "meshy-7", label: "Meshy 7" },
  { value: "meshy-n1", label: "Meshy N1" },
  { value: "meshy-6-lite", label: "Meshy 6 Lite" },
];

export function FurnitureGeneratorPanel({
  onOpenPreview,
  showFixturePreview = process.env.NODE_ENV !== "production",
  initialState,
  fixture,
  retiredJobId = null,
}: {
  onOpenPreview: (request: GlbPreviewRequest) => void;
  showFixturePreview?: boolean;
  initialState?: FurnitureGeneratorUiState;
  retiredJobId?: string | null;
  fixture?: {
    entitlement: CustomerEntitlement;
    job?: CustomerJobSnapshot | null;
    recent?: readonly RecoverableGeneration[];
    notice?: string | null;
    preparingFront?: boolean;
  };
}) {
  const recovered = initialRecoveredSelection(fixture);
  const [state, setState] = useState(() => initialFurnitureGeneratorUi(initialState));
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [entitlement, setEntitlement] = useState<CustomerEntitlement | null>(fixture?.entitlement ?? null);
  const [job, setJob] = useState<CustomerJobSnapshot | null>(recovered.job);
  const [recent, setRecent] = useState<readonly RecoverableGeneration[]>(recovered.recent);
  const [recentPhase, setRecentPhase] = useState<"loading" | "ready" | "failed">(fixture ? "ready" : "loading");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [notice, setNotice] = useState<string | null>(fixture?.notice ?? null);
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState<Partial<Record<FurnitureViewSlot, boolean>>>(
    fixture?.preparingFront ? { front: true } : {},
  );
  const stateRef = useRef(state);
  const filesRef = useRef<Partial<Record<FurnitureViewSlot, File>>>({});
  const preparingRef = useRef(preparing);
  const preparationGateRef = useRef(createPhotoPreparationGate());
  const photoAbortRef = useRef<Partial<Record<FurnitureViewSlot, AbortController>>>({});
  const mountedRef = useRef(true);
  const submissionRef = useRef<{ busy: boolean; key: string | null }>({ busy: false, key: null });
  const jobRef = useRef<CustomerJobSnapshot | null>(recovered.job);
  const recentRef = useRef<readonly RecoverableGeneration[]>(recovered.recent);
  const requestRef = useRef(0);
  const userSelectedRef = useRef(false);
  const pollFlightRef = useRef(false);
  stateRef.current = state;
  preparingRef.current = preparing;
  jobRef.current = job;
  recentRef.current = recent;

  useEffect(() => {
    const aborts = photoAbortRef.current;
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const controller of Object.values(aborts)) controller?.abort();
      for (const url of previewUrlsToRevoke(stateRef.current.previewUrls)) {
        URL.revokeObjectURL(url);
      }
      filesRef.current = {};
    };
  }, []);

  const pollingJobId = job && customerJobCopy(job).poll ? job.jobId : null;

  useEffect(() => {
    if (fixture) return;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    let cancelled = false;
    void (async () => {
      try {
        const token = await readGenerationAccessToken();
        if (!shouldApplyGenerationRead(requestId, requestRef.current) || cancelled || !mountedRef.current) return;
        if (!token) {
          setRecentPhase("failed");
          setNotice("Sign in to see AI generations.");
          return;
        }
        const [loaded, recentRead] = await Promise.all([
          readBetaEntitlement({ token }),
          readRecentBetaGenerations({ token }),
        ]);
        if (!shouldApplyGenerationRead(requestId, requestRef.current) || cancelled || !mountedRef.current) return;
        if (loaded.ok) setEntitlement(loaded.entitlement);
        if (!recentRead.ok) {
          setRecentPhase("failed");
          setNotice(RECENT_GENERATION_CHECK_FAILED);
          submissionRef.current = {
            busy: submissionRef.current.busy,
            key: submissionKeyAfterRestore(submissionRef.current.key),
          };
          return;
        }
        const merged = mergeRecentGenerationResponse({
          jobs: recentRead.jobs,
          selectedJobId: jobRef.current?.jobId ?? null,
          userSelected: userSelectedRef.current,
        });
        if (!shouldApplyGenerationRead(requestId, requestRef.current) || cancelled || !mountedRef.current) return;
        recentRef.current = merged.jobs;
        setRecent(merged.jobs);
        setRecentPhase("ready");
        const selected = merged.jobs.find((item) => item.jobId === merged.selectedJobId) ?? null;
        const snapshot = selected ? snapshotFromRecent(selected) : null;
        jobRef.current = snapshot;
        setJob(snapshot);
        submissionRef.current = {
          busy: submissionRef.current.busy,
          key: submissionKeyAfterRestore(submissionRef.current.key),
        };
        const entitlementNotice = loaded.ok ? null : loaded.message;
        setNotice((current) => {
          if (entitlementNotice) return entitlementNotice;
          if (current === RECENT_GENERATION_CHECK_FAILED) return null;
          return current;
        });
      } catch {
        if (shouldApplyGenerationRead(requestId, requestRef.current) && !cancelled && mountedRef.current) {
          setRecentPhase("failed");
          setNotice(RECENT_GENERATION_CHECK_FAILED);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fixture, reloadNonce]);

  useEffect(() => {
    if (!retiredJobId) return;
    const next = recentRef.current.filter((item) => item.jobId !== retiredJobId);
    recentRef.current = next;
    setRecent(next);
    if (jobRef.current?.jobId !== retiredJobId) return;
    userSelectedRef.current = false;
    const selected = mergeRecentGenerationResponse({
      jobs: next,
      selectedJobId: null,
      userSelected: false,
    });
    const snapshot = next.find((item) => item.jobId === selected.selectedJobId) ?? null;
    const nextJob = snapshot ? snapshotFromRecent(snapshot) : null;
    jobRef.current = nextJob;
    setJob(nextJob);
  }, [retiredJobId]);

  useEffect(() => {
    if (!job || job.status !== "ready" || !job.outputExpiresAt) return;
    const expiresAt = Date.parse(job.outputExpiresAt);
    if (!Number.isFinite(expiresAt)) return;
    const expire = () => {
      if (jobRef.current?.jobId !== job.jobId) return;
      const expired = { ...job, status: "expired", previewAvailable: false };
      jobRef.current = expired;
      setJob(expired);
      const next = recentRef.current.filter((item) => item.jobId !== job.jobId);
      recentRef.current = next;
      setRecent(next);
      setNotice("This preview expired.");
    };
    const delay = expiresAt - Date.now();
    if (delay <= 0) {
      expire();
      return;
    }
    const timer = setTimeout(expire, delay);
    return () => clearTimeout(timer);
  }, [job]);

  useEffect(() => {
    if (fixture || !pollingJobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let delay = 2_000;
    const tick = async () => {
      const current = jobRef.current;
      if (cancelled || !current || current.jobId !== pollingJobId || !customerJobCopy(current).poll) return;
      if (pollFlightRef.current) {
        timer = setTimeout(() => void tick(), delay);
        return;
      }
      pollFlightRef.current = true;
      let continuePolling = false;
      try {
        const token = await readGenerationAccessToken();
        if (token && !cancelled && mountedRef.current && jobRef.current?.jobId === pollingJobId) {
          const read = await readBetaGeneration({ token, jobId: pollingJobId });
          if (cancelled || !mountedRef.current || jobRef.current?.jobId !== pollingJobId) {
            continuePolling = false;
          } else if (read.ok) {
            const polled = readyCandidateExpired(read.job, Date.now())
              ? { ...read.job, status: "expired", previewAvailable: false }
              : read.job;
            setJob(polled);
            jobRef.current = polled;
            const nextRecent = rememberRecoverableJob(recentRef.current, polled, Date.now());
            recentRef.current = nextRecent;
            setRecent(nextRecent);
            if (
              shouldRefreshAllowance(polled.status)
              || polled.status === "ready"
              || polled.status === "needs_review"
            ) {
              const refreshed = await readBetaEntitlement({ token });
              if (!cancelled && jobRef.current?.jobId === pollingJobId && refreshed.ok) {
                setEntitlement(refreshed.entitlement);
              }
            }
            if (shouldRefreshAllowance(polled.status)) {
              submissionRef.current = { busy: false, key: null };
            }
            continuePolling = customerJobCopy(polled).poll && jobRef.current?.jobId === pollingJobId;
          } else {
            continuePolling = true;
          }
        }
      } catch {
        continuePolling = !cancelled && mountedRef.current && jobRef.current?.jobId === pollingJobId;
      } finally {
        pollFlightRef.current = false;
      }
      if (!continuePolling || cancelled) return;
      delay = nextPollDelayMs(delay);
      timer = setTimeout(() => void tick(), delay);
    };
    timer = setTimeout(() => void tick(), delay);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [fixture, pollingJobId]);

  function apply(action: FurnitureGeneratorAction) {
    const result = reduceFurnitureGenerator(stateRef.current, action);
    for (const url of result.revokeUrls) URL.revokeObjectURL(url);
    stateRef.current = result.state;
    setState(result.state);
  }

  function markPreparing(slot: FurnitureViewSlot, active: boolean) {
    const next = { ...preparingRef.current };
    if (active) next[slot] = true;
    else delete next[slot];
    preparingRef.current = next;
    setPreparing(next);
  }

  async function acceptFile(slot: FurnitureViewSlot, file: File) {
    const token = preparationGateRef.current.begin();
    photoAbortRef.current[slot]?.abort();
    const controller = new AbortController();
    photoAbortRef.current[slot] = controller;
    delete filesRef.current[slot];
    apply({ type: "remove-photo", slot });
    markPreparing(slot, true);
    setNotice(null);
    let bitmap: ImageBitmap | null = null;
    let previewUrl: string | null = null;
    try {
      const prepared = await prepareFurniturePhoto(file, { signal: controller.signal });
      if (!mountedRef.current || !preparationGateRef.current.isCurrent(token)) return;
      bitmap = await createImageBitmap(prepared);
      const pixels = validateFurniturePhotoPixels({
        widthPx: bitmap.width,
        heightPx: bitmap.height,
      });
      if (!pixels.ok) {
        if (mountedRef.current && preparationGateRef.current.isCurrent(token)) {
          apply({ type: "slot-error", slot, message: pixels.message });
        }
        return;
      }
      if (prepared.type !== "image/jpeg" || prepared.size <= 0 || prepared.size > FURNITURE_PHOTO_MAX_OUTPUT_BYTES) {
        if (mountedRef.current && preparationGateRef.current.isCurrent(token)) {
          apply({ type: "slot-error", slot, message: FURNITURE_PHOTO_MESSAGES.prepareFailed });
        }
        return;
      }
      previewUrl = URL.createObjectURL(prepared);
      if (!mountedRef.current || !preparationGateRef.current.isCurrent(token)) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
        return;
      }
      filesRef.current[slot] = prepared;
      apply({
        type: "set-photo",
        previewUrl,
        photo: {
          slot,
          fileName: file.name || prepared.name,
          mimeType: "image/jpeg",
          byteLength: prepared.size,
          widthPx: bitmap.width,
          heightPx: bitmap.height,
        },
      });
      previewUrl = null;
    } catch (error) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (!mountedRef.current || !preparationGateRef.current.isCurrent(token) || controller.signal.aborted) return;
      const message = error instanceof FurniturePhotoPreparationError
        ? error.message
        : FURNITURE_PHOTO_MESSAGES.prepareFailed;
      apply({ type: "slot-error", slot, message });
    } finally {
      bitmap?.close();
      if (preparationGateRef.current.isCurrent(token)) {
        if (photoAbortRef.current[slot] === controller) delete photoAbortRef.current[slot];
        markPreparing(slot, false);
      }
    }
  }

  function removePhoto(slot: FurnitureViewSlot) {
    preparationGateRef.current.begin();
    photoAbortRef.current[slot]?.abort();
    delete photoAbortRef.current[slot];
    delete filesRef.current[slot];
    markPreparing(slot, false);
    apply({ type: "remove-photo", slot });
  }

  function updateSettings(patch: Partial<FurnitureGeneratorSettings>) {
    if (BETA_PRESET_LOCKED) return;
    apply({
      type: "settings",
      settings: { ...stateRef.current.settings, ...patch },
    });
  }

  async function generate() {
    const front = stateRef.current.photos.front;
    const file = filesRef.current.front;
    if (preparingRef.current.front) {
      setNotice("Wait for the photo to finish preparing.");
      return;
    }
    if (
      !entitlement?.canGenerate
      || !front
      || front.mimeType !== "image/jpeg"
      || !file
      || file.type !== "image/jpeg"
      || file.size <= 0
      || file.size > FURNITURE_PHOTO_MAX_OUTPUT_BYTES
    ) {
      setNotice("Add a front photo before generating.");
      return;
    }
    const claimed = claimBetaSubmission(submissionRef.current, betaSubmissionKey);
    if (!claimed) return;
    submissionRef.current = claimed;
    setBusy(true);
    setNotice(null);
    try {
      const token = await readGenerationAccessToken();
      if (!token) {
        submissionRef.current = { busy: false, key: claimed.key };
        setNotice("Sign in to generate furniture.");
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const submitted = await submitBetaGeneration({
        token,
        idempotencyKey: claimed.key,
        jpegBytes: bytes,
      });
      if (!mountedRef.current) return;
      if (!submitted.ok) {
        submissionRef.current = {
          busy: false,
          key: submissionKeyAfterOutcome(claimed.key, submitted.uncertain ? "uncertain" : "refused"),
        };
        setNotice(submitted.message);
        if (submitted.uncertain) {
          setRecentPhase("loading");
          setReloadNonce((value) => value + 1);
        } else {
          const refreshed = await readBetaEntitlement({ token });
          if (mountedRef.current && refreshed.ok) setEntitlement(refreshed.entitlement);
        }
        return;
      }
      submissionRef.current = {
        busy: false,
        key: shouldRefreshAllowance(submitted.job.status)
          ? null
          : submissionKeyAfterOutcome(claimed.key, "started"),
      };
      requestRef.current += 1;
      userSelectedRef.current = true;
      const nextRecent = rememberRecoverableJob(recentRef.current, submitted.job, Date.now());
      recentRef.current = nextRecent;
      setRecent(nextRecent);
      setJob(submitted.job);
      jobRef.current = submitted.job;
      setNotice(submitted.created
        ? "The generation was accepted."
        : "This is the generation already started for that request.");
    } catch {
      submissionRef.current = { busy: false, key: claimed.key };
      if (mountedRef.current) {
        setNotice("The request did not finish. Try again. It will not start a second generation.");
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }

  async function previewReadyModel() {
    const current = jobRef.current;
    if (!current || current.status !== "ready" || current.previewAvailable === false) return;
    if (readyCandidateExpired(current, Date.now())) return;
    const token = await readGenerationAccessToken();
    if (!token) {
      setNotice("Sign in again to preview this model.");
      return;
    }
    const preview = await requestCandidatePreview({ jobId: current.jobId, token });
    if (!preview.ok) {
      setNotice(preview.message);
      return;
    }
    onOpenPreview({
      kind: "candidate",
      label: "Generated model",
      url: preview.previewUrl,
      jobId: current.jobId,
    });
  }

  const mode = furnitureInputMode(state.photos);
  const frontPhoto = state.photos.front;
  const frontReady = Boolean(
    frontPhoto
    && frontPhoto.mimeType === "image/jpeg"
    && frontPhoto.byteLength > 0
    && frontPhoto.byteLength <= FURNITURE_PHOTO_MAX_OUTPUT_BYTES
    && !preparing.front
  );
  const visibleRecent = recent.filter((item) => !readyCandidateExpired(item, Date.now()));
  const displayedJob = job && readyCandidateExpired(job, Date.now())
    ? { ...job, status: "expired", previewAvailable: false }
    : job;
  const canGenerate = canOfferBetaGeneration({
    entitlement,
    recentReady: recentPhase === "ready",
    blocking: recentGenerationBlocksNew(visibleRecent),
    busy,
    frontReady,
  });
  const previewReady = displayedJob?.status === "ready" && displayedJob.previewAvailable !== false;

  function chooseRecent(jobId: string) {
    const selected = recentRef.current.find((item) => item.jobId === jobId);
    if (!selected || readyCandidateExpired(selected, Date.now())) return;
    userSelectedRef.current = true;
    const snapshot = snapshotFromRecent(selected);
    jobRef.current = snapshot;
    setJob(snapshot);
  }
  const caps = generatorCapabilities(state.settings, capabilityMode(state.photos));
  const ultra = state.settings.geometryResolution === "standard"
    ? "Off. Standard geometry is selected above. 2K and 4K Ultra add surface detail. 4K needs one photo."
    : state.settings.geometryResolution === "2k"
      ? "On. 2K Ultra is selected above. That pass runs at 2048³."
      : "On. 4K Ultra is selected above. That pass runs at 4096³ and needs one photo.";

  return (
    <div
      className="mt-3 flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain pr-1"
      data-furniture-generator="ready"
      data-front-preparing={preparing.front ? "true" : "false"}
      data-input-mode={mode}
      data-generation-available={entitlement?.canGenerate ? "true" : "false"}
    >
      <h2 className="type-dialog-heading text-ink">3D Furniture Generator</h2>
      <p className="type-supporting mt-1 text-ink-secondary">
        Beta preset: one front photo, standard geometry, and 2K textures. Other settings stay fixed.
      </p>
      <p className="type-supporting mt-1 text-ink-secondary" data-eligibility={entitlement?.state ?? "unknown"}>
        {entitlement ? allowanceBalanceLine(entitlement) ?? entitlement.reason : "AI generation availability is checked when this panel opens."}
      </p>
      {entitlement?.reason && entitlement.state !== "unapproved" ? (
        <p className="type-supporting mt-1 text-amber-800">{entitlement.reason}</p>
      ) : null}

      <div className="mt-3 space-y-2">
        {FURNITURE_VIEW_SLOT_ORDER.map((slot) => (
          <PhotoSlot
            key={slot}
            slot={slot}
            fileName={state.photos[slot]?.fileName ?? null}
            previewUrl={state.previewUrls[slot] ?? null}
            error={state.slotErrors[slot] ?? null}
            preparing={preparing[slot] === true}
            onFile={(file) => {
              void acceptFile(slot, file);
            }}
            onRemove={() => removePhoto(slot)}
          />
        ))}
      </div>

      <p className="type-supporting mt-2 text-ink-secondary" data-generation-mode={mode}>
        {mode === "incomplete"
          ? "Add a front photo. Left, right, and back photos are optional."
          : mode === "single"
            ? "Single-image generation. The front photo is the only view."
            : "Multi-image generation. The front photo is sent first."}
      </p>

      <section className="mt-3 space-y-2" aria-label="Core generation settings">
        <div>
          <div className="type-supporting text-ink-secondary">Model</div>
          <div className="type-supporting mt-1 text-ink" data-generator-model={MESHY_V1_AI_MODEL}>
            Meshy 7.1
          </div>
        </div>
        <fieldset>
          <legend className="type-supporting text-ink-secondary">Geometry</legend>
          <div className="mt-1 grid grid-cols-3 gap-1" data-ultra={state.settings.geometryResolution}>
            {GEOMETRY_OPTIONS.map((option) => {
              const availability = caps.geometry[option.value];
              const selected = state.settings.geometryResolution === option.value;
              return (
                <label
                  key={option.value}
                  title={availability.reason ?? undefined}
                  className={`type-supporting rounded-md border px-1 py-1 text-center ${FOCUS} ${
                    selected
                      ? "border-ink-secondary bg-canvas-warm text-ink"
                      : "border-line text-ink-secondary"
                  } ${availability.enabled ? "cursor-pointer" : "cursor-not-allowed opacity-40"}`}
                >
                  <input
                    type="radio"
                    name="furniture-geometry"
                    className="sr-only"
                    value={option.value}
                    checked={selected}
                    disabled={!availability.enabled || BETA_PRESET_LOCKED}
                    onChange={() => updateSettings({ geometryResolution: option.value })}
                  />
                  {option.label}
                </label>
              );
            })}
          </div>
          <p className="type-supporting mt-1 text-ink-secondary">
            2K and 4K are Ultra passes. 4K needs a single photo.
          </p>
        </fieldset>
        <label className="type-supporting flex items-center justify-between gap-2 text-ink">
          <span>Generate textures</span>
          <input
            type="checkbox"
            checked={state.settings.shouldTexture}
            aria-label="Generate textures"
            disabled={BETA_PRESET_LOCKED}
            onChange={(event) => updateSettings({ shouldTexture: event.target.checked })}
          />
        </label>
        <label className="type-supporting block text-ink-secondary">
          Texture resolution
          <select
            aria-label="Texture resolution"
            className={`${FIELD} mt-1`}
            value={state.settings.textureResolution}
            disabled={!state.settings.shouldTexture || BETA_PRESET_LOCKED}
            onChange={(event) => updateSettings({
              textureResolution: event.target.value as MeshyTextureResolution,
            })}
          >
            {TEXTURE_RESOLUTION_OPTIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={!caps.textureResolution[option.value].enabled}
                title={caps.textureResolution[option.value].reason ?? undefined}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <button
        type="button"
        aria-expanded={advancedOpen}
        aria-controls="furniture-generator-advanced"
        onClick={() => setAdvancedOpen((open) => !open)}
        className={`${vibodeButtonClassName({ variant: "outline", size: "compact", className: "mt-3 w-full" })} type-button-compact text-left`}
      >
        {advancedOpen ? "Hide advanced settings" : "Advanced settings"}
      </button>
      {advancedOpen ? (
        <div id="furniture-generator-advanced" className="mt-2 space-y-2 rounded-md border border-line bg-canvas-warm p-2">
          <div>
            <div className="type-supporting text-ink">Ultra geometry</div>
            <p className="type-supporting mt-1 text-ink-secondary">{ultra}</p>
          </div>
          <label className="type-supporting block text-ink-secondary">
            Texture model
            <select
              aria-label="Texture model"
              className={`${FIELD} mt-1`}
              value={state.settings.textureModel}
              disabled={!state.settings.shouldTexture || BETA_PRESET_LOCKED}
              onChange={(event) => updateSettings({
                textureModel: event.target.value as MeshyTextureModelChoice,
              })}
            >
              {TEXTURE_MODEL_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={!caps.textureModel[option.value].enabled}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label
            className="type-supporting flex items-center justify-between gap-2 text-ink"
            title={caps.enablePbr.reason ?? undefined}
          >
            <span>PBR maps</span>
            <input
              type="checkbox"
              aria-label="PBR maps"
              checked={state.settings.enablePbr}
              disabled={!caps.enablePbr.enabled || BETA_PRESET_LOCKED}
              onChange={(event) => updateSettings({ enablePbr: event.target.checked })}
            />
          </label>
          <label className="type-supporting block text-ink-secondary" title={caps.texturePrompt.reason ?? undefined}>
            Texture guidance
            <textarea
              aria-label="Texture guidance"
              className={`${FIELD} mt-1 resize-y`}
              rows={3}
              maxLength={MESHY_TEXTURE_PROMPT_MAX}
              value={state.settings.texturePrompt}
              disabled={!caps.texturePrompt.enabled || BETA_PRESET_LOCKED}
              placeholder={caps.texturePrompt.reason ?? "Optional notes for color and material"}
              onChange={(event) => updateSettings({ texturePrompt: event.target.value })}
            />
          </label>
          <label className="type-supporting flex items-start justify-between gap-2 text-ink">
            <span>Enhance reference photos</span>
            <input
              type="checkbox"
              aria-label="Enhance reference photos"
              checked={state.settings.imageEnhancement}
              disabled={BETA_PRESET_LOCKED}
              onChange={(event) => updateSettings({ imageEnhancement: event.target.checked })}
            />
          </label>
          <p className="type-supporting text-ink-secondary">
            Off keeps the original photo look. Meshy 7.1 supports this for furniture photos.
          </p>
          <label className="type-supporting flex items-center justify-between gap-2 text-ink">
            <span>Remesh</span>
            <input
              type="checkbox"
              aria-label="Remesh"
              checked={state.settings.shouldRemesh}
              disabled={BETA_PRESET_LOCKED}
              onChange={(event) => updateSettings({ shouldRemesh: event.target.checked })}
            />
          </label>
          <p className="type-supporting text-ink-secondary">
            Off keeps the highest-detail mesh. On simplifies it to a target face count.
          </p>
          <label className="type-supporting block text-ink-secondary">
            Remesh topology
            <select
              aria-label="Remesh topology"
              className={`${FIELD} mt-1`}
              value={state.settings.topology}
              disabled={!state.settings.shouldRemesh || BETA_PRESET_LOCKED}
              onChange={(event) => updateSettings({
                topology: event.target.value as FurnitureGeneratorSettings["topology"],
              })}
            >
              <option value="triangle">Triangles</option>
              <option value="quad" disabled={!caps.topologyQuad.enabled}>
                Quads
              </option>
            </select>
          </label>
          <label className="type-supporting block text-ink-secondary" title={caps.targetPolycount.reason ?? undefined}>
            Remesh face target
            <input
              aria-label="Remesh face target"
              className={`${FIELD} mt-1`}
              type="number"
              inputMode="numeric"
              min={MESHY_REMESH_POLYCOUNT_MIN}
              max={MESHY_REMESH_POLYCOUNT_MAX}
              step={1}
              disabled={!caps.targetPolycount.enabled || BETA_PRESET_LOCKED}
              value={Number.isFinite(state.settings.targetPolycount) ? state.settings.targetPolycount : ""}
              onChange={(event) => updateSettings({
                targetPolycount: event.target.value === "" ? Number.NaN : Number(event.target.value),
              })}
            />
          </label>
        </div>
      ) : null}

      {state.notices.length > 0 ? (
        <ul role="status" className="type-supporting mt-2 space-y-1 text-amber-800">
          {state.notices.map((notice) => <li key={notice}>{notice}</li>)}
        </ul>
      ) : null}

      <CandidatePreviewEntry onOpenPreview={onOpenPreview} />

      {visibleRecent.length > 1 ? (
        <section className="mt-3" aria-label="Recent generations" data-recent-count={visibleRecent.length}>
          <h3 className="type-supporting text-ink-secondary">Recent generations</h3>
          <ul className="mt-1 space-y-1">
            {visibleRecent.map((item) => (
              <li key={item.jobId}>
                <button
                  type="button"
                  aria-pressed={displayedJob?.jobId === item.jobId}
                  data-recent-job={item.jobId}
                  onClick={() => chooseRecent(item.jobId)}
                  className={`${vibodeButtonClassName({
                    variant: "outline",
                    size: "compact",
                    selected: displayedJob?.jobId === item.jobId,
                    className: "w-full",
                  })} type-button-compact text-left`}
                >
                  {recentGenerationLabel(item)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {displayedJob ? (
        <div className="mt-3" data-generation-phase={displayedJob.status} role="status">
          <div className="type-supporting text-ink">{customerJobCopy(displayedJob).title}</div>
          <p className="type-supporting mt-1 text-ink-secondary">{customerJobCopy(displayedJob).detail}</p>
        </div>
      ) : null}
      {canGenerate ? (
        <button
          type="button"
          onClick={() => void generate()}
          data-generate="ready"
          className={`${vibodeButtonClassName({ variant: "primary", size: "standard", className: "mt-3 w-full" })} type-button`}
        >
          Generate
        </button>
      ) : (
        <button
          type="button"
          disabled
          data-generate="unavailable"
          aria-describedby="furniture-generator-unavailable"
          className={`${vibodeButtonClassName({ variant: "primary", size: "standard", className: "mt-3 w-full" })} type-button`}
        >
          Generate
        </button>
      )}
      {previewReady ? (
        <button
          type="button"
          onClick={() => void previewReadyModel()}
          data-preview-ready="true"
          className={`${vibodeButtonClassName({ variant: "outline", size: "compact", className: "mt-2" })} type-button-compact`}
        >
          Preview model
        </button>
      ) : null}
      <p id="furniture-generator-unavailable" className="type-supporting mt-1 text-ink-secondary">
        {notice ?? "Generate stays off until this account is approved and a front photo is ready."}
      </p>
      {recentPhase === "failed" && !fixture ? (
        <button
          type="button"
          onClick={() => setReloadNonce((value) => value + 1)}
          data-recent-retry="true"
          className={`${vibodeButtonClassName({ variant: "outline", size: "compact", className: "mt-2" })} type-button-compact`}
        >
          Check again
        </button>
      ) : null}

      {showFixturePreview ? (
        <div className="mt-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => onOpenPreview({ kind: "fixture", label: "Local test fixture" })}
            className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
          >
            Preview test fixture
          </button>
          <p className="type-supporting mt-1 text-ink-secondary">
            Opens a bundled chair for viewer testing. Meshy did not generate it.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function PhotoSlot({
  slot,
  fileName,
  previewUrl,
  error,
  preparing,
  onFile,
  onRemove,
}: {
  slot: FurnitureViewSlot;
  fileName: string | null;
  previewUrl: string | null;
  error: string | null;
  preparing: boolean;
  onFile: (file: File) => void;
  onRemove: () => void;
}) {
  const label = FURNITURE_VIEW_LABELS[slot];
  const required = slot === "front";
  return (
    <div
      className="min-w-0 rounded-lg border border-line bg-canvas-warm p-2"
      data-photo-drop="true"
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        event.preventDefault();
        const files = Array.from(event.dataTransfer.files ?? []);
        const still = files.find((candidate) => isSupportedStillImageFile(candidate));
        const file = still ?? files[0];
        if (file) onFile(file);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="type-supporting text-ink">
          {label}{" "}
          <span className="text-ink-secondary">{required ? "Required" : "Optional"}</span>
        </div>
        {fileName ? (
          <button
            type="button"
            onClick={onRemove}
            className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
          >
            Remove {label.toLowerCase()} view
          </button>
        ) : null}
      </div>
      <div className="mt-2 flex min-w-0 gap-2">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-canvas-warm">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local object URL thumbnail, revoked with the photo
            <img src={previewUrl} alt="" className="h-full w-full object-contain" />
          ) : (
            <span className="type-supporting text-ink-secondary">None</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <input
            type="file"
            accept={SUPPORTED_STILL_IMAGE_ACCEPT_ATTR}
            aria-busy={preparing}
            data-photo-status={preparing ? "preparing" : fileName ? "ready" : "empty"}
            aria-label={required ? `${label} view, required` : `${label} view, optional`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onFile(file);
            }}
            className={`type-supporting block w-full min-w-0 max-w-full text-ink-secondary file:mr-2 file:rounded-[8px] file:border file:border-ink-secondary file:bg-canvas file:px-2 file:py-1 file:text-ink-secondary ${FOCUS}`}
          />
          {fileName ? (
            <div className="type-supporting mt-1 truncate text-ink-secondary">{fileName}</div>
          ) : null}
          {preparing ? (
            <div className="type-supporting mt-1 text-ink-secondary" role="status">
              {FURNITURE_PHOTO_MESSAGES.preparing}
            </div>
          ) : null}
          {error ? <div className="type-supporting mt-1 text-amber-800">{error}</div> : null}
          {required ? (
            <div className="type-supporting mt-1 text-ink-secondary">
              JPG, PNG, WebP, and iPhone HEIC photos are prepared automatically. Live Photos use the still image only.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

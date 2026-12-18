import { Check, ChevronDown, Crosshair, MoveHorizontal, SlidersHorizontal, X } from 'lucide-react';
import { NumberField } from '../ui/NumberField';
import {
  BACKGROUND_DISTANCE_MAX_M,
  BACKGROUND_DISTANCE_MIN_M,
  BACKGROUND_DISTANCE_MIN_RATIO,
  backgroundRangeLabel,
  formatBackgroundDistance,
  normalizeBackgroundDistanceRange,
  type BackgroundDistanceRange,
} from '../../lib/compareDistanceRange';
import { focusDistanceForFraming, getFormat } from '../../lib/engine';
import { SUBJECT_DISTANCE_PRESETS } from '../../lib/subjectDistance';
import { CameraToSubjectGlyph, SubjectPresetGlyph } from '../optics/OpticsGlyphs';
import { Dropdown } from '../ui/Dropdown';
import { Tooltip } from '../ui/Tooltip';

interface Props {
  children: React.ReactNode;
  width: number;
  onChange: (w: number) => void;
  focusM: number | null;
  onFocusChange: (m: number | null) => void;
  backgroundRange: BackgroundDistanceRange;
  onBackgroundRangeChange: (range: BackgroundDistanceRange) => void;
  onBackgroundRangeReset: () => void;
}

// Focus-distance slider is log-mapped so close distances get fine control.
const FOCUS_MIN = 0.3;
const FOCUS_MAX = 200;
const L_MIN = Math.log10(FOCUS_MIN);
const L_MAX = Math.log10(FOCUS_MAX);
const sliderToDist = (t: number) => 10 ** (L_MIN + (t / 1000) * (L_MAX - L_MIN));
const distToSlider = (d: number) => Math.round(((Math.log10(d) - L_MIN) / (L_MAX - L_MIN)) * 1000);
const fmtDist = (d: number) => (d < 10 ? `${d.toFixed(1)} m` : `${Math.round(d)} m`);
const BG_L_MIN = Math.log10(BACKGROUND_DISTANCE_MIN_M);
const BG_L_MAX = Math.log10(BACKGROUND_DISTANCE_MAX_M);
const sliderToBackgroundDist = (t: number) => 10 ** (BG_L_MIN + (t / 1000) * (BG_L_MAX - BG_L_MIN));
const backgroundDistToSlider = (d: number) => Math.round(((Math.log10(d) - BG_L_MIN) / (BG_L_MAX - BG_L_MIN)) * 1000);

export function SubjectControl({
  children,
  width,
  onChange,
  focusM,
  onFocusChange,
  backgroundRange,
  onBackgroundRangeChange,
  onBackgroundRangeReset,
}: Props) {
  const selectedPreset = SUBJECT_DISTANCE_PRESETS.find((preset) => preset.widthM === width);
  const isPreset = selectedPreset != null;
  const manual = focusM != null;
  // where the handle sits in framing mode: the distance a 50mm FF lens would frame this subject at
  const autoRef = focusDistanceForFraming(50, getFormat('ff'), width);
  const sliderDist = manual ? focusM : autoRef;
  const setFramingWidth = (nextWidth: number) => {
    onFocusChange(null);
    onChange(nextWidth);
  };
  const enableFixedDistance = () => onFocusChange(sliderDist);

  return (
    <div className="compare-tools relative flex flex-wrap items-center gap-2">
      <Dropdown
        align="left"
        className="w-72"
        closeOnClick={false}
        trigger={
          <Tooltip tip="compareFraming" side="bottom" align="start">
            <div className="inline-flex h-9 items-center gap-2 border border-[var(--control-edge)] px-2.5 text-xs transition-colors hover:border-line-strong">
              <SubjectPresetGlyph presetId={selectedPreset?.id} size={14} />
              <span className="label">Frame</span>
              <span className="font-bold">{selectedPreset?.label ?? `${fmtDist(width)} wide`}</span>
              <ChevronDown size={13} strokeWidth={1.6} className="text-muted" />
            </div>
          </Tooltip>
        }
      >
        {({ close }) => (
          <div className="py-1">
            <div className="label px-3 py-1.5">Subject fill</div>
            {SUBJECT_DISTANCE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setFramingWidth(preset.widthM);
                  close();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-faint"
              >
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  {!manual && width === preset.widthM && <Check size={12} strokeWidth={2.4} />}
                </span>
                <SubjectPresetGlyph presetId={preset.id} size={14} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate">{preset.label}</span>
                <span className="text-muted tabular-nums">{fmtDist(preset.widthM)} wide</span>
              </button>
            ))}
            <div className="mt-1 border-t border-line p-3">
              <label className="flex items-center gap-2 text-xs">
                <span className="label shrink-0">Custom</span>
                <NumberField
                  value={width}
                  onCommit={setFramingWidth}
                  min={0.1}
                  step={0.1}
                  aria-label="Subject width in metres"
                  className={[
                    'min-w-0 flex-1 border bg-transparent px-2 py-1 text-right outline-none tabular-nums focus:border-line-strong',
                    !manual && !isPreset ? 'border-fg' : 'border-line',
                  ].join(' ')}
                />
                <span className="text-muted">m wide</span>
              </label>
            </div>
          </div>
        )}
      </Dropdown>

      <Dropdown
        align="left"
        className="w-72"
        trigger={
          <Tooltip tip="comparePositionMode" side="bottom" align="start">
            <div className="inline-flex h-9 items-center gap-2 border border-[var(--control-edge)] px-2.5 text-xs transition-colors hover:border-line-strong">
              <Crosshair size={14} strokeWidth={1.6} />
              <span className="label">Mode</span>
              <span className="font-bold">{manual ? 'Fixed position' : 'Match framing'}</span>
              <ChevronDown size={13} strokeWidth={1.6} className="text-muted" />
            </div>
          </Tooltip>
        }
      >
        {({ close }) => (
          <div className="py-1">
            <button
              type="button"
              onClick={() => {
                onFocusChange(null);
                close();
              }}
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-faint"
            >
              <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                {!manual && <Check size={12} strokeWidth={2.4} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Match framing</span>
                <span className="label block normal-case tracking-normal">Each system stands where it needs to.</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                enableFixedDistance();
                close();
              }}
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-faint"
            >
              <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                {manual && <Check size={12} strokeWidth={2.4} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Fixed position</span>
                <span className="label block normal-case tracking-normal">One camera-to-subject distance.</span>
              </span>
            </button>
          </div>
        )}
      </Dropdown>

      {manual ? (
        <Tooltip tip="compareFixedDistance" side="bottom" align="start" className="w-full">
          <div className="flex h-9 min-w-[min(100%,22rem)] flex-1 items-center gap-2 border border-line px-2.5">
            <MoveHorizontal size={14} strokeWidth={1.6} className="shrink-0 text-muted" />
            <input
              type="range"
              min={0}
              max={1000}
              value={distToSlider(sliderDist)}
              onChange={(e) => onFocusChange(sliderToDist(Number(e.target.value)))}
              aria-label="Fixed camera-to-subject distance"
              aria-valuetext={fmtDist(sliderDist)}
              className="h-1 min-w-0 flex-1 cursor-pointer appearance-none bg-line"
              style={{ accentColor: 'var(--fg)' }}
            />
            <span className="w-16 shrink-0 text-right text-xs font-bold tabular-nums">{fmtDist(focusM)}</span>
            <button
              type="button"
              onClick={() => onFocusChange(null)}
              aria-label="Reset to match framing"
              title="Reset to match framing"
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-line text-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              <X size={13} strokeWidth={1.5} />
            </button>
          </div>
        </Tooltip>
      ) : (
        <div className="hidden h-9 min-w-36 md:flex flex-1 items-center gap-3 border border-line px-2.5 text-xs">
          <Tooltip tip="compareStandSummary" side="bottom" align="start">
            <span className="min-w-0 truncate text-muted">
              <CameraToSubjectGlyph presetId={selectedPreset?.id} distanceLabel="per system" />
            </span>
          </Tooltip>
        </div>
      )}
      <BackgroundRangeControl
        range={backgroundRange}
        onChange={onBackgroundRangeChange}
        onReset={onBackgroundRangeReset}
      />
      {children}
    </div>
  );
}

function BackgroundRangeControl({
  range,
  onChange,
  onReset,
}: {
  range: BackgroundDistanceRange;
  onChange: (range: BackgroundDistanceRange) => void;
  onReset: () => void;
}) {
  const normalized = normalizeBackgroundDistanceRange(range);
  const setMin = (nextMinM: number) =>
    onChange(
      normalizeBackgroundDistanceRange({
        minM: Math.min(nextMinM, normalized.maxM / BACKGROUND_DISTANCE_MIN_RATIO),
        maxM: normalized.maxM,
      }),
    );
  const setMax = (nextMaxM: number) =>
    onChange(
      normalizeBackgroundDistanceRange({
        minM: normalized.minM,
        maxM: Math.max(nextMaxM, normalized.minM * BACKGROUND_DISTANCE_MIN_RATIO),
      }),
    );

  return (
    <Dropdown
      align="right"
      className="w-80"
      closeOnClick={false}
      trigger={
        <Tooltip tip="compareBgAxisSummary" side="bottom" align="end">
          <div className="inline-flex h-9 items-center gap-2 border border-[var(--control-edge)] px-2.5 text-xs transition-colors hover:border-line-strong">
            <SlidersHorizontal size={14} strokeWidth={1.6} />
            <span className="label">BG</span>
            <span className="font-bold">{backgroundRangeLabel(normalized)}</span>
            <ChevronDown size={13} strokeWidth={1.6} className="text-muted" />
          </div>
        </Tooltip>
      }
    >
      <div className="space-y-3 p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide">Background range</div>
            <div className="label mt-1">X-axis behind subject</div>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="border border-line px-2 py-1 text-[10px] font-bold uppercase tracking-wide hover:border-line-strong"
          >
            Auto
          </button>
        </div>
        <BackgroundRangeRow
          label="Near"
          valueM={normalized.minM}
          onChange={setMin}
          ariaLabel="Minimum background distance behind subject"
        />
        <BackgroundRangeRow
          label="Far"
          valueM={normalized.maxM}
          onChange={setMax}
          ariaLabel="Maximum background distance behind subject"
        />
      </div>
    </Dropdown>
  );
}

function BackgroundRangeRow({
  label,
  valueM,
  onChange,
  ariaLabel,
}: {
  label: string;
  valueM: number;
  onChange: (valueM: number) => void;
  ariaLabel: string;
}) {
  return (
    <label className="grid grid-cols-[3.5rem_minmax(0,1fr)_4rem] items-center gap-2 text-xs">
      <span className="label">{label}</span>
      <input
        type="range"
        min={0}
        max={1000}
        value={backgroundDistToSlider(valueM)}
        onChange={(event) => onChange(sliderToBackgroundDist(Number(event.target.value)))}
        aria-label={ariaLabel}
        aria-valuetext={formatBackgroundDistance(valueM)}
        className="h-1 min-w-0 cursor-pointer appearance-none bg-line"
        style={{ accentColor: 'var(--fg)' }}
      />
      <span className="text-right font-bold tabular-nums">{formatBackgroundDistance(valueM)}</span>
    </label>
  );
}

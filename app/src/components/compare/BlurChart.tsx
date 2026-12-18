import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { scaleLinear, scaleLog } from '@visx/scale';
import { LinePath, Line } from '@visx/shape';
import { Group } from '@visx/group';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { ParentSize } from '@visx/responsive';
import { Check, ChevronDown, Layers, MousePointer2, Ruler } from 'lucide-react';
import {
  BACKGROUND_DISTANCE_TICKS,
  DEFAULT_BACKGROUND_DISTANCE_RANGE,
  formatBackgroundDistance,
  normalizeBackgroundDistanceRange,
  type BackgroundDistanceRange,
} from '../../lib/compareDistanceRange';
import { compareLineColor, compareLineStyle } from '../../lib/compareStyles';
import { blurFraction, fieldOfView, focusDistanceForFraming } from '../../lib/engine';
import { subjectPresetForWidth, type SubjectDistancePresetId } from '../../lib/subjectDistance';
import { systemLabel, systemOpticsLabel, systemSourceLabel, type CompareSystem } from '../../store/CompareProvider';
import type { TooltipKey } from '../../lib/tooltips';
import {
  BackgroundDistanceGlyph,
  CameraToSubjectGlyph,
  COMPARE_DEPTH_BANDS,
  DepthBandGlyph,
  LensOriginGlyph,
  depthBandForDistance,
} from '../optics/OpticsGlyphs';
import { Dropdown } from '../ui/Dropdown';
import { Tooltip } from '../ui/Tooltip';

const MARGIN = { top: 14, right: 18, bottom: 34, left: 46 };
type ReadoutMode = 'fixed' | 'tracked';
const DEPTH_GLYPH_MIN_WIDTH = 24;
const CURSOR_BADGE_WIDTH = 112;

interface Pt {
  behindM: number;
  blurPct: number;
}
interface Series {
  id: string;
  label: string;
  sourceLabel: string;
  optionLabel: string;
  stroke: string;
  dash: string;
  focusM: number;
  fovH: number;
  points: Pt[];
}

function blurAt(points: Pt[], behindM: number): number | null {
  if (points.length === 0 || behindM < points[0].behindM || behindM > points[points.length - 1].behindM)
    return null;
  for (let i = 1; i < points.length; i++) {
    if (behindM <= points[i].behindM) {
      const a = points[i - 1];
      const b = points[i];
      const t = (behindM - a.behindM) / (b.behindM - a.behindM || 1);
      return a.blurPct + t * (b.blurPct - a.blurPct);
    }
  }
  return points[points.length - 1].blurPct;
}

function Inner({
  width,
  height,
  series,
  showContext,
  showDepthBands,
  readoutMode,
  trackedSeriesIds,
  subjectPresetId,
  backgroundRange,
}: {
  width: number;
  height: number;
  series: Series[];
  showContext: boolean;
  showDepthBands: boolean;
  readoutMode: ReadoutMode;
  trackedSeriesIds: string[];
  subjectPresetId: SubjectDistancePresetId | null;
  backgroundRange: BackgroundDistanceRange;
}) {
  const [position, setPosition] = useState<number | null>(null);
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = Math.max(0, height - MARGIN.top - MARGIN.bottom);
  const trackedSeriesSet = useMemo(() => new Set(trackedSeriesIds), [trackedSeriesIds]);
  const visibleTrackedSeries = useMemo(
    () => series.filter((item) => trackedSeriesSet.has(item.id)),
    [series, trackedSeriesSet],
  );

  const yMax = useMemo(() => {
    const m = Math.max(0.5, ...series.flatMap((s) => s.points.map((p) => p.blurPct)));
    return Math.ceil(m * 1.1);
  }, [series]);

  const xScale = useMemo(
    () => scaleLog<number>({ domain: [backgroundRange.minM, backgroundRange.maxM], range: [0, innerW], base: 10 }),
    [backgroundRange.maxM, backgroundRange.minM, innerW],
  );
  const yScale = useMemo(
    () => scaleLinear<number>({ domain: [0, yMax], range: [innerH, 0] }),
    [innerH, yMax],
  );

  // Store a fraction of the logarithmic axis so resizes and range changes
  // keep the cursor inside the plot, including the two exact endpoints.
  const distanceAt = (fraction: number) =>
    fraction === 0 ? backgroundRange.minM : fraction === 1 ? backgroundRange.maxM : xScale.invert(fraction * innerW);
  const cursor = position == null ? null : distanceAt(position);
  const onMove = (event: React.PointerEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width) setPosition(clamp((event.clientX - bounds.left) / bounds.width, 0, 1));
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.01;
    const current = position ?? 0.5;
    switch (event.key) {
      case 'Home': setPosition(0); break;
      case 'End': setPosition(1); break;
      case 'ArrowLeft':
      case 'ArrowDown': setPosition(Math.max(0, current - step)); break;
      case 'ArrowRight':
      case 'ArrowUp': setPosition(Math.min(1, current + step)); break;
      case 'Escape': setPosition(null); break;
      default: return;
    }
    event.preventDefault();
  };

  const tickFmt = formatBackgroundDistance;
  const xTicks = useMemo(
    () =>
      Array.from(
        new Set([
          backgroundRange.minM,
          ...BACKGROUND_DISTANCE_TICKS.filter((tick) => tick > backgroundRange.minM && tick < backgroundRange.maxM),
          backgroundRange.maxM,
        ]),
      ).reduce<number[]>((ticks, tick) => {
        const last = ticks.at(-1);
        if (last == null || tick === backgroundRange.maxM ||
          (xScale(tick) - xScale(last) >= 40 && innerW - xScale(tick) >= 40)) ticks.push(tick);
        return ticks;
      }, []),
    [backgroundRange.maxM, backgroundRange.minM, innerW, xScale],
  );
  const trackedReadouts =
    cursor == null
      ? []
      : layoutTrackedReadouts(
          visibleTrackedSeries
            .map((item) => {
              const blurPct = blurAt(item.points, cursor);
              if (blurPct == null) return null;
              return {
                series: item,
                blurPct,
                behindM: cursor,
                point: {
                  x: MARGIN.left + xScale(cursor),
                  y: MARGIN.top + yScale(blurPct),
                },
              };
            })
            .filter((item): item is TrackedReadoutInput => item != null),
          { width, height },
          showContext,
        );
  const cursorPlotX = cursor == null ? null : xScale(cursor);
  const summaryReadoutTop = showDepthBands ? MARGIN.top + 32 : 8;
  const cursorDepthBand = cursor == null ? null : depthBandForDistance(cursor);
  const summaryDistanceBadge =
    cursor == null || cursorPlotX == null || cursorDepthBand == null || readoutMode !== 'fixed'
      ? null
      : (() => {
          let best: { blurPct: number; left: number; top: number } | null = null;
          for (const item of series) {
            const blurPct = blurAt(item.points, cursor);
            if (blurPct == null || (best != null && blurPct <= best.blurPct)) continue;
            const point = {
              x: MARGIN.left + cursorPlotX,
              y: MARGIN.top + yScale(blurPct),
            };
            best = { blurPct, ...positionCursorBadge(point, { width, height }) };
          }
          return best;
        })();

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        className="block touch-pan-y"
        role="slider"
        tabIndex={0}
        aria-label="Background distance behind subject in metres"
        aria-valuemin={backgroundRange.minM}
        aria-valuemax={backgroundRange.maxM}
        aria-valuenow={cursor ?? distanceAt(0.5)}
        aria-valuetext={[formatSignedMeters(cursor ?? distanceAt(0.5)),
          ...(readoutMode === 'fixed' ? series : visibleTrackedSeries).map((item) =>
            `${item.optionLabel} ${blurAt(item.points, cursor ?? distanceAt(0.5))?.toFixed(1)}% blur`),
        ].join(', ')}
        onFocus={() => setPosition((value) => value ?? 0.5)}
        onBlur={() => setPosition(null)}
        onKeyDown={onKeyDown}
      >
        <Group left={MARGIN.left} top={MARGIN.top}>
          {showDepthBands &&
            COMPARE_DEPTH_BANDS.map((band) => {
              if (band.toM <= backgroundRange.minM || band.fromM >= backgroundRange.maxM) return null;
              const x0 = xScale(Math.max(band.fromM, backgroundRange.minM));
              const x1 = xScale(Math.min(band.toM, backgroundRange.maxM));
              const bandWidth = Math.max(0, x1 - x0);
              return (
                <g key={band.id} pointerEvents="none">
                  <rect x={x0} y={0} width={bandWidth} height={innerH} fill="var(--fg)" opacity={band.opacity} />
                  {bandWidth >= DEPTH_GLYPH_MIN_WIDTH && (
                    <foreignObject x={x0 + 6} y={6} width={18} height={18}>
                      <div className="flex h-[18px] w-[18px] items-center justify-center text-muted">
                        <DepthBandGlyph bandId={band.id} size={14} />
                      </div>
                    </foreignObject>
                  )}
                </g>
              );
            })}

          <AxisLeft
            scale={yScale}
            numTicks={4}
            stroke="var(--line)"
            tickStroke="var(--line)"
            tickFormat={(v) => `${v}%`}
            tickLabelProps={() => ({ fill: 'var(--muted)', fontSize: 11, dx: -4, dy: 3, textAnchor: 'end' })}
          />
          <AxisBottom
            top={innerH}
            scale={xScale}
            tickValues={xTicks}
            stroke="var(--line)"
            tickStroke="var(--line)"
            tickFormat={(v) => tickFmt(v as number)}
            tickLabelProps={() => ({ fill: 'var(--muted)', fontSize: 11, dy: 2, textAnchor: 'middle' })}
          />
          <foreignObject x={-38} y={innerH + 7} width={18} height={18} pointerEvents="none">
            <div className="flex h-[18px] w-[18px] items-center justify-center text-muted">
              <LensOriginGlyph size={14} />
            </div>
          </foreignObject>

          {series.map((s) => (
            <LinePath
              key={s.id}
              data={s.points}
              x={(p) => xScale(p.behindM)}
              y={(p) => yScale(p.blurPct)}
              stroke={s.stroke}
              strokeWidth={1.5}
              strokeDasharray={s.dash}
              curve={undefined}
            />
          ))}

          {cursor != null && (
            <>
              <Line
                from={{ x: xScale(cursor), y: 0 }}
                to={{ x: xScale(cursor), y: innerH }}
                stroke="var(--fg)"
                strokeWidth={1}
                strokeDasharray="2,3"
                pointerEvents="none"
              />
              {series.map((s) => {
                const v = blurAt(s.points, cursor);
                if (v == null) return null;
                const tracked = readoutMode === 'tracked' && trackedSeriesSet.has(s.id);
                return (
                  <circle
                    key={s.id}
                    cx={xScale(cursor)}
                    cy={yScale(v)}
                    r={tracked ? 5 : 3}
                    fill="var(--bg)"
                    stroke={s.stroke}
                    strokeWidth={tracked ? 2 : 1.5}
                    pointerEvents="none"
                  />
                );
              })}
            </>
          )}

          {/* capture overlay */}
          <rect
            width={innerW}
            height={innerH}
            fill="transparent"
            onPointerDown={onMove}
            onPointerMove={onMove}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') setPosition(null);
            }}
          />
        </Group>
      </svg>

      {cursor != null && cursorDepthBand != null && summaryDistanceBadge != null && (
        <div
          className="pointer-events-none absolute z-10 flex h-6 items-center border border-line bg-bg/95 px-1.5 text-[10px] text-fg"
          style={{ left: summaryDistanceBadge.left, top: summaryDistanceBadge.top, width: CURSOR_BADGE_WIDTH }}
        >
          <BackgroundDistanceGlyph bandId={cursorDepthBand.id} distanceLabel={formatSignedMeters(cursor)} />
        </div>
      )}

      {/* ranked readout */}
      {readoutMode === 'fixed' && (
        <div
          className={[
            'pointer-events-none absolute left-12 w-fit space-y-1',
            cursor != null ? 'border border-line bg-bg/90 px-2 py-1' : '',
          ].join(' ')}
          style={{ top: summaryReadoutTop, maxWidth: 'min(calc(100% - 4rem), 42rem)' }}
        >
          {cursor != null ? (
            <>
              {[...series]
                .map((s) => ({ s, v: blurAt(s.points, cursor) }))
                .filter((r) => r.v != null)
                .sort((a, b) => (b.v as number) - (a.v as number))
                .map(({ s, v }) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-1 text-xs">
                    <DashSwatch color={s.stroke} dash={s.dash} />
                    <span className="tabular-nums font-bold">{(v as number).toFixed(1)}%</span>
                    <span className="min-w-0 max-w-full truncate text-muted">
                      {s.optionLabel} · {s.sourceLabel}
                    </span>
                    {showContext && (
                      <>
                        <span className="hidden sm:inline text-muted">·</span>
                        <CameraToSubjectGlyph
                          presetId={subjectPresetId}
                          distanceLabel={formatDistance(s.focusM)}
                          className="shrink-0 text-muted"
                        />
                        <span className="label shrink-0">{Math.round(s.fovH)}° FOV</span>
                      </>
                    )}
                  </div>
                ))}
            </>
          ) : (
            <div className="label">Tap, hover or use arrow keys</div>
          )}
        </div>
      )}

      {readoutMode === 'tracked' && cursor != null && (
        <>
          {trackedReadouts.map((readout) => (
            <TrackedReadout
              key={readout.series.id}
              readout={readout}
              showContext={showContext}
              subjectPresetId={subjectPresetId}
            />
          ))}
        </>
      )}

      {readoutMode === 'tracked' && cursor == null && (
        <div className="pointer-events-none absolute left-12 label" style={{ top: summaryReadoutTop }}>Tap, hover or use arrow keys</div>
      )}

      {showContext && cursor == null && (
        <div className="pointer-events-none absolute left-12 right-4 flex flex-wrap gap-2" style={{ top: summaryReadoutTop + 32 }}>
          {series.map((s) => (
            <div key={s.id} className="flex max-w-full items-center gap-2 border border-line bg-bg/90 px-2 py-1 text-xs">
              <DashSwatch color={s.stroke} dash={s.dash} />
              <CameraToSubjectGlyph
                presetId={subjectPresetId}
                distanceLabel={formatDistance(s.focusM)}
                className="min-w-0 text-muted"
              />
              <span className="label shrink-0">{Math.round(s.fovH)}° FOV</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface TrackedReadoutInput {
  series: Series;
  blurPct: number;
  behindM: number;
  point: { x: number; y: number };
}

interface TrackedReadoutLayout extends TrackedReadoutInput {
  left: number;
  top: number;
  width: number;
}

function trackedBoxSize(bounds: { width: number; height: number }, showContext: boolean) {
  return { w: Math.min(286, Math.max(180, bounds.width - 16)), h: showContext ? 92 : 68 };
}

function preferredTrackedPosition(
  point: { x: number; y: number },
  bounds: { width: number; height: number },
  box: { w: number; h: number },
) {
  const gap = 12;
  const nextToPoint = point.x + gap + box.w > bounds.width ? point.x - gap - box.w : point.x + gap;
  const abovePoint = point.y - gap - box.h < 0 ? point.y + gap : point.y - gap - box.h;
  return {
    left: clamp(nextToPoint, 8, Math.max(8, bounds.width - box.w - 8)),
    top: clamp(abovePoint, 8, Math.max(8, bounds.height - box.h - 8)),
  };
}

function positionCursorBadge(point: { x: number; y: number }, bounds: { width: number; height: number }) {
  const gap = 10;
  const h = 24;
  const left = point.x + gap + CURSOR_BADGE_WIDTH > bounds.width ? point.x - gap - CURSOR_BADGE_WIDTH : point.x + gap;
  const top = point.y - h / 2 < 8 ? point.y + gap : point.y - h / 2;
  return {
    left: clamp(left, 4, Math.max(4, bounds.width - CURSOR_BADGE_WIDTH - 4)),
    top: clamp(top, 4, Math.max(4, bounds.height - h - 4)),
  };
}

function layoutTrackedReadouts(
  inputs: TrackedReadoutInput[],
  bounds: { width: number; height: number },
  showContext: boolean,
): TrackedReadoutLayout[] {
  const box = trackedBoxSize(bounds, showContext);
  const gap = 6;
  const positioned = inputs.map((input, order) => ({
    ...input,
    ...preferredTrackedPosition(input.point, bounds, box),
    width: box.w,
    order,
  }));

  const groups = new Map<string, typeof positioned>();
  for (const item of positioned) {
    const key = item.point.x + box.w + 12 > bounds.width ? 'left' : 'right';
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  for (const group of groups.values()) {
    group.sort((a, b) => a.top - b.top);
    for (let index = 1; index < group.length; index++) {
      group[index].top = Math.max(group[index].top, group[index - 1].top + box.h + gap);
    }
    const overflow = group[group.length - 1]?.top + box.h + 8 - bounds.height;
    if (overflow > 0) {
      for (const item of group) item.top = Math.max(8, item.top - overflow);
    }
  }

  return positioned.sort((a, b) => a.order - b.order);
}

function TrackedReadout({
  readout,
  showContext,
  subjectPresetId,
}: {
  readout: TrackedReadoutLayout;
  showContext: boolean;
  subjectPresetId: SubjectDistancePresetId | null;
}) {
  const { series, blurPct, behindM, left, top, width } = readout;
  const depthBand = depthBandForDistance(behindM);

  return (
    <div
      className="pointer-events-none absolute z-10 border border-line bg-bg/95 px-3 py-2 text-xs shadow-none"
      style={{ left, top, width }}
    >
      <div className="flex items-center gap-2">
        <DashSwatch color={series.stroke} dash={series.dash} />
        <span className="text-base font-bold tabular-nums">{blurPct.toFixed(1)}%</span>
        <span className="min-w-0 truncate text-muted">{series.optionLabel}</span>
        {!showContext && (
          <BackgroundDistanceGlyph bandId={depthBand.id} distanceLabel={formatSignedMeters(behindM)} className="shrink-0" />
        )}
      </div>
      {showContext && (
        <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted">
          <span className="min-w-0 truncate">{series.sourceLabel}</span>
          <span className="shrink-0">·</span>
          <BackgroundDistanceGlyph
            bandId={depthBand.id}
            distanceLabel={formatSignedMeters(behindM)}
            className="shrink-0"
          />
          <span className="shrink-0">·</span>
          <CameraToSubjectGlyph
            presetId={subjectPresetId}
            distanceLabel={formatDistance(series.focusM)}
            className="shrink-0"
          />
          <span className="label shrink-0">{Math.round(series.fovH)}° FOV</span>
        </div>
      )}
    </div>
  );
}

export function DashSwatch({ color = 'var(--fg)', dash = '0' }: { color?: string; dash?: string }) {
  return (
    <svg width={22} height={8} className="shrink-0">
      <line
        x1={0}
        y1={4}
        x2={22}
        y2={4}
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray={dash}
      />
    </svg>
  );
}

function blurBehindSubjectCurve(system: CompareSystem, focusM: number, backgroundRange: BackgroundDistanceRange): Pt[] {
  const logStart = Math.log10(backgroundRange.minM);
  const logEnd = Math.log10(backgroundRange.maxM);
  const steps = 200;
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const behindM = i === 0 ? backgroundRange.minM : i === steps ? backgroundRange.maxM : 10 ** (logStart + (logEnd - logStart) * (i / steps));
    const backgroundDistanceM = focusM + behindM;
    out.push({
      behindM,
      blurPct: 100 * blurFraction(
        { format: system.format, focal: system.focal, aperture: system.aperture },
        focusM,
        backgroundDistanceM,
      ),
    });
  }
  return out;
}

function seriesFocusDistance(system: CompareSystem, subjectWidthM: number, focusOverrideM: number | null): number {
  return focusOverrideM ?? focusDistanceForFraming(system.focal, system.format, system.subjectWidthM ?? subjectWidthM, 'h');
}

export function BlurChart({
  onChooseCamera,
  systems,
  subjectWidthM,
  focusOverrideM,
  backgroundRange = DEFAULT_BACKGROUND_DISTANCE_RANGE,
}: {
  onChooseCamera: () => void;
  systems: CompareSystem[];
  subjectWidthM: number;
  focusOverrideM: number | null;
  backgroundRange?: BackgroundDistanceRange;
}) {
  const [showContext, setShowContext] = useState(true);
  const [showDepthBands, setShowDepthBands] = useState(true);
  const [readoutMode, setReadoutMode] = useState<ReadoutMode>('fixed');
  const [trackedSeriesIds, setTrackedSeriesIds] = useState<string[] | null>(null);
  // Slider drags fire per input event; deferring the values keeps the curve
  // recompute (~200 pts × N systems) off the interaction's critical path.
  const deferredSubjectWidthM = useDeferredValue(subjectWidthM);
  const deferredFocusOverrideM = useDeferredValue(focusOverrideM);
  const deferredBackgroundRange = useDeferredValue(backgroundRange);
  const chartBackgroundRange = useMemo(
    () => normalizeBackgroundDistanceRange(deferredBackgroundRange),
    [deferredBackgroundRange],
  );
  const subjectPresetId = subjectPresetForWidth(deferredSubjectWidthM)?.id ?? null;
  const series: Series[] = useMemo(
    () =>
      systems.map((s, index) => {
        const focusM = seriesFocusDistance(s, deferredSubjectWidthM, deferredFocusOverrideM);
        const color = compareLineColor(s.lineColor, index);
        const style = compareLineStyle(s.lineStyle, index);
        return {
          id: s.id,
          label: systemLabel(s),
          sourceLabel: systemSourceLabel(s),
          optionLabel: systemOpticsLabel(s),
          stroke: color.stroke,
          dash: style.dash,
          focusM,
          fovH: fieldOfView(s.focal, s.format).h,
          points: blurBehindSubjectCurve(s, focusM, chartBackgroundRange),
        };
      }),
    [systems, deferredSubjectWidthM, deferredFocusOverrideM, chartBackgroundRange],
  );
  const allSeriesIds = useMemo(() => series.map((item) => item.id), [series]);
  const activeTrackedSeriesIds = useMemo(() => {
    if (trackedSeriesIds == null) return allSeriesIds;
    const valid = trackedSeriesIds.filter((id) => allSeriesIds.includes(id));
    return valid.length === 0 ? allSeriesIds : valid;
  }, [allSeriesIds, trackedSeriesIds]);
  const allTracked = activeTrackedSeriesIds.length === allSeriesIds.length;
  const selectAllTracked = () => setTrackedSeriesIds(null);
  const toggleTrackedSeries = (id: string) => {
    setTrackedSeriesIds((current) => {
      const currentIds = current == null ? allSeriesIds : current.filter((item) => allSeriesIds.includes(item));
      const next = currentIds.includes(id) ? currentIds.filter((item) => item !== id) : [...currentIds, id];
      if (next.length === 0 || next.length === allSeriesIds.length) return null;
      return next;
    });
  };

  return (
    <div className={`flex h-full w-full flex-col border border-line ${systems.length ? 'min-h-[360px]' : 'min-h-44'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide">Blur / background</div>
          <div className="label mt-1">x +m behind subject · y blur %</div>
        </div>
        {systems.length > 0 && (
          <div className="compare-chart-tools relative flex w-full max-w-64 justify-between gap-1">
            <ReadoutMenu
              series={series}
              readoutMode={readoutMode}
              onReadoutMode={setReadoutMode}
              selectedIds={activeTrackedSeriesIds}
              allSelected={allTracked}
              onSelectAll={selectAllTracked}
              onToggle={toggleTrackedSeries}
            />
            <LayerMenu
              showDepthBands={showDepthBands}
              showContext={showContext}
              onToggleDepth={() => setShowDepthBands((current) => !current)}
              onToggleContext={() => setShowContext((current) => !current)}
            />
          </div>
        )}
      </div>
      {systems.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-5 text-center text-sm">
          <p>Choose a camera and lens or enter settings manually to plot background blur.</p>
          <button type="button" className="bg-fg px-4 py-2 text-xs font-bold text-bg hover:opacity-85" onClick={onChooseCamera}>
            Choose camera and lens
          </button>
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <ParentSize>
            {({ width, height }) => (
              <Inner
                width={width}
                height={height}
                series={series}
                showContext={showContext}
                showDepthBands={showDepthBands}
                readoutMode={readoutMode}
                trackedSeriesIds={activeTrackedSeriesIds}
                subjectPresetId={subjectPresetId}
                backgroundRange={chartBackgroundRange}
              />
            )}
          </ParentSize>
        </div>
      )}
    </div>
  );
}

function ReadoutMenu({
  series,
  readoutMode,
  onReadoutMode,
  selectedIds,
  allSelected,
  onSelectAll,
  onToggle,
}: {
  series: Series[];
  readoutMode: ReadoutMode;
  onReadoutMode: (mode: ReadoutMode) => void;
  selectedIds: string[];
  allSelected: boolean;
  onSelectAll: () => void;
  onToggle: (id: string) => void;
}) {
  const selectedSet = new Set(selectedIds);
  const triggerLabel = readoutMode === 'fixed' ? 'Summary' : allSelected ? 'Follow all' : `Follow ${selectedIds.length}`;

  return (
    <Dropdown
      align="left"
      className="w-72"
      closeOnClick={false}
      trigger={
        <Tooltip tip="compareChartReadout" align="start">
          <ChartToolTrigger active icon={<MousePointer2 size={15} strokeWidth={1.6} />} label={triggerLabel} />
        </Tooltip>
      }
    >
      {({ close }) => (
        <div className="py-1">
          <div className="label px-3 py-1.5">Cursor</div>
          {(['fixed', 'tracked'] as const).map((mode) => (
            <Tooltip key={mode} tip={mode === 'fixed' ? 'compareReadoutFixed' : 'compareReadoutTracked'} side="bottom" align="start" className="block">
              <button
                type="button"
                onClick={() => {
                  onReadoutMode(mode);
                  if (mode === 'fixed') close();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-faint"
                aria-pressed={readoutMode === mode}
              >
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  {readoutMode === mode && <Check size={12} strokeWidth={2.4} />}
                </span>
                <span className="min-w-0 flex-1 truncate font-bold">{mode === 'fixed' ? 'Summary' : 'Follow line'}</span>
              </button>
            </Tooltip>
          ))}
          {readoutMode === 'tracked' && series.length > 0 && (
            <div className="mt-1 border-t border-line py-1">
              <button
                type="button"
                onClick={onSelectAll}
                className={['flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-faint', allSelected ? 'bg-faint' : ''].join(' ')}
                aria-pressed={allSelected}
              >
                <ToggleMark selected={allSelected} />
                <span className="min-w-0 flex-1 truncate font-bold">All lines</span>
                <span className="label">{series.length}</span>
              </button>
              <div className="max-h-56 overflow-y-auto">
                {series.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggle(item.id)}
                    className={[
                      'flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-faint',
                      selectedSet.has(item.id) ? 'bg-faint' : '',
                    ].join(' ')}
                    aria-pressed={selectedSet.has(item.id)}
                  >
                    <ToggleMark selected={selectedSet.has(item.id)} />
                    <DashSwatch color={item.stroke} dash={item.dash} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{item.optionLabel}</span>
                      <span className="label block truncate">{item.sourceLabel}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Dropdown>
  );
}

function LayerMenu({
  showDepthBands,
  showContext,
  onToggleDepth,
  onToggleContext,
}: {
  showDepthBands: boolean;
  showContext: boolean;
  onToggleDepth: () => void;
  onToggleContext: () => void;
}) {
  const enabledCount = Number(showDepthBands) + Number(showContext);

  return (
    <Dropdown
      align="right"
      className="w-72"
      closeOnClick={false}
      trigger={
        <Tooltip tip="compareChartLayers" align="end">
          <ChartToolTrigger
            active={enabledCount > 0}
            icon={<Layers size={15} strokeWidth={1.6} />}
            label={enabledCount > 0 ? `Views ${enabledCount}` : 'Views'}
          />
        </Tooltip>
      }
    >
      <div className="py-1">
        <div className="label px-3 py-1.5">View layers</div>
        <ToggleMenuRow
          active={showDepthBands}
          icon={<Layers size={14} strokeWidth={1.6} />}
          label="Depth bands"
          tip="compareDepthBands"
          onClick={onToggleDepth}
        />
        <ToggleMenuRow
          active={showContext}
          icon={<Ruler size={14} strokeWidth={1.6} />}
          label="FOV / stand"
          tip="compareFovStandLayer"
          onClick={onToggleContext}
        />
      </div>
    </Dropdown>
  );
}

function ChartToolTrigger({ icon, label, active }: { icon: ReactNode; label: string; active?: boolean }) {
  return (
    <div
      className={[
        'inline-flex h-9 items-center gap-2 border px-2.5 text-xs transition-colors',
        active ? 'border-fg bg-bg/95 text-fg' : 'border-[var(--control-edge)] bg-bg/95 text-muted hover:border-line-strong hover:text-fg',
      ].join(' ')}
    >
      {icon}
      <span className="max-w-24 truncate font-bold">{label}</span>
      <ChevronDown size={13} strokeWidth={1.6} className="text-muted" />
    </div>
  );
}

function ToggleMenuRow({
  active,
  icon,
  label,
  tip,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  tip: TooltipKey;
  onClick: () => void;
}) {
  return (
    <Tooltip tip={tip} side="bottom" align="start" className="block">
      <button type="button" onClick={onClick} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-faint" aria-pressed={active}>
        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
          {active && <Check size={12} strokeWidth={2.4} />}
        </span>
        <span className="shrink-0 text-muted">{icon}</span>
        <span className="min-w-0 flex-1 truncate font-bold">{label}</span>
      </button>
    </Tooltip>
  );
}

function ToggleMark({ selected }: { selected: boolean }) {
  return (
    <span className={['flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-line', selected ? 'bg-fg' : ''].join(' ')}>
      {selected && <span className="h-1.5 w-1.5 bg-bg" />}
    </span>
  );
}

function formatDistance(distanceM: number): string {
  if (distanceM < 1) return `${Math.round(distanceM * 100)}cm`;
  if (distanceM < 10) return `${distanceM.toFixed(1)}m`;
  return `${Math.round(distanceM)}m`;
}

function formatSignedMeters(distanceM: number): string {
  if (distanceM < 1) return `+${distanceM.toFixed(2)}m`;
  if (distanceM < 10) return `+${distanceM.toFixed(1)}m`;
  return `+${Math.round(distanceM)}m`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

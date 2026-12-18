import './compare.css';
import { useRef, useState } from 'react';
import { backgroundDistanceRangeForSubjectWidth, type BackgroundDistanceRange } from '../../lib/compareDistanceRange';
import { useCompare } from '../../store/CompareProvider';
import { BlurChart } from './BlurChart';
import { SubjectControl } from './SubjectControl';
import { AddSystem } from './AddSystem';
import { SystemList } from './SystemList';
import { CompareGalleryExamples, CompareGalleryExamplesToggle } from './CompareGalleryExamples';

export function ComparePage() {
  const { systems, subjectWidthM, setSubjectWidthM, focusOverrideM, setFocusOverrideM } = useCompare();
  const examplesToggle = useRef<HTMLButtonElement | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [customBackgroundRange, setCustomBackgroundRange] = useState<BackgroundDistanceRange | null>(null);
  const backgroundRange = customBackgroundRange ?? backgroundDistanceRangeForSubjectWidth(subjectWidthM);

  return (
    <div className={`compare grid min-h-full grid-cols-1 content-start lg:grid-cols-[20rem_minmax(0,1fr)] min-[1400px]:grid-cols-[22rem_minmax(0,1fr)] ${examplesOpen ? 'compare-with-examples' : ''}`}>
      {/* Main: framing controls + the chart filling the rest */}
      <div className="order-1 flex min-w-0 flex-col gap-3 p-4 lg:order-2">
        <p className="text-sm text-muted">
          Compare background blur at the same framing or camera position.
        </p>
        <SubjectControl
          width={subjectWidthM}
          onChange={setSubjectWidthM}
          focusM={focusOverrideM}
          onFocusChange={setFocusOverrideM}
          backgroundRange={backgroundRange}
          onBackgroundRangeChange={setCustomBackgroundRange}
          onBackgroundRangeReset={() => setCustomBackgroundRange(null)}
        >
          <CompareGalleryExamplesToggle
            open={examplesOpen}
            onToggle={(button) => {
              examplesToggle.current = button;
              setExamplesOpen((current) => !current);
            }}
          />
        </SubjectControl>

        <div className="h-[clamp(24rem,52dvh,40rem)] lg:grow">
          <BlurChart
            systems={systems}
            subjectWidthM={subjectWidthM}
            focusOverrideM={focusOverrideM}
            backgroundRange={backgroundRange}
          />
        </div>
      </div>

      {examplesOpen && (
        <aside className="order-2 min-w-0 border-line lg:order-3 lg:relative lg:border-l">
          <CompareGalleryExamples
            systems={systems}
            subjectWidthM={subjectWidthM}
            focusOverrideM={focusOverrideM}
            onSubjectWidth={(width) => {
              setFocusOverrideM(null);
              setSubjectWidthM(width);
            }}
            onClose={() => {
              setExamplesOpen(false);
              examplesToggle.current?.focus();
            }}
          />
        </aside>
      )}

      {/* Controls: a left sidebar on desktop, stacked below the chart on mobile */}
      <aside className="compare-systems order-3 min-w-0 border-line lg:order-1 lg:border-r">
        <div className="space-y-4 p-4 lg:p-5">
          <AddSystem />
          <SystemList />
        </div>
      </aside>
    </div>
  );
}

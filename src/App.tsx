import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Download, Lock } from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import {
  HEADLINE_PRESETS,
  THEME_OPTIONS,
  YardSaleCanvas,
  describeTagDistribution,
  parsePriceEntries,
} from './components/YardSaleCanvas';
import type {
  ArrowDirection,
  HostContext,
  HostTier,
  PaperConfig,
  PaperSize,
  PosterOrientation,
  TagDensity,
  ThemeId,
  ToastNotice,
  ToolMode,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  PAPER_CONFIGS,
  exportSvgStream,
  formatBytes,
  isStandaloneWindow,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';

interface YardSaleFormState extends Record<string, unknown> {
  mode: ToolMode;
  headline: string;
  dateTime: string;
  address: string;
  note: string;
  arrow: ArrowDirection;
  orientation: PosterOrientation;
  pricesText: string;
  tagDensity: TagDensity;
  paperSize: PaperSize;
  themeId: ThemeId;
}

const FORM_STORAGE_KEY = buildStorageKey('yard-sale-sign-tags', 1);

const DEFAULT_FORM_STATE: YardSaleFormState = {
  mode: 'poster',
  headline: 'YARD SALE',
  dateTime: 'Sat & Sun · 8 AM – 2 PM',
  address: '418 Maplewood Ave',
  note: 'Cash & Venmo · Furniture, Tools & Toys',
  arrow: 'right',
  orientation: 'landscape',
  pricesText: '$1, $2, $5, $10, $20, Blank',
  tagDensity: 24,
  paperSize: 'letter',
  themeId: 'ink-saver',
};

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_ARROWS = new Set<ArrowDirection>(['left', 'right', 'up', 'none']);

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: YardSaleFormState
): YardSaleFormState {
  const mode: ToolMode =
    raw.mode === 'poster' || raw.mode === 'tags' ? raw.mode : defaults.mode;
  const headline =
    typeof raw.headline === 'string' ? raw.headline.slice(0, 28) : defaults.headline;
  const dateTime =
    typeof raw.dateTime === 'string' ? raw.dateTime.slice(0, 44) : defaults.dateTime;
  const address =
    typeof raw.address === 'string' ? raw.address.slice(0, 48) : defaults.address;
  const note =
    typeof raw.note === 'string' ? raw.note.slice(0, 60) : defaults.note;
  const arrow: ArrowDirection =
    typeof raw.arrow === 'string' && VALID_ARROWS.has(raw.arrow as ArrowDirection)
      ? (raw.arrow as ArrowDirection)
      : defaults.arrow;
  const orientation: PosterOrientation =
    raw.orientation === 'landscape' || raw.orientation === 'portrait'
      ? raw.orientation
      : defaults.orientation;
  const pricesText =
    typeof raw.pricesText === 'string'
      ? raw.pricesText.slice(0, 320)
      : defaults.pricesText;
  const tagDensity: TagDensity =
    raw.tagDensity === 12 || raw.tagDensity === 24 ? raw.tagDensity : defaults.tagDensity;
  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;
  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  return {
    mode,
    headline,
    dateTime,
    address,
    note,
    arrow,
    orientation,
    pricesText,
    tagDensity,
    paperSize,
    themeId,
  };
}

function toSafeFilename(mode: ToolMode, headline: string, tagDensity: TagDensity): string {
  if (mode === 'tags') {
    return `yard-sale-price-tags-${tagDensity}-up.pdf`;
  }
  const slug = headline
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${slug || 'yard-sale'}-poster.pdf`;
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    mode,
    headline,
    dateTime,
    address,
    note,
    arrow,
    orientation,
    pricesText,
    tagDensity,
    paperSize,
    themeId,
  } = formState;

  const updateFormField = useCallback(
    <K extends keyof YardSaleFormState>(field: K, value: YardSaleFormState[K]) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const handleRegisterSvg = useCallback((pageIndex: number, el: SVGSVGElement | null) => {
    svgRefs.current[pageIndex] = el;
  }, []);

  const basePaper = PAPER_CONFIGS[paperSize];
  const isLandscapeSheet = mode === 'poster' && orientation === 'landscape';
  const effectivePaper: PaperConfig = useMemo(() => {
    if (!isLandscapeSheet) {
      return basePaper;
    }
    return {
      ...basePaper,
      widthPt: basePaper.heightPt,
      heightPt: basePaper.widthPt,
    };
  }, [basePaper, isLandscapeSheet]);

  const parsedPriceEntries = useMemo(
    () => parsePriceEntries(pricesText),
    [pricesText]
  );
  const tagDistributionSummary = useMemo(
    () => describeTagDistribution(parsedPriceEntries, tagDensity),
    [parsedPriceEntries, tagDensity]
  );

  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    const activeRefs = svgRefs.current.slice(0, 1);
    const result = exportSvgStream(activeRefs, {
      pageSize: effectivePaper.id,
      widthPt: effectivePaper.widthPt,
      heightPt: effectivePaper.heightPt,
      filename: toSafeFilename(mode, headline, tagDensity),
      isProTheme: activeTheme.isPro,
    });

    if (result.pageCount === 0) {
      showToast({
        tone: 'error',
        title: 'No printable vector sheet found',
        detail: 'Unable to serialize SVG stream from the preview stage.',
      });
      return;
    }

    const sizeLabel = formatBytes(result.totalBytes);
    const modeLabel = mode === 'poster' ? 'Poster' : `${tagDensity}-up Tags`;
    const proFlag = activeTheme.isPro ? 'Pro theme' : 'Free theme';

    if (result.mode === 'standalone') {
      showToast({
        tone: 'success',
        title: 'Vector SVG stream generated',
        detail: `${modeLabel} · ${effectivePaper.shortLabel} · ${proFlag} · ${sizeLabel}`,
      });
    } else if (result.mode === 'iframe') {
      showToast({
        tone: 'info',
        title: 'Sent to PrintReady host',
        detail: `${modeLabel} · ${effectivePaper.shortLabel} · ${sizeLabel}`,
      });
    } else if (result.mode === 'android') {
      showToast({
        tone: 'info',
        title: 'Sent to Android print bridge',
        detail: `${modeLabel} · ${effectivePaper.shortLabel} · ${sizeLabel}`,
      });
    } else {
      showToast({
        tone: 'info',
        title: 'Sent to iOS print bridge',
        detail: `${modeLabel} · ${effectivePaper.shortLabel} · ${sizeLabel}`,
      });
    }
  };

  const controls = (
    <>
      {/* Mode Switcher */}
      <section aria-labelledby="section-mode" className="space-y-2">
        <h2 id="section-mode" className="text-xs font-semibold text-slate-900">
          Sheet Mode
        </h2>
        <div
          role="group"
          aria-label="Sheet mode"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {(
            [
              { id: 'poster', label: 'Directional Poster' },
              { id: 'tags', label: 'Price Tags Sheet' },
            ] as const
          ).map((item) => {
            const isSelected = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('mode', item.id)}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* Mode-Specific Controls */}
      {mode === 'poster' ? (
        <section aria-labelledby="section-poster" className="space-y-3.5">
          <h2 id="section-poster" className="text-xs font-semibold text-slate-900">
            Poster Details
          </h2>

          {/* Headline Presets + Custom Headline Input */}
          <div className="space-y-1.5">
            <label htmlFor="poster-headline" className="block text-xs font-medium text-slate-600">
              Headline
            </label>
            <div
              role="group"
              aria-label="Headline presets"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {HEADLINE_PRESETS.map((preset) => {
                const isSelected = headline.trim().toUpperCase() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('headline', preset)}
                    className={`min-h-[32px] px-1.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset === 'YARD SALE'
                      ? 'Yard Sale'
                      : preset === 'GARAGE SALE'
                        ? 'Garage Sale'
                        : 'Estate Sale'}
                  </button>
                );
              })}
            </div>
            <input
              id="poster-headline"
              type="text"
              value={headline}
              maxLength={28}
              onChange={(e) => updateFormField('headline', e.target.value)}
              placeholder="YARD SALE"
              className="w-full h-10 px-3 text-base lg:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-slate-900 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="poster-address" className="block text-xs font-medium text-slate-600">
              Address
            </label>
            <input
              id="poster-address"
              type="text"
              value={address}
              maxLength={48}
              onChange={(e) => updateFormField('address', e.target.value)}
              placeholder="418 Maplewood Ave"
              className="w-full h-10 px-3 text-base lg:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-slate-900 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="poster-datetime" className="block text-xs font-medium text-slate-600">
              Dates &amp; Time
            </label>
            <input
              id="poster-datetime"
              type="text"
              value={dateTime}
              maxLength={44}
              onChange={(e) => updateFormField('dateTime', e.target.value)}
              placeholder="Sat & Sun · 8 AM – 2 PM"
              className="w-full h-10 px-3 text-base lg:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-slate-900 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="poster-note" className="block text-xs font-medium text-slate-600">
              Highlight Note (Optional)
            </label>
            <input
              id="poster-note"
              type="text"
              value={note}
              maxLength={60}
              onChange={(e) => updateFormField('note', e.target.value)}
              placeholder="Cash & Venmo · Furniture, Tools & Toys"
              className="w-full h-10 px-3 text-base lg:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-slate-900 focus:outline-none transition-colors"
            />
          </div>

          {/* Big Vector Arrow Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">Directional Arrow</span>
            <div
              role="group"
              aria-label="Directional arrow"
              className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'left', label: 'Left', icon: ArrowLeft },
                  { id: 'right', label: 'Right', icon: ArrowRight },
                  { id: 'up', label: 'Up', icon: ArrowUp },
                  { id: 'none', label: 'None', icon: null },
                ] as const
              ).map((dir) => {
                const isSelected = arrow === dir.id;
                const Icon = dir.icon;
                return (
                  <button
                    key={dir.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('arrow', dir.id)}
                    className={`min-h-[36px] px-2 py-1.5 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {Icon ? <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
                    <span>{dir.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section aria-labelledby="section-tags" className="space-y-3.5">
          <h2 id="section-tags" className="text-xs font-semibold text-slate-900">
            Price Tag Sheet
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="tag-prices" className="block text-xs font-medium text-slate-600">
              Prices (Comma-Separated)
            </label>
            <textarea
              id="tag-prices"
              rows={3}
              value={pricesText}
              maxLength={320}
              onChange={(e) => updateFormField('pricesText', e.target.value)}
              placeholder="$1, $2, $5, $10, $20, Blank"
              className="w-full px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-slate-900 focus:outline-none transition-colors resize-none"
            />
            <p className="text-[11px] text-slate-500 font-tabular leading-relaxed">
              {tagDistributionSummary}. Use <span className="font-medium text-slate-700">Blank</span> for write-in tags.
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">Tag Density</span>
            <div
              role="group"
              aria-label="Tag density"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { value: 12, label: '12-up (3 × 4)' },
                  { value: 24, label: '24-up (4 × 6)' },
                ] as const
              ).map((option) => {
                const isSelected = tagDensity === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('tagDensity', option.value)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap font-tabular transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <div className="border-t border-slate-100" />

      {/* Page Setup Section */}
      <section aria-labelledby="section-layout" className="space-y-4">
        <h2 id="section-layout" className="text-xs font-semibold text-slate-900">
          Page Setup
        </h2>

        {/* Paper Size Toggle */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-600">Paper Size</span>
          <div
            role="group"
            aria-label="Paper size"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
              const cfg = PAPER_CONFIGS[sizeKey];
              const isSelected = paperSize === sizeKey;
              return (
                <button
                  key={sizeKey}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('paperSize', sizeKey)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cfg.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 font-tabular">
            {effectivePaper.shortLabel} · {effectivePaper.widthPt} × {effectivePaper.heightPt} pt ·{' '}
            {effectivePaper.marginPt} pt margin
          </p>
        </div>

        {/* Orientation Toggle (Poster Mode Only) */}
        {mode === 'poster' ? (
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">Orientation</span>
            <div
              role="group"
              aria-label="Poster orientation"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'landscape', label: 'Landscape' },
                  { id: 'portrait', label: 'Portrait' },
                ] as const
              ).map((option) => {
                const isSelected = orientation === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('orientation', option.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </section>

      <div className="border-t border-slate-100" />

      {/* Theme Switcher Section */}
      <section aria-labelledby="section-theme" className="space-y-2.5">
        <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
          Print Theme
        </h2>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {option.description}
                  </p>
                </div>

                {/* Flat Vector Swatch Strip */}
                <div className="flex items-center shrink-0 border border-slate-200 rounded overflow-hidden">
                  {option.swatchClasses.map((bgClass, idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-5 block ${bgClass}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:bg-slate-950 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {showProLock ? (
        <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
      )}
      <span>Download Vector PDF</span>
    </button>
  );

  const devFooter = showDevTierToggle ? (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-slate-500 whitespace-nowrap">
        Standalone Tier
      </span>
      <div
        role="group"
        aria-label="Simulate host tier"
        className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
      >
        {(['free', 'pro'] as const).map((tierValue) => {
          const active = effectiveTier === tierValue;
          return (
            <button
              key={tierValue}
              type="button"
              aria-pressed={active}
              onClick={() => setDevTierOverride(tierValue)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-slate-900 ${
                active
                  ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tierValue}
            </button>
          );
        })}
      </div>
    </div>
  ) : undefined;

  return (
    <WorkspaceLayout
      toolTitle="Yard Sale Sign & Price Tags"
      toolSubtitle="100% vector poster & cut-out tags"
      paper={effectivePaper}
      pageCount={1}
      controls={controls}
      primaryAction={primaryAction}
      devFooter={devFooter}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <YardSaleCanvas
          mode={mode}
          headline={headline}
          dateTime={dateTime}
          address={address}
          note={note}
          arrow={arrow}
          pricesText={pricesText}
          tagDensity={tagDensity}
          paper={effectivePaper}
          themeId={themeId}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}

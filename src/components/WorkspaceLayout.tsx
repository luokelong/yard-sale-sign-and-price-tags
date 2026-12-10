import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Info,
  AlertCircle,
  Minus,
  Plus,
  Maximize2,
  X,
  ArrowDown,
  ArrowUp,
} from 'lucide-react';
import type { PaperConfig, ToastNotice } from '../types/print';

const ZOOM_STEPS = [50, 75, 100, 125] as const;
type ZoomPercent = (typeof ZOOM_STEPS)[number];

const ZOOM_WIDTH_CLASS: Record<ZoomPercent, string> = {
  50: 'w-[408px] max-w-none',
  75: 'w-[612px] max-w-none',
  100: 'w-[816px] max-w-none',
  125: 'w-[1020px] max-w-none',
};

interface WorkspaceLayoutProps {
  toolTitle: string;
  toolSubtitle: string;
  paper: PaperConfig;
  pageCount: number;
  controls: React.ReactNode;
  primaryAction: React.ReactNode;
  devFooter?: React.ReactNode;
  renderPreview: (sheetWidthClass: string) => React.ReactNode;
  toast: ToastNotice | null;
  onDismissToast: () => void;
}

export function WorkspaceLayout({
  toolTitle,
  toolSubtitle,
  paper,
  pageCount,
  controls,
  primaryAction,
  devFooter,
  renderPreview,
  toast,
  onDismissToast,
}: WorkspaceLayoutProps) {
  const [zoomMode, setZoomMode] = useState<'fit' | ZoomPercent>('fit');
  const [mobileNavMode, setMobileNavMode] = useState<'to-preview' | 'return'>('to-preview');
  const previewRef = useRef<HTMLElement | null>(null);
  const lastScrollYRef = useRef<number>(0);
  const scrollAnimRafRef = useRef<number | null>(null);
  const cancelScrollAnimRef = useRef<(() => void) | null>(null);

  const getScrollMetrics = useCallback(() => {
    const viewportH = Math.max(
      window.innerHeight,
      document.documentElement.clientHeight
    );
    const docH = Math.max(
      document.documentElement.scrollHeight,
      document.body?.scrollHeight ?? 0
    );
    const maxScrollY = Math.max(0, Math.floor(docH - viewportH));
    return { viewportH, docH, maxScrollY };
  }, []);

  const cancelActiveScroll = useCallback(() => {
    if (cancelScrollAnimRef.current) {
      cancelScrollAnimRef.current();
      cancelScrollAnimRef.current = null;
    }
    if (scrollAnimRafRef.current !== null) {
      window.cancelAnimationFrame(scrollAnimRafRef.current);
      scrollAnimRafRef.current = null;
    }
  }, []);

  const computeMobileNavMode = useCallback((): 'to-preview' | 'return' => {
    if (typeof window === 'undefined') {
      return 'to-preview';
    }
    const previewEl = previewRef.current;
    if (!previewEl) {
      return 'to-preview';
    }

    const rect = previewEl.getBoundingClientRect();
    const { viewportH, docH } = getScrollMetrics();
    const currentScrollY = window.scrollY;
    const bufferPx = 120;

    const isAtBottom = currentScrollY + viewportH >= docH - 48;
    const isPreviewVisible =
      rect.top < viewportH - bufferPx && rect.bottom > bufferPx;

    if (!isPreviewVisible) {
      return 'to-preview';
    }

    if (isAtBottom) {
      return 'return';
    }

    // If still at the very top of the page (e.g., tall phone where preview barely peeks in),
    // scroll cleanly to the preview area rather than returning to 0.
    return currentScrollY <= 24 ? 'to-preview' : 'return';
  }, [getScrollMetrics]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const syncNavMode = () => {
      setMobileNavMode(computeMobileNavMode());
    };

    syncNavMode();
    window.addEventListener('scroll', syncNavMode, { passive: true });
    window.addEventListener('resize', syncNavMode, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncNavMode);
    vv?.addEventListener('scroll', syncNavMode);
    return () => {
      window.removeEventListener('scroll', syncNavMode);
      window.removeEventListener('resize', syncNavMode);
      vv?.removeEventListener('resize', syncNavMode);
      vv?.removeEventListener('scroll', syncNavMode);
    };
  }, [computeMobileNavMode, paper.id, pageCount]);

  useEffect(() => {
    return () => {
      cancelActiveScroll();
    };
  }, [cancelActiveScroll]);

  const animateScrollTo = useCallback(
    (getTargetY: () => number) => {
      cancelActiveScroll();

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      const resolveClampedTarget = () => {
        const { maxScrollY } = getScrollMetrics();
        return Math.min(maxScrollY, Math.max(0, Math.round(getTargetY())));
      };

      const initialTarget = resolveClampedTarget();
      const startY = window.scrollY;

      if (prefersReducedMotion || Math.abs(initialTarget - startY) < 2) {
        window.scrollTo(0, initialTarget);
        setMobileNavMode(computeMobileNavMode());
        return;
      }

      const durationMs = 280;
      const startTime = performance.now();

      const cleanupListeners = () => {
        window.removeEventListener('touchstart', handleUserInterrupt);
        window.removeEventListener('wheel', handleUserInterrupt);
      };

      const handleUserInterrupt = () => {
        cleanupListeners();
        if (scrollAnimRafRef.current !== null) {
          window.cancelAnimationFrame(scrollAnimRafRef.current);
          scrollAnimRafRef.current = null;
        }
        cancelScrollAnimRef.current = null;
      };

      window.addEventListener('touchstart', handleUserInterrupt, { passive: true });
      window.addEventListener('wheel', handleUserInterrupt, { passive: true });
      cancelScrollAnimRef.current = cleanupListeners;

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        // Cubic ease-out
        const eased = 1 - Math.pow(1 - t, 3);
        const liveTarget = resolveClampedTarget();
        const nextY = Math.round(startY + (liveTarget - startY) * eased);

        // Use instant per-frame scrollTo(0, y) + live maxScrollY clamping to avoid
        // iOS Safari's native smooth-scroll overscroll gap and fixed-layer hit-test desync.
        window.scrollTo(0, nextY);

        if (t < 1) {
          scrollAnimRafRef.current = window.requestAnimationFrame(step);
        } else {
          scrollAnimRafRef.current = null;
          cleanupListeners();
          cancelScrollAnimRef.current = null;
          setMobileNavMode(computeMobileNavMode());
        }
      };

      scrollAnimRafRef.current = window.requestAnimationFrame(step);
    },
    [cancelActiveScroll, computeMobileNavMode, getScrollMetrics]
  );

  const handleMobileQuickNav = () => {
    if (typeof window === 'undefined') {
      return;
    }
    const previewEl = previewRef.current;
    if (!previewEl) {
      return;
    }

    const mode = computeMobileNavMode();
    const currentScrollY = window.scrollY;

    if (mode === 'to-preview') {
      const activeEl = document.activeElement;
      if (
        activeEl instanceof HTMLElement &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT')
      ) {
        activeEl.blur();
      }
      lastScrollYRef.current = currentScrollY;
      animateScrollTo(() => window.scrollY + previewEl.getBoundingClientRect().top);
    } else {
      const savedY = lastScrollYRef.current;
      const targetTop = Math.abs(savedY - currentScrollY) < 40 ? 0 : savedY;
      animateScrollTo(() => targetTop);
    }
  };

  const handleZoomOut = () => {
    if (zoomMode === 'fit') {
      setZoomMode(75);
      return;
    }
    const idx = ZOOM_STEPS.indexOf(zoomMode);
    if (idx > 0) {
      setZoomMode(ZOOM_STEPS[idx - 1]);
    }
  };

  const handleZoomIn = () => {
    if (zoomMode === 'fit') {
      setZoomMode(100);
      return;
    }
    const idx = ZOOM_STEPS.indexOf(zoomMode);
    if (idx < ZOOM_STEPS.length - 1) {
      setZoomMode(ZOOM_STEPS[idx + 1]);
    }
  };

  const handleFit = () => {
    setZoomMode('fit');
  };

  const isLandscape = paper.widthPt > paper.heightPt;
  const fitClass =
    paper.id === 'a4'
      ? isLandscape
        ? 'sheet-fit-a4-landscape'
        : 'sheet-fit-a4'
      : isLandscape
        ? 'sheet-fit-letter-landscape'
        : 'sheet-fit-letter';
  const sheetWidthClass = zoomMode === 'fit' ? fitClass : ZOOM_WIDTH_CLASS[zoomMode];

  const canZoomOut = zoomMode === 'fit' || zoomMode > ZOOM_STEPS[0];
  const canZoomIn = zoomMode === 'fit' || zoomMode < ZOOM_STEPS[ZOOM_STEPS.length - 1];

  return (
    <div className="min-h-dvh lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row bg-[#EEF2F6] text-slate-900 max-w-full">
      {/* Left Controls Panel */}
      <aside
        aria-label="Sheet controls"
        className="print-hidden w-full lg:w-[348px] lg:shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:h-full"
      >
        <div className="px-5 pt-5 pb-4 border-b border-slate-200/80 shrink-0">
          <h1 className="text-[15px] font-semibold tracking-tight text-slate-900 leading-snug">
            {toolTitle}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{toolSubtitle}</p>
        </div>

        <div className="flex-1 lg:overflow-y-auto px-5 py-5 space-y-6">{controls}</div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-5 py-4 space-y-3">
          {primaryAction}
          {devFooter ? (
            <div className="pt-2.5 border-t border-slate-100">{devFooter}</div>
          ) : null}
        </div>
      </aside>

      {/* Right Preview Stage */}
      <main
        ref={previewRef}
        aria-label="Live vector sheet preview"
        className="flex-1 min-w-0 flex flex-col lg:h-full bg-[#EEF2F6] relative print-stage"
      >
        {/* Stage Utility Toolbar */}
        <div className="print-hidden h-12 px-4 sm:px-6 bg-white/90 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600 font-tabular min-w-0 truncate">
            <span className="font-medium text-slate-900 whitespace-nowrap">
              {paper.shortLabel}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
              {paper.widthPt} × {paper.heightPt} pt
            </span>
            <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
              ·
            </span>
            <span className="text-slate-500 whitespace-nowrap hidden sm:inline">
              {pageCount} {pageCount === 1 ? 'Page' : 'Pages'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Preview zoom controls"
            className="flex items-center gap-1 shrink-0"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={!canZoomOut}
              aria-label="Zoom out"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleFit}
              aria-label="Fit sheet to preview stage"
              className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium font-tabular transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 ${
                zoomMode === 'fit'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              <span>{zoomMode === 'fit' ? 'Fit' : `${zoomMode}%`}</span>
            </button>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={!canZoomIn}
              aria-label="Zoom in"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Stage */}
        <div className="flex-1 min-w-0 overflow-x-auto lg:overflow-auto px-3 pt-4 pb-20 sm:px-8 sm:pt-8 sm:pb-20 lg:px-10 lg:py-10 print-stage">
          <div className="w-full min-w-0 flex flex-col gap-6 sm:gap-8 print-sheet-stack">
            {renderPreview(sheetWidthClass)}
          </div>
        </div>
      </main>

      {/* Non-blocking Inline Toast */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="print-hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-sm bg-white border border-slate-200 rounded-lg shadow-[0_8px_24px_rgba(15,23,42,0.12)] px-4 py-3 flex items-start gap-3"
        >
          <div className="mt-0.5 shrink-0">
            {toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-600" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 leading-snug">{toast.title}</p>
            <p className="mt-0.5 text-xs text-slate-600 leading-relaxed font-tabular">
              {toast.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissToast}
            aria-label="Dismiss notification"
            className="shrink-0 p-1 -mr-1 -mt-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Mobile Quick Navigation Button */}
      <button
        type="button"
        onClick={handleMobileQuickNav}
        aria-label={
          mobileNavMode === 'to-preview'
            ? 'Scroll to preview area'
            : 'Return to previous scroll position'
        }
        className="lg:hidden print-hidden fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 h-10 px-3 rounded-lg bg-slate-900/95 text-white border border-slate-800 shadow-[0_4px_14px_rgba(15,23,42,0.22)] inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap active:bg-slate-800 transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        {mobileNavMode === 'to-preview' ? (
          <>
            <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Preview</span>
          </>
        ) : (
          <>
            <ArrowUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Edit</span>
          </>
        )}
      </button>
    </div>
  );
}

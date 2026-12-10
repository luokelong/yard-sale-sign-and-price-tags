import React from 'react';
import type {
  ArrowDirection,
  HostTier,
  PaperConfig,
  TagDensity,
  ThemeId,
  ThemeOption,
  ToolMode,
} from '../types/print';

export const HEADLINE_PRESETS = ['YARD SALE', 'GARAGE SALE', 'ESTATE SALE'] as const;

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Ultra-bold black on white for neon paper',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#000000]', 'bg-[#525252]'],
  },
  {
    id: 'bright-alert',
    name: 'Bright Alert',
    description: 'Red & yellow high-visibility banner blocks',
    isPro: true,
    swatchClasses: ['bg-[#D92027]', 'bg-[#FFD426]', 'bg-[#111111]'],
  },
  {
    id: 'craft-market',
    name: 'Craft Market',
    description: 'Rustic double-frame border & serif type',
    isPro: true,
    swatchClasses: ['bg-[#FAF6EF]', 'bg-[#2C1E16]', 'bg-[#9E3B2E]'],
  },
  {
    id: 'modern-teal',
    name: 'Modern Teal',
    description: 'Deep teal header with crisp white & amber accent',
    isPro: true,
    swatchClasses: ['bg-[#0F4C5C]', 'bg-[#FFFFFF]', 'bg-[#E09F3E]'],
  },
];

interface ThemeVectorPalette {
  pageFill: string;
  outerStroke: string;
  innerStroke: string | null;
  bannerFill: string | null;
  bannerAccentFill: string | null;
  headlineFill: string;
  dividerStroke: string;
  detailsBandFill: string | null;
  addressFill: string;
  dateTimeFill: string;
  noteFill: string;
  arrowFill: string;
  cutLineStroke: string;
  holeFill: string;
  holeStroke: string;
  tagBandFill: string | null;
  tagBandAccent: string | null;
  tagPriceFill: string;
  tagBlankLineStroke: string;
  displayFont: string;
  bodyFont: string;
}

const THEME_PALETTES: Record<ThemeId, ThemeVectorPalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    outerStroke: '#000000',
    innerStroke: null,
    bannerFill: null,
    bannerAccentFill: null,
    headlineFill: '#000000',
    dividerStroke: '#000000',
    detailsBandFill: null,
    addressFill: '#000000',
    dateTimeFill: '#111111',
    noteFill: '#333333',
    arrowFill: '#000000',
    cutLineStroke: '#525252',
    holeFill: '#FFFFFF',
    holeStroke: '#111111',
    tagBandFill: null,
    tagBandAccent: null,
    tagPriceFill: '#000000',
    tagBlankLineStroke: '#111111',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'bright-alert': {
    pageFill: '#FFFFFF',
    outerStroke: '#111111',
    innerStroke: null,
    bannerFill: '#D92027',
    bannerAccentFill: null,
    headlineFill: '#FFFFFF',
    dividerStroke: '#111111',
    detailsBandFill: '#FFD426',
    addressFill: '#111111',
    dateTimeFill: '#111111',
    noteFill: '#262626',
    arrowFill: '#111111',
    cutLineStroke: '#525252',
    holeFill: '#FFFFFF',
    holeStroke: '#111111',
    tagBandFill: '#FFD426',
    tagBandAccent: '#D92027',
    tagPriceFill: '#111111',
    tagBlankLineStroke: '#111111',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'craft-market': {
    pageFill: '#FAF6EF',
    outerStroke: '#2C1E16',
    innerStroke: '#9E3B2E',
    bannerFill: null,
    bannerAccentFill: null,
    headlineFill: '#2C1E16',
    dividerStroke: '#9E3B2E',
    detailsBandFill: null,
    addressFill: '#2C1E16',
    dateTimeFill: '#4A3428',
    noteFill: '#6B4F3F',
    arrowFill: '#9E3B2E',
    cutLineStroke: '#8C7768',
    holeFill: '#FAF6EF',
    holeStroke: '#2C1E16',
    tagBandFill: null,
    tagBandAccent: null,
    tagPriceFill: '#2C1E16',
    tagBlankLineStroke: '#9E3B2E',
    displayFont: '"Times", Georgia, serif',
    bodyFont: '"Times", Georgia, serif',
  },
  'modern-teal': {
    pageFill: '#FFFFFF',
    outerStroke: '#0F4C5C',
    innerStroke: null,
    bannerFill: '#0F4C5C',
    bannerAccentFill: '#E09F3E',
    headlineFill: '#FFFFFF',
    dividerStroke: '#0F4C5C',
    detailsBandFill: null,
    addressFill: '#0F4C5C',
    dateTimeFill: '#163842',
    noteFill: '#4A656E',
    arrowFill: '#0F4C5C',
    cutLineStroke: '#64748B',
    holeFill: '#FFFFFF',
    holeStroke: '#0F4C5C',
    tagBandFill: '#0F4C5C',
    tagBandAccent: '#E09F3E',
    tagPriceFill: '#0F4C5C',
    tagBlankLineStroke: '#0F4C5C',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
};

export interface TagSlot {
  label: string;
  isBlank: boolean;
}

export function parsePriceEntries(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((entry) => entry.trim().slice(0, 14))
    .filter((entry) => entry.length > 0);
}

function isBlankToken(token: string): boolean {
  const normalized = token.trim().toLowerCase();
  return normalized.length === 0 || normalized === 'blank' || normalized === '-';
}

/**
 * Evenly distribute parsed price entries across all slots on the page in grouped blocks.
 * Example: 6 prices across 24 slots => 4 tags per price.
 */
export function buildEvenTagSlots(entries: string[], density: TagDensity): TagSlot[] {
  if (entries.length === 0) {
    return Array.from({ length: density }, () => ({ label: '', isBlank: true }));
  }

  if (entries.length >= density) {
    return entries.slice(0, density).map((token) => ({
      label: isBlankToken(token) ? '' : token,
      isBlank: isBlankToken(token),
    }));
  }

  const baseCount = Math.floor(density / entries.length);
  const remainder = density % entries.length;
  const slots: TagSlot[] = [];

  entries.forEach((token, idx) => {
    const repeats = baseCount + (idx < remainder ? 1 : 0);
    const blank = isBlankToken(token);
    const slot: TagSlot = {
      label: blank ? '' : token,
      isBlank: blank,
    };
    for (let i = 0; i < repeats; i++) {
      slots.push(slot);
    }
  });

  return slots;
}

export function describeTagDistribution(entries: string[], density: TagDensity): string {
  if (entries.length === 0) {
    return `All ${density} tags set to blank write-in lines`;
  }
  if (entries.length > density) {
    return `Showing first ${density} of ${entries.length} entries`;
  }
  const baseCount = Math.floor(density / entries.length);
  const remainder = density % entries.length;
  if (remainder === 0) {
    return `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} · ${baseCount} ${baseCount === 1 ? 'tag' : 'tags'} each across ${density} slots`;
  }
  return `${entries.length} entries · ${baseCount}–${baseCount + 1} tags each across ${density} slots`;
}

function fitFontSize(
  text: string,
  maxWidth: number,
  maxFontSize: number,
  minFontSize: number,
  charWidthRatio: number
): number {
  const len = Math.max(text.length, 1);
  const estimated = Math.floor(maxWidth / (len * charWidthRatio));
  return Math.max(minFontSize, Math.min(maxFontSize, estimated));
}

function buildArrowPolygonPoints(
  direction: Exclude<ArrowDirection, 'none'>,
  centerX: number,
  centerY: number,
  zoneW: number,
  zoneH: number,
  isLandscape: boolean
): string {
  if (direction === 'up') {
    const arrowH = Math.min(zoneH * 0.8, isLandscape ? 164 : 210);
    const headW = Math.min(arrowH * 1.12, zoneW * 0.44);
    const shaftHalfW = headW * 0.25;
    const headLen = arrowH * 0.48;
    const topY = centerY - arrowH / 2;
    const bottomY = centerY + arrowH / 2;
    const neckY = topY + headLen;

    return [
      `${centerX},${topY}`,
      `${centerX + headW / 2},${neckY}`,
      `${centerX + shaftHalfW},${neckY}`,
      `${centerX + shaftHalfW},${bottomY}`,
      `${centerX - shaftHalfW},${bottomY}`,
      `${centerX - shaftHalfW},${neckY}`,
      `${centerX - headW / 2},${neckY}`,
    ].join(' ');
  }

  const arrowW = Math.min(zoneW * (isLandscape ? 0.74 : 0.8), isLandscape ? 496 : 410);
  const headH = Math.min(zoneH * 0.76, isLandscape ? 148 : 170);
  const shaftHalfH = headH * 0.25;
  const headLen = Math.min(arrowW * 0.36, headH * 1.05);

  if (direction === 'right') {
    const leftX = centerX - arrowW / 2;
    const rightX = centerX + arrowW / 2;
    const neckX = rightX - headLen;

    return [
      `${leftX},${centerY - shaftHalfH}`,
      `${neckX},${centerY - shaftHalfH}`,
      `${neckX},${centerY - headH / 2}`,
      `${rightX},${centerY}`,
      `${neckX},${centerY + headH / 2}`,
      `${neckX},${centerY + shaftHalfH}`,
      `${leftX},${centerY + shaftHalfH}`,
    ].join(' ');
  }

  // Left arrow
  const leftX = centerX - arrowW / 2;
  const rightX = centerX + arrowW / 2;
  const neckX = leftX + headLen;

  return [
    `${rightX},${centerY - shaftHalfH}`,
    `${neckX},${centerY - shaftHalfH}`,
    `${neckX},${centerY - headH / 2}`,
    `${leftX},${centerY}`,
    `${neckX},${centerY + headH / 2}`,
    `${neckX},${centerY + shaftHalfH}`,
    `${rightX},${centerY + shaftHalfH}`,
  ].join(' ');
}

export interface YardSaleCanvasProps {
  mode: ToolMode;
  headline: string;
  dateTime: string;
  address: string;
  note: string;
  arrow: ArrowDirection;
  pricesText: string;
  tagDensity: TagDensity;
  paper: PaperConfig;
  themeId: ThemeId;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

export function YardSaleCanvas({
  mode,
  headline,
  dateTime,
  address,
  note,
  arrow,
  pricesText,
  tagDensity,
  paper,
  themeId,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: YardSaleCanvasProps) {
  const palette = THEME_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const { widthPt, heightPt, marginPt } = paper;
  const isLandscape = widthPt > heightPt;
  const innerX = marginPt;
  const innerY = marginPt;
  const innerW = widthPt - marginPt * 2;
  const innerH = heightPt - marginPt * 2;
  const centerX = widthPt / 2;

  const aspectClass =
    paper.id === 'a4'
      ? isLandscape
        ? 'aspect-[841.89/595.28]'
        : 'aspect-[595.28/841.89]'
      : isLandscape
        ? 'aspect-[792/612]'
        : 'aspect-[612/792]';

  const renderPosterContent = () => {
    const cleanHeadline = (headline.trim() || 'YARD SALE').toUpperCase();
    const cleanAddress = address.trim().toUpperCase();
    const cleanDateTime = dateTime.trim().toUpperCase();
    const cleanNote = note.trim();
    const hasArrow = arrow !== 'none';

    const usableW = innerW - (themeId === 'craft-market' ? 68 : 48);
    const charRatio = themeId === 'craft-market' ? 0.64 : 0.66;

    const headlineZoneH = innerH * (hasArrow ? 0.34 : 0.42);
    const arrowZoneH = hasArrow ? innerH * 0.36 : 0;
    const detailsZoneH = innerH - headlineZoneH - arrowZoneH;

    const headlineTopY = innerY;
    const arrowTopY = headlineTopY + headlineZoneH;
    const detailsTopY = arrowTopY + arrowZoneH;

    const headlineFontSize = fitFontSize(
      cleanHeadline,
      usableW,
      isLandscape ? (hasArrow ? 118 : 130) : hasArrow ? 88 : 96,
      36,
      charRatio
    );
    const headlineBaselineY =
      headlineTopY + headlineZoneH / 2 + headlineFontSize * 0.35;

    const detailLines: Array<{
      key: string;
      text: string;
      fontSize: number;
      fontWeight: number;
      fill: string;
      letterSpacing: number;
    }> = [];

    if (cleanAddress) {
      detailLines.push({
        key: 'address',
        text: cleanAddress,
        fontSize: fitFontSize(
          cleanAddress,
          usableW,
          isLandscape ? (hasArrow ? 40 : 52) : hasArrow ? 34 : 44,
          18,
          0.63
        ),
        fontWeight: 700,
        fill: palette.addressFill,
        letterSpacing: 0.8,
      });
    }

    if (cleanDateTime) {
      detailLines.push({
        key: 'datetime',
        text: cleanDateTime,
        fontSize: fitFontSize(
          cleanDateTime,
          usableW,
          isLandscape ? (hasArrow ? 28 : 36) : hasArrow ? 24 : 32,
          15,
          0.6
        ),
        fontWeight: 700,
        fill: palette.dateTimeFill,
        letterSpacing: 0.6,
      });
    }

    if (cleanNote) {
      detailLines.push({
        key: 'note',
        text: cleanNote,
        fontSize: fitFontSize(
          cleanNote,
          usableW,
          isLandscape ? (hasArrow ? 17 : 22) : hasArrow ? 16 : 20,
          12,
          0.54
        ),
        fontWeight: 400,
        fill: palette.noteFill,
        letterSpacing: 0.2,
      });
    }

    const lineGap = hasArrow ? (isLandscape ? 14 : 18) : isLandscape ? 22 : 28;
    const totalDetailsHeight = detailLines.reduce(
      (sum, item, idx) => sum + item.fontSize + (idx > 0 ? lineGap : 0),
      0
    );
    let cursorY = detailsTopY + (detailsZoneH - totalDetailsHeight) / 2;

    return (
      <g>
        {/* Top Header Banner Block (Bright Alert / Modern Teal) */}
        {palette.bannerFill ? (
          <rect
            x={innerX}
            y={headlineTopY}
            width={innerW}
            height={headlineZoneH}
            fill={palette.bannerFill}
          />
        ) : null}

        {/* Optional Banner Accent Stripe (Modern Teal) */}
        {palette.bannerAccentFill ? (
          <rect
            x={innerX}
            y={headlineTopY + headlineZoneH - 5}
            width={innerW}
            height={5}
            fill={palette.bannerAccentFill}
          />
        ) : null}

        {/* Bright Alert bottom yellow details band */}
        {palette.detailsBandFill ? (
          <rect
            x={innerX}
            y={detailsTopY}
            width={innerW}
            height={detailsZoneH}
            fill={palette.detailsBandFill}
          />
        ) : null}

        {/* Minimalist divider below headline for non-banner themes */}
        {!palette.bannerFill ? (
          <line
            x1={innerX + (themeId === 'craft-market' ? 28 : 20)}
            y1={headlineTopY + headlineZoneH}
            x2={innerX + innerW - (themeId === 'craft-market' ? 28 : 20)}
            y2={headlineTopY + headlineZoneH}
            stroke={palette.dividerStroke}
            strokeWidth={themeId === 'craft-market' ? 1.5 : 3}
          />
        ) : null}

        {/* Bold Street-Readable Headline */}
        <text
          x={centerX}
          y={headlineBaselineY}
          fill={palette.headlineFill}
          fontFamily={palette.displayFont}
          fontSize={headlineFontSize}
          fontWeight={700}
          letterSpacing={themeId === 'craft-market' ? 2 : 1.5}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          {cleanHeadline}
        </text>

        {/* Big Solid Vector Directional Arrow */}
        {hasArrow ? (
          <polygon
            points={buildArrowPolygonPoints(
              arrow,
              centerX,
              arrowTopY + arrowZoneH / 2,
              innerW,
              arrowZoneH,
              isLandscape
            )}
            fill={palette.arrowFill}
          />
        ) : null}

        {/* Address, Dates/Time & Optional Highlight Note */}
        {detailLines.map((item, idx) => {
          if (idx > 0) {
            cursorY += lineGap;
          }
          const baselineY = cursorY + item.fontSize * 0.85;
          cursorY += item.fontSize;
          return (
            <text
              key={item.key}
              x={centerX}
              y={baselineY}
              fill={item.fill}
              fontFamily={palette.bodyFont}
              fontSize={item.fontSize}
              fontWeight={item.fontWeight}
              letterSpacing={item.letterSpacing}
              textAnchor="middle"
              dominantBaseline="alphabetic"
            >
              {item.text}
            </text>
          );
        })}

        {/* Outer Poster Frame */}
        <rect
          x={innerX}
          y={innerY}
          width={innerW}
          height={innerH}
          fill="none"
          stroke={palette.outerStroke}
          strokeWidth={2.5}
        />

        {/* Craft Market Rustic Double-Frame Inner Border */}
        {palette.innerStroke ? (
          <rect
            x={innerX + 6}
            y={innerY + 6}
            width={innerW - 12}
            height={innerH - 12}
            fill="none"
            stroke={palette.innerStroke}
            strokeWidth={1}
          />
        ) : null}
      </g>
    );
  };

  const renderPriceTagsContent = () => {
    const cols = tagDensity === 24 ? 4 : 3;
    const rows = tagDensity === 24 ? 6 : 4;
    const is24Up = tagDensity === 24;

    const entries = parsePriceEntries(pricesText);
    const slots = buildEvenTagSlots(entries, tagDensity);

    const cellW = innerW / cols;
    const cellH = innerH / rows;
    const holeR = is24Up ? 4.2 : 5.5;
    const holeOffsetY = is24Up ? 19 : 27;
    const tagInset = is24Up ? 6 : 9;
    const bandHeight = is24Up ? 32 : 46;

    return (
      <g>
        {/* Individual Cut-Out Price Tags */}
        {slots.map((slot, index) => {
          const col = index % cols;
          const row = Math.floor(index / cols);
          const cellX = innerX + col * cellW;
          const cellY = innerY + row * cellH;
          const cellCenterX = cellX + cellW / 2;
          const holeCy = cellY + holeOffsetY;

          const priceZoneTop = palette.tagBandFill
            ? cellY + tagInset + bandHeight
            : holeCy + holeR + (is24Up ? 6 : 10);
          const priceZoneBottom = cellY + cellH - tagInset;
          const priceCenterY = (priceZoneTop + priceZoneBottom) / 2;

          const maxPriceW = cellW - (is24Up ? 22 : 30);
          const priceFontSize = slot.isBlank
            ? 0
            : fitFontSize(
                slot.label,
                maxPriceW,
                is24Up ? 36 : 52,
                is24Up ? 15 : 20,
                themeId === 'craft-market' ? 0.58 : 0.62
              );
          const priceBaselineY = priceCenterY + priceFontSize * 0.35;

          const blankLineW = cellW * 0.56;
          const blankLineY = priceCenterY + (is24Up ? 10 : 14);

          return (
            <g key={`tag-${index}`}>
              {/* Bright Alert Top Yellow Header Block & Red Accent Bar */}
              {palette.tagBandFill ? (
                <>
                  <rect
                    x={cellX + tagInset}
                    y={cellY + tagInset}
                    width={cellW - tagInset * 2}
                    height={bandHeight}
                    fill={palette.tagBandFill}
                  />
                  {palette.tagBandAccent ? (
                    <rect
                      x={cellX + tagInset}
                      y={cellY + tagInset + bandHeight - 3}
                      width={cellW - tagInset * 2}
                      height={3}
                      fill={palette.tagBandAccent}
                    />
                  ) : null}
                </>
              ) : null}

              {/* Craft Market Rustic Double-Frame Tag Border */}
              {themeId === 'craft-market' ? (
                <>
                  <rect
                    x={cellX + tagInset}
                    y={cellY + tagInset}
                    width={cellW - tagInset * 2}
                    height={cellH - tagInset * 2}
                    fill="none"
                    stroke={palette.outerStroke}
                    strokeWidth={1.1}
                  />
                  <rect
                    x={cellX + tagInset + 3}
                    y={cellY + tagInset + 3}
                    width={cellW - (tagInset + 3) * 2}
                    height={cellH - (tagInset + 3) * 2}
                    fill="none"
                    stroke={palette.innerStroke ?? '#9E3B2E'}
                    strokeWidth={0.55}
                  />
                </>
              ) : null}

              {/* Hole-Punch Guide Circle */}
              <circle
                cx={cellCenterX}
                cy={holeCy}
                r={holeR}
                fill={palette.holeFill}
                stroke={palette.holeStroke}
                strokeWidth={1.1}
              />

              {/* Bold Price Text or Clean Write-In Line for Blank Tags */}
              {slot.isBlank ? (
                <line
                  x1={cellCenterX - blankLineW / 2}
                  y1={blankLineY}
                  x2={cellCenterX + blankLineW / 2}
                  y2={blankLineY}
                  stroke={palette.tagBlankLineStroke}
                  strokeWidth={is24Up ? 1.5 : 2}
                />
              ) : (
                <text
                  x={cellCenterX}
                  y={priceBaselineY}
                  fill={palette.tagPriceFill}
                  fontFamily={palette.displayFont}
                  fontSize={priceFontSize}
                  fontWeight={700}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                >
                  {slot.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Shared Outer Dashed Cut Frame */}
        <rect
          x={innerX}
          y={innerY}
          width={innerW}
          height={innerH}
          fill="none"
          stroke={palette.cutLineStroke}
          strokeWidth={0.9}
          strokeDasharray="4 4"
        />

        {/* Shared Internal Vertical Dashed Cut Lines */}
        {Array.from({ length: cols - 1 }, (_, i) => {
          const x = innerX + (i + 1) * cellW;
          return (
            <line
              key={`v-cut-${i}`}
              x1={x}
              y1={innerY}
              x2={x}
              y2={innerY + innerH}
              stroke={palette.cutLineStroke}
              strokeWidth={0.9}
              strokeDasharray="4 4"
            />
          );
        })}

        {/* Shared Internal Horizontal Dashed Cut Lines */}
        {Array.from({ length: rows - 1 }, (_, i) => {
          const y = innerY + (i + 1) * cellH;
          return (
            <line
              key={`h-cut-${i}`}
              x1={innerX}
              y1={y}
              x2={innerX + innerW}
              y2={y}
              stroke={palette.cutLineStroke}
              strokeWidth={0.9}
              strokeDasharray="4 4"
            />
          );
        })}
      </g>
    );
  };

  const ariaLabel =
    mode === 'poster'
      ? `${(headline.trim() || 'Yard Sale').toUpperCase()} directional poster`
      : `${tagDensity}-up cut-out price tags sheet`;

  return (
    <div
      key={`${mode}-${paper.id}-${widthPt}x${heightPt}`}
      className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_2px_12px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/5`}
    >
      <svg
        ref={(el) => onRegisterSvg(0, el)}
        xmlns="http://www.w3.org/2000/svg"
        width={widthPt}
        height={heightPt}
        viewBox={`0 0 ${widthPt} ${heightPt}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-auto block"
        role="img"
        aria-label={ariaLabel}
      >
        {/* Full-bleed flat sheet background */}
        <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

        {mode === 'poster' ? renderPosterContent() : renderPriceTagsContent()}

        {/* Conditional Free-Tier Footer Watermark (never rendered on Pro themes or Pro tier) */}
        {showFreeWatermark ? (
          <text
            x={centerX}
            y={heightPt - 16}
            fill="#8C8C8C"
            fontFamily='"Helvetica", Arial, sans-serif'
            fontSize={8}
            fontWeight={400}
            letterSpacing={0.4}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            PrintReadyTool.com
          </text>
        ) : null}
      </svg>
    </div>
  );
}

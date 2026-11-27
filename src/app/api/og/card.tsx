/* eslint-disable @next/next/no-img-element */
import React from 'react';
import type {DayModel, HourKind} from '@/lib/schedule';
import {formatHourRange} from '@/lib/schedule';

/**
 * Open Graph card (1200×630) rendered with next/og (Satori).
 * Satori rules: every element with several children needs display:flex,
 * no CSS grid, no external stylesheets.
 */

export const OG_SIZE = {width: 1200, height: 630};

export interface OgRow {
    city: string;
    meta: string;
    time: string;
    meridiem: string;
    dayTag?: string;
    isBase?: boolean;
    cells?: HourKind[];
}

export interface OgCardData {
    dateLabel?: string;
    hero?: {time: string; meridiem: string; city: string; abbr: string};
    rows: OgRow[];
    more: number;
    markerPct?: number;
    footer?: string;
    footerTone?: 'teal' | 'muted';
}

const C = {
    bg: '#0B1120',
    panel: '#111827',
    border: '#1F2A3C',
    ink: '#F1F5F9',
    muted: '#94A3B8',
    faint: '#64748B',
    accent: '#C2410C',
    accentSoft: '#FDBA74',
    teal: '#2DD4BF',
    tealBg: 'rgba(20,184,166,0.12)',
    tealBorder: '#134E4A',
    amber: '#FBBF24',
};

const CELL: Record<HourKind, string> = {work: '#3B82F6', edge: '#334155', night: '#0A0F1A'};
const CELL_BASE_WORK = '#F97316';

const MAX_ROWS = 5;

export function cardFromModel(model: DayModel): OgCardData {
    const base = model.rows[0];
    if (!base || !model.selected) return {rows: [], more: 0};

    const rows: OgRow[] = model.rows.slice(0, MAX_ROWS).map((r) => ({
        city: r.city,
        meta: `${r.abbr} · ${r.offsetLabel}`,
        time: r.time,
        meridiem: r.meridiem,
        dayTag: r.dayDiff === 1 ? r.dateTime.toFormat('ccc') + ' · next day' : r.dayDiff === -1 ? r.dateTime.toFormat('ccc') + ' · prev day' : undefined,
        isBase: r.isBase,
        cells: r.cells.map((c) => c.kind),
    }));

    let footer: string | undefined;
    let footerTone: OgCardData['footerTone'] = 'muted';
    if (model.best && model.best.count > 0) {
        footer = `Best time to meet: ${formatHourRange(model.best.start, model.best.end)} ${base.abbr}`;
        footerTone = 'teal';
    } else if (model.best) {
        footer = 'No shared working hours on this day';
    }

    return {
        dateLabel: model.selected.setLocale('en-US').toFormat('cccc, LLLL d, yyyy'),
        hero: {time: base.time, meridiem: base.meridiem, city: base.city, abbr: base.abbr},
        rows,
        more: Math.max(0, model.rows.length - MAX_ROWS),
        markerPct: (model.minutes / 1440) * 100,
        footer,
        footerTone,
    };
}

function Brand() {
    return (
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div
                style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: C.ink,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.bg} strokeWidth="2.2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18" />
                    <path d="M12 7v5l3 2" />
                </svg>
            </div>
            <span style={{fontSize: 30, fontWeight: 700, letterSpacing: -0.5, color: C.ink}}>Timeline</span>
        </div>
    );
}

function Strip({cells, isBase, markerPct}: {cells: HourKind[]; isBase?: boolean; markerPct?: number}) {
    return (
        <div style={{display: 'flex', position: 'relative', width: '100%', height: 14}}>
            <div style={{display: 'flex', width: '100%', height: 14, gap: 3}}>
                {cells.map((k, i) => (
                    <div
                        key={i}
                        style={{
                            flex: 1,
                            height: 14,
                            borderRadius: i === 0 ? '7px 3px 3px 7px' : i === cells.length - 1 ? '3px 7px 7px 3px' : 3,
                            background: k === 'work' && isBase ? CELL_BASE_WORK : CELL[k],
                        }}
                    />
                ))}
            </div>
            {markerPct !== undefined && (
                <div
                    style={{
                        position: 'absolute',
                        left: `${markerPct}%`,
                        top: -5,
                        width: 4,
                        height: 24,
                        marginLeft: -2,
                        borderRadius: 2,
                        background: '#FFFFFF',
                        boxShadow: '0 0 0 2px rgba(11,17,32,0.8)',
                    }}
                />
            )}
        </div>
    );
}

export function OgCard({data}: {data: OgCardData}) {
    const {hero, rows} = data;

    if (!hero || rows.length === 0) {
        return (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: 64,
                    background: C.bg,
                    color: C.ink,
                    fontFamily: 'Inter',
                }}
            >
                <Brand />
                <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
                    <span style={{fontSize: 72, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05}}>
                        Compare time zones at a glance
                    </span>
                    <span style={{fontSize: 32, color: C.muted}}>
                        Line up your cities, see day and night on a map, and find the best time to meet.
                    </span>
                </div>
            </div>
        );
    }

    return (
        <div
            style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                gap: 40,
                padding: 52,
                background: C.bg,
                color: C.ink,
                fontFamily: 'Inter',
            }}
        >
            {/* Left: the base time */}
            <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 400}}>
                <Brand />
                <div style={{display: 'flex', flexDirection: 'column'}}>
                    {data.dateLabel && <span style={{fontSize: 24, color: C.muted, marginBottom: 12}}>{data.dateLabel}</span>}
                    <div style={{display: 'flex', alignItems: 'flex-end', gap: 14}}>
                        <span style={{fontSize: 124, fontWeight: 700, letterSpacing: -5, lineHeight: 0.9}}>{hero.time}</span>
                        <span style={{fontSize: 40, fontWeight: 700, color: C.muted, paddingBottom: 6}}>{hero.meridiem}</span>
                    </div>
                    <span style={{fontSize: 40, fontWeight: 700, color: C.accentSoft, marginTop: 18, letterSpacing: -0.5}}>
                        in {hero.city}
                    </span>
                    <span style={{fontSize: 22, color: C.faint, marginTop: 4}}>{hero.abbr}</span>
                </div>
                {data.footer ? (
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: '14px 18px',
                            borderRadius: 16,
                            border: `2px solid ${data.footerTone === 'teal' ? C.tealBorder : C.border}`,
                            background: data.footerTone === 'teal' ? C.tealBg : C.panel,
                            color: data.footerTone === 'teal' ? C.teal : C.muted,
                            fontSize: 22,
                            fontWeight: 700,
                        }}
                    >
                        {data.footer}
                    </div>
                ) : (
                    <div style={{display: 'flex'}} />
                )}
            </div>

            {/* Right: every city */}
            <div
                style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 18,
                    padding: '28px 32px',
                    borderRadius: 28,
                    background: C.panel,
                    border: `2px solid ${C.border}`,
                }}
            >
                {rows.map((r, i) => (
                    <div key={i} style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16}}>
                            <div style={{display: 'flex', flexDirection: 'column', minWidth: 0}}>
                                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                                    <span style={{fontSize: 28, fontWeight: 700, letterSpacing: -0.3}}>{r.city}</span>
                                    {r.isBase && (
                                        <span
                                            style={{
                                                fontSize: 15,
                                                fontWeight: 700,
                                                color: '#FFFFFF',
                                                background: C.accent,
                                                padding: '3px 10px',
                                                borderRadius: 999,
                                            }}
                                        >
                                            Base
                                        </span>
                                    )}
                                </div>
                                <span style={{fontSize: 18, color: C.muted}}>{r.meta}</span>
                            </div>
                            <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end'}}>
                                <div style={{display: 'flex', alignItems: 'flex-end', gap: 6}}>
                                    <span style={{fontSize: 38, fontWeight: 700, letterSpacing: -1, lineHeight: 1}}>{r.time}</span>
                                    <span style={{fontSize: 18, fontWeight: 700, color: C.muted, paddingBottom: 3}}>{r.meridiem}</span>
                                </div>
                                {r.dayTag && <span style={{fontSize: 16, fontWeight: 700, color: C.amber}}>{r.dayTag}</span>}
                            </div>
                        </div>
                        {r.cells && <Strip cells={r.cells} isBase={r.isBase} markerPct={data.markerPct} />}
                    </div>
                ))}
                {data.more > 0 && (
                    <span style={{fontSize: 20, color: C.muted}}>
                        + {data.more} more {data.more === 1 ? 'city' : 'cities'}
                    </span>
                )}
            </div>
        </div>
    );
}

let fontsPromise: Promise<{name: string; data: ArrayBuffer; weight: 500 | 700; style: 'normal'}[]> | undefined;

/** Inter (OFL), bundled so image generation never depends on a network fetch. */
export function loadFonts() {
    if (!fontsPromise) {
        fontsPromise = Promise.all([
            fetch(new URL('./fonts/inter-latin-500-normal.woff', import.meta.url)).then((r) => r.arrayBuffer()),
            fetch(new URL('./fonts/inter-latin-700-normal.woff', import.meta.url)).then((r) => r.arrayBuffer()),
        ])
            .then(([regular, bold]) => [
                {name: 'Inter', data: regular, weight: 500 as const, style: 'normal' as const},
                {name: 'Inter', data: bold, weight: 700 as const, style: 'normal' as const},
            ])
            .catch(() => {
                fontsPromise = undefined;
                return [];
            });
    }
    return fontsPromise;
}

'use client';

import React from 'react';
import type {DayModel, WorkHours, ZoneRow} from '@/lib/schedule';
import {formatHour, formatHourRange} from '@/lib/schedule';
import AddCity from './AddCity';
import {Alert, Close, Home, Moon, Sun, Users} from './icons';

interface TimelinePanelProps {
    model: DayModel;
    workHours: WorkHours;
    highlightZone?: string;
    onScrub: (minutes: number) => void;
    onSetBase: (row: ZoneRow) => void;
    onRemove: (raw: string) => void;
    onAdd: (value: string) => boolean;
    /** When set, the legend lets the user edit working hours */
    onWorkHoursChange?: (workHours: WorkHours) => void;
}

const RULER = Array.from({length: 24}, (_, i) =>
    i % 3 === 0 ? (i === 0 ? '12a' : i === 12 ? '12p' : `${i % 12}${i < 12 ? 'a' : 'p'}`) : '',
);

function pct(minutes: number) {
    return `${(minutes / 1440) * 100}%`;
}

function Marker({minutes}: {minutes: number}) {
    return <span className="tl-marker" aria-hidden="true" style={{left: pct(minutes)}} />;
}

export default function TimelinePanel({
    model,
    workHours,
    highlightZone,
    onScrub,
    onSetBase,
    onRemove,
    onAdd,
    onWorkHoursChange,
}: TimelinePanelProps) {
    const {rows, best, overlap, minutes, selected, invalid} = model;
    const base = rows[0];
    const rowRefs = React.useRef<Record<string, HTMLLIElement | null>>({});
    const listRef = React.useRef<HTMLUListElement>(null);
    const prevTops = React.useRef<Map<string, number>>(new Map());
    const orderKey = rows.map((r) => r.zone).join('|');

    // FLIP animation: when the order changes (e.g. "Set base" moves a row to
    // the top), slide each row from where it was to where it is now.
    React.useLayoutEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const listTop = list.getBoundingClientRect().top;
        const tops = new Map<string, number>();
        for (const zone of orderKey.split('|')) {
            const el = rowRefs.current[zone];
            if (el) tops.set(zone, el.getBoundingClientRect().top - listTop);
        }
        const prev = prevTops.current;
        prevTops.current = tops;
        if (prev.size === 0 || typeof list.animate !== 'function') return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Only a pure reorder (same cities) gets the "lift" treatment.
        const reordered = prev.size === tops.size && Array.from(tops.keys()).every((z) => prev.has(z));
        let maxRise = 0;
        tops.forEach((top, zone) => {
            const before = prev.get(zone);
            if (before !== undefined) maxRise = Math.max(maxRise, before - top);
        });

        tops.forEach((top, zone) => {
            const before = prev.get(zone);
            const el = rowRefs.current[zone];
            if (before === undefined || !el) return;
            const dy = before - top;
            if (Math.abs(dy) < 1) return;
            const rising = reordered && dy === maxRise && dy > 0;
            if (reduceMotion) {
                // No movement for reduced-motion users: a short fade marks the row that changed place.
                if (rising) el.animate([{opacity: 0.35}, {opacity: 1}], {duration: 250, easing: 'ease-out'});
                return;
            }
            // Ease-in-out and long enough that the slide reads as movement, not a jump.
            const timing = {duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)'};
            if (rising) {
                // The row heading to the top lifts above the others while it moves.
                el.style.zIndex = '2';
                el.animate(
                    [
                        {transform: `translateY(${dy}px) scale(1.01)`, boxShadow: '0 16px 36px rgba(15, 23, 42, 0.22)'},
                        {transform: 'translateY(0) scale(1)', boxShadow: '0 0 0 rgba(15, 23, 42, 0)'},
                    ],
                    timing,
                ).onfinish = () => {
                    el.style.zIndex = '';
                };
            } else {
                el.animate([{transform: `translateY(${dy}px)`}, {transform: 'translateY(0)'}], timing);
            }
        });
    }, [orderKey]);

    // Scroll the row for a clicked map pin into view
    React.useEffect(() => {
        if (highlightZone) rowRefs.current[highlightZone]?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    }, [highlightZone]);

    const workLabel = `${formatHour(workHours.start)} – ${formatHour(workHours.end)}`;
    const currentHour = Math.floor(minutes / 60);
    const workingNow = overlap[currentHour] ?? 0;

    if (!base || !selected) {
        return (
            <section className="tl-panel tl-panel--empty" aria-label="Compare times">
                {invalid.length > 0 && <InvalidNotice invalid={invalid} onRemove={onRemove} />}
                <div className="tl-empty">
                    <h2 className="tl-empty__title">Compare time zones at a glance</h2>
                    <p className="tl-empty__text">
                        Add the cities you work with. The first one becomes your base city, and everything else lines up against
                        its day.
                    </p>
                </div>
                <AddCity existing={[]} onAdd={onAdd} autoFocus />
            </section>
        );
    }

    const bestLabel = best ? `${formatHourRange(best.start, best.end)} ${base.abbr}` : '';

    return (
        <section className="tl-panel" aria-label="Compare times">
            <div className="tl-panel__head">
                <div className="tl-selected">
                    <span className="tl-eyebrow">Selected time · {base.city}</span>
                    <div className="tl-selected__time">
                        <span className="tl-display">{base.time}</span>
                        <span className="tl-selected__suffix">
                            {base.meridiem} {base.abbr}
                        </span>
                    </div>
                </div>

                {best && (
                    <div className={`tl-best${best.count === 0 ? ' tl-best--none' : ''}`}>
                        <Users size={20} />
                        <div className="tl-best__text">
                            {best.count === 0 ? (
                                <>
                                    <strong>No shared working hours</strong>
                                    <span>Nobody overlaps between {workLabel} on this day</span>
                                </>
                            ) : (
                                <>
                                    <strong>Best time to meet: {bestLabel}</strong>
                                    <span>
                                        {best.count === best.total
                                            ? 'Everyone is inside working hours'
                                            : `${best.count} of ${best.total} cities inside working hours`}
                                    </span>
                                </>
                            )}
                        </div>
                        {best.count > 0 && (
                            <button type="button" className="tl-btn tl-btn--teal" onClick={() => onScrub(best.start * 60)}>
                                Jump to it
                            </button>
                        )}
                    </div>
                )}
            </div>

            {invalid.length > 0 && <InvalidNotice invalid={invalid} onRemove={onRemove} />}

            {/* Scrubber */}
            <div className="tl-grid-row tl-scrub-row">
                <p className="tl-col-info tl-help">Drag along the hours, or click any hour, to change the time for every city.</p>
                <div className="tl-col-strip tl-scrub">
                    <div className="tl-ruler" aria-hidden="true">
                        {RULER.map((label, i) => (
                            <span key={i} className={label ? 'tl-ruler__tick' : undefined}>
                                {label}
                            </span>
                        ))}
                    </div>
                    <input
                        className="tl-scrub__input"
                        type="range"
                        min={0}
                        max={1439}
                        step={15}
                        value={minutes}
                        onChange={(e) => onScrub(Number(e.target.value))}
                        aria-label={`Selected time in ${base.city}`}
                        aria-valuetext={`${base.time} ${base.meridiem}`}
                    />
                    <span className="tl-scrub__thumb" style={{left: pct(minutes)}} aria-hidden="true">
                        {base.time} {base.meridiem}
                    </span>
                </div>
                <span className="tl-col-actions" />
            </div>

            {/* Overlap */}
            {rows.length > 1 && (
                <div className="tl-grid-row tl-overlap-row">
                    <span className="tl-col-info tl-overlap__label">
                        <span className="tl-dot tl-dot--teal" aria-hidden="true" />
                        Shared working hours
                    </span>
                    <div className="tl-col-strip tl-overlap">
                        <div className="tl-overlap__bars">
                            {overlap.map((count, i) => (
                                <span
                                    key={i}
                                    className={`tl-overlap__bar${
                                        count === rows.length ? ' is-all' : count >= Math.max(2, rows.length - 1) ? ' is-most' : ''
                                    }`}
                                    title={`${formatHour(i)}: ${count} of ${rows.length} in working hours`}
                                />
                            ))}
                        </div>
                        <Marker minutes={minutes} />
                    </div>
                    <span className="tl-col-actions tl-overlap__count">
                        {workingNow} of {rows.length} working
                    </span>
                </div>
            )}

            {/* City rows */}
            <ul className="tl-rows" ref={listRef}>
                {rows.map((row) => (
                    <li
                        key={row.zone}
                        ref={(el) => {
                            rowRefs.current[row.zone] = el;
                        }}
                        className={`tl-grid-row tl-row${row.isBase ? ' tl-row--base' : ''}${
                            row.zone === highlightZone ? ' tl-row--highlight' : ''
                        }`}
                    >
                        <div className="tl-col-info tl-row__info">
                            <span className={`tl-row__icon${row.isDaytime ? ' is-day' : ' is-night'}`}>
                                {row.isDaytime ? <Sun size={20} /> : <Moon size={20} />}
                                <span className="tl-visually-hidden">{row.isDaytime ? 'Daytime' : 'Night-time'}</span>
                            </span>
                            <div className="tl-row__name">
                                <span className="tl-row__city">
                                    <span className="tl-truncate" title={row.zone}>
                                        {row.city}
                                    </span>
                                    {row.isBase && <span className="tl-pill tl-pill--accent">Base</span>}
                                </span>
                                <span className="tl-row__meta tl-truncate">
                                    {row.abbr} · {row.offsetLabel}
                                </span>
                            </div>
                            <div className="tl-row__clock">
                                <span>
                                    <span className="tl-row__time">{row.time}</span>
                                    <span className="tl-row__ampm">{row.meridiem}</span>
                                </span>
                                <span className={`tl-row__date${row.dayDiff !== 0 ? ' is-shifted' : ''}`}>
                                    {row.dateLabel}
                                    {row.dayDiff === 1 ? ' · next day' : row.dayDiff === -1 ? ' · previous day' : ''}
                                </span>
                            </div>
                        </div>

                        <div className="tl-col-strip tl-strip">
                            <div className="tl-strip__cells">
                                {row.cells.map((cell) => (
                                    <button
                                        key={cell.index}
                                        type="button"
                                        tabIndex={-1}
                                        className={`tl-cell tl-cell--${cell.kind}${row.isBase ? ' tl-cell--base' : ''}${
                                            cell.isNewDay ? ' tl-cell--newday' : ''
                                        }`}
                                        onClick={() => onScrub(cell.index * 60)}
                                        aria-label={`Set time to ${formatHour(cell.index)} in ${base.city}`}
                                    >
                                        {cell.label}
                                    </button>
                                ))}
                            </div>
                            <Marker minutes={minutes} />
                        </div>

                        <div className="tl-col-actions tl-row__actions">
                            {!row.isBase && (
                                <>
                                    <button
                                        type="button"
                                        className="tl-btn tl-btn--ghost tl-btn--sm"
                                        onClick={() => onSetBase(row)}
                                        aria-label={`Make ${row.city} the base city`}
                                    >
                                        <Home size={16} />
                                        <span className="tl-hide-sm">Set base</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="tl-iconbtn tl-iconbtn--flat tl-iconbtn--sm"
                                        onClick={() => onRemove(row.raw)}
                                        aria-label={`Remove ${row.city}`}
                                    >
                                        <Close size={16} />
                                    </button>
                                </>
                            )}
                        </div>
                    </li>
                ))}
            </ul>

            <div className="tl-legend">
                <span>
                    <i className="tl-swatch tl-swatch--work" aria-hidden="true" />
                    {onWorkHoursChange ? (
                        <WorkHoursPicker workHours={workHours} onChange={onWorkHoursChange} />
                    ) : (
                        <>Working hours ({workLabel})</>
                    )}
                </span>
                <span>
                    <i className="tl-swatch tl-swatch--edge" aria-hidden="true" />
                    Morning / evening
                </span>
                <span>
                    <i className="tl-swatch tl-swatch--night" aria-hidden="true" />
                    Night
                </span>
            </div>

            <AddCity existing={rows.map((r) => r.zone)} at={selected} onAdd={onAdd} />
        </section>
    );
}

function WorkHoursPicker({workHours, onChange}: {workHours: WorkHours; onChange: (w: WorkHours) => void}) {
    const {start, end} = workHours;
    return (
        <>
            Working hours
            <select aria-label="Working hours start" value={start} onChange={(e) => onChange({start: Number(e.target.value), end})}>
                {Array.from({length: 24}, (_, h) => (
                    <option key={h} value={h} disabled={h === end}>
                        {formatHour(h)}
                    </option>
                ))}
            </select>
            –
            <select aria-label="Working hours end" value={end} onChange={(e) => onChange({start, end: Number(e.target.value)})}>
                {Array.from({length: 24}, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h} disabled={h === start}>
                        {formatHour(h)}
                    </option>
                ))}
            </select>
        </>
    );
}

function InvalidNotice({invalid, onRemove}: {invalid: string[]; onRemove: (raw: string) => void}) {
    return (
        <div className="tl-notice" role="alert">
            <Alert size={18} />
            <span>
                Couldn’t find {invalid.length > 1 ? 'these time zones' : 'this time zone'}:
            </span>
            {invalid.map((raw, i) => (
                <span key={`${raw}-${i}`} className="tl-notice__item">
                    “{raw}”
                    <button type="button" className="tl-notice__remove" onClick={() => onRemove(raw)} aria-label={`Remove ${raw}`}>
                        <Close size={14} />
                    </button>
                </span>
            ))}
        </div>
    );
}

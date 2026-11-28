'use client';

import './TimelineMap.css';
import React from 'react';
import {DateTime} from 'luxon';
import {findClosestTimezone} from '@/lib/timezone';
import {buildDayModel, DEFAULT_WORK_HOURS, type WorkHours, type ZoneRow} from '@/lib/schedule';
import {Pin} from '@/lib/types';
import MapView from './timeline/MapView';
import Toolbar from './timeline/Toolbar';
import TimelinePanel from './timeline/TimelinePanel';

export type {Pin};
export type {WorkHours, ZoneRow};

export interface TimelineConfig {
    fromZone: string;
    toZones: string[];
    time?: string;
    date?: string;
}

export interface TimelineMapProps {
    fromZone: string;
    toZones: string[];
    time?: string;
    date?: string;
    theme?: 'light' | 'dark' | 'auto';
    terminator?: boolean;
    /** Show the toolbar and the timeline panel. When false, renders a full-height map only. */
    showControls?: boolean;
    /** Working hours used for shading and the "best time to meet" finder. Default 9–17. */
    workHours?: WorkHours;
    /** Called when the user edits working hours. Pass to persist them. */
    onWorkHoursChange?: (workHours: WorkHours) => void;
    /** Rendered at the start of the toolbar (e.g. your logo). */
    header?: React.ReactNode;
    /** Link shown in the toolbar's copy-link field. Hidden when omitted. */
    shareUrl?: string | ((config: TimelineConfig) => string);
    onPinClick?: (pin: Pin) => void;
    onConfigChange?: (config: TimelineConfig) => void;
    onThemeChange?: (theme: 'light' | 'dark') => void;
}

const sameConfig = (a: TimelineConfig, b: TimelineConfig) =>
    a.fromZone === b.fromZone &&
    a.time === b.time &&
    a.date === b.date &&
    a.toZones.length === b.toZones.length &&
    a.toZones.every((z, i) => z === b.toZones[i]);

function systemTheme(): 'light' | 'dark' {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Resolve 'auto' against prefers-color-scheme and follow changes. */
function useEffectiveTheme(theme: 'light' | 'dark' | 'auto'): 'light' | 'dark' {
    const [system, setSystem] = React.useState<'light' | 'dark'>(systemTheme);

    React.useEffect(() => {
        if (theme !== 'auto') return;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (e: MediaQueryListEvent) => setSystem(e.matches ? 'dark' : 'light');
        setSystem(mq.matches ? 'dark' : 'light');
        mq.addEventListener('change', handler);
        return () => mq.removeEventListener('change', handler);
    }, [theme]);

    return theme === 'auto' ? system : theme;
}

/** Re-render every 30 s while following the clock, so "now" stays current. */
function useClock(enabled: boolean): DateTime {
    const [now, setNow] = React.useState(() => DateTime.now());
    React.useEffect(() => {
        if (!enabled) return;
        setNow(DateTime.now());
        const id = setInterval(() => setNow(DateTime.now()), 30_000);
        return () => clearInterval(id);
    }, [enabled]);
    return now;
}

function rowToPin(row: ZoneRow): Pin {
    return {
        name: row.zone,
        latitude: row.latitude,
        longitude: row.longitude,
        time: row.dateTime.toFormat('yyyy-MM-dd HH:mm z'),
        date: row.dateTime.toISO() || '',
        dateTime: row.dateTime,
        isFrom: row.isBase,
    };
}

/**
 * Standalone TimelineMap component — no Next.js dynamic() wrapper required.
 * Works controlled (pass onConfigChange and feed the config back in) or
 * uncontrolled (it keeps its own state, seeded from props).
 */
export default function TimelineMap({
    fromZone,
    toZones,
    time,
    date,
    theme = 'light',
    terminator: showTerminator = false,
    showControls = true,
    workHours: workHoursProp = DEFAULT_WORK_HOURS,
    header,
    shareUrl,
    onPinClick,
    onConfigChange,
    onThemeChange,
    onWorkHoursChange,
}: TimelineMapProps) {
    const [config, setConfig] = React.useState<TimelineConfig>({fromZone, toZones, time, date});

    // Follow prop changes from the parent
    React.useEffect(() => {
        const next = {fromZone, toZones, time, date};
        setConfig((prev) => (sameConfig(prev, next) ? prev : next));
    }, [fromZone, toZones, time, date]);

    const [themeChoice, setThemeChoice] = React.useState(theme);
    React.useEffect(() => setThemeChoice(theme), [theme]);
    const effectiveTheme = useEffectiveTheme(themeChoice);
    const dark = effectiveTheme === 'dark';

    const [workHours, setWorkHours] = React.useState(workHoursProp);
    React.useEffect(() => setWorkHours(workHoursProp), [workHoursProp]);
    const changeWorkHours = (next: WorkHours) => {
        setWorkHours(next);
        onWorkHoursChange?.(next);
    };

    const [highlightZone, setHighlightZone] = React.useState<string>();

    const isLive = !config.time && !config.date;
    const now = useClock(isLive);

    const model = React.useMemo(
        () => buildDayModel(config.fromZone, config.toZones, {time: config.time, date: config.date, workHours, now}),
        [config, workHours, now],
    );

    const update = React.useCallback(
        (next: TimelineConfig) => {
            setConfig(next);
            onConfigChange?.(next);
        },
        [onConfigChange],
    );

    const allRaw = config.fromZone ? [config.fromZone, ...config.toZones] : config.toZones;
    const dayStart = model.dayStart;
    const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

    const handlers = {
        scrub: (minutes: number) => {
            update({...config, time: hhmm(minutes), date: config.date ?? dayStart?.toISODate() ?? undefined});
        },
        shiftDay: (days: number) => {
            if (!dayStart) return;
            update({...config, date: dayStart.plus({days}).toISODate() ?? undefined, time: config.time ?? hhmm(model.minutes)});
        },
        pickDate: (iso: string) => update({...config, date: iso, time: config.time ?? hhmm(model.minutes)}),
        now: () => update({...config, time: undefined, date: undefined}),
        setBase: (row: ZoneRow) => {
            setHighlightZone(row.zone);
            const rest = allRaw.filter((z) => z !== row.raw);
            const pinned = !isLive;
            update({
                fromZone: row.raw,
                toZones: rest,
                time: pinned ? row.dateTime.toFormat('HH:mm') : undefined,
                date: pinned ? row.dateTime.toISODate() ?? undefined : undefined,
            });
        },
        remove: (raw: string) => {
            const idx = allRaw.indexOf(raw);
            if (idx === -1) return;
            const next = allRaw.filter((_, i) => i !== idx);
            const [nextFrom = '', ...nextTo] = next;
            update({...config, fromZone: nextFrom, toZones: nextTo});
        },
        add: (value: string): boolean => {
            const zone = findClosestTimezone(value);
            if (!zone) return false;
            if (model.rows.some((r) => r.zone === zone)) {
                setHighlightZone(zone);
                return true;
            }
            if (!config.fromZone) update({...config, fromZone: value});
            else update({...config, toZones: [...config.toZones, value]});
            return true;
        },
        toggleTheme: () => {
            const next = dark ? 'light' : 'dark';
            setThemeChoice(next);
            onThemeChange?.(next);
        },
        pinClick: (row: ZoneRow) => {
            setHighlightZone(row.zone);
            onPinClick?.(rowToPin(row));
        },
    };

    // Clear the pin/row highlight after a moment
    React.useEffect(() => {
        if (!highlightZone) return;
        const id = setTimeout(() => setHighlightZone(undefined), 2400);
        return () => clearTimeout(id);
    }, [highlightZone]);

    const resolvedShareUrl = typeof shareUrl === 'function' ? shareUrl(config) : shareUrl;
    const isToday = !!dayStart && dayStart.hasSame(now.setZone(dayStart.zone), 'day');

    const map = (
        <div className="tl-map">
            <MapView
                rows={model.rows}
                time={model.selected?.toJSDate()}
                showTerminator={showTerminator}
                dark={dark}
                highlightZone={highlightZone}
                onPinClick={handlers.pinClick}
            />
            {showControls && showTerminator && (
                <div className="tl-map__badge" aria-hidden="true">
                    <span className="tl-map__sun" />
                    Day and night at the selected time
                </div>
            )}
        </div>
    );

    if (!showControls) {
        return <div className={`timeline-map timeline-map--${effectiveTheme} timeline-map--bare`}>{map}</div>;
    }

    return (
        <div className={`timeline-map timeline-map--${effectiveTheme}`}>
            <Toolbar
                header={header}
                dateLabel={(model.selected ?? now).setLocale('en-US').toFormat('ccc, LLL d, yyyy')}
                isoDate={(dayStart ?? now).toISODate() ?? ''}
                isToday={isToday}
                isLive={isLive}
                shareUrl={resolvedShareUrl}
                dark={dark}
                onPrevDay={() => handlers.shiftDay(-1)}
                onNextDay={() => handlers.shiftDay(1)}
                onPickDate={handlers.pickDate}
                onNow={handlers.now}
                onToggleTheme={handlers.toggleTheme}
            />
            <main className="tl-shell">
                {map}
                <TimelinePanel
                    model={model}
                    workHours={workHours}
                    highlightZone={highlightZone}
                    onScrub={handlers.scrub}
                    onSetBase={handlers.setBase}
                    onRemove={handlers.remove}
                    onAdd={handlers.add}
                    onWorkHoursChange={changeWorkHours}
                />
                <p className="tl-footnote">Times follow each city’s official time-zone rules, including daylight saving.</p>
            </main>
        </div>
    );
}

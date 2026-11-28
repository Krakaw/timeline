'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type {TimelineConfig, WorkHours} from '@/components/TimelineMap';
import {DEFAULT_WORK_HOURS} from '@/lib/schedule';
import {Globe} from '@/components/timeline/icons';

// TimelineMap uses Leaflet which requires browser APIs — disable SSR.
const TimelineMap = dynamic(() => import('@/components/TimelineMap'), {
    ssr: false,
    loading: () => <div className="tl-loading" aria-busy="true" aria-label="Loading map" />,
});

interface Props {
    fromZone: string;
    toZones: string[];
    time?: string;
    date?: string;
}

type ThemeChoice = 'light' | 'dark' | 'auto';
const THEME_KEY = 'timeline-theme';
const WORK_HOURS_KEY = 'timeline-work-hours';

function isWorkHours(v: unknown): v is WorkHours {
    const w = v as WorkHours;
    return (
        Number.isInteger(w?.start) && Number.isInteger(w?.end) &&
        w.start >= 0 && w.start <= 23 && w.end >= 1 && w.end <= 24 && w.start !== w.end
    );
}

function buildPath({fromZone, toZones, time, date}: TimelineConfig): string {
    const parts: string[] = [];
    if (fromZone) parts.push(fromZone);
    parts.push(...toZones);
    if (date) parts.push(date);
    if (time) parts.push(time);
    if (parts.length === 0) return '/';
    return '/' + parts.map((p) => encodeURIComponent(p).replace(/%3A/gi, ':')).join('/');
}

function Brand() {
    return (
        <a href="/" className="tl-brand">
            <span className="tl-brand__mark">
                <Globe size={18} />
            </span>
            <span className="tl-brand__name">Timeline</span>
        </a>
    );
}

export default function TimelineMapWithUrlSync(initial: Props) {
    const [config, setConfig] = React.useState<TimelineConfig>({
        fromZone: initial.fromZone,
        toZones: initial.toZones,
        time: initial.time,
        date: initial.date,
    });

    const [theme, setTheme] = React.useState<ThemeChoice>('auto');
    React.useEffect(() => {
        try {
            const saved = localStorage.getItem(THEME_KEY);
            if (saved === 'light' || saved === 'dark') setTheme(saved);
        } catch {
            // storage unavailable — stay on 'auto'
        }
    }, []);

    const [workHours, setWorkHours] = React.useState<WorkHours>(DEFAULT_WORK_HOURS);
    React.useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(WORK_HOURS_KEY) ?? 'null');
            if (isWorkHours(saved)) setWorkHours(saved);
        } catch {
            // storage unavailable or corrupt — keep the default
        }
    }, []);

    // Keep the address bar in sync. history.replaceState (instead of
    // router.replace) avoids a server round-trip on every slider step.
    React.useEffect(() => {
        const id = setTimeout(() => {
            const path = buildPath(config);
            if (window.location.pathname !== path) {
                window.history.replaceState(window.history.state, '', path);
            }
        }, 150);
        return () => clearTimeout(id);
    }, [config]);

    return (
        <TimelineMap
            fromZone={config.fromZone}
            toZones={config.toZones}
            time={config.time}
            date={config.date}
            theme={theme}
            terminator
            header={<Brand />}
            shareUrl={(c) => `${typeof window !== 'undefined' ? window.location.origin : ''}${buildPath(c)}`}
            onConfigChange={setConfig}
            workHours={workHours}
            onWorkHoursChange={(w) => {
                setWorkHours(w);
                try {
                    localStorage.setItem(WORK_HOURS_KEY, JSON.stringify(w));
                } catch {
                    // ignore
                }
            }}
            onThemeChange={(t) => {
                setTheme(t);
                try {
                    localStorage.setItem(THEME_KEY, t);
                } catch {
                    // ignore
                }
            }}
        />
    );
}

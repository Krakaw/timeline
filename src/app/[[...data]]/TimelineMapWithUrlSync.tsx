'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type {TimelineConfig} from '@/components/TimelineMap';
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

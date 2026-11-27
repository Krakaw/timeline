'use client';

import React from 'react';
import {Calendar, Check, ChevronLeft, ChevronRight, Clock, LinkIcon, Moon, Sun} from './icons';

interface ToolbarProps {
    header?: React.ReactNode;
    dateLabel: string;
    /** yyyy-MM-dd of the selected day */
    isoDate: string;
    isToday: boolean;
    isLive: boolean;
    shareUrl?: string;
    dark: boolean;
    onPrevDay: () => void;
    onNextDay: () => void;
    onPickDate: (isoDate: string) => void;
    onNow: () => void;
    onToggleTheme: () => void;
}

export default function Toolbar({
    header,
    dateLabel,
    isoDate,
    isToday,
    isLive,
    shareUrl,
    dark,
    onPrevDay,
    onNextDay,
    onPickDate,
    onNow,
    onToggleTheme,
}: ToolbarProps) {
    const dateInputRef = React.useRef<HTMLInputElement>(null);
    const [copied, setCopied] = React.useState(false);
    const copiedTimer = React.useRef<ReturnType<typeof setTimeout>>();

    React.useEffect(() => () => clearTimeout(copiedTimer.current), []);

    const openDatePicker = () => {
        const input = dateInputRef.current;
        if (!input) return;
        try {
            input.showPicker();
        } catch {
            input.focus();
            input.click();
        }
    };

    const copy = async () => {
        if (!shareUrl) return;
        try {
            await navigator.clipboard.writeText(shareUrl);
        } catch {
            // Clipboard API unavailable (http, old browser): select the text so the user can copy it.
            const field = document.getElementById('tl-share-url') as HTMLInputElement | null;
            field?.select();
            return;
        }
        setCopied(true);
        clearTimeout(copiedTimer.current);
        copiedTimer.current = setTimeout(() => setCopied(false), 1800);
    };

    return (
        <header className="tl-toolbar">
            <div className="tl-toolbar__inner">
                {header && <div className="tl-toolbar__brand">{header}</div>}

                <div className="tl-datenav" role="group" aria-label="Date">
                    <button type="button" className="tl-iconbtn tl-iconbtn--flat" onClick={onPrevDay} aria-label="Previous day">
                        <ChevronLeft />
                    </button>
                    <button type="button" className="tl-datenav__label" onClick={openDatePicker} aria-label={`Choose date, currently ${dateLabel}`}>
                        <Calendar size={16} />
                        <span>{dateLabel}</span>
                        {isToday && <span className="tl-pill tl-pill--teal">Today</span>}
                    </button>
                    <input
                        ref={dateInputRef}
                        type="date"
                        className="tl-visually-hidden"
                        tabIndex={-1}
                        aria-hidden="true"
                        value={isoDate}
                        onChange={(e) => e.target.value && onPickDate(e.target.value)}
                    />
                    <button type="button" className="tl-iconbtn tl-iconbtn--flat" onClick={onNextDay} aria-label="Next day">
                        <ChevronRight />
                    </button>
                </div>

                <button type="button" className="tl-btn tl-btn--outline" onClick={onNow} aria-pressed={isLive}>
                    <Clock size={16} />
                    {isLive ? (
                        <>
                            <span className="tl-live-dot" aria-hidden="true" />
                            Live
                        </>
                    ) : (
                        'Now'
                    )}
                </button>

                <div className="tl-toolbar__end">
                    {shareUrl && (
                        <div className="tl-share">
                            <LinkIcon size={16} />
                            <label htmlFor="tl-share-url" className="tl-visually-hidden">
                                Shareable link
                            </label>
                            <input id="tl-share-url" className="tl-share__url" readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
                            <button type="button" className="tl-btn tl-btn--dark tl-btn--sm" onClick={copy}>
                                {copied ? (
                                    <>
                                        <Check size={14} /> Copied
                                    </>
                                ) : (
                                    'Copy link'
                                )}
                            </button>
                            <span className="tl-visually-hidden" aria-live="polite">
                                {copied ? 'Link copied' : ''}
                            </span>
                        </div>
                    )}
                    <button
                        type="button"
                        className="tl-iconbtn"
                        onClick={onToggleTheme}
                        aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
                    >
                        {dark ? <Sun /> : <Moon />}
                    </button>
                </div>
            </div>
        </header>
    );
}

'use client';

import React from 'react';
import {DateTime} from 'luxon';
import {findClosestTimezone} from '@/lib/timezone';
import {POPULAR_ZONES, cityName, searchZones, shortZoneName, zoneSlug} from '@/lib/schedule';
import {Plus, Search} from './icons';

interface AddCityProps {
    /** IANA zones already on the timeline */
    existing: string[];
    /** Instant used to preview each suggestion's local time */
    at?: DateTime;
    /** Returns false when the zone couldn't be added */
    onAdd: (value: string) => boolean;
    autoFocus?: boolean;
}

export default function AddCity({existing, at, onAdd, autoFocus}: AddCityProps) {
    const [query, setQuery] = React.useState('');
    const [open, setOpen] = React.useState(false);
    const [active, setActive] = React.useState(0);
    const [error, setError] = React.useState('');
    const listId = React.useId();
    const inputId = React.useId();

    const suggestions = React.useMemo(() => searchZones(query, existing), [query, existing]);
    const quick = POPULAR_ZONES.filter((z) => !existing.includes(z)).slice(0, 5);
    const showList = open && query.trim().length > 0;

    React.useEffect(() => {
        if (showList) document.getElementById(`${listId}-${active}`)?.scrollIntoView({block: 'nearest'});
    }, [active, showList, listId]);

    const add = (value: string) => {
        if (onAdd(value)) {
            setQuery('');
            setError('');
            setOpen(false);
            setActive(0);
        }
    };

    const submitFreeText = () => {
        const q = query.trim();
        if (!q) return;
        if (suggestions[active]) {
            add(suggestions[active].value);
        } else if (findClosestTimezone(q)) {
            add(q);
        } else {
            setError(`Couldn’t find “${q}”. Try a city, an IANA name like Asia/Tokyo, or an abbreviation like CET.`);
        }
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, Math.max(suggestions.length - 1, 0)));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            submitFreeText();
        } else if (e.key === 'Escape') {
            if (query) {
                e.preventDefault();
                setQuery('');
                setError('');
            }
            setOpen(false);
        }
    };

    const preview = (zone: string) => {
        const dt = (at ?? DateTime.now()).setZone(zone).setLocale('en-US');
        return {time: dt.toFormat('h:mm a'), abbr: shortZoneName(dt)};
    };

    return (
        <div className="tl-add">
            <label htmlFor={inputId} className="tl-add__label">
                Add a city or time zone
            </label>
            <div className="tl-add__field">
                <div className={`tl-input${error ? ' tl-input--error' : ''}`}>
                    <Search />
                    <input
                        id={inputId}
                        type="text"
                        role="combobox"
                        aria-expanded={showList}
                        aria-controls={listId}
                        aria-autocomplete="list"
                        aria-activedescendant={showList && suggestions[active] ? `${listId}-${active}` : undefined}
                        aria-invalid={!!error}
                        aria-describedby={error ? `${inputId}-error` : undefined}
                        autoComplete="off"
                        spellCheck={false}
                        autoFocus={autoFocus}
                        placeholder="Search — e.g. Sydney, PST, Europe/Berlin"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setOpen(true);
                            setActive(0);
                            setError('');
                        }}
                        onFocus={() => setOpen(true)}
                        onBlur={() => setTimeout(() => setOpen(false), 120)}
                        onKeyDown={onKeyDown}
                    />
                </div>
                {showList && (
                    <ul id={listId} role="listbox" aria-label="Matching time zones" className="tl-add__list">
                        {suggestions.length === 0 && (
                            <li className="tl-add__empty" role="presentation">
                                No matches. Press Enter to try “{query.trim()}” anyway.
                            </li>
                        )}
                        {suggestions.map((s, i) => {
                            const p = preview(s.zone);
                            return (
                                <li
                                    key={s.zone}
                                    id={`${listId}-${i}`}
                                    role="option"
                                    aria-selected={i === active}
                                    className={`tl-add__option${i === active ? ' is-active' : ''}`}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onMouseEnter={() => setActive(i)}
                                    onClick={() => add(s.value)}
                                >
                                    <span className="tl-add__option-main">
                                        <span className="tl-add__option-city">
                                            {s.city}
                                            {s.via && <span className="tl-add__via">{s.via}</span>}
                                        </span>
                                        <span className="tl-add__option-meta">
                                            {s.region ? `${s.region} · ` : ''}
                                            {p.abbr}
                                        </span>
                                    </span>
                                    <span className="tl-add__option-time">{p.time}</span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
            {error && (
                <p id={`${inputId}-error`} className="tl-add__error" role="alert">
                    {error}
                </p>
            )}
            {quick.length > 0 && (
                <div className="tl-add__quick">
                    <span className="tl-add__quick-label">Quick add:</span>
                    {quick.map((zone) => (
                        <button key={zone} type="button" className="tl-chip" onClick={() => add(zoneSlug(zone))}>
                            <Plus size={14} />
                            {cityName(zone)}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

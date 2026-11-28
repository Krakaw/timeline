import {DateTime, IANAZone} from 'luxon';
import {findClosestTimezone, timezoneAbbreviations} from './timezone';
import {timezoneLocations} from './timezoneLocations';
import {zoneCountries} from './zoneCountries';

/**
 * Pure helpers that turn a timeline config (zones + optional date/time) into
 * everything the UI and the OG image need: one row per city with its local
 * time, a 24-hour strip aligned to the base city's day, and the hours where
 * the most cities are inside working hours.
 */

export interface WorkHours {
    /** Hour of day (0-23) working hours start, inclusive */
    start: number;
    /** Hour of day (1-24) working hours end, exclusive */
    end: number;
}

export const DEFAULT_WORK_HOURS: WorkHours = {start: 9, end: 17};

export type HourKind = 'work' | 'edge' | 'night';

export interface HourCell {
    /** Hour index in the base city's day, 0-23 */
    index: number;
    /** Local hour/minute in this row's zone */
    hour: number;
    minute: number;
    kind: HourKind;
    /** Short label: "9", "9:30", or the weekday at local midnight */
    label: string;
    isNewDay: boolean;
}

export interface ZoneRow {
    /** The zone exactly as the user/URL wrote it (e.g. "vancouver", "pst") */
    raw: string;
    /** Resolved IANA zone */
    zone: string;
    city: string;
    region: string;
    isBase: boolean;
    dateTime: DateTime;
    /** "2:30" */
    time: string;
    /** "AM" | "PM" */
    meridiem: string;
    /** "PST", "GMT", "UTC+9" */
    abbr: string;
    /** Minutes ahead (+) or behind (-) the base city */
    offsetFromBase: number;
    /** "+8 h", "−3 h 30 m", "Same time", "Base city" */
    offsetLabel: string;
    /** "Thu, Nov 26" */
    dateLabel: string;
    /** Calendar days ahead (+1) / behind (-1) the base city */
    dayDiff: number;
    isDaytime: boolean;
    kind: HourKind;
    latitude: number;
    longitude: number;
    hasLocation: boolean;
    cells: HourCell[];
}

export interface BestWindow {
    /** First hour index (base day) of the best window */
    start: number;
    /** Exclusive end hour index */
    end: number;
    /** Cities inside working hours during the window */
    count: number;
    total: number;
}

export interface DayModel {
    baseZone?: string;
    /** Selected instant, in the base zone */
    selected?: DateTime;
    /** Start of the selected day, in the base zone */
    dayStart?: DateTime;
    /** Minutes since midnight of the selected time in the base zone */
    minutes: number;
    /** True when neither a date nor a time was given (follows the clock) */
    isLive: boolean;
    rows: ZoneRow[];
    /** Raw zone strings that could not be resolved */
    invalid: string[];
    /** Per base-day hour: how many cities are in working hours */
    overlap: number[];
    best?: BestWindow;
}

export interface BuildOptions {
    time?: string;
    date?: string;
    workHours?: WorkHours;
    now?: DateTime;
}

const LOCALE = 'en-US';

export function cityName(zone: string): string {
    if (zone.startsWith('Etc/')) return zone.slice(4);
    const parts = zone.split('/');
    return parts[parts.length - 1].replace(/_/g, ' ');
}

export function regionName(zone: string): string {
    const parts = zone.split('/');
    return parts.length > 1 ? parts.slice(0, -1).join(' / ').replace(/_/g, ' ') : '';
}

export function shortZoneName(dt: DateTime): string {
    return dt.setLocale(LOCALE).toFormat('ZZZZ').replace(/^GMT([+-])/, 'UTC$1');
}

export function formatOffset(diffMinutes: number): string {
    if (diffMinutes === 0) return 'Same time';
    const abs = Math.abs(diffMinutes);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return `${diffMinutes > 0 ? '+' : '−'}${h} h${m ? ` ${m} m` : ''}`;
}

export function formatHour(hourIndex: number): string {
    const h = ((hourIndex % 24) + 24) % 24;
    return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "9–10 AM", "11 AM – 1 PM" */
export function formatHourRange(start: number, end: number): string {
    const s = ((start % 24) + 24) % 24;
    const e = ((end % 24) + 24) % 24;
    const ms = s < 12 ? 'AM' : 'PM';
    const me = e < 12 ? 'AM' : 'PM';
    const h = (x: number) => x % 12 || 12;
    return ms === me ? `${h(s)}–${h(e)} ${me}` : `${h(s)} ${ms} – ${h(e)} ${me}`;
}

export function hourKind(hour: number, workHours: WorkHours = DEFAULT_WORK_HOURS): HourKind {
    const {start, end} = workHours;
    const inWork = start <= end ? hour >= start && hour < end : hour >= start || hour < end;
    if (inWork) return 'work';
    if (hour < 6 || hour >= 22) return 'night';
    return 'edge';
}

function dayNumber(dt: DateTime): number {
    return Date.UTC(dt.year, dt.month - 1, dt.day) / 864e5;
}

function parseHHMM(time?: string): number | undefined {
    if (!time) return undefined;
    const m = /^(\d{1,2}):(\d{2})$/.exec(time);
    if (!m) return undefined;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return undefined;
    return h * 60 + min;
}

export function locationFor(zone: string): {latitude: number; longitude: number} | undefined {
    const loc = timezoneLocations.find((l) => l.timezone === zone);
    return loc ? {latitude: loc.latitude, longitude: loc.longitude} : undefined;
}

export function buildDayModel(
    fromZone: string,
    toZones: string[],
    options: BuildOptions = {},
): DayModel {
    const workHours = options.workHours ?? DEFAULT_WORK_HOURS;
    const now = options.now ?? DateTime.now();
    const isLive = !options.time && !options.date;

    const entries = [fromZone, ...toZones].filter((z) => z && z.trim());
    const invalid: string[] = [];
    const resolved: {raw: string; zone: string}[] = [];
    for (const raw of entries) {
        const zone = findClosestTimezone(raw);
        if (!zone) {
            invalid.push(raw);
        } else if (!resolved.some((r) => r.zone === zone)) {
            resolved.push({raw, zone});
        }
    }

    if (resolved.length === 0) {
        return {minutes: 0, isLive, rows: [], invalid, overlap: []};
    }

    const baseZone = resolved[0].zone;
    const nowBase = now.setZone(baseZone);

    let dayStart = options.date ? DateTime.fromISO(options.date, {zone: baseZone}) : nowBase;
    if (!dayStart.isValid) dayStart = nowBase;
    dayStart = dayStart.startOf('day');

    const minutes = parseHHMM(options.time) ?? nowBase.hour * 60 + nowBase.minute;
    const selected = dayStart.set({hour: Math.floor(minutes / 60), minute: minutes % 60});
    const baseDay = dayNumber(selected);

    const overlap = new Array(24).fill(0);

    const rows: ZoneRow[] = resolved.map(({raw, zone}, i) => {
        const isBase = i === 0;
        const dt = selected.setZone(zone).setLocale(LOCALE);
        const offsetFromBase = dt.offset - selected.offset;
        const dayDiff = dayNumber(dt) - baseDay;
        const loc = locationFor(zone);

        const cells: HourCell[] = [];
        for (let h = 0; h < 24; h++) {
            const c = dayStart.plus({hours: h}).setZone(zone).setLocale(LOCALE);
            const kind = hourKind(c.hour, workHours);
            if (kind === 'work') overlap[h]++;
            cells.push({
                index: h,
                hour: c.hour,
                minute: c.minute,
                kind,
                isNewDay: c.hour === 0,
                label: c.hour === 0 ? c.toFormat('ccc') : c.minute ? c.toFormat('h:mm') : c.toFormat('h'),
            });
        }

        return {
            raw,
            zone,
            city: cityName(zone),
            region: regionName(zone),
            isBase,
            dateTime: dt,
            time: dt.toFormat('h:mm'),
            meridiem: dt.toFormat('a'),
            abbr: shortZoneName(dt),
            offsetFromBase,
            offsetLabel: isBase ? 'Base city' : formatOffset(offsetFromBase),
            dateLabel: dt.toFormat('ccc, LLL d'),
            dayDiff,
            isDaytime: dt.hour >= 7 && dt.hour < 19,
            kind: hourKind(dt.hour, workHours),
            latitude: loc?.latitude ?? 0,
            longitude: loc?.longitude ?? 0,
            hasLocation: !!loc,
            cells,
        };
    });

    let best: BestWindow | undefined;
    if (rows.length >= 2) {
        const max = Math.max(...overlap);
        const start = overlap.indexOf(max);
        let end = start + 1;
        while (end < 24 && overlap[end] === max) end++;
        best = {start, end, count: max, total: rows.length};
    }

    return {baseZone, selected, dayStart, minutes, isLive, rows, invalid, overlap, best};
}

/* ── Search ─────────────────────────────────────────────────────────────── */

export interface ZoneSuggestion {
    zone: string;
    /** What gets added to the URL: a friendly slug when it resolves back, else the IANA name */
    value: string;
    city: string;
    region: string;
    /** Set when the match came from an abbreviation, e.g. "PST" */
    via?: string;
}

let ianaZones: string[] | undefined;
function allZones(): string[] {
    if (!ianaZones) {
        ianaZones = Intl.supportedValuesOf('timeZone').filter((z) => z.includes('/') && !z.startsWith('Etc/'));
    }
    return ianaZones;
}

/** The value to put in the URL for a zone: "berlin" when that resolves back, else "Europe/Berlin". */
export function zoneSlug(zone: string): string {
    const slug = cityName(zone).toLowerCase().replace(/ /g, '_');
    return findClosestTimezone(slug) === zone ? slug : zone;
}

const COUNTRY_ALIASES: Record<string, string> = {us: 'US', usa: 'US', america: 'US', uk: 'GB', britain: 'GB', uae: 'AE'};

let countries: {code: string; name: string; key: string}[] | undefined;
function allCountries() {
    if (!countries) {
        const names = new Intl.DisplayNames(['en'], {type: 'region'});
        countries = Object.keys(zoneCountries).map((code) => {
            const name = names.of(code) ?? code;
            return {code, name, key: name.toLowerCase()};
        });
    }
    return countries;
}

/** Countries matching the query: exact name/alias, or a name prefix once the query has 3+ characters. */
function matchCountries(q: string): {code: string; name: string; exact: boolean}[] {
    const alias = COUNTRY_ALIASES[q];
    return allCountries()
        .filter(({code, key}) => code === alias || key === q || (q.length >= 3 && key.startsWith(q)))
        .map(({code, name, key}) => ({code, name, exact: code === alias || key === q}));
}

export function searchZones(query: string, exclude: string[] = [], limit = 6): ZoneSuggestion[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const qUnderscore = q.replace(/\s+/g, '_');
    const excluded = new Set(exclude);
    const scored: {s: ZoneSuggestion; score: number}[] = [];
    const seen = new Set<string>();

    const push = (s: ZoneSuggestion, score: number) => {
        if (excluded.has(s.zone) || seen.has(s.zone)) return;
        seen.add(s.zone);
        scored.push({s, score});
    };

    const abbr = timezoneAbbreviations[q];
    if (abbr) {
        push({zone: abbr, value: q, city: cityName(abbr), region: regionName(abbr), via: q.toUpperCase()}, -1);
    }

    // A country lists all of its zones, west to east, so the full set of choices is visible.
    const now = DateTime.now();
    for (const {code, name, exact} of matchCountries(q)) {
        const zones = zoneCountries[code]
            .filter((z) => IANAZone.isValidZone(z))
            .map((z) => ({z, offset: now.setZone(z).offset}))
            .sort((a, b) => a.offset - b.offset || cityName(a.z).localeCompare(cityName(b.z)));
        zones.forEach(({z}, i) =>
            push({zone: z, value: zoneSlug(z), city: cityName(z), region: name}, (exact ? 0.5 : 1.5) + i / 1000),
        );
        limit += zones.length;
    }

    for (const zone of allZones()) {
        const city = cityName(zone).toLowerCase();
        const full = zone.toLowerCase();
        let score = -1;
        if (city === q) score = 0;
        else if (city.startsWith(q)) score = 1;
        else if (city.includes(q)) score = 2;
        else if (full.includes(qUnderscore)) score = 3;
        if (score >= 0) {
            push({zone, value: zoneSlug(zone), city: cityName(zone), region: regionName(zone)}, score + city.length / 100);
        }
    }

    if (scored.length === 0) {
        const fuzzy = findClosestTimezone(q);
        if (fuzzy) {
            push({zone: fuzzy, value: zoneSlug(fuzzy), city: cityName(fuzzy), region: regionName(fuzzy)}, 9);
        }
    }

    return scored.sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.s);
}

export const POPULAR_ZONES = [
    'Europe/London',
    'America/New_York',
    'Asia/Tokyo',
    'Australia/Sydney',
    'Europe/Berlin',
    'Asia/Singapore',
    'America/Los_Angeles',
    'Asia/Dubai',
    'Asia/Kolkata',
    'America/Sao_Paulo',
];

import {Metadata} from "next";
import {parseInputParamsArray} from "@/lib/parseParams";
import {buildDayModel, formatHourRange} from "@/lib/schedule";
import TimelineMapWithUrlSync from "./TimelineMapWithUrlSync";

interface PageProps {
    params: {
        data?: string[]
    };
}

const SITE_URL = process.env.SITE_URL || 'https://timeline.dyn-ip.me';
const DEFAULT_DESCRIPTION = 'Compare time zones on a map and find the best time to meet.';

function safeDecode(segment: string) {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

export async function generateMetadata({params}: PageProps): Promise<Metadata> {
    const segments = (params.data || []).map(safeDecode);
    const path = segments.map((s) => encodeURIComponent(s).replace(/%3A/gi, ':')).join('/');
    const {from_zone = '', to_zones, from_time, from_date} = parseInputParamsArray(segments);
    const model = buildDayModel(from_zone, to_zones, {time: from_time, date: from_date});
    const [base, ...others] = model.rows;

    let title = 'Timeline';
    let description = DEFAULT_DESCRIPTION;
    let imageAlt = 'Timeline: compare time zones at a glance';

    if (base && model.selected) {
        const isLive = !from_time;
        const day = model.selected.setLocale('en-US').toFormat('ccc, LLL d');
        title = others.length
            ? `${isLive ? '' : `${base.time} ${base.meridiem} `}${base.city} → ${others.map((r) => r.city).join(', ')} · Timeline`
            : `${base.city} · Timeline`;

        const parts = others.map(
            (r) => `${r.time} ${r.meridiem}${r.dayDiff ? ` ${r.dateTime.toFormat('ccc')}` : ''} in ${r.city}`,
        );
        description = isLive
            ? `What time is it now in ${[base, ...others].map((r) => r.city).join(', ')}?`
            : `${base.time} ${base.meridiem} ${base.abbr} in ${base.city} on ${day}${parts.length ? ` is ${parts.join(', ')}` : ''}.`;
        if (model.best && model.best.count > 0) {
            description += ` Best time to meet: ${formatHourRange(model.best.start, model.best.end)} ${base.abbr}.`;
        }
        imageAlt = `${base.time} ${base.meridiem} in ${base.city}` + (parts.length ? `: ${parts.join(', ')}` : '');
    }

    const image = {
        url: `/api/og/${path}`,
        width: 1200,
        height: 630,
        alt: imageAlt,
    };

    return {
        metadataBase: new URL(SITE_URL),
        title,
        description,
        alternates: {canonical: `/${path}`},
        openGraph: {
            type: 'website',
            siteName: 'Timeline',
            url: `/${path}`,
            title,
            description,
            images: [image],
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [image],
        },
    };
}

export default function ConversionPage({params}: PageProps) {
    const {data} = params;
    const {from_zone = '', to_zones, from_time, from_date} = parseInputParamsArray(data || []);

    return (
        <TimelineMapWithUrlSync
            fromZone={from_zone || ''}
            toZones={to_zones}
            time={from_time}
            date={from_date}
        />
    );
}

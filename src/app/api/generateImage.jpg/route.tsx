import {ImageResponse} from 'next/og';
import {NextRequest} from 'next/server';
import {DateTime} from 'luxon';
import {OG_SIZE, OgCard, type OgRow, loadFonts} from '../og/card';

export const runtime = 'edge';

/**
 * Legacy OG endpoint, kept so previews already cached by chat apps and
 * social sites keep working. New pages point at /api/og/<path> instead.
 *
 *   ?fromTime=2024-03-15 14:30 PST&toTime=2024-03-15 22:30 GMT
 */
function toRow(value: string, isBase: boolean): OgRow {
    const [date = '', time = '', ...zone] = value.split(' ');
    const dt = DateTime.fromFormat(`${date} ${time}`, 'yyyy-MM-dd HH:mm', {locale: 'en-US'});
    const abbr = zone.join(' ');
    if (!dt.isValid) return {city: abbr || 'Unknown', meta: value, time: '—', meridiem: '', isBase};
    return {
        city: abbr || 'Local time',
        meta: dt.toFormat('ccc, LLL d'),
        time: dt.toFormat('h:mm'),
        meridiem: dt.toFormat('a'),
        isBase,
    };
}

export async function GET(req: NextRequest) {
    const {searchParams} = new URL(req.url);
    const fromTime = searchParams.get('fromTime') || '';
    const toTimes = searchParams.getAll('toTime');
    const fonts = await loadFonts();

    const base = toRow(fromTime, true);
    const rows = [base, ...toTimes.map((t) => toRow(t, false))].slice(0, 5);

    return new ImageResponse(
        (
            <OgCard
                data={{
                    dateLabel: base.meta,
                    hero: {time: base.time, meridiem: base.meridiem, city: base.city, abbr: ''},
                    rows,
                    more: Math.max(0, toTimes.length + 1 - 5),
                }}
            />
        ),
        {...OG_SIZE, ...(fonts.length ? {fonts} : {})},
    );
}

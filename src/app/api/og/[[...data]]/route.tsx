import {ImageResponse} from 'next/og';
import {NextRequest} from 'next/server';
import {parseInputParamsArray} from '@/lib/parseParams';
import {buildDayModel} from '@/lib/schedule';
import {OG_SIZE, OgCard, cardFromModel, loadFonts} from '../card';

export const runtime = 'edge';

/**
 * Open Graph image for any timeline URL. The path mirrors the app's path:
 *   /api/og/vancouver/london/tokyo/2026-11-26/14:30
 */
export async function GET(_req: NextRequest, {params}: {params: {data?: string[]}}) {
    const {from_zone = '', to_zones, from_time, from_date} = parseInputParamsArray(params.data ?? []);
    const model = buildDayModel(from_zone, to_zones, {time: from_time, date: from_date});
    const fonts = await loadFonts();

    // A link without a time shows "now", so only cache it briefly.
    const pinned = !!from_time;

    const response = new ImageResponse(<OgCard data={cardFromModel(model)} />, {
        ...OG_SIZE,
        ...(fonts.length ? {fonts} : {}),
    });
    // ImageResponse defaults to a one-year immutable cache; replace (not merge) it.
    response.headers.set(
        'Cache-Control',
        pinned ? 'public, max-age=31536000, immutable' : 'public, max-age=300, s-maxage=300, stale-while-revalidate=600',
    );
    return response;
}

'use client';

import React from 'react';
import {MapContainer, TileLayer, Marker, ZoomControl, useMap} from 'react-leaflet';
import L from 'leaflet';
import terminator from '@joergdietrich/leaflet.terminator';
import type {Terminator} from '@joergdietrich/leaflet.terminator';
import type {ZoneRow} from '@/lib/schedule';

interface MapViewProps {
    rows: ZoneRow[];
    /** Instant used for the day/night shading */
    time?: Date;
    showTerminator: boolean;
    dark: boolean;
    highlightZone?: string;
    onPinClick?: (row: ZoneRow) => void;
}

const escapeHtml = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c] as string);

/**
 * Fits the map to the pins — only when the SET of cities changes, so
 * scrubbing the time doesn't keep yanking the viewport around.
 */
function FitToPins({rows}: {rows: ZoneRow[]}) {
    const map = useMap();
    const points = rows.filter((r) => r.hasLocation);
    const key = points.map((r) => r.zone).sort().join('|');

    React.useEffect(() => {
        if (points.length === 0) return;
        // The container may have been resized by CSS after Leaflet measured it.
        map.invalidateSize();
        if (points.length === 1) {
            map.setView([points[0].latitude, points[0].longitude], 4);
            return;
        }
        // Leave room for the label above each pin, scaled down on small maps.
        const {x: width} = map.getSize();
        const side = Math.round(Math.min(56, width * 0.08));
        map.fitBounds(
            points.map((p): [number, number] => [p.latitude, p.longitude]),
            {paddingTopLeft: [side, 64], paddingBottomRight: [side, 24], maxZoom: 5},
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, key]);

    return null;
}

/** Day/night overlay that follows the selected time. */
function NightShade({time}: {time?: Date}) {
    const map = useMap();
    const layerRef = React.useRef<Terminator | null>(null);

    React.useEffect(() => {
        const layer = terminator({
            time: time ?? new Date(),
            stroke: false,
            fillColor: '#020617',
            fillOpacity: 0.32,
            interactive: false,
        });
        layer.addTo(map);
        layerRef.current = layer;
        return () => {
            map.removeLayer(layer);
            layerRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map]);

    React.useEffect(() => {
        layerRef.current?.setTime(time ?? new Date());
    }, [time]);

    return null;
}

function Pin({row, highlighted, onClick}: {row: ZoneRow; highlighted: boolean; onClick?: (r: ZoneRow) => void}) {
    const icon = React.useMemo(
        () =>
            L.divIcon({
                className: 'tl-pin-icon',
                iconSize: [0, 0],
                iconAnchor: [0, 0],
                html: `<div class="tl-pin${row.isBase ? ' tl-pin--base' : ''}${highlighted ? ' tl-pin--highlight' : ''}">
                    <span class="tl-pin__label"><span class="tl-pin__city">${escapeHtml(row.city)}</span><span class="tl-pin__time">${row.time} ${row.meridiem}</span></span>
                    <span class="tl-pin__dot"></span>
                </div>`,
            }),
        [row.city, row.time, row.meridiem, row.isBase, highlighted],
    );

    return (
        <Marker
            position={[row.latitude, row.longitude]}
            icon={icon}
            title={`${row.city}: ${row.time} ${row.meridiem}`}
            alt={`${row.city}: ${row.time} ${row.meridiem}`}
            zIndexOffset={row.isBase ? 1000 : highlighted ? 500 : 0}
            eventHandlers={{click: () => onClick?.(row)}}
        />
    );
}

export default function MapView({rows, time, showTerminator, dark, highlightZone, onPinClick}: MapViewProps) {
    return (
        <MapContainer
            zoom={2}
            minZoom={0}
            zoomSnap={0.25}
            center={[25, 0]}
            zoomControl={false}
            worldCopyJump
            className={`tl-map__leaflet${dark ? ' timeline-map-dark' : ''}`}
            style={{height: '100%', width: '100%'}}
        >
            <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            <ZoomControl position="topright" />
            <FitToPins rows={rows} />
            {showTerminator && <NightShade time={time} />}
            {rows
                .filter((r) => r.hasLocation)
                .map((row) => (
                    <Pin key={row.zone} row={row} highlighted={row.zone === highlightZone} onClick={onPinClick} />
                ))}
        </MapContainer>
    );
}

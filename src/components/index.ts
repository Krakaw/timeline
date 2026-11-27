/**
 * Public API surface for the timeline package
 *
 * This barrel export provides the main TimelineMap component,
 * types, and utility functions for timezone conversions.
 */

// Main component - default and named export
export { default, default as TimelineMap } from './TimelineMap';

// Types
export type { TimelineMapProps, TimelineConfig, Pin, WorkHours, ZoneRow } from './TimelineMap';

// Utility functions
export { convertTime, findClosestTimezone } from '../lib/timezone';
export { buildDayModel, searchZones, DEFAULT_WORK_HOURS } from '../lib/schedule';
export type { DayModel, HourCell, HourKind, BestWindow } from '../lib/schedule';

// CSS - consumers should import this if using the component
// import 'timeline-v2/style.css';

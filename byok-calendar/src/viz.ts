import { formatLocalDateOnly, formatLocalISO, parseDateInput } from "./date-utils";
import { ExistingCalendarEvent } from "./types";

export type VizKind =
  | "conflict"
  | "timezone"
  | "overnight"
  | "cross-month"
  | "multi-day"
  | "ambiguous"
  | "same-day"
  | "week-timed"
  | "week-allday"
  | "month"
  | "far";

export interface TimeAxisWindow {
  startHour: number;
  endHour: number;
}

export interface DayLayoutTransition {
  /** 0 = 1-column clear layout, 1 = 2-column conflict layout */
  splitT: number;
  /** 0 = emerald clear accent, 1 = amber conflict accent */
  colorT: number;
  /** 0..1 opacity multiplier for the overlap hatch */
  hatchOpacity: number;
  /** Interpolated visual start/end of the new event card during the slide */
  visualStartDate: Date;
  visualEndDate: Date;
  /** Existing event keys/IDs participating in the left split lane during this frame */
  splitEventKeys: string[];
  /** Optional overlap badge text held briefly while transitioning out of conflict */
  overlapLabel?: string;
}

export interface WeekDayZoomTransition {
  direction: "week-to-day" | "day-to-week";
  /** 0 = 7-day week view, 1 = single-day expanded view */
  zoomT: number;
  /** 0 = week-side day column, 1 = focus day column (for week-to-day) or vice versa */
  slideT: number;
  /** The day key (YYYY-MM-DD) being zoomed into or out of */
  focusDayKey: string;
  /** The week-side day key (YYYY-MM-DD) we came from or are sliding to */
  weekDayKey: string;
  /** Interpolated visual time of the event card */
  visualStartDate: Date;
  visualEndDate: Date;
  /** Whether the single-day side is a conflict (amber 2-col) vs clear (emerald 1-col) */
  daySideConflict: boolean;
  /** Existing event keys participating in the conflict split on the single-day side */
  splitEventKeys: string[];
  /** Optional overlap badge text for conflict zoom frames */
  overlapLabel?: string;
}

export type ScheduleStatus = "loading" | "error" | "ready";

export interface VizInput {
  title: string;
  startDate: Date;
  endDate: Date;
  isAllDay: boolean;
  calendarTitle?: string;
  calendarColor?: string;
  location?: string;
  sourceTimezone?: string | null;
  sourceTimeSummary?: string | null;
  alternateDates?: string[];
  existingEvents: ExistingCalendarEvent[];
  scheduleStatus?: ScheduleStatus;
  appearance: "dark" | "light";
  now?: Date;
  timeAxis?: TimeAxisWindow | null;
  dayTransition?: DayLayoutTransition | null;
  weekDayZoom?: WeekDayZoomTransition | null;
  forceDayView?: boolean;
}

export interface ConflictAnalysis {
  overlappingTimed: Array<{
    event: ExistingCalendarEvent;
    start: Date;
    end: Date;
    overlapMinutes: number;
  }>;
  overlappingRangeCount: number;
  nextFreeStart: Date | null;
}

export interface VizResult {
  kind: VizKind;
  label: string;
  svg: string;
  dataUri: string;
  conflicts: ConflictAnalysis;
  dayEventCount: number;
}

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  gridLine: string;
  gridLineSoft: string;
  border: string;
  text: string;
  text2: string;
  text3: string;
  weekendBg: string;
  todayBg: string;
  todayRing: string;
  coral: string;
  coralSoft: string;
  coralBorder: string;
  blue: string;
  blueSoft: string;
  blueBorder: string;
  indigo: string;
  indigoSoft: string;
  indigoBorder: string;
  emerald: string;
  emeraldSoft: string;
  emeraldBorder: string;
  amber: string;
  amberSoft: string;
  amberBorder: string;
  purple: string;
  purpleSoft: string;
  purpleBorder: string;
  ghostBg: string;
  ghostBorder: string;
  ghostText: string;
  nightBg: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_UPPER = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function getPalette(appearance: "dark" | "light"): Palette {
  if (appearance === "light") {
    return {
      bg: "#ffffff",
      surface: "#f4f5f7",
      surface2: "#ebedf1",
      gridLine: "rgba(15, 23, 42, 0.09)",
      gridLineSoft: "rgba(15, 23, 42, 0.05)",
      border: "rgba(15, 23, 42, 0.12)",
      text: "#111827",
      text2: "#4b5563",
      text3: "#858d9d",
      weekendBg: "rgba(15, 23, 42, 0.025)",
      todayBg: "rgba(229, 72, 77, 0.10)",
      todayRing: "#e5484d",
      coral: "#e5484d",
      coralSoft: "rgba(229, 72, 77, 0.13)",
      coralBorder: "rgba(229, 72, 77, 0.42)",
      blue: "#2563eb",
      blueSoft: "rgba(37, 99, 235, 0.12)",
      blueBorder: "rgba(37, 99, 235, 0.38)",
      indigo: "#4f46e5",
      indigoSoft: "rgba(79, 70, 229, 0.12)",
      indigoBorder: "rgba(79, 70, 229, 0.38)",
      emerald: "#059669",
      emeraldSoft: "rgba(5, 150, 105, 0.12)",
      emeraldBorder: "rgba(5, 150, 105, 0.38)",
      amber: "#d97706",
      amberSoft: "rgba(217, 119, 6, 0.14)",
      amberBorder: "rgba(217, 119, 6, 0.45)",
      purple: "#7c3aed",
      purpleSoft: "rgba(124, 58, 237, 0.12)",
      purpleBorder: "rgba(124, 58, 237, 0.38)",
      ghostBg: "rgba(15, 23, 42, 0.055)",
      ghostBorder: "rgba(15, 23, 42, 0.12)",
      ghostText: "#6b7280",
      nightBg: "rgba(30, 41, 59, 0.05)",
    };
  }
  return {
    bg: "#18191e",
    surface: "#202229",
    surface2: "#282b34",
    gridLine: "rgba(255, 255, 255, 0.09)",
    gridLineSoft: "rgba(255, 255, 255, 0.045)",
    border: "rgba(255, 255, 255, 0.11)",
    text: "#f3f4f6",
    text2: "#a1a8b8",
    text3: "#6e7688",
    weekendBg: "rgba(255, 255, 255, 0.02)",
    todayBg: "rgba(255, 99, 99, 0.15)",
    todayRing: "#ff6363",
    coral: "#ff6363",
    coralSoft: "rgba(255, 99, 99, 0.16)",
    coralBorder: "rgba(255, 99, 99, 0.50)",
    blue: "#60a5fa",
    blueSoft: "rgba(96, 165, 250, 0.17)",
    blueBorder: "rgba(96, 165, 250, 0.48)",
    indigo: "#818cf8",
    indigoSoft: "rgba(129, 140, 248, 0.17)",
    indigoBorder: "rgba(129, 140, 248, 0.48)",
    emerald: "#34d399",
    emeraldSoft: "rgba(52, 211, 153, 0.16)",
    emeraldBorder: "rgba(52, 211, 153, 0.46)",
    amber: "#fbbf24",
    amberSoft: "rgba(251, 191, 36, 0.16)",
    amberBorder: "rgba(251, 191, 36, 0.48)",
    purple: "#c084fc",
    purpleSoft: "rgba(192, 132, 252, 0.16)",
    purpleBorder: "rgba(192, 132, 252, 0.48)",
    ghostBg: "rgba(255, 255, 255, 0.06)",
    ghostBorder: "rgba(255, 255, 255, 0.11)",
    ghostText: "#8d96a8",
    nightBg: "rgba(129, 140, 248, 0.06)",
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(str: string, max: number): string {
  const clean = str.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(1, max - 1))}…`;
}

function truncateVisual(str: string, maxUnits: number): string {
  const clean = str.trim();
  let units = 0;
  for (let i = 0; i < clean.length; i++) {
    const w = clean.charCodeAt(i) > 0x2e80 ? 1.75 : 1;
    if (units + w > maxUnits) {
      return `${clean.slice(0, Math.max(1, i - 1)).trimEnd()}…`;
    }
    units += w;
  }
  return clean;
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes(), d.getSeconds(), 0);
}

function computeRollingWeekOrigin(targetDate: Date, now: Date): Date {
  const todayStart = startOfLocalDay(now);
  const targetStart = startOfLocalDay(targetDate);
  const delta = diffCalendarDays(todayStart, targetStart);
  if (delta < 0) {
    return targetStart;
  }
  if (delta <= 6) {
    return todayStart;
  }
  return addDays(targetStart, -3);
}

function diffCalendarDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

function formatShortTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function formatCompactTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const p = h >= 12 ? "p" : "a";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${p}` : `${h12}:${String(m).padStart(2, "0")}${p}`;
}

function formatDurationLabel(start: Date, end: Date, isAllDay: boolean): string {
  if (isAllDay) {
    const days = Math.max(1, diffCalendarDays(start, end) + 1);
    return days === 1 ? "All-day" : `${days} days`;
  }
  const mins = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

function formatRelativeBadge(start: Date, end: Date, isAllDay: boolean, now: Date): string {
  const deltaDays = diffCalendarDays(now, start);
  if (isAllDay) {
    const span = Math.max(1, diffCalendarDays(start, end) + 1);
    if (span > 1) return `${span} days`;
    if (deltaDays === 0) return "Today";
    if (deltaDays === 1) return "Tomorrow";
    if (deltaDays === -1) return "Yesterday";
    if (deltaDays > 1 && deltaDays < 60) return `In ${deltaDays} days`;
    if (deltaDays >= 60) return `In ${Math.round(deltaDays / 30)} mo`;
    return `${Math.abs(deltaDays)}d ago`;
  }

  if (deltaDays === 0) {
    const diffMins = Math.round((start.getTime() - now.getTime()) / 60_000);
    if (diffMins > 0 && diffMins < 60) return `In ${diffMins}m`;
    if (diffMins >= 60) {
      const h = Math.floor(diffMins / 60);
      const m = diffMins % 60;
      return m === 0 ? `In ${h}h` : `In ${h}h ${String(m).padStart(2, "0")}m`;
    }
    if (diffMins >= -15) return "Starting now";
    return "Earlier today";
  }
  if (deltaDays === 1) return "Tomorrow";
  if (deltaDays === -1) return "Yesterday";
  if (deltaDays > 1 && deltaDays < 60) return `In ${deltaDays} days`;
  if (deltaDays >= 60) return `In ${Math.round(deltaDays / 30)} mo`;
  return `${Math.abs(deltaDays)}d ago`;
}

function formatSubtitle(start: Date, end: Date, isAllDay: boolean, calendarTitle?: string): string {
  const sDate = `${DOW_SHORT[start.getDay()]}, ${MONTH_SHORT[start.getMonth()]} ${start.getDate()}`;
  const calSuffix = calendarTitle ? ` · ${truncate(calendarTitle, 20)}` : "";

  if (isAllDay) {
    const span = diffCalendarDays(start, end) + 1;
    if (span <= 1) {
      return `${sDate}, ${start.getFullYear()} · All-day${calSuffix}`;
    }
    const eDate = `${DOW_SHORT[end.getDay()]}, ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    return `${sDate} – ${eDate} · All-day`;
  }

  const sameDay = formatLocalDateOnly(start) === formatLocalDateOnly(end);
  if (sameDay) {
    return `${sDate} · ${formatShortTime(start)} – ${formatShortTime(end)}${calSuffix}`;
  }
  const eDate = `${DOW_SHORT[end.getDay()]} ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}`;
  return `${sDate} ${formatShortTime(start)} → ${eDate} ${formatShortTime(end)}`;
}

function getMonthCells(year: number, month: number): Array<{ day: number; inMonth: boolean; dateKey: string }> {
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const cells: Array<{ day: number; inMonth: boolean; dateKey: string }> = [];

  for (let i = firstDow - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthDays - i);
    cells.push({ day: prevMonthDays - i, inMonth: false, dateKey: formatLocalDateOnly(d) });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    cells.push({ day, inMonth: true, dateKey: formatLocalDateOnly(d) });
  }
  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const d = new Date(year, month + 1, nextDay);
    cells.push({ day: nextDay, inMonth: false, dateKey: formatLocalDateOnly(d) });
    nextDay++;
  }
  return cells;
}

export function computeContextWindow(
  startDate: Date,
  endDate: Date,
  isAllDay: boolean,
  now = new Date(),
): { windowStart: string; windowEnd: string } {
  const deltaDays = diffCalendarDays(now, startDate);
  const spanDays = Math.max(1, diffCalendarDays(startDate, endDate) + 1);

  if (deltaDays >= -2 && deltaDays <= 6 && spanDays <= 2) {
    // Stable rolling window anchored to Today so nudging within the week reuses the same fetch
    const todayStart = startOfLocalDay(now);
    const weekStart = addDays(todayStart, -2);
    const weekEnd = addDays(todayStart, 8);
    return {
      windowStart: formatLocalISO(weekStart),
      windowEnd: formatLocalISO(new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate(), 23, 59, 59)),
    };
  }

  // Otherwise fetch the month(s) covering start..end plus the following day for overnight slot checks
  const monthStart = new Date(startDate.getFullYear(), startDate.getMonth(), 1, 0, 0, 0);
  const monthEnd = new Date(endDate.getFullYear(), endDate.getMonth() + 1, 1, 23, 59, 59);
  return {
    windowStart: formatLocalISO(monthStart),
    windowEnd: formatLocalISO(monthEnd),
  };
}

export function detectConflicts(
  startDate: Date,
  endDate: Date,
  isAllDay: boolean,
  existingEvents: ExistingCalendarEvent[],
): ConflictAnalysis {
  const overlappingTimed: ConflictAnalysis["overlappingTimed"] = [];
  let overlappingRangeCount = 0;

  const startKey = formatLocalDateOnly(startDate);
  const endKey = formatLocalDateOnly(endDate);

  const allTimedEvents: Array<{ start: Date; end: Date }> = [];

  for (const ev of existingEvents) {
    const evStart = parseDateInput(ev.startDate, ev.isAllDay);
    const evEnd = parseDateInput(ev.endDate, ev.isAllDay);

    if (isAllDay) {
      const evStartKey = formatLocalDateOnly(evStart);
      const evEndKey = formatLocalDateOnly(evEnd);
      if (evEndKey >= startKey && evStartKey <= endKey) {
        overlappingRangeCount++;
      }
      continue;
    }

    if (ev.isAllDay) continue;

    allTimedEvents.push({ start: evStart, end: evEnd });

    const overlapStart = Math.max(startDate.getTime(), evStart.getTime());
    const overlapEnd = Math.min(endDate.getTime(), evEnd.getTime());
    if (overlapEnd > overlapStart) {
      overlappingTimed.push({
        event: ev,
        start: evStart,
        end: evEnd,
        overlapMinutes: Math.max(1, Math.round((overlapEnd - overlapStart) / 60_000)),
      });
    }
  }

  let nextFreeStart: Date | null = null;
  if (!isAllDay && overlappingTimed.length > 0) {
    const durationMs = Math.max(15 * 60_000, endDate.getTime() - startDate.getTime());
    const sorted = allTimedEvents.sort((a, b) => a.start.getTime() - b.start.getTime());
    let candidate = Math.max(...overlappingTimed.map((c) => c.end.getTime()));
    const dayLimit = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 23, 0, 0).getTime();

    for (let guard = 0; guard < 24; guard++) {
      const blocker = sorted.find((ev) => ev.start.getTime() < candidate + durationMs && ev.end.getTime() > candidate);
      if (!blocker) {
        if (candidate <= dayLimit) {
          nextFreeStart = new Date(candidate);
        }
        break;
      }
      candidate = Math.max(candidate + 15 * 60_000, blocker.end.getTime());
    }
  }

  return { overlappingTimed, overlappingRangeCount, nextFreeStart };
}

function countEventsOnDay(dateKey: string, existingEvents: ExistingCalendarEvent[]): number {
  let count = 0;
  for (const ev of existingEvents) {
    const sKey = formatLocalDateOnly(parseDateInput(ev.startDate, ev.isAllDay));
    const eKey = formatLocalDateOnly(parseDateInput(ev.endDate, ev.isAllDay));
    if (dateKey >= sKey && dateKey <= eKey) {
      count++;
    }
  }
  return count;
}

// Frameless transparent canvas so the calendar fills Raycast's <Detail> pane natively without a card-in-card box.
function svgWrap(w: number, h: number, _p: Palette, inner: string): string {
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif">${inner}</svg>`;
}

function svgTopBar(
  w: number,
  p: Palette,
  title: string,
  subtitle: string,
  badgeText: string,
  accent: string,
  accentSoft: string,
  accentBorder: string,
): string {
  const safeBadge = truncate(badgeText, 20);
  const badgeW = Math.max(76, safeBadge.length * 6.8 + 22);
  return `
    <circle cx="9" cy="18" r="5" fill="${accent}"/>
    <text x="22" y="22" fill="${p.text}" font-size="15.5" font-weight="650" letter-spacing="-0.2">${escapeXml(truncate(title, 38))}</text>
    <text x="22" y="40" fill="${p.text2}" font-size="11.5">${escapeXml(truncate(subtitle, 60))}</text>
    <rect x="${w - badgeW - 2}" y="7" width="${badgeW}" height="24" rx="12" fill="${accentSoft}" stroke="${accentBorder}"/>
    <text x="${w - badgeW / 2 - 2}" y="23" text-anchor="middle" fill="${accent}" font-size="11" font-weight="620">${escapeXml(safeBadge)}</text>
    <line x1="2" y1="52" x2="${w - 2}" y2="52" stroke="${p.gridLine}"/>
  `;
}

export function computeStableTimeAxis(
  startDate: Date,
  endDate: Date,
  previous?: TimeAxisWindow | null,
  defaultSpan = 8,
): TimeAxisWindow {
  const evStartHr = startDate.getHours() + startDate.getMinutes() / 60;
  const sameDay = formatLocalDateOnly(startDate) === formatLocalDateOnly(endDate);
  const rawEndHr = sameDay ? endDate.getHours() + endDate.getMinutes() / 60 : 24;
  const evEndHr = Math.min(24, Math.max(evStartHr + 0.5, rawEndHr));
  const neededSpan = Math.min(24, Math.max(defaultSpan, Math.ceil(evEndHr) - Math.floor(evStartHr) + 2));

  if (previous) {
    const prevSpan = Math.max(defaultSpan, previous.endHour - previous.startHour);
    // Keep the axis completely stationary while the event remains inside the visible window.
    if (evStartHr >= previous.startHour && evEndHr <= previous.endHour) {
      return previous;
    }

    const span = Math.max(prevSpan, neededSpan);
    if (evStartHr < previous.startHour) {
      const startHour = Math.max(0, Math.min(24 - span, Math.floor(evStartHr) - 1));
      return { startHour, endHour: Math.min(24, startHour + span) };
    }
    const endHour = Math.min(24, Math.max(span, Math.ceil(evEndHr) + 1));
    return { startHour: Math.max(0, endHour - span), endHour };
  }

  // Initial / stateless placement: snap to a clean 2-hour anchor around the event with generous headroom.
  const centered = Math.floor((evStartHr + evEndHr) / 2 - neededSpan / 2);
  const snapped = Math.round(centered / 2) * 2;
  const startHour = Math.max(0, Math.min(24 - neededSpan, snapped));
  return { startHour, endHour: Math.min(24, startHour + neededSpan) };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function parseColorRgba(color: string): [number, number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    const hex = trimmed.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    const n = Number.parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = trimmed.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (m) {
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
  }
  return [128, 128, 128, 1];
}

function lerpColor(fromColor: string, toColor: string, t: number): string {
  const k = clamp01(t);
  if (k <= 0.001) return fromColor;
  if (k >= 0.999) return toColor;
  const [r1, g1, b1, a1] = parseColorRgba(fromColor);
  const [r2, g2, b2, a2] = parseColorRgba(toColor);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  const a = a1 + (a2 - a1) * k;
  return a >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

export function getExistingEventKey(ev: ExistingCalendarEvent): string {
  return ev.id || `${ev.title}|${ev.startDate}|${ev.endDate}`;
}

/**
 * Staged single-day conflict <-> clear transition frame:
 * - Leaving conflict: slides vertically out of overlap first while hatch fades,
 *   then widens both lanes cleanly from 2 columns -> 1 full-width column.
 * - Entering conflict: splits lanes from 1 column -> 2 columns first so cards never
 *   collide mid-flight, then slides into the overlapping time slot as hatch fades in.
 */
export function computeDayTransitionFrame(
  direction: "enter-conflict" | "leave-conflict",
  progress: number,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
  splitEventKeys: string[],
  overlapLabel?: string,
): DayLayoutTransition {
  const p = clamp01(progress);
  let splitT: number;
  let slideT: number;
  let colorT: number;
  let hatchOpacity: number;

  if (direction === "leave-conflict") {
    slideT = easeOutCubic(clamp01(p / 0.55));
    splitT = 1 - easeInOutCubic(clamp01((p - 0.32) / 0.68));
    colorT = 1 - easeInOutCubic(clamp01((p - 0.22) / 0.78));
    hatchOpacity = 1 - clamp01(p / 0.42);
  } else {
    splitT = easeInOutCubic(clamp01(p / 0.52));
    slideT = easeOutCubic(clamp01((p - 0.25) / 0.75));
    colorT = easeInOutCubic(clamp01((p - 0.18) / 0.82));
    hatchOpacity = clamp01((p - 0.45) / 0.55);
  }

  const visualStartDate = new Date(
    Math.round(fromStart.getTime() + (toStart.getTime() - fromStart.getTime()) * slideT),
  );
  const visualEndDate = new Date(Math.round(fromEnd.getTime() + (toEnd.getTime() - fromEnd.getTime()) * slideT));

  return {
    splitT,
    colorT,
    hatchOpacity,
    visualStartDate,
    visualEndDate,
    splitEventKeys,
    overlapLabel,
  };
}

/**
 * Staged 7-day Week <-> Single-Day zoom transition frame:
 * - week-to-day (e.g. Tomorrow -> Today): slides the card into the target day column first,
 *   then smoothly zooms that column open to fill the single-day timeline.
 * - day-to-week (e.g. Today -> Tomorrow): zooms the single-day timeline back into its column
 *   inside the 7-day week grid first, then slides the card horizontally to the target day.
 */
export function computeWeekDayZoomFrame(
  direction: "week-to-day" | "day-to-week",
  progress: number,
  focusDayKey: string,
  weekDayKey: string,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
  daySideConflict: boolean,
  splitEventKeys: string[],
  overlapLabel?: string,
): WeekDayZoomTransition {
  const p = clamp01(progress);
  let zoomT: number;
  let slideT: number;
  let timeT: number;
  const sameDayZoom = focusDayKey === weekDayKey;

  if (direction === "week-to-day") {
    if (sameDayZoom) {
      slideT = 1;
      zoomT = easeInOutCubic(p);
      timeT = easeOutCubic(p);
    } else {
      slideT = easeOutCubic(clamp01(p / 0.34));
      zoomT = easeInOutCubic(clamp01((p - 0.24) / 0.76));
      timeT = easeOutCubic(p);
    }
  } else {
    if (sameDayZoom) {
      zoomT = 1 - easeInOutCubic(p);
      slideT = 0;
      timeT = easeOutCubic(p);
    } else {
      zoomT = 1 - easeInOutCubic(clamp01(p / 0.68));
      slideT = easeOutCubic(clamp01((p - 0.58) / 0.42));
      timeT = easeOutCubic(p);
    }
  }

  const fromStartHr = fromStart.getHours() + fromStart.getMinutes() / 60;
  const fromEndHr = fromEnd.getHours() + fromEnd.getMinutes() / 60;
  const toStartHr = toStart.getHours() + toStart.getMinutes() / 60;
  const toEndHr = toEnd.getHours() + toEnd.getMinutes() / 60;
  const interpStartHr = fromStartHr + (toStartHr - fromStartHr) * timeT;
  const interpEndHr = fromEndHr + (toEndHr - fromEndHr) * timeT;

  const baseDay = parseDateInput(focusDayKey, true);
  const visualStartDate = new Date(
    baseDay.getFullYear(),
    baseDay.getMonth(),
    baseDay.getDate(),
    Math.floor(interpStartHr),
    Math.round((interpStartHr % 1) * 60),
    0,
    0,
  );
  const visualEndDate = new Date(
    baseDay.getFullYear(),
    baseDay.getMonth(),
    baseDay.getDate(),
    Math.floor(interpEndHr),
    Math.round((interpEndHr % 1) * 60),
    0,
    0,
  );

  return {
    direction,
    zoomT,
    slideT,
    focusDayKey,
    weekDayKey,
    visualStartDate,
    visualEndDate,
    daySideConflict,
    splitEventKeys,
    overlapLabel,
  };
}

function renderDayTimelineSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  conflicts: ConflictAnalysis,
  dayEventCount: number,
): string {
  const W = 560;
  const H = 326;
  const hasConflict = conflicts.overlappingTimed.length > 0;
  const tr = input.dayTransition ?? null;

  const splitT = tr ? clamp01(tr.splitT) : hasConflict ? 1 : 0;
  const colorT = tr ? clamp01(tr.colorT) : hasConflict ? 1 : 0;
  const hatchOpacity = tr ? clamp01(tr.hatchOpacity) : hasConflict ? 1 : 0;
  const visualStart = tr ? tr.visualStartDate : input.startDate;
  const visualEnd = tr ? tr.visualEndDate : input.endDate;

  const accent = lerpColor(p.emerald, p.amber, colorT);
  const accentSoft = lerpColor(p.emeraldSoft, p.amberSoft, colorT);
  const accentBorder = lerpColor(p.emeraldBorder, p.amberBorder, colorT);

  const primary = conflicts.overlappingTimed[0];
  const overlapLbl = hasConflict
    ? conflicts.overlappingTimed.length === 1
      ? `${primary.overlapMinutes}m Overlap`
      : `${conflicts.overlappingTimed.length} Overlaps`
    : tr?.overlapLabel;
  const badge =
    hasConflict || (colorT >= 0.5 && overlapLbl)
      ? overlapLbl!
      : formatRelativeBadge(input.startDate, input.endDate, false, now);

  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, false, input.calendarTitle),
    badge,
    accent,
    accentSoft,
    accentBorder,
  );

  // Shared stationary 8-hour time axis — pixel-identical across clear, conflict, and transition frames.
  const axis = computeStableTimeAxis(input.startDate, input.endDate, input.timeAxis, 8);
  const winStart = axis.startHour;
  const winEnd = axis.endHour;
  const winSpan = Math.max(4, winEnd - winStart);
  const startY = 70;
  const usableH = 208;
  const rowH = usableH / winSpan;
  const yAtHr = (hr: number) => startY + Math.max(0, Math.min(winSpan, hr - winStart)) * rowH;
  const yAtDate = (d: Date) => yAtHr(d.getHours() + d.getMinutes() / 60);

  let lines = "";
  const step = winSpan > 9 ? 2 : 1;
  for (let hr = winStart; hr <= winEnd; hr += step) {
    const y = yAtHr(hr);
    const lbl = hr === 0 || hr === 24 ? "12 AM" : hr < 12 ? `${hr} AM` : hr === 12 ? "12 PM" : `${hr - 12} PM`;
    lines += `<text x="44" y="${y + 4}" text-anchor="end" fill="${p.text3}" font-size="10.5">${lbl}</text>`;
    lines += `<line x1="56" y1="${y}" x2="${W - 4}" y2="${y}" stroke="${p.gridLineSoft}"/>`;
  }

  const laneX = 64;
  const laneW = W - laneX - 8;
  const gap = 8;
  const halfW = (laneW - gap) / 2;

  const newW = laneW + (halfW - laneW) * splitT;
  const newX = laneX + (laneW - newW);
  const yNew1 = Math.max(startY, yAtDate(visualStart));
  const newH = Math.max(26, Math.min(startY + usableH - yNew1, yAtDate(visualEnd) - yNew1));
  const yNew2 = yNew1 + newH;

  const splitKeys = new Set<string>(
    tr ? tr.splitEventKeys : conflicts.overlappingTimed.map((c) => getExistingEventKey(c.event)),
  );
  const dayKey = formatLocalDateOnly(input.startDate);

  const dayExisting: Array<{
    key: string;
    ev: ExistingCalendarEvent;
    s: Date;
    e: Date;
    x: number;
    w: number;
    y1: number;
    h: number;
    y2: number;
    isSplit: boolean;
  }> = [];

  for (const ev of input.existingEvents) {
    if (ev.isAllDay) continue;
    const s = parseDateInput(ev.startDate, false);
    const e = parseDateInput(ev.endDate, false);
    if (formatLocalDateOnly(s) !== dayKey) continue;
    const sHr = s.getHours() + s.getMinutes() / 60;
    const eHr = e.getHours() + e.getMinutes() / 60;
    if (eHr <= winStart || sHr >= winEnd) continue;

    const y1 = Math.max(startY, yAtHr(sHr));
    const rawH = Math.min(startY + usableH, yAtHr(eHr)) - y1;
    const h = Math.max(26, Math.min(startY + usableH - y1, rawH));
    const key = getExistingEventKey(ev);
    const isSplit = splitKeys.has(key);
    const w = isSplit ? laneW + (halfW - laneW) * splitT : laneW;
    dayExisting.push({ key, ev, s, e, x: laneX, w, y1, h, y2: y1 + h, isSplit });
  }

  let clipDefs = "";
  const newCardOverlaps: Array<{ top: number; bot: number }> = [];
  let existingSvg = "";

  dayExisting.forEach((item, idx) => {
    const exTime = `${formatCompactTime(item.s)}–${formatCompactTime(item.e)}`;
    const unitsForWidth = Math.max(10, Math.floor((item.w - 34) / 7.2));
    const exCompactBudget = Math.max(8, Math.floor(unitsForWidth - exTime.length * 0.9));
    const exTwoLineBudget = Math.max(12, Math.floor((item.w - 34) / 7.6));

    const ovTop = Math.max(item.y1, yNew1);
    const ovBot = Math.min(item.y2, yNew2);
    const drawHatch = item.isSplit && hatchOpacity > 0.01 && ovBot > ovTop + 1;
    let hatchRect = "";
    if (drawHatch) {
      const clipId = idx === 0 ? "cf-clip-ex" : `cf-clip-ex-${idx}`;
      clipDefs += `<clipPath id="${clipId}"><rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="8"/></clipPath>`;
      hatchRect = `<rect x="${item.x.toFixed(1)}" y="${ovTop.toFixed(1)}" width="${item.w.toFixed(1)}" height="${(ovBot - ovTop).toFixed(1)}" fill="url(#cf-hatch)" fill-opacity="${hatchOpacity.toFixed(2)}" clip-path="url(#${clipId})"/>`;
      newCardOverlaps.push({ top: ovTop, bot: ovBot });
    }

    const subtitleText = item.isSplit && colorT >= 0.4 ? `Existing · ${exTime}` : exTime;
    existingSvg += `
      <rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="8" fill="${p.ghostBg}"/>
      ${hatchRect}
      <rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="8" fill="none" stroke="${p.ghostBorder}" stroke-width="1.2"/>
      ${
        item.h >= 40
          ? `
        <circle cx="${(item.x + 14).toFixed(1)}" cy="${(item.y1 + 14).toFixed(1)}" r="3.5" fill="${p.text3}"/>
        <text x="${(item.x + 24).toFixed(1)}" y="${(item.y1 + 18).toFixed(1)}" fill="${p.text2}" font-size="11.5" font-weight="600">${escapeXml(truncateVisual(item.ev.title, exTwoLineBudget))}</text>
        <text x="${(item.x + 14).toFixed(1)}" y="${(item.y1 + 32).toFixed(1)}" fill="${p.text3}" font-size="10">${subtitleText}</text>
      `
          : `
        <circle cx="${(item.x + 13).toFixed(1)}" cy="${(item.y1 + item.h / 2).toFixed(1)}" r="3.5" fill="${p.text3}"/>
        <text x="${(item.x + 23).toFixed(1)}" y="${(item.y1 + item.h / 2 + 4).toFixed(1)}" fill="${p.text2}" font-size="11.2" font-weight="600">${escapeXml(truncateVisual(item.ev.title, exCompactBudget))}</text>
        <text x="${(item.x + item.w - 10).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="9.8">${exTime}</text>
      `
      }
    `;
  });

  let newHatchRects = "";
  if (newCardOverlaps.length > 0 && hatchOpacity > 0.01) {
    clipDefs += `<clipPath id="cf-clip-new"><rect x="${newX.toFixed(1)}" y="${yNew1.toFixed(1)}" width="${newW.toFixed(1)}" height="${newH.toFixed(1)}" rx="8"/></clipPath>`;
    newHatchRects = newCardOverlaps
      .map(
        (ov) =>
          `<rect x="${newX.toFixed(1)}" y="${ov.top.toFixed(1)}" width="${newW.toFixed(1)}" height="${(ov.bot - ov.top).toFixed(1)}" fill="url(#cf-hatch)" fill-opacity="${hatchOpacity.toFixed(2)}" clip-path="url(#cf-clip-new)"/>`,
      )
      .join("");
  }

  const defs = `<defs><pattern id="cf-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="${p.amber}" stroke-width="2" stroke-opacity="0.22"/></pattern>${clipDefs}</defs>`;

  const newTime = `${formatCompactTime(input.startDate)}–${formatCompactTime(input.endDate)}`;
  const durLabel = formatDurationLabel(input.startDate, input.endDate, false);
  const newTimeCompact = newW >= 360 ? `${newTime} · ${durLabel}` : newTime;
  const newUnitsForWidth = Math.max(10, Math.floor((newW - 34) / 7.2));
  const newCompactBudget = Math.max(8, Math.floor(newUnitsForWidth - newTimeCompact.length * 0.9));
  const newTwoLineBudget = Math.max(12, Math.floor((newW - 34) / 7.6));
  const newTwoLineSub = colorT >= 0.4 ? `${newTime} · New` : `${newTime} · ${durLabel}`;

  const newEv = `
    <rect x="${newX.toFixed(1)}" y="${yNew1.toFixed(1)}" width="${newW.toFixed(1)}" height="${newH.toFixed(1)}" rx="8" fill="${accentSoft}"/>
    ${newHatchRects}
    <rect x="${newX.toFixed(1)}" y="${yNew1.toFixed(1)}" width="${newW.toFixed(1)}" height="${newH.toFixed(1)}" rx="8" fill="none" stroke="${accentBorder}" stroke-width="1.5"/>
    ${
      newH >= 40
        ? `
      <circle cx="${(newX + 14).toFixed(1)}" cy="${(yNew1 + 14).toFixed(1)}" r="3.5" fill="${accent}"/>
      <text x="${(newX + 24).toFixed(1)}" y="${(yNew1 + 18).toFixed(1)}" fill="${p.text}" font-size="11.5" font-weight="650">${escapeXml(truncateVisual(input.title, newTwoLineBudget))}</text>
      <text x="${(newX + 14).toFixed(1)}" y="${(yNew1 + 32).toFixed(1)}" fill="${accent}" font-size="10" font-weight="550">${newTwoLineSub}</text>
    `
        : `
      <circle cx="${(newX + 13).toFixed(1)}" cy="${(yNew1 + newH / 2).toFixed(1)}" r="3.5" fill="${accent}"/>
      <text x="${(newX + 23).toFixed(1)}" y="${(yNew1 + newH / 2 + 4).toFixed(1)}" fill="${p.text}" font-size="11.2" font-weight="650">${escapeXml(truncateVisual(input.title, newCompactBudget))}</text>
      <text x="${(newX + newW - 10).toFixed(1)}" y="${(yNew1 + newH / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${accent}" font-size="9.8" font-weight="600">${newTimeCompact}</text>
    `
    }
  `;

  let nowLine = "";
  const nowHr = now.getHours() + now.getMinutes() / 60;
  if (dayKey === formatLocalDateOnly(now) && nowHr >= winStart && nowHr <= winEnd) {
    const yNow = yAtHr(nowHr);
    const nowLbl = `NOW ${formatCompactTime(now)}`;
    nowLine = `
      <line x1="56" y1="${yNow.toFixed(1)}" x2="${W - 4}" y2="${yNow.toFixed(1)}" stroke="${p.coral}" stroke-width="1.5"/>
      <circle cx="56" cy="${yNow.toFixed(1)}" r="3.5" fill="${p.coral}"/>
      <rect x="${W - 76}" y="${(yNow - 9).toFixed(1)}" width="72" height="18" rx="9" fill="${p.coral}"/>
      <text x="${W - 40}" y="${(yNow + 3.5).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(nowLbl)}</text>
    `;
  }

  const scheduleStatus = input.scheduleStatus ?? "ready";
  const footText = hasConflict
    ? conflicts.nextFreeStart
      ? `Next free slot: ${formatShortTime(conflicts.nextFreeStart)} (press ⌘S to snap · ⌥↑/↓ ±30m)`
      : "Press ⌥↑ / ⌥↓ to shift ±30m · ⌥←/→ ±1d · ↵ save anyway"
    : scheduleStatus === "loading"
      ? "Checking schedule… · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
      : scheduleStatus === "error"
        ? "Schedule unavailable · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
        : dayEventCount === 0
          ? "Clear · Open day · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
          : "Clear · No conflicts · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save";
  const footDotColor =
    !hasConflict && scheduleStatus === "error"
      ? p.amber
      : !hasConflict && scheduleStatus === "loading"
        ? p.text3
        : accent;
  const footer = `
    <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 19}" r="3.5" fill="${footDotColor}"/>
    <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
  `;

  return svgWrap(W, H, p, defs + top + lines + existingSvg + newEv + nowLine + footer);
}

function renderTimezoneSvg(input: VizInput, p: Palette): string {
  const W = 560;
  const H = 268;
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local";
  const remoteLabel = input.sourceTimezone || "Remote";
  const remoteSummary = input.sourceTimeSummary || `${remoteLabel} input`;

  const top = svgTopBar(
    W,
    p,
    input.title,
    `Converted from ${remoteLabel} → ${localTz}`,
    "Timezone Shift",
    p.amber,
    p.amberSoft,
    p.amberBorder,
  );

  const cardY = 72;
  const cardH = 132;
  const cardW = 244;
  const rx = W - cardW - 4;

  const leftCard = `
    <rect x="4" y="${cardY}" width="${cardW}" height="${cardH}" rx="12" fill="${p.surface}" stroke="${p.border}"/>
    <text x="20" y="${cardY + 24}" fill="${p.text3}" font-size="9.5" font-weight="650" letter-spacing="0.5">ORIGINAL · ${escapeXml(truncate(remoteLabel.toUpperCase(), 18))}</text>
    <text x="20" y="${cardY + 58}" fill="${p.text}" font-size="15.5" font-weight="700">${escapeXml(truncate(remoteSummary, 24))}</text>
    <text x="20" y="${cardY + 82}" fill="${p.text2}" font-size="11">From your prompt</text>
    <rect x="20" y="${cardY + 98}" width="110" height="20" rx="6" fill="${p.surface2}"/>
    <text x="75" y="${cardY + 112}" text-anchor="middle" fill="${p.text2}" font-size="10">${escapeXml(truncate(remoteLabel, 14))}</text>
  `;

  const localDateStr = `${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[input.startDate.getMonth()]} ${input.startDate.getDate()}, ${input.startDate.getFullYear()}`;
  const rightCard = `
    <rect x="${rx}" y="${cardY}" width="${cardW}" height="${cardH}" rx="12" fill="${p.amberSoft}" stroke="${p.amberBorder}" stroke-width="1.5"/>
    <text x="${rx + 16}" y="${cardY + 24}" fill="${p.amber}" font-size="9.5" font-weight="700" letter-spacing="0.5">SAVED AS · LOCAL TIME</text>
    <text x="${rx + 16}" y="${cardY + 56}" fill="${p.text}" font-size="21" font-weight="700">${escapeXml(formatShortTime(input.startDate))}</text>
    <text x="${rx + 16}" y="${cardY + 76}" fill="${p.text}" font-size="12" font-weight="620">${escapeXml(localDateStr)}</text>
    <rect x="${rx + 16}" y="${cardY + 98}" width="136" height="20" rx="6" fill="${p.amber}"/>
    <text x="${rx + 84}" y="${cardY + 112}" text-anchor="middle" fill="#111827" font-size="10" font-weight="700">${escapeXml(truncate(localTz, 20))}</text>
  `;

  const bridgeY = cardY + cardH / 2;
  const bridge = `
    <line x1="${4 + cardW + 8}" y1="${bridgeY}" x2="${rx - 8}" y2="${bridgeY}" stroke="${p.amber}" stroke-width="1.8"/>
    <path d="M${rx - 14} ${bridgeY - 5} L${rx - 8} ${bridgeY} L${rx - 14} ${bridgeY + 5}" fill="none" stroke="${p.amber}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  `;

  const isLate = input.startDate.getHours() < 6 || input.startDate.getHours() >= 22;
  const tip = isLate
    ? `Heads up: ${formatShortTime(input.startDate)} local is late/early — double-check AM/PM before saving.`
    : `Duration: ${formatDurationLabel(input.startDate, input.endDate, false)} · Press ↵ to confirm or ⌘E to edit.`;

  const bottomNote = `
    <rect x="4" y="220" width="${W - 8}" height="28" rx="8" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="234" r="3.5" fill="${p.amber}"/>
    <text x="29" y="238" fill="${p.text2}" font-size="10.8">${escapeXml(truncate(tip, 76))}</text>
  `;

  return svgWrap(W, H, p, top + leftCard + rightCard + bridge + bottomNote);
}

function renderOvernightSvg(input: VizInput, p: Palette): string {
  const W = 560;
  const H = 266;
  const dur = formatDurationLabel(input.startDate, input.endDate, false);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, false, input.calendarTitle),
    `${dur} · Overnight`,
    p.indigo,
    p.indigoSoft,
    p.indigoBorder,
  );

  const tx = 6;
  const tw = W - 12;
  const ty = 110;
  const th = 84;

  // Window: 2h before start (min 18:00) through 2h after end (max +14h after midnight)
  const startHrs = input.startDate.getHours() + input.startDate.getMinutes() / 60;
  const endHrsAfterMidnight = input.endDate.getHours() + input.endDate.getMinutes() / 60;
  const winStart = Math.max(12, Math.floor(startHrs) - 2);
  const winEnd = Math.min(36, 24 + Math.ceil(endHrsAfterMidnight) + 2);
  const totalSpan = Math.max(6, winEnd - winStart);
  const xFor = (absHr: number) => tx + ((absHr - winStart) / totalSpan) * tw;

  const midX = xFor(24);
  const sDayLbl = `${DOW_UPPER[input.startDate.getDay()]}, ${MONTH_SHORT[input.startDate.getMonth()].toUpperCase()} ${input.startDate.getDate()}`;
  const eDayLbl = `${DOW_UPPER[input.endDate.getDay()]}, ${MONTH_SHORT[input.endDate.getMonth()].toUpperCase()} ${input.endDate.getDate()}`;

  const backdrop = `
    <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="12" fill="${p.nightBg}" stroke="${p.border}"/>
    <line x1="${midX}" y1="${ty - 24}" x2="${midX}" y2="${ty + th + 24}" stroke="${p.indigo}" stroke-dasharray="4 4" stroke-opacity="0.7"/>
    <rect x="${midX - 46}" y="${ty - 32}" width="92" height="20" rx="10" fill="${p.surface2}" stroke="${p.border}"/>
    <text x="${midX}" y="${ty - 19}" text-anchor="middle" fill="${p.text2}" font-size="9.5" font-weight="650">12:00 AM · NEXT</text>
    <text x="${tx + 8}" y="${ty - 10}" fill="${p.text2}" font-size="11" font-weight="650">${sDayLbl}</text>
    <text x="${tx + tw - 8}" y="${ty - 10}" text-anchor="end" fill="${p.text2}" font-size="11" font-weight="650">${eDayLbl}</text>
  `;

  let ticks = "";
  const step = totalSpan > 14 ? 3 : 2;
  for (let hr = Math.ceil(winStart / step) * step; hr <= winEnd; hr += step) {
    const x = xFor(hr);
    const mod = hr % 24;
    const lbl = mod === 0 ? "12 AM" : mod < 12 ? `${mod} AM` : mod === 12 ? "12 PM" : `${mod - 12} PM`;
    ticks += `<line x1="${x}" y1="${ty}" x2="${x}" y2="${ty + th}" stroke="${p.gridLineSoft}"/>`;
    ticks += `<text x="${x}" y="${ty + th + 18}" text-anchor="middle" fill="${p.text3}" font-size="9.5">${lbl}</text>`;
  }

  const x1 = xFor(startHrs);
  const x2 = Math.max(x1 + 90, xFor(24 + endHrsAfterMidnight));
  const bar = `
    <rect x="${x1}" y="${ty + 15}" width="${Math.min(x2 - x1, tx + tw - x1 - 4)}" height="48" rx="11" fill="${p.indigoSoft}" stroke="${p.indigoBorder}" stroke-width="1.6"/>
    <circle cx="${x1 + 14}" cy="${ty + 39}" r="4.5" fill="${p.indigo}"/>
    <text x="${(x1 + Math.min(x2, tx + tw - 4)) / 2}" y="${ty + 35}" text-anchor="middle" fill="${p.text}" font-size="12" font-weight="650">${escapeXml(truncate(input.title, 26))}</text>
    <text x="${(x1 + Math.min(x2, tx + tw - 4)) / 2}" y="${ty + 51}" text-anchor="middle" fill="${p.indigo}" font-size="10.5" font-weight="600">${formatShortTime(input.startDate)} → ${formatShortTime(input.endDate)}</text>
  `;

  return svgWrap(W, H, p, top + backdrop + ticks + bar);
}

function renderWeekTimedSvg(input: VizInput, p: Palette, now: Date): string {
  const W = 560;
  const H = 326;
  const badge = formatRelativeBadge(input.startDate, input.endDate, false, now);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, false, input.calendarTitle),
    badge,
    p.blue,
    p.blueSoft,
    p.blueBorder,
  );

  // Rolling 7-day window starting on Today for upcoming events (no wasted past days)
  const windowOrigin = computeRollingWeekOrigin(input.startDate, now);

  const todayKey = formatLocalDateOnly(now);
  const targetKey = formatLocalDateOnly(input.startDate);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(windowOrigin, i);
    const key = formatLocalDateOnly(d);
    return {
      date: d,
      key,
      dow: DOW_UPPER[d.getDay()],
      num: d.getDate(),
      today: key === todayKey,
      target: key === targetKey,
      wknd: d.getDay() === 0 || d.getDay() === 6,
    };
  });

  const leftPad = 36;
  const rightPad = 4;
  const colW = (W - leftPad - rightPad) / 7;
  const hdrY = 66;
  const gridTop = 100;
  const evStartHr = input.startDate.getHours() + input.startDate.getMinutes() / 60;
  const evEndHr = input.endDate.getHours() + input.endDate.getMinutes() / 60;
  const axis = computeStableTimeAxis(input.startDate, input.endDate, input.timeAxis, 8);
  const winStart = axis.startHour;
  const winSpan = Math.max(4, axis.endHour - axis.startHour);
  const rowH = 208 / winSpan;
  const yAt = (hr: number) => gridTop + (hr - winStart) * rowH;

  let cols = "";
  days.forEach((day, idx) => {
    const x = leftPad + idx * colW;
    if (day.target) {
      cols += `<rect x="${x + 2}" y="${hdrY - 4}" width="${colW - 4}" height="${H - hdrY - 10}" rx="8" fill="${p.blueSoft}" fill-opacity="0.36"/>`;
    } else if (day.wknd) {
      cols += `<rect x="${x + 2}" y="${gridTop}" width="${colW - 4}" height="${H - gridTop - 14}" rx="6" fill="${p.weekendBg}"/>`;
    }
    cols += `<text x="${x + colW / 2}" y="${hdrY + 8}" text-anchor="middle" fill="${day.target ? p.blue : p.text3}" font-size="9.5" font-weight="650">${day.dow}</text>`;
    if (day.target) {
      cols += `<circle cx="${x + colW / 2}" cy="${hdrY + 22}" r="10" fill="${p.blue}"/>`;
      cols += `<text x="${x + colW / 2}" y="${hdrY + 26}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${day.num}</text>`;
    } else if (day.today) {
      cols += `<circle cx="${x + colW / 2}" cy="${hdrY + 22}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
      cols += `<text x="${x + colW / 2}" y="${hdrY + 26}" text-anchor="middle" fill="${p.coral}" font-size="11" font-weight="700">${day.num}</text>`;
    } else {
      cols += `<text x="${x + colW / 2}" y="${hdrY + 26}" text-anchor="middle" fill="${p.text2}" font-size="11.5" font-weight="550">${day.num}</text>`;
    }
    if (idx > 0) {
      cols += `<line x1="${x}" y1="${gridTop}" x2="${x}" y2="${H - 14}" stroke="${p.gridLineSoft}"/>`;
    }
  });

  let hours = "";
  for (let i = 0; i <= winSpan; i++) {
    const hr = winStart + i;
    const y = gridTop + i * rowH;
    const lbl = hr === 0 ? "12a" : hr < 12 ? `${hr}a` : hr === 12 ? "12p" : hr === 24 ? "12a" : `${hr - 12}p`;
    hours += `<text x="${leftPad - 8}" y="${y + 4}" text-anchor="end" fill="${p.text3}" font-size="9.5">${lbl}</text>`;
    hours += `<line x1="${leftPad}" y1="${y}" x2="${W - rightPad}" y2="${y}" stroke="${p.gridLineSoft}"/>`;
  }

  let ghosts = "";
  for (const ev of input.existingEvents) {
    if (ev.isAllDay) continue;
    const s = parseDateInput(ev.startDate, false);
    const e = parseDateInput(ev.endDate, false);
    const colIdx = days.findIndex((d) => d.key === formatLocalDateOnly(s));
    if (colIdx === -1) continue;
    const sHr = s.getHours() + s.getMinutes() / 60;
    const eHr = e.getHours() + e.getMinutes() / 60;
    if (eHr <= winStart || sHr >= winStart + winSpan) continue;
    const y1 = Math.max(gridTop, yAt(sHr)) + 1;
    const y2 = Math.min(gridTop + winSpan * rowH, yAt(eHr)) - 1;
    const h = Math.max(16, y2 - y1);
    const x = leftPad + colIdx * colW + 4;
    ghosts += `<rect x="${x}" y="${y1}" width="${colW - 8}" height="${h}" rx="5" fill="${p.ghostBg}" stroke="${p.ghostBorder}"/>`;
    if (h >= 18) {
      ghosts += `<text x="${x + 5}" y="${y1 + 12}" fill="${p.ghostText}" font-size="8.8">${escapeXml(truncate(ev.title, 8))}</text>`;
    }
  }

  const targetCol = Math.max(
    0,
    days.findIndex((d) => d.target),
  );
  const fx = leftPad + targetCol * colW + 3;
  const fy = Math.max(gridTop, yAt(evStartHr));
  const fh = Math.max(28, Math.min(gridTop + winSpan * rowH - fy, (evEndHr - evStartHr) * rowH));
  const targetEv = `
    <rect x="${fx}" y="${fy}" width="${colW - 6}" height="${fh}" rx="6" fill="${p.blue}" fill-opacity="0.94"/>
    <text x="${fx + 6}" y="${fy + 13}" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(truncate(input.title, 8))}</text>
    <text x="${fx + 6}" y="${fy + 24}" fill="rgba(255,255,255,0.9)" font-size="8.2">${formatCompactTime(input.startDate)}</text>
  `;

  return svgWrap(W, H, p, top + cols + hours + ghosts + targetEv);
}

function renderWeekDayZoomSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  conflicts: ConflictAnalysis,
  dayEventCount: number,
  zoom: WeekDayZoomTransition,
): string {
  const W = 560;
  const H = 326;
  const zoomT = clamp01(zoom.zoomT);

  const dayAccent = zoom.daySideConflict ? p.amber : p.emerald;
  const dayAccentSoft = zoom.daySideConflict ? p.amberSoft : p.emeraldSoft;
  const dayAccentBorder = zoom.daySideConflict ? p.amberBorder : p.emeraldBorder;

  const accent = lerpColor(p.blue, dayAccent, zoomT);
  const accentSoft = lerpColor(p.blueSoft, dayAccentSoft, zoomT);
  const accentBorder = lerpColor(p.blueBorder, dayAccentBorder, zoomT);

  const badge =
    zoom.daySideConflict && zoomT >= 0.5 && zoom.overlapLabel
      ? zoom.overlapLabel
      : formatRelativeBadge(input.startDate, input.endDate, false, now);

  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, false, input.calendarTitle),
    badge,
    accent,
    accentSoft,
    accentBorder,
  );

  // Anchor the 7-day strip using the week-side date so columns match renderWeekTimedSvg identically.
  const weekDate = parseDateInput(zoom.weekDayKey, true);
  const windowOrigin = computeRollingWeekOrigin(weekDate, now);

  const todayKey = formatLocalDateOnly(now);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(windowOrigin, i);
    const key = formatLocalDateOnly(d);
    return {
      date: d,
      key,
      dow: DOW_UPPER[d.getDay()],
      num: d.getDate(),
      today: key === todayKey,
      wknd: d.getDay() === 0 || d.getDay() === 6,
    };
  });

  const focusColRaw = days.findIndex((d) => d.key === zoom.focusDayKey);
  const weekColRaw = days.findIndex((d) => d.key === zoom.weekDayKey);
  const focusCol =
    focusColRaw >= 0
      ? focusColRaw
      : Math.max(
          0,
          days.findIndex((d) => d.today),
        );
  const weekCol = weekColRaw >= 0 ? weekColRaw : focusCol;

  const activeColFloat =
    zoom.direction === "week-to-day"
      ? weekCol + (focusCol - weekCol) * zoom.slideT
      : focusCol + (weekCol - focusCol) * zoom.slideT;

  const weekLeft = 36;
  const rightPad = 4;
  const weekColW = (W - weekLeft - rightPad) / 7;
  const dayLaneX = 64;
  const dayLaneW = W - dayLaneX - 8;
  const gap = 8;

  const focusX = weekLeft + focusCol * weekColW + (dayLaneX - (weekLeft + focusCol * weekColW)) * zoomT;
  const focusW = weekColW + (dayLaneW - weekColW) * zoomT;
  const colX = (idx: number) => focusX + (idx - focusCol) * focusW;

  const chartLeft = weekLeft + (56 - weekLeft) * zoomT;
  const hourLabelX = 28 + (44 - 28) * zoomT;
  const hdrY = 66 - zoomT * 14;
  const gridTop = 100 + (70 - 100) * zoomT;
  const usableH = 208;

  const axis = computeStableTimeAxis(input.startDate, input.endDate, input.timeAxis, 8);
  const winStart = axis.startHour;
  const winEnd = axis.endHour;
  const winSpan = Math.max(4, winEnd - winStart);
  const rowH = usableH / winSpan;
  const yAtHr = (hr: number) => gridTop + Math.max(0, Math.min(winSpan, hr - winStart)) * rowH;

  const shortHrOp = clamp01((0.55 - zoomT) / 0.25);
  const longHrOp = clamp01((zoomT - 0.42) / 0.25);
  let hours = "";
  for (let i = 0; i <= winSpan; i++) {
    const hr = winStart + i;
    const y = gridTop + i * rowH;
    const shortLbl = hr === 0 || hr === 24 ? "12a" : hr < 12 ? `${hr}a` : hr === 12 ? "12p" : `${hr - 12}p`;
    const longLbl = hr === 0 || hr === 24 ? "12 AM" : hr < 12 ? `${hr} AM` : hr === 12 ? "12 PM" : `${hr - 12} PM`;
    const fontSize = (9.5 + zoomT).toFixed(1);
    if (shortHrOp > 0.01) {
      hours += `<text x="${hourLabelX.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="${p.text3}" fill-opacity="${shortHrOp.toFixed(3)}" font-size="${fontSize}">${shortLbl}</text>`;
    }
    if (longHrOp > 0.01) {
      hours += `<text x="${hourLabelX.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="${p.text3}" fill-opacity="${longHrOp.toFixed(3)}" font-size="${fontSize}">${longLbl}</text>`;
    }
    hours += `<line x1="${chartLeft.toFixed(1)}" y1="${y.toFixed(1)}" x2="${W - rightPad}" y2="${y.toFixed(1)}" stroke="${p.gridLineSoft}"/>`;
  }

  const hdrOpacity = clamp01(1 - zoomT * 1.75);
  const siblingOpacity = clamp01(1 - zoomT * 1.45);
  const dayChromeOpacity = clamp01((zoomT - 0.45) / 0.55);

  let cols = "";
  if (hdrOpacity > 0.01) {
    const activeHighlightX = focusX + (activeColFloat - focusCol) * focusW;
    cols += `<rect x="${(activeHighlightX + 2).toFixed(1)}" y="${(hdrY - 4).toFixed(1)}" width="${Math.max(4, focusW - 4).toFixed(1)}" height="${(H - hdrY - 10).toFixed(1)}" rx="8" fill="${p.blueSoft}" fill-opacity="${(0.36 * hdrOpacity).toFixed(3)}"/>`;
  }

  days.forEach((day, idx) => {
    const x = colX(idx);
    const isFocus = idx === focusCol;
    const colOpacity = isFocus ? hdrOpacity : siblingOpacity;
    if (colOpacity <= 0.01) return;
    if (x + focusW < chartLeft - 4 || x > W + 4) return;

    if (!isFocus && day.wknd) {
      cols += `<rect x="${(x + 2).toFixed(1)}" y="${gridTop.toFixed(1)}" width="${Math.max(4, focusW - 4).toFixed(1)}" height="${(H - gridTop - 14).toFixed(1)}" rx="6" fill="${p.weekendBg}" fill-opacity="${siblingOpacity.toFixed(3)}"/>`;
    }
    if (idx > 0 && siblingOpacity > 0.01) {
      cols += `<line x1="${x.toFixed(1)}" y1="${gridTop.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(gridTop + usableH).toFixed(1)}" stroke="${p.gridLineSoft}" stroke-opacity="${siblingOpacity.toFixed(3)}"/>`;
    }
    if (hdrOpacity > 0.01) {
      const isHighlightCol = Math.abs(idx - activeColFloat) < 0.45;
      const cx = x + focusW / 2;
      cols += `<g opacity="${hdrOpacity.toFixed(3)}">`;
      cols += `<text x="${cx.toFixed(1)}" y="${(hdrY + 8).toFixed(1)}" text-anchor="middle" fill="${isHighlightCol ? p.blue : p.text3}" font-size="9.5" font-weight="650">${day.dow}</text>`;
      if (isHighlightCol) {
        cols += `<circle cx="${cx.toFixed(1)}" cy="${(hdrY + 22).toFixed(1)}" r="10" fill="${p.blue}"/>`;
        cols += `<text x="${cx.toFixed(1)}" y="${(hdrY + 26).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${day.num}</text>`;
      } else if (day.today) {
        cols += `<circle cx="${cx.toFixed(1)}" cy="${(hdrY + 22).toFixed(1)}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
        cols += `<text x="${cx.toFixed(1)}" y="${(hdrY + 26).toFixed(1)}" text-anchor="middle" fill="${p.coral}" font-size="11" font-weight="700">${day.num}</text>`;
      } else {
        cols += `<text x="${cx.toFixed(1)}" y="${(hdrY + 26).toFixed(1)}" text-anchor="middle" fill="${p.text2}" font-size="11.5" font-weight="550">${day.num}</text>`;
      }
      cols += `</g>`;
    }
  });

  const evStartHr = zoom.visualStartDate.getHours() + zoom.visualStartDate.getMinutes() / 60;
  const evEndHr = zoom.visualEndDate.getHours() + zoom.visualEndDate.getMinutes() / 60;
  const fy = Math.max(gridTop, yAtHr(evStartHr));
  const fh = Math.max(26, Math.min(gridTop + usableH - fy, (evEndHr - evStartHr) * rowH));
  const fy2 = fy + fh;

  const activeColX = focusX + (activeColFloat - focusCol) * focusW;
  const cardInset = 3 * (1 - zoomT);
  const baseCardX = activeColX + cardInset;
  const baseCardW = Math.max(20, focusW - cardInset * 2);
  const splitNewW = Math.max(20, (baseCardW - gap) / 2);
  const cardW = zoom.daySideConflict ? baseCardW + (splitNewW - baseCardW) * zoomT : baseCardW;
  const cardX = zoom.daySideConflict ? baseCardX + (baseCardW - cardW) : baseCardX;

  const splitKeys = new Set(zoom.splitEventKeys);
  let clipDefs = `<clipPath id="wd-chart-clip"><rect x="${chartLeft.toFixed(1)}" y="${(hdrY - 8).toFixed(1)}" width="${(W - rightPad - chartLeft).toFixed(1)}" height="${(H - hdrY + 6).toFixed(1)}"/></clipPath>`;
  const hatchOpacity = zoom.daySideConflict ? clamp01((zoomT - 0.35) / 0.65) : 0;
  const newCardOverlaps: Array<{ top: number; bot: number }> = [];

  let ghosts = "";
  let focusGhostIdx = 0;
  for (const ev of input.existingEvents) {
    if (ev.isAllDay) continue;
    const s = parseDateInput(ev.startDate, false);
    const e = parseDateInput(ev.endDate, false);
    const dayIdx = days.findIndex((d) => d.key === formatLocalDateOnly(s));
    if (dayIdx === -1) continue;
    const sHr = s.getHours() + s.getMinutes() / 60;
    const eHr = e.getHours() + e.getMinutes() / 60;
    if (eHr <= winStart || sHr >= winEnd) continue;

    const isFocusDay = dayIdx === focusCol;
    const opacity = isFocusDay ? 1 : siblingOpacity;
    if (opacity <= 0.01) continue;

    const y1 = Math.max(gridTop, yAtHr(sHr));
    const rawH = Math.min(gridTop + usableH, yAtHr(eHr)) - y1;
    const h = Math.max(isFocusDay ? 24 : 16, Math.min(gridTop + usableH - y1, rawH));

    const inset = isFocusDay ? 4 * (1 - zoomT) : 4;
    const key = getExistingEventKey(ev);
    const isSplit = isFocusDay && zoom.daySideConflict && splitKeys.has(key);
    const baseColX = colX(dayIdx) + inset;
    const baseColW = Math.max(12, focusW - inset * 2);
    const splitExW = Math.max(12, (baseColW - gap) / 2);
    const gx = baseColX;
    const gw = isSplit ? baseColW + (splitExW - baseColW) * zoomT : baseColW;

    if (gx + gw < chartLeft - 4 || gx > W + 4) continue;

    let hatchRect = "";
    if (isSplit && hatchOpacity > 0.01) {
      const ovTop = Math.max(y1, fy);
      const ovBot = Math.min(y1 + h, fy2);
      if (ovBot > ovTop + 1) {
        const cid = `wd-clip-ex-${focusGhostIdx++}`;
        clipDefs += `<clipPath id="${cid}"><rect x="${gx.toFixed(1)}" y="${y1.toFixed(1)}" width="${gw.toFixed(1)}" height="${h.toFixed(1)}" rx="8"/></clipPath>`;
        hatchRect = `<rect x="${gx.toFixed(1)}" y="${ovTop.toFixed(1)}" width="${gw.toFixed(1)}" height="${(ovBot - ovTop).toFixed(1)}" fill="url(#cf-hatch)" fill-opacity="${hatchOpacity.toFixed(2)}" clip-path="url(#${cid})"/>`;
        newCardOverlaps.push({ top: ovTop, bot: ovBot });
      }
    }

    const rxVal = (5 + 3 * zoomT).toFixed(1);
    ghosts += `<g opacity="${opacity.toFixed(3)}">`;
    ghosts += `<rect x="${gx.toFixed(1)}" y="${y1.toFixed(1)}" width="${gw.toFixed(1)}" height="${h.toFixed(1)}" rx="${rxVal}" fill="${p.ghostBg}"/>`;
    ghosts += hatchRect;
    ghosts += `<rect x="${gx.toFixed(1)}" y="${y1.toFixed(1)}" width="${gw.toFixed(1)}" height="${h.toFixed(1)}" rx="${rxVal}" fill="none" stroke="${p.ghostBorder}" stroke-width="${(1 + 0.2 * zoomT).toFixed(1)}"/>`;

    const exDayLblOp = isFocusDay ? clamp01((gw - 115) / 45) : 0;
    const exWeekLblOp = isFocusDay ? clamp01((130 - gw) / 35) : 1;
    if (exDayLblOp > 0.01) {
      const exTime = `${formatCompactTime(s)}–${formatCompactTime(e)}`;
      const budget = Math.max(8, Math.floor((gw - 34) / 7.2 - exTime.length * 0.9));
      ghosts += `<g opacity="${exDayLblOp.toFixed(3)}">`;
      ghosts += `<circle cx="${(gx + 13).toFixed(1)}" cy="${(y1 + h / 2).toFixed(1)}" r="3.5" fill="${p.text3}"/>`;
      ghosts += `<text x="${(gx + 23).toFixed(1)}" y="${(y1 + h / 2 + 4).toFixed(1)}" fill="${p.text2}" font-size="11.2" font-weight="600">${escapeXml(truncateVisual(ev.title, budget))}</text>`;
      ghosts += `<text x="${(gx + gw - 10).toFixed(1)}" y="${(y1 + h / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="9.8">${exTime}</text>`;
      ghosts += `</g>`;
    }
    if (exWeekLblOp > 0.01 && h >= 18) {
      ghosts += `<text x="${(gx + 5).toFixed(1)}" y="${(y1 + 12).toFixed(1)}" fill="${p.ghostText}" fill-opacity="${exWeekLblOp.toFixed(3)}" font-size="8.8">${escapeXml(truncate(ev.title, 8))}</text>`;
    }
    ghosts += `</g>`;
  }

  let newHatchRects = "";
  if (newCardOverlaps.length > 0 && hatchOpacity > 0.01) {
    clipDefs += `<clipPath id="wd-clip-new"><rect x="${cardX.toFixed(1)}" y="${fy.toFixed(1)}" width="${cardW.toFixed(1)}" height="${fh.toFixed(1)}" rx="8"/></clipPath>`;
    newHatchRects = newCardOverlaps
      .map(
        (ov) =>
          `<rect x="${cardX.toFixed(1)}" y="${ov.top.toFixed(1)}" width="${cardW.toFixed(1)}" height="${(ov.bot - ov.top).toFixed(1)}" fill="url(#cf-hatch)" fill-opacity="${hatchOpacity.toFixed(2)}" clip-path="url(#wd-clip-new)"/>`,
      )
      .join("");
  }

  const cardFillT = clamp01(zoomT * 1.45);
  const cardFill = lerpColor(p.blue, dayAccentSoft, cardFillT);
  const cardStroke = lerpColor(p.blue, dayAccentBorder, cardFillT);
  const cardRx = (6 + 2 * zoomT).toFixed(1);
  const newTime = `${formatCompactTime(input.startDate)}–${formatCompactTime(input.endDate)}`;
  const durLabel = formatDurationLabel(input.startDate, input.endDate, false);
  const newTimeCompact = cardW >= 360 ? `${newTime} · ${durLabel}` : newTime;

  let targetEv = `
    <rect x="${cardX.toFixed(1)}" y="${fy.toFixed(1)}" width="${cardW.toFixed(1)}" height="${fh.toFixed(1)}" rx="${cardRx}" fill="${cardFill}"/>
    ${newHatchRects}
    <rect x="${cardX.toFixed(1)}" y="${fy.toFixed(1)}" width="${cardW.toFixed(1)}" height="${fh.toFixed(1)}" rx="${cardRx}" fill="none" stroke="${cardStroke}" stroke-width="${(0.5 + 1.0 * zoomT).toFixed(1)}"/>
  `;
  const weekCardLblOp = clamp01((0.52 - zoomT) / 0.22);
  const dayCardLblOp = cardW >= 130 ? clamp01((zoomT - 0.45) / 0.22) : 0;
  if (weekCardLblOp > 0.01) {
    targetEv += `
      <g opacity="${weekCardLblOp.toFixed(3)}">
        <text x="${(cardX + 6).toFixed(1)}" y="${(fy + 13).toFixed(1)}" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(truncate(input.title, Math.max(8, Math.floor(cardW / 8))))}</text>
        <text x="${(cardX + 6).toFixed(1)}" y="${(fy + 24).toFixed(1)}" fill="rgba(255,255,255,0.9)" font-size="8.2">${formatCompactTime(input.startDate)}</text>
      </g>
    `;
  }
  if (dayCardLblOp > 0.01) {
    const budget = Math.max(8, Math.floor((cardW - 34) / 7.2 - newTimeCompact.length * 0.9));
    targetEv += `
      <g opacity="${dayCardLblOp.toFixed(3)}">
        <circle cx="${(cardX + 13).toFixed(1)}" cy="${(fy + fh / 2).toFixed(1)}" r="3.5" fill="${dayAccent}"/>
        <text x="${(cardX + 23).toFixed(1)}" y="${(fy + fh / 2 + 4).toFixed(1)}" fill="${p.text}" font-size="11.2" font-weight="650">${escapeXml(truncateVisual(input.title, budget))}</text>
        <text x="${(cardX + cardW - 10).toFixed(1)}" y="${(fy + fh / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${dayAccent}" font-size="9.8" font-weight="600">${newTimeCompact}</text>
      </g>
    `;
  }

  let dayChrome = "";
  if (dayChromeOpacity > 0.01) {
    const nowHr = now.getHours() + now.getMinutes() / 60;
    let nowLine = "";
    if (zoom.focusDayKey === todayKey && nowHr >= winStart && nowHr <= winEnd) {
      const yNow = yAtHr(nowHr);
      const nowLbl = `NOW ${formatCompactTime(now)}`;
      nowLine = `
        <line x1="56" y1="${yNow.toFixed(1)}" x2="${W - 4}" y2="${yNow.toFixed(1)}" stroke="${p.coral}" stroke-width="1.5"/>
        <circle cx="56" cy="${yNow.toFixed(1)}" r="3.5" fill="${p.coral}"/>
        <rect x="${W - 76}" y="${(yNow - 9).toFixed(1)}" width="72" height="18" rx="9" fill="${p.coral}"/>
        <text x="${W - 40}" y="${(yNow + 3.5).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(nowLbl)}</text>
      `;
    }
    const scheduleStatus = input.scheduleStatus ?? "ready";
    const footText = zoom.daySideConflict
      ? conflicts.nextFreeStart
        ? `Next free slot: ${formatShortTime(conflicts.nextFreeStart)} (press ⌘S to snap · ⌥↑/↓ ±30m)`
        : "Press ⌥↑ / ⌥↓ to shift ±30m · ⌥←/→ ±1d · ↵ save anyway"
      : scheduleStatus === "loading"
        ? "Checking schedule… · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
        : scheduleStatus === "error"
          ? "Schedule unavailable · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
          : dayEventCount === 0
            ? "Clear · Open day · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
            : "Clear · No conflicts · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save";
    const footDotColor =
      !zoom.daySideConflict && scheduleStatus === "error"
        ? p.amber
        : !zoom.daySideConflict && scheduleStatus === "loading"
          ? p.text3
          : dayAccent;
    dayChrome = `
      <g opacity="${dayChromeOpacity.toFixed(3)}">
        ${nowLine}
        <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
        <circle cx="18" cy="${H - 19}" r="3.5" fill="${footDotColor}"/>
        <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
      </g>
    `;
  }

  const defs = `<defs><pattern id="cf-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="${p.amber}" stroke-width="2" stroke-opacity="0.22"/></pattern>${clipDefs}</defs>`;
  const clippedChart = `<g clip-path="url(#wd-chart-clip)">${cols}${ghosts}${targetEv}</g>`;

  return svgWrap(W, H, p, defs + top + hours + clippedChart + dayChrome);
}

function renderWeekAllDaySvg(input: VizInput, p: Palette, now: Date): string {
  const W = 560;
  const H = 258;
  const badge = formatRelativeBadge(input.startDate, input.endDate, true, now);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, true, input.calendarTitle),
    badge,
    p.coral,
    p.coralSoft,
    p.coralBorder,
  );

  const todayKey = formatLocalDateOnly(now);
  const targetKey = formatLocalDateOnly(input.startDate);
  const origin = computeRollingWeekOrigin(input.startDate, now);

  const pad = 4;
  const gap = 8;
  const cardW = (W - pad * 2 - gap * 6) / 7;
  const cardY = 72;
  const cardH = 122;

  let cards = "";
  let targetDayEvents = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(origin, i);
    const key = formatLocalDateOnly(d);
    const isToday = key === todayKey;
    const isTarget = key === targetKey;
    const busy = Math.min(4, countEventsOnDay(key, input.existingEvents));
    if (isTarget) targetDayEvents = busy;

    const x = pad + i * (cardW + gap);
    const bg = isTarget ? p.coralSoft : isToday ? p.surface2 : p.surface;
    const brd = isTarget ? p.coralBorder : isToday ? p.todayRing : p.border;
    const bw = isTarget ? 1.6 : 1;

    cards += `
      <rect x="${x}" y="${cardY}" width="${cardW}" height="${cardH}" rx="12" fill="${bg}" stroke="${brd}" stroke-width="${bw}"/>
      <text x="${x + cardW / 2}" y="${cardY + 24}" text-anchor="middle" fill="${isTarget ? p.coral : p.text3}" font-size="10" font-weight="650">${DOW_UPPER[d.getDay()]}</text>
      <text x="${x + cardW / 2}" y="${cardY + 56}" text-anchor="middle" fill="${isTarget ? p.text : p.text2}" font-size="22" font-weight="700">${d.getDate()}</text>
    `;

    if (isTarget) {
      cards += `
        <rect x="${x + 7}" y="${cardY + 69}" width="${cardW - 14}" height="18" rx="9" fill="${p.coral}"/>
        <text x="${x + cardW / 2}" y="${cardY + 81}" text-anchor="middle" fill="#ffffff" font-size="8.8" font-weight="700">ALL DAY</text>
      `;
    } else if (isToday) {
      cards += `<text x="${x + cardW / 2}" y="${cardY + 76}" text-anchor="middle" fill="${p.coral}" font-size="9" font-weight="650">TODAY</text>`;
    }

    if (busy > 0) {
      const span = (busy - 1) * 7;
      for (let b = 0; b < busy; b++) {
        const dx = x + cardW / 2 - span / 2 + b * 7;
        cards += `<circle cx="${dx}" cy="${cardY + 98}" r="2.2" fill="${isTarget ? p.coral : p.text3}" fill-opacity="0.75"/>`;
      }
    } else if (isTarget && (input.scheduleStatus ?? "ready") === "ready") {
      cards += `<text x="${x + cardW / 2}" y="${cardY + 100}" text-anchor="middle" fill="${p.coral}" font-size="8.5" font-weight="550">Open day</text>`;
    }
  }

  const endWindow = addDays(origin, 6);
  const footMsg =
    targetDayEvents > 0
      ? `${targetDayEvents} other ${targetDayEvents === 1 ? "event" : "events"} on ${DOW_SHORT[input.startDate.getDay()]} · ⌥←/→ ±1d · ⌥↑/↓ ±1wk`
      : `All-day banner · Window ${MONTH_SHORT[origin.getMonth()]} ${origin.getDate()} – ${MONTH_SHORT[endWindow.getMonth()]} ${endWindow.getDate()}`;
  const footerBar = `
    <rect x="4" y="210" width="${W - 8}" height="32" rx="9" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="19" cy="226" r="4" fill="${p.coral}"/>
    <text x="31" y="230" fill="${p.text2}" font-size="11">${escapeXml(footMsg)}</text>
  `;

  return svgWrap(W, H, p, top + cards + footerBar);
}

function renderMonthSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  dayEventCount: number,
  conflicts: ConflictAnalysis,
): string {
  const W = 560;
  const H = 304;
  const hasConflict = !input.isAllDay && conflicts.overlappingTimed.length > 0;
  const accent = hasConflict ? p.amber : p.indigo;
  const accentSoft = hasConflict ? p.amberSoft : p.indigoSoft;
  const accentBorder = hasConflict ? p.amberBorder : p.indigoBorder;
  const badge = hasConflict
    ? conflicts.overlappingTimed.length === 1
      ? `${conflicts.overlappingTimed[0].overlapMinutes}m Overlap`
      : `${conflicts.overlappingTimed.length} Overlaps`
    : formatRelativeBadge(input.startDate, input.endDate, input.isAllDay, now);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, input.isAllDay, input.calendarTitle),
    badge,
    accent,
    accentSoft,
    accentBorder,
  );

  const year = input.startDate.getFullYear();
  const month = input.startDate.getMonth();
  const targetDay = input.startDate.getDate();
  const todayKey = formatLocalDateOnly(now);

  const calX = 4;
  const calY = 66;
  const calW = 342;
  const cells = getMonthCells(year, month);
  const rows = cells.length / 7;
  const cellW = calW / 7;
  const cellH = rows > 5 ? 29 : 34;

  let grid = `<text x="${calX}" y="${calY + 14}" fill="${p.text}" font-size="13" font-weight="650">${MONTH_NAMES[month]} ${year}</text>`;
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
    grid += `<text x="${calX + i * cellW + cellW / 2}" y="${calY + 34}" text-anchor="middle" fill="${p.text3}" font-size="10" font-weight="600">${d}</text>`;
  });

  cells.forEach((c, idx) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const cx = calX + col * cellW + cellW / 2;
    const cy = calY + 42 + row * cellH + cellH / 2;
    const isTarget = c.inMonth && c.day === targetDay;
    const isToday = c.dateKey === todayKey;

    if (isTarget) {
      grid += `<rect x="${cx - 15}" y="${cy - 11}" width="30" height="22" rx="7" fill="${accent}"/>`;
      grid += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${c.day}</text>`;
    } else {
      if (isToday) {
        grid += `<circle cx="${cx}" cy="${cy}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
      }
      grid += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${isToday ? p.coral : c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.3}" font-size="11.5" font-weight="${isToday ? 700 : 500}">${c.day}</text>`;
      if (c.inMonth && countEventsOnDay(c.dateKey, input.existingEvents) > 0) {
        grid += `<circle cx="${cx}" cy="${cy + 10}" r="1.7" fill="${p.text3}" fill-opacity="0.7"/>`;
      }
    }
  });

  const rx = 362;
  const rw = W - rx - 4;
  const deltaDays = diffCalendarDays(now, input.startDate);
  const weeksAway = Math.max(1, Math.round(Math.abs(deltaDays) / 7));
  const distText =
    deltaDays >= 0
      ? `${weeksAway} ${weeksAway === 1 ? "week" : "weeks"} from today`
      : `${Math.abs(deltaDays)} days ago`;
  const timeText = input.isAllDay
    ? "All-day event"
    : `${formatShortTime(input.startDate)} – ${formatShortTime(input.endDate)}`;
  const primaryConflict = conflicts.overlappingTimed[0];
  const loadLine = hasConflict
    ? `
    <circle cx="${rx + 18}" cy="${calY + 180}" r="3.2" fill="${p.amber}"/>
    <text x="${rx + 26}" y="${calY + 184}" fill="${p.amber}" font-size="10.5" font-weight="600">${escapeXml(
      conflicts.overlappingTimed.length === 1
        ? `Overlaps ${truncateVisual(primaryConflict.event.title, 15)}`
        : `${conflicts.overlappingTimed.length} overlapping events`,
    )}</text>`
    : `<text x="${rx + 14}" y="${calY + 184}" fill="${p.text2}" font-size="10.5">${escapeXml(
        dayEventCount > 0
          ? `${dayEventCount} other ${dayEventCount === 1 ? "event" : "events"} that day`
          : `Calendar: ${truncate(input.calendarTitle || "Default", 16)}`,
      )}</text>`;

  const rightPanel = `
    <rect x="${rx}" y="${calY + 4}" width="${rw}" height="198" rx="12" fill="${p.surface}" stroke="${p.border}"/>
    <text x="${rx + 14}" y="${calY + 28}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">TARGET DATE</text>
    <text x="${rx + 14}" y="${calY + 52}" fill="${p.text}" font-size="17.5" font-weight="700">${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[month]} ${targetDay}</text>
    <text x="${rx + 14}" y="${calY + 70}" fill="${accent}" font-size="11.5" font-weight="600">${escapeXml(timeText)}</text>
    <line x1="${rx + 14}" y1="${calY + 86}" x2="${rx + rw - 14}" y2="${calY + 86}" stroke="${p.gridLine}"/>
    <text x="${rx + 14}" y="${calY + 106}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">DISTANCE</text>
    <text x="${rx + 14}" y="${calY + 123}" fill="${p.text2}" font-size="11.5">${escapeXml(distText)}</text>
    <line x1="${rx + 14}" y1="${calY + 138}" x2="${rx + rw - 14}" y2="${calY + 138}" stroke="${p.gridLine}" stroke-width="2"/>
    <circle cx="${rx + 16}" cy="${calY + 138}" r="3.5" fill="${p.coral}"/>
    <circle cx="${rx + rw - 16}" cy="${calY + 138}" r="4.5" fill="${accent}"/>
    <text x="${rx + 14}" y="${calY + 154}" fill="${p.text3}" font-size="9.5">${MONTH_SHORT[now.getMonth()]} ${now.getDate()}</text>
    <text x="${rx + rw - 14}" y="${calY + 154}" text-anchor="end" fill="${accent}" font-size="9.5" font-weight="600">${MONTH_SHORT[month]} ${targetDay}</text>
    ${loadLine}
  `;

  return svgWrap(W, H, p, top + grid + rightPanel);
}

function renderMultiDaySvg(input: VizInput, p: Palette, conflicts: ConflictAnalysis): string {
  const W = 560;
  const H = 298;
  const spanDays = Math.max(2, diffCalendarDays(input.startDate, input.endDate) + 1);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, input.isAllDay, input.calendarTitle),
    `${spanDays} days`,
    p.purple,
    p.purpleSoft,
    p.purpleBorder,
  );

  const year = input.startDate.getFullYear();
  const month = input.startDate.getMonth();
  const startDay = input.startDate.getDate();
  const endDay = input.endDate.getDate();

  const calX = 4;
  const calY = 66;
  const calW = W - 8;
  const cells = getMonthCells(year, month);
  const rows = cells.length / 7;
  const cellW = calW / 7;
  const cellH = rows > 5 ? 27 : 32;

  let grid = `<text x="${calX}" y="${calY + 14}" fill="${p.text}" font-size="13" font-weight="650">${MONTH_NAMES[month]} ${year}</text>`;
  grid += `<text x="${W - 4}" y="${calY + 14}" text-anchor="end" fill="${p.purple}" font-size="11.5" font-weight="600">${MONTH_SHORT[month]} ${startDay} → ${MONTH_SHORT[month]} ${endDay}</text>`;

  DOW_UPPER.forEach((d, i) => {
    grid += `<text x="${calX + i * cellW + cellW / 2}" y="${calY + 34}" text-anchor="middle" fill="${p.text3}" font-size="9.5" font-weight="650">${d}</text>`;
  });

  // Draw span bars per week row so multi-week ranges wrap cleanly!
  let bars = "";
  for (let r = 0; r < rows; r++) {
    let runStart = -1;
    for (let c = 0; c <= 7; c++) {
      const cell = c < 7 ? cells[r * 7 + c] : null;
      const inSpan = Boolean(cell && cell.inMonth && cell.day >= startDay && cell.day <= endDay);
      if (inSpan && runStart === -1) runStart = c;
      if ((!inSpan || c === 7) && runStart !== -1) {
        const bx = calX + runStart * cellW + 5;
        const bw = (c - runStart) * cellW - 10;
        const by = calY + 42 + r * cellH + 3;
        bars += `<rect x="${bx}" y="${by}" width="${bw}" height="${cellH - 6}" rx="11" fill="${p.purpleSoft}" stroke="${p.purpleBorder}" stroke-width="1.3"/>`;
        runStart = -1;
      }
    }
  }

  let nums = "";
  cells.forEach((c, idx) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const cx = calX + col * cellW + cellW / 2;
    const cy = calY + 42 + row * cellH + cellH / 2;
    const isEnd = c.inMonth && (c.day === startDay || c.day === endDay);
    const isMid = c.inMonth && c.day > startDay && c.day < endDay;
    if (isEnd) {
      nums += `<circle cx="${cx}" cy="${cy}" r="10.5" fill="${p.purple}"/>`;
    }
    nums += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${isEnd ? "#ffffff" : isMid ? p.text : c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.28}" font-size="11.5" font-weight="${isEnd || isMid ? 700 : 500}">${c.day}</text>`;
  });

  const scheduleStatus = input.scheduleStatus ?? "ready";
  const noteText =
    conflicts.overlappingRangeCount > 0
      ? `Heads up: ${conflicts.overlappingRangeCount} existing ${conflicts.overlappingRangeCount === 1 ? "event falls" : "events fall"} during ${MONTH_SHORT[month]} ${startDay}–${endDay}`
      : scheduleStatus === "loading"
        ? `Checking schedule… · ${spanDays} consecutive days (${DOW_SHORT[input.startDate.getDay()]} – ${DOW_SHORT[input.endDate.getDay()]})`
        : scheduleStatus === "error"
          ? `Schedule unavailable · ${spanDays} consecutive days (${DOW_SHORT[input.startDate.getDay()]} – ${DOW_SHORT[input.endDate.getDay()]})`
          : `Clear stretch · ${spanDays} consecutive days (${DOW_SHORT[input.startDate.getDay()]} – ${DOW_SHORT[input.endDate.getDay()]})`;

  const ctxNote = `
    <rect x="4" y="${H - 30}" width="${W - 8}" height="24" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 18}" r="3.5" fill="${conflicts.overlappingRangeCount > 0 || scheduleStatus === "error" ? p.amber : p.purple}"/>
    <text x="28" y="${H - 14}" fill="${p.text2}" font-size="10.8">${escapeXml(noteText)}</text>
  `;

  return svgWrap(W, H, p, top + grid + bars + nums + ctxNote);
}

function renderCrossMonthSvg(input: VizInput, p: Palette, now: Date): string {
  const W = 560;
  const H = 296;
  const spanDays = Math.max(2, diffCalendarDays(input.startDate, input.endDate) + 1);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, input.isAllDay, input.calendarTitle),
    `${spanDays}d · Cross-Month`,
    p.coral,
    p.coralSoft,
    p.coralBorder,
  );

  const startKey = formatLocalDateOnly(input.startDate);
  const endKey = formatLocalDateOnly(input.endDate);
  const todayKey = formatLocalDateOnly(now);

  function renderMiniMonth(x0: number, y0: number, year: number, month: number): string {
    const w = 236;
    const innerW = w - 16;
    const cw = innerW / 7;
    const cells = getMonthCells(year, month);
    const rows = cells.length / 7;
    const ch = rows > 5 ? 23 : 26;

    let out = `
      <rect x="${x0}" y="${y0}" width="${w}" height="196" rx="12" fill="${p.surface}" stroke="${p.border}"/>
      <text x="${x0 + 12}" y="${y0 + 22}" fill="${p.text}" font-size="12" font-weight="650">${MONTH_NAMES[month]} ${year}</text>
    `;
    ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
      out += `<text x="${x0 + 8 + i * cw + cw / 2}" y="${y0 + 39}" text-anchor="middle" fill="${p.text3}" font-size="9" font-weight="600">${d}</text>`;
    });

    for (let r = 0; r < rows; r++) {
      let runStart = -1;
      for (let c = 0; c <= 7; c++) {
        const cell = c < 7 ? cells[r * 7 + c] : null;
        const on = Boolean(cell && cell.inMonth && cell.dateKey >= startKey && cell.dateKey <= endKey);
        if (on && runStart === -1) runStart = c;
        if ((!on || c === 7) && runStart !== -1) {
          const rx = x0 + 8 + runStart * cw + 2;
          const rw = (c - runStart) * cw - 4;
          const ry = y0 + 45 + r * ch + 2;
          out += `<rect x="${rx}" y="${ry}" width="${rw}" height="${ch - 4}" rx="8" fill="${p.coralSoft}" stroke="${p.coralBorder}"/>`;
          runStart = -1;
        }
      }
    }

    cells.forEach((cell, idx) => {
      const col = idx % 7;
      const row = Math.floor(idx / 7);
      const cx = x0 + 8 + col * cw + cw / 2;
      const cy = y0 + 45 + row * ch + ch / 2;
      const on = cell.inMonth && cell.dateKey >= startKey && cell.dateKey <= endKey;
      const isEndpoint = cell.inMonth && (cell.dateKey === startKey || cell.dateKey === endKey);
      const isToday = cell.inMonth && cell.dateKey === todayKey;

      if (isToday && !isEndpoint) {
        out += `<circle cx="${cx}" cy="${cy}" r="8.5" fill="none" stroke="${p.text3}" stroke-dasharray="2 2"/>`;
      }
      if (isEndpoint) {
        out += `<circle cx="${cx}" cy="${cy}" r="9.5" fill="${p.coral}"/>`;
      }
      const fill = isEndpoint ? "#ffffff" : on ? p.text : cell.inMonth ? p.text2 : p.text3;
      out += `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="${fill}" fill-opacity="${cell.inMonth ? 1 : 0.25}" font-size="10.5" font-weight="${on ? 700 : 500}">${cell.day}</text>`;
    });
    return out;
  }

  const leftM = renderMiniMonth(4, 68, input.startDate.getFullYear(), input.startDate.getMonth());
  const rightM = renderMiniMonth(W - 240, 68, input.endDate.getFullYear(), input.endDate.getMonth());
  const bridgeLbl =
    input.endDate.getFullYear() !== input.startDate.getFullYear()
      ? String(input.endDate.getFullYear())
      : MONTH_SHORT[input.endDate.getMonth()];

  const bridge = `
    <path d="M248 166 H310" stroke="${p.coral}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M304 161 L310 166 L304 171" fill="none" stroke="${p.coral}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="280" y="154" text-anchor="middle" fill="${p.text3}" font-size="9.5" font-weight="650">${bridgeLbl}</text>
  `;

  return svgWrap(W, H, p, top + leftM + rightM + bridge);
}

function renderFarOutSvg(input: VizInput, p: Palette, now: Date, conflicts: ConflictAnalysis): string {
  const W = 560;
  const H = 304;
  const hasConflict = !input.isAllDay && conflicts.overlappingTimed.length > 0;
  const accent = hasConflict ? p.amber : p.blue;
  const accentSoft = hasConflict ? p.amberSoft : p.blueSoft;
  const accentBorder = hasConflict ? p.amberBorder : p.blueBorder;
  const badge = hasConflict
    ? conflicts.overlappingTimed.length === 1
      ? `${conflicts.overlappingTimed[0].overlapMinutes}m Overlap`
      : `${conflicts.overlappingTimed.length} Overlaps`
    : formatRelativeBadge(input.startDate, input.endDate, input.isAllDay, now);
  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, input.isAllDay, input.calendarTitle),
    badge,
    accent,
    accentSoft,
    accentBorder,
  );

  // 12-month horizon strip starting at current month
  const sx = 4;
  const sy = 66;
  const sw = W - 8;
  const gap = 4;
  const mw = (sw - gap * 11) / 12;

  const targetYm = input.startDate.getFullYear() * 12 + input.startDate.getMonth();
  const nowYm = now.getFullYear() * 12 + now.getMonth();

  let strip = "";
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const ym = d.getFullYear() * 12 + d.getMonth();
    const isNow = i === 0;
    const isTarget = ym === targetYm;
    const isBetween = ym > nowYm && ym < targetYm;
    const showYr = i === 0 || d.getMonth() === 0 || isTarget;
    const x = sx + i * (mw + gap);

    const fill = isTarget ? accent : isNow ? p.todayBg : isBetween ? accentSoft : p.surface;
    const brd = isTarget ? accent : isNow ? p.todayRing : p.border;
    const tc = isTarget ? "#ffffff" : isNow ? p.coral : p.text2;

    strip += `
      <rect x="${x}" y="${sy}" width="${mw}" height="32" rx="7" fill="${fill}" fill-opacity="${isBetween ? 0.45 : 1}" stroke="${brd}"/>
      <text x="${x + mw / 2}" y="${sy + 15}" text-anchor="middle" fill="${tc}" font-size="9.5" font-weight="650">${MONTH_SHORT[d.getMonth()]}</text>
      <text x="${x + mw / 2}" y="${sy + 26}" text-anchor="middle" fill="${isTarget ? "rgba(255,255,255,0.85)" : p.text3}" font-size="8">${showYr ? `'${String(d.getFullYear()).slice(2)}` : ""}</text>
    `;
  }

  const year = input.startDate.getFullYear();
  const month = input.startDate.getMonth();
  const targetDay = input.startDate.getDate();
  const calX = 4;
  const calY = 114;
  const calW = 328;
  const cells = getMonthCells(year, month);
  const rows = cells.length / 7;
  const cellW = calW / 7;
  const cellH = rows > 5 ? 22 : 26;

  let grid = `<text x="${calX}" y="${calY + 12}" fill="${p.text}" font-size="12.5" font-weight="650">${MONTH_NAMES[month]} ${year}</text>`;
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
    grid += `<text x="${calX + i * cellW + cellW / 2}" y="${calY + 30}" text-anchor="middle" fill="${p.text3}" font-size="9.5" font-weight="600">${d}</text>`;
  });

  cells.forEach((c, idx) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const cx = calX + col * cellW + cellW / 2;
    const cy = calY + 38 + row * cellH + cellH / 2;
    const isTarget = c.inMonth && c.day === targetDay;
    if (isTarget) {
      grid += `<rect x="${cx - 14}" y="${cy - 10}" width="28" height="20" rx="7" fill="${accent}"/>`;
      grid += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${c.day}</text>`;
    } else {
      grid += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.25}" font-size="11">${c.day}</text>`;
    }
  });

  const rx = 348;
  const rw = W - rx - 4;
  const deltaDays = diffCalendarDays(now, input.startDate);
  const yrHeader = year !== now.getFullYear() ? "YEAR CHECK" : "FAR HORIZON";
  const timeLine = input.isAllDay
    ? "All-day event"
    : `${formatShortTime(input.startDate)} – ${formatShortTime(input.endDate)}`;
  const primaryConflict = conflicts.overlappingTimed[0];
  const footerMeta = hasConflict
    ? `
    <text x="${rx + 14}" y="${calY + 128}" fill="${p.amber}" font-size="9.5" font-weight="650" letter-spacing="0.4">CONFLICT</text>
    <text x="${rx + 14}" y="${calY + 144}" fill="${p.amber}" font-size="10.5" font-weight="600">${escapeXml(
      conflicts.overlappingTimed.length === 1
        ? `Overlaps ${truncateVisual(primaryConflict.event.title, 15)}`
        : `${conflicts.overlappingTimed.length} overlapping events`,
    )}</text>`
    : `
    <text x="${rx + 14}" y="${calY + 128}" fill="${p.text3}" font-size="10.5">Time:</text>
    <text x="${rx + 14}" y="${calY + 144}" fill="${p.text2}" font-size="10.5" font-weight="550">${escapeXml(timeLine)}</text>`;

  const guard = `
    <rect x="${rx}" y="${calY + 2}" width="${rw}" height="156" rx="12" fill="${p.surface}" stroke="${p.border}"/>
    <text x="${rx + 14}" y="${calY + 24}" fill="${p.text3}" font-size="9.5" font-weight="650" letter-spacing="0.5">${yrHeader}</text>
    <text x="${rx + 14}" y="${calY + 52}" fill="${accent}" font-size="26" font-weight="750" letter-spacing="-0.8">${year}</text>
    <text x="${rx + 14}" y="${calY + 72}" fill="${p.text}" font-size="12" font-weight="600">${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[month]} ${targetDay}</text>
    <text x="${rx + 14}" y="${calY + 90}" fill="${p.text2}" font-size="11">${deltaDays >= 0 ? `${deltaDays} days from today` : `${Math.abs(deltaDays)} days ago`}</text>
    <line x1="${rx + 14}" y1="${calY + 108}" x2="${rx + rw - 14}" y2="${calY + 108}" stroke="${p.gridLine}"/>
    ${footerMeta}
  `;

  return svgWrap(W, H, p, top + strip + grid + guard);
}

function renderAmbiguousSvg(input: VizInput, p: Palette, now: Date): string {
  const W = 560;
  const H = 282;
  const chosenKey = formatLocalDateOnly(input.startDate);
  const todayKey = formatLocalDateOnly(now);
  const altKeys = new Set(input.alternateDates ?? []);

  const top = svgTopBar(
    W,
    p,
    input.title,
    formatSubtitle(input.startDate, input.endDate, input.isAllDay, input.calendarTitle),
    "⌥← / ⌥→ Alt Date",
    p.purple,
    p.purpleSoft,
    p.purpleBorder,
  );

  // Build 3-week strip starting from Sunday of the earliest relevant date (today / chosen / alternates)
  const allDates = [startOfLocalDay(now), startOfLocalDay(input.startDate)];
  for (const k of altKeys) {
    allDates.push(parseDateInput(k, true));
  }
  const earliest = new Date(Math.min(...allDates.map((d) => d.getTime())));
  const stripStart = addDays(earliest, -earliest.getDay());

  const pad = 4;
  const w = W - pad * 2;
  const cw = w / 7;
  const ch = 46;
  const y0 = 66;
  const targetDow = input.startDate.getDay();

  let grid = "";
  DOW_UPPER.forEach((d, i) => {
    grid += `<text x="${pad + i * cw + cw / 2}" y="${y0 + 12}" text-anchor="middle" fill="${i === targetDow ? p.purple : p.text3}" font-size="9.5" font-weight="650">${d}</text>`;
  });

  for (let i = 0; i < 21; i++) {
    const dt = addDays(stripStart, i);
    const key = formatLocalDateOnly(dt);
    const col = i % 7;
    const row = Math.floor(i / 7);
    const x = pad + col * cw + 3;
    const y = y0 + 22 + row * ch;

    const isChosen = key === chosenKey;
    const isAlt = altKeys.has(key);
    const isToday = key === todayKey;

    let fill = p.surface;
    let brd = p.border;
    let dash = "";
    if (isChosen) {
      fill = p.purple;
      brd = p.purple;
    } else if (isAlt) {
      fill = p.purpleSoft;
      brd = p.purpleBorder;
      dash = 'stroke-dasharray="3 2.5"';
    } else if (isToday) {
      fill = p.todayBg;
      brd = p.todayRing;
    }

    grid += `<rect x="${x}" y="${y}" width="${cw - 6}" height="${ch - 6}" rx="9" fill="${fill}" fill-opacity="${isAlt ? 0.45 : 1}" stroke="${brd}" ${dash}/>`;
    grid += `<text x="${x + (cw - 6) / 2}" y="${y + 18}" text-anchor="middle" fill="${isChosen ? "#ffffff" : isToday ? p.coral : p.text}" font-size="13" font-weight="${isChosen || isToday ? 700 : 550}">${dt.getDate()}</text>`;

    if (isChosen) {
      const sub = input.isAllDay ? "ALL DAY" : formatCompactTime(input.startDate);
      grid += `<text x="${x + (cw - 6) / 2}" y="${y + 30}" text-anchor="middle" fill="rgba(255,255,255,0.92)" font-size="8" font-weight="700">${sub}</text>`;
    } else if (isAlt) {
      const altHint = key < chosenKey ? "⌥← Alt" : "⌥→ Alt";
      grid += `<text x="${x + (cw - 6) / 2}" y="${y + 30}" text-anchor="middle" fill="${p.purple}" font-size="8" font-weight="650">${altHint}</text>`;
    } else if (isToday) {
      grid += `<text x="${x + (cw - 6) / 2}" y="${y + 30}" text-anchor="middle" fill="${p.coral}" font-size="8" font-weight="700">TODAY</text>`;
    }
  }

  const hint = `
    <rect x="4" y="${H - 30}" width="${W - 8}" height="24" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <text x="16" y="${H - 14}" fill="${p.text2}" font-size="10.5">Multiple plausible dates — press ⌥← or ⌥→ to snap to an alternate date before hitting ↵.</text>
  `;

  return svgWrap(W, H, p, top + grid + hint);
}

export function renderEventVisualization(input: VizInput): VizResult {
  const now = input.now ?? new Date();
  const p = getPalette(input.appearance);
  const conflicts = detectConflicts(input.startDate, input.endDate, input.isAllDay, input.existingEvents);
  const dayEventCount = countEventsOnDay(formatLocalDateOnly(input.startDate), input.existingEvents);

  const deltaDays = diffCalendarDays(now, input.startDate);
  const spanDays = Math.max(1, diffCalendarDays(input.startDate, input.endDate) + 1);
  const sameMonth =
    input.startDate.getFullYear() === input.endDate.getFullYear() &&
    input.startDate.getMonth() === input.endDate.getMonth();
  const crossesMidnightTimed =
    !input.isAllDay && formatLocalDateOnly(input.startDate) !== formatLocalDateOnly(input.endDate);
  const hasAlternates = Boolean(input.alternateDates && input.alternateDates.length > 0);

  const isNearTerm = deltaDays >= -2 && deltaDays <= 6;

  let kind: VizKind;
  let label: string;
  let svg: string;

  if (input.forceDayView && !input.isAllDay) {
    kind = conflicts.overlappingTimed.length > 0 ? "conflict" : "same-day";
    label = conflicts.overlappingTimed.length > 0 ? "Conflict Warning" : "Day Timeline";
    svg = renderDayTimelineSvg(input, p, now, conflicts, dayEventCount);
  } else if (!input.isAllDay && conflicts.overlappingTimed.length > 0 && isNearTerm) {
    kind = "conflict";
    label = "Conflict Warning";
    svg = input.weekDayZoom
      ? renderWeekDayZoomSvg(input, p, now, conflicts, dayEventCount, input.weekDayZoom)
      : renderDayTimelineSvg(input, p, now, conflicts, dayEventCount);
  } else if (input.sourceTimezone && !input.isAllDay) {
    kind = "timezone";
    label = "Timezone Conversion";
    svg = renderTimezoneSvg(input, p);
  } else if (crossesMidnightTimed && spanDays <= 2) {
    kind = "overnight";
    label = "Overnight Timeline";
    svg = renderOvernightSvg(input, p);
  } else if (spanDays > 1 && !sameMonth) {
    kind = "cross-month";
    label = "Cross-Month Range";
    svg = renderCrossMonthSvg(input, p, now);
  } else if (spanDays > 1 && sameMonth) {
    kind = "multi-day";
    label = "Multi-Day Span";
    svg = renderMultiDaySvg(input, p, conflicts);
  } else if (hasAlternates && deltaDays >= 0 && deltaDays <= 21) {
    kind = "ambiguous";
    label = "Date Disambiguation";
    svg = renderAmbiguousSvg(input, p, now);
  } else if (deltaDays === 0 && !input.isAllDay) {
    kind = "same-day";
    label = "Today Timeline";
    svg = input.weekDayZoom
      ? renderWeekDayZoomSvg(input, p, now, conflicts, dayEventCount, input.weekDayZoom)
      : renderDayTimelineSvg(input, p, now, conflicts, dayEventCount);
  } else if (isNearTerm && !input.isAllDay) {
    kind = "week-timed";
    label = "7-Day Week View";
    svg = input.weekDayZoom
      ? renderWeekDayZoomSvg(input, p, now, conflicts, dayEventCount, input.weekDayZoom)
      : renderWeekTimedSvg(input, p, now);
  } else if (isNearTerm && input.isAllDay) {
    kind = "week-allday";
    label = "7-Day Strip";
    svg = renderWeekAllDaySvg(input, p, now);
  } else if (deltaDays > 90 || input.startDate.getFullYear() > now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0)) {
    kind = "far";
    label = "12-Month Horizon";
    svg = renderFarOutSvg(input, p, now, conflicts);
  } else {
    kind = "month";
    label = "Target Month";
    svg = renderMonthSvg(input, p, now, dayEventCount, conflicts);
  }

  const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  return { kind, label, svg, dataUri, conflicts, dayEventCount };
}

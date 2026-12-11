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
  /** Optional horizontal page slide offset for stepping between days in forceDayView */
  pageSlideOffsetX?: number;
  /** Optional opacity for horizontal page slide */
  pageSlideOpacity?: number;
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

export interface WeekSlideTransition {
  fromDayKey: string;
  toDayKey: string;
  slideT: number;
  visualStartDate: Date;
  visualEndDate: Date;
}

export interface MonthSlideTransition {
  fromDayKey: string;
  toDayKey: string;
  slideT: number;
  crossMonthDir: -1 | 0 | 1;
}

export interface WeekMonthMorphTransition {
  direction: "week-to-month" | "month-to-week";
  weekMode: "timed" | "allday";
  /** 0 = 7-day Week view, 1 = Target Month view */
  morphT: number;
  /** 0..1 staged lead/follow glide */
  slideT: number;
  weekDayKey: string;
  monthDayKey: string;
  visualStartDate: Date;
  visualEndDate: Date;
  monthSideConflict: boolean;
  overlapLabel?: string;
}

export interface MonthDayZoomTransition {
  direction: "month-to-day" | "day-to-month";
  monthVariant: "month" | "far";
  /** 0 = Month/Far calendar, 1 = Single-Day timeline */
  zoomT: number;
  monthDayKey: string;
  dayKey: string;
  visualStartDate: Date;
  visualEndDate: Date;
  daySideConflict: boolean;
  splitEventKeys: string[];
  overlapLabel?: string;
}

export interface MonthFarMorphTransition {
  direction: "month-to-far" | "far-to-month";
  /** 0 = Target Month, 1 = 12-Month Horizon */
  farT: number;
  fromDayKey: string;
  toDayKey: string;
  slideT: number;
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
  weekSlide?: WeekSlideTransition | null;
  monthSlide?: MonthSlideTransition | null;
  weekMonthMorph?: WeekMonthMorphTransition | null;
  monthDayZoom?: MonthDayZoomTransition | null;
  monthFarMorph?: MonthFarMorphTransition | null;
  forceDayView?: boolean;
  /** Ratchet: once the user has zoomed out to Month/Far view, stay in Month/Far instead of dropping back to Week/Day. */
  preferMonthView?: boolean;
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
  preferMonthView = false,
): { windowStart: string; windowEnd: string } {
  const deltaDays = diffCalendarDays(now, startDate);
  const spanDays = Math.max(1, diffCalendarDays(startDate, endDate) + 1);

  if (!preferMonthView && deltaDays >= -2 && deltaDays <= 6 && spanDays <= 2) {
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

function interpolateTimeOnDay(
  dayKey: string,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
  t: number,
): { visualStartDate: Date; visualEndDate: Date } {
  const fromStartHr = fromStart.getHours() + fromStart.getMinutes() / 60;
  const fromEndHr = fromEnd.getHours() + fromEnd.getMinutes() / 60;
  const toStartHr = toStart.getHours() + toStart.getMinutes() / 60;
  const toEndHr = toEnd.getHours() + toEnd.getMinutes() / 60;
  const interpStartHr = fromStartHr + (toStartHr - fromStartHr) * t;
  const interpEndHr = fromEndHr + (toEndHr - fromEndHr) * t;

  const baseDay = parseDateInput(dayKey, true);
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
  return { visualStartDate, visualEndDate };
}

/**
 * Smooth intra-day glide for time shifts (±30m), duration changes, or day-page steps in Day View.
 */
export function computeDaySlideFrame(
  progress: number,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
  hasConflict: boolean,
  splitEventKeys: string[],
  overlapLabel?: string,
  pageDir: -1 | 0 | 1 = 0,
): DayLayoutTransition {
  const slideT = easeOutCubic(clamp01(progress));
  const visualStartDate =
    pageDir !== 0
      ? toStart
      : new Date(Math.round(fromStart.getTime() + (toStart.getTime() - fromStart.getTime()) * slideT));
  const visualEndDate =
    pageDir !== 0 ? toEnd : new Date(Math.round(fromEnd.getTime() + (toEnd.getTime() - fromEnd.getTime()) * slideT));

  return {
    splitT: hasConflict ? 1 : 0,
    colorT: hasConflict ? 1 : 0,
    hatchOpacity: hasConflict ? 1 : 0,
    visualStartDate,
    visualEndDate,
    splitEventKeys,
    overlapLabel,
    pageSlideOffsetX: pageDir !== 0 ? pageDir * 34 * (1 - slideT) : 0,
    pageSlideOpacity: pageDir !== 0 ? 0.35 + 0.65 * slideT : 1,
  };
}

/**
 * Smooth intra-week glide for moving across days or times inside 7-day Week View / All-Day Strip.
 */
export function computeWeekSlideFrame(
  progress: number,
  fromDayKey: string,
  toDayKey: string,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
): WeekSlideTransition {
  const slideT = easeOutCubic(clamp01(progress));
  const { visualStartDate, visualEndDate } = interpolateTimeOnDay(toDayKey, fromStart, fromEnd, toStart, toEnd, slideT);
  return {
    fromDayKey,
    toDayKey,
    slideT,
    visualStartDate,
    visualEndDate,
  };
}

/**
 * Smooth intra-month pill glide (same month) or directional calendar page slide (cross-month).
 */
export function computeMonthSlideFrame(progress: number, fromDayKey: string, toDayKey: string): MonthSlideTransition {
  const slideT = easeOutCubic(clamp01(progress));
  const fromMonth = fromDayKey.slice(0, 7);
  const toMonth = toDayKey.slice(0, 7);
  const crossMonthDir: -1 | 0 | 1 = fromMonth === toMonth ? 0 : toMonth > fromMonth ? 1 : -1;
  return {
    fromDayKey,
    toDayKey,
    slideT,
    crossMonthDir,
  };
}

/**
 * Staged 7-day Week <-> Target Month spatial camera morph:
 * - week-to-month: nudges slightly along the week column, then pulls back into the Month grid
 *   while morphing the event card directly into the target date pill and sliding the summary panel in.
 * - month-to-week: glides the target date pill inside the Month grid toward the destination day,
 *   slides the summary panel out, and zooms into the 7-day rolling Week view while blooming the
 *   pill straight into the Week event block.
 */
export function computeWeekMonthMorphFrame(
  direction: "week-to-month" | "month-to-week",
  weekMode: "timed" | "allday",
  progress: number,
  weekDayKey: string,
  monthDayKey: string,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
  monthSideConflict: boolean,
  overlapLabel?: string,
): WeekMonthMorphTransition {
  const p = clamp01(progress);
  let morphT: number;
  let slideT: number;

  if (direction === "week-to-month") {
    slideT = easeOutCubic(clamp01(p / 0.34));
    morphT = easeInOutCubic(clamp01((p - 0.1) / 0.9));
  } else {
    slideT = easeOutCubic(clamp01(p / 0.34));
    morphT = 1 - easeInOutCubic(clamp01((p - 0.14) / 0.86));
  }

  const timeT = easeOutCubic(p);
  const { visualStartDate, visualEndDate } = interpolateTimeOnDay(
    direction === "week-to-month" ? monthDayKey : weekDayKey,
    fromStart,
    fromEnd,
    toStart,
    toEnd,
    timeT,
  );

  return {
    direction,
    weekMode,
    morphT,
    slideT,
    weekDayKey,
    monthDayKey,
    visualStartDate,
    visualEndDate,
    monthSideConflict,
    overlapLabel,
  };
}

/**
 * Spatial Month/Far <-> Single-Day Timeline zoom:
 * Powers pressing Enter to inspect a day from Month/Far, pressing Esc back out,
 * and direct jumps between Month and Today / near-term Conflict.
 */
export function computeMonthDayZoomFrame(
  direction: "month-to-day" | "day-to-month",
  monthVariant: "month" | "far",
  progress: number,
  monthDayKey: string,
  dayKey: string,
  fromStart: Date,
  fromEnd: Date,
  toStart: Date,
  toEnd: Date,
  daySideConflict: boolean,
  splitEventKeys: string[],
  overlapLabel?: string,
): MonthDayZoomTransition {
  const p = clamp01(progress);
  const zoomT = direction === "month-to-day" ? easeInOutCubic(p) : 1 - easeInOutCubic(p);
  const timeT = easeOutCubic(p);
  const { visualStartDate, visualEndDate } = interpolateTimeOnDay(dayKey, fromStart, fromEnd, toStart, toEnd, timeT);

  return {
    direction,
    monthVariant,
    zoomT,
    monthDayKey,
    dayKey,
    visualStartDate,
    visualEndDate,
    daySideConflict,
    splitEventKeys,
    overlapLabel,
  };
}

/**
 * Smooth Target Month <-> 12-Month Horizon morph (shared 560x326 canvas).
 */
export function computeMonthFarMorphFrame(
  direction: "month-to-far" | "far-to-month",
  progress: number,
  fromDayKey: string,
  toDayKey: string,
): MonthFarMorphTransition {
  const p = clamp01(progress);
  const farT = direction === "month-to-far" ? easeInOutCubic(p) : 1 - easeInOutCubic(p);
  const slideT = easeOutCubic(p);
  return {
    direction,
    farT,
    fromDayKey,
    toDayKey,
    slideT,
  };
}

function projectTimedEventOntoDay(
  s: Date,
  e: Date,
  dayDate: Date,
): { sHr: number; eHr: number; spansBefore: boolean; spansAfter: boolean } | null {
  const dayStart = startOfLocalDay(dayDate);
  const dayEnd = addDays(dayStart, 1);
  const dayStartMs = dayStart.getTime();
  const dayEndMs = dayEnd.getTime();
  if (e.getTime() <= dayStartMs || s.getTime() >= dayEndMs) return null;
  const spansBefore = s.getTime() < dayStartMs;
  const spansAfter = e.getTime() > dayEndMs;
  const sHr = spansBefore ? 0 : s.getHours() + s.getMinutes() / 60;
  const eHr = spansAfter ? 24 : e.getHours() + e.getMinutes() / 60;
  if (eHr <= sHr) return null;
  return { sHr, eHr, spansBefore, spansAfter };
}

function formatProjectedTimeRange(s: Date, e: Date, spansBefore: boolean, spansAfter: boolean): string {
  if (!spansBefore && !spansAfter) {
    return `${formatCompactTime(s)}–${formatCompactTime(e)}`;
  }
  if (spansBefore && spansAfter) {
    return s.getMonth() === e.getMonth()
      ? `${MONTH_SHORT[s.getMonth()]} ${s.getDate()}–${e.getDate()}`
      : `${MONTH_SHORT[s.getMonth()]} ${s.getDate()}–${MONTH_SHORT[e.getMonth()]} ${e.getDate()}`;
  }
  if (spansBefore) {
    return `Cont.–${formatCompactTime(e)}`;
  }
  return `${formatCompactTime(s)}–cont.`;
}

interface DayExistingLayoutItem {
  key: string;
  ev: ExistingCalendarEvent;
  s: Date;
  e: Date;
  timeLabel: string;
  x: number;
  w: number;
  y1: number;
  h: number;
  y2: number;
  isSplit: boolean;
}

function layoutDayExistingEvents(params: {
  existingEvents: ExistingCalendarEvent[];
  dayDate: Date;
  winStart: number;
  winEnd: number;
  startY: number;
  usableH: number;
  yAtHr: (hr: number) => number;
  laneX: number;
  laneW: number;
  halfW: number;
  gap: number;
  splitT: number;
  splitKeys: Set<string>;
  visualStart: Date;
  yNew1: number;
}): DayExistingLayoutItem[] {
  const {
    existingEvents,
    dayDate,
    winStart,
    winEnd,
    startY,
    usableH,
    yAtHr,
    laneX,
    laneW,
    halfW,
    gap,
    splitT,
    splitKeys,
    visualStart,
    yNew1,
  } = params;

  const items: DayExistingLayoutItem[] = [];
  for (const ev of existingEvents) {
    if (ev.isAllDay) continue;
    const s = parseDateInput(ev.startDate, false);
    const e = parseDateInput(ev.endDate, false);
    const proj = projectTimedEventOntoDay(s, e, dayDate);
    if (!proj) continue;
    if (proj.eHr <= winStart || proj.sHr >= winEnd) continue;

    const y1 = Math.max(startY, yAtHr(proj.sHr));
    const rawH = Math.min(startY + usableH, yAtHr(proj.eHr)) - y1;
    const h = Math.max(19, Math.min(startY + usableH - y1, rawH));
    const key = getExistingEventKey(ev);
    const isSplit = splitKeys.has(key);
    items.push({
      key,
      ev,
      s,
      e,
      timeLabel: formatProjectedTimeRange(s, e, proj.spansBefore, proj.spansAfter),
      x: laneX,
      w: laneW,
      y1,
      h,
      y2: y1 + h,
      isSplit,
    });
  }

  items.sort((a, b) => a.y1 - b.y1 || b.h - a.h);

  // Prevent minimum-height clamping on short events (e.g. 30m) from colliding with strictly later cards.
  const visualStartMs = visualStart.getTime();
  for (const item of items) {
    let maxBottom = item.y2;
    if (!item.isSplit && item.e.getTime() <= visualStartMs && yNew1 > item.y1 + 14) {
      maxBottom = Math.min(maxBottom, yNew1 - 2);
    }
    for (const other of items) {
      if (other === item) continue;
      if (item.e.getTime() <= other.s.getTime() && other.y1 > item.y1 + 14) {
        maxBottom = Math.min(maxBottom, other.y1 - 2);
      }
    }
    item.h = Math.max(14, maxBottom - item.y1);
    item.y2 = item.y1 + item.h;
  }

  const verticallyOverlaps = (a: DayExistingLayoutItem, b: DayExistingLayoutItem) => a.y1 < b.y2 - 1 && a.y2 > b.y1 + 1;

  // Assign sub-columns within the left split zone for conflicting existing events.
  const splitItems = items.filter((it) => it.isSplit);
  const leftZoneW = laneW + (halfW - laneW) * splitT;
  const splitCols = new Map<DayExistingLayoutItem, number>();
  for (const item of splitItems) {
    const used = new Set<number>();
    for (const other of splitItems) {
      if (other === item) continue;
      if (verticallyOverlaps(item, other) && splitCols.has(other)) {
        used.add(splitCols.get(other)!);
      }
    }
    let col = 0;
    while (used.has(col)) col++;
    splitCols.set(item, col);
  }
  for (const item of splitItems) {
    let maxCol = splitCols.get(item) ?? 0;
    for (const other of splitItems) {
      if (verticallyOverlaps(item, other)) {
        maxCol = Math.max(maxCol, splitCols.get(other) ?? 0);
      }
    }
    const count = maxCol + 1;
    const subGap = count > 1 ? 4 : 0;
    const subW = Math.max(24, (leftZoneW - subGap * (count - 1)) / count);
    const col = splitCols.get(item) ?? 0;
    item.x = laneX + col * (subW + subGap);
    item.w = subW;
  }

  // Place non-conflicting existing events: if one vertically overlaps a split event (e.g. a multi-day
  // spanning event occupying the left column), route it into the right column alongside the new event;
  // otherwise pack overlapping non-split events cleanly across the full lane width.
  const nonSplitItems = items.filter((it) => !it.isSplit);
  const rightSideItems: DayExistingLayoutItem[] = [];
  const fullLaneItems: DayExistingLayoutItem[] = [];
  for (const item of nonSplitItems) {
    if (splitT > 0.01 && splitItems.some((sp) => verticallyOverlaps(item, sp))) {
      rightSideItems.push(item);
    } else {
      fullLaneItems.push(item);
    }
  }

  for (const item of rightSideItems) {
    const targetX = laneX + halfW + gap;
    item.x = laneX + (targetX - laneX) * splitT;
    item.w = laneW + (halfW - laneW) * splitT;
  }

  const fullCols = new Map<DayExistingLayoutItem, number>();
  for (const item of fullLaneItems) {
    const used = new Set<number>();
    for (const other of fullLaneItems) {
      if (other === item) continue;
      if (verticallyOverlaps(item, other) && fullCols.has(other)) {
        used.add(fullCols.get(other)!);
      }
    }
    let col = 0;
    while (used.has(col)) col++;
    fullCols.set(item, col);
  }
  for (const item of fullLaneItems) {
    let maxCol = fullCols.get(item) ?? 0;
    for (const other of fullLaneItems) {
      if (verticallyOverlaps(item, other)) {
        maxCol = Math.max(maxCol, fullCols.get(other) ?? 0);
      }
    }
    const count = maxCol + 1;
    const subGap = count > 1 ? 6 : 0;
    const subW = Math.max(40, (laneW - subGap * (count - 1)) / count);
    const col = fullCols.get(item) ?? 0;
    item.x = laneX + col * (subW + subGap);
    item.w = subW;
  }

  return items;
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

  const dayExisting = layoutDayExistingEvents({
    existingEvents: input.existingEvents,
    dayDate: input.startDate,
    winStart,
    winEnd,
    startY,
    usableH,
    yAtHr,
    laneX,
    laneW,
    halfW,
    gap,
    splitT,
    splitKeys,
    visualStart,
    yNew1,
  });

  let clipDefs = "";
  const newCardOverlaps: Array<{ top: number; bot: number }> = [];
  let existingSvg = "";
  let hatchIdx = 0;

  dayExisting.forEach((item) => {
    const exTime = item.timeLabel;
    const isTiny = item.h < 22;
    const charW = isTiny ? 6.4 : 7.2;
    const unitsForWidth = Math.max(10, Math.floor((item.w - 32) / charW));
    const exCompactBudget = Math.max(6, Math.floor(unitsForWidth - exTime.length * 0.9));
    const exTwoLineBudget = Math.max(10, Math.floor((item.w - 34) / 7.6));
    const cardRx = isTiny ? 5.5 : 8;

    const ovTop = Math.max(item.y1, yNew1);
    const ovBot = Math.min(item.y2, yNew2);
    const drawHatch = item.isSplit && hatchOpacity > 0.01 && ovBot > ovTop + 1;
    let hatchRect = "";
    if (drawHatch) {
      const clipId = hatchIdx === 0 ? "cf-clip-ex" : `cf-clip-ex-${hatchIdx}`;
      hatchIdx++;
      clipDefs += `<clipPath id="${clipId}"><rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="${cardRx}"/></clipPath>`;
      hatchRect = `<rect x="${item.x.toFixed(1)}" y="${ovTop.toFixed(1)}" width="${item.w.toFixed(1)}" height="${(ovBot - ovTop).toFixed(1)}" fill="url(#cf-hatch)" fill-opacity="${hatchOpacity.toFixed(2)}" clip-path="url(#${clipId})"/>`;
      newCardOverlaps.push({ top: ovTop, bot: ovBot });
    }

    const subtitleText = item.isSplit && colorT >= 0.4 ? `Existing · ${exTime}` : exTime;
    existingSvg += `
      <rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="${cardRx}" fill="${p.ghostBg}"/>
      ${hatchRect}
      <rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="${cardRx}" fill="none" stroke="${p.ghostBorder}" stroke-width="1.2"/>
      ${
        item.h >= 40
          ? `
        <circle cx="${(item.x + 14).toFixed(1)}" cy="${(item.y1 + 14).toFixed(1)}" r="3.5" fill="${p.text3}"/>
        <text x="${(item.x + 24).toFixed(1)}" y="${(item.y1 + 18).toFixed(1)}" fill="${p.text2}" font-size="11.5" font-weight="600">${escapeXml(truncateVisual(item.ev.title, exTwoLineBudget))}</text>
        <text x="${(item.x + 14).toFixed(1)}" y="${(item.y1 + 32).toFixed(1)}" fill="${p.text3}" font-size="10">${escapeXml(subtitleText)}</text>
      `
          : isTiny
            ? `
        <circle cx="${(item.x + 11).toFixed(1)}" cy="${(item.y1 + item.h / 2).toFixed(1)}" r="2.7" fill="${p.text3}"/>
        <text x="${(item.x + 19).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3.2).toFixed(1)}" fill="${p.text2}" font-size="9.8" font-weight="600">${escapeXml(truncateVisual(item.ev.title, exCompactBudget))}</text>
        <text x="${(item.x + item.w - 8).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="8.8">${escapeXml(exTime)}</text>
      `
            : `
        <circle cx="${(item.x + 13).toFixed(1)}" cy="${(item.y1 + item.h / 2).toFixed(1)}" r="3.5" fill="${p.text3}"/>
        <text x="${(item.x + 23).toFixed(1)}" y="${(item.y1 + item.h / 2 + 4).toFixed(1)}" fill="${p.text2}" font-size="11.2" font-weight="600">${escapeXml(truncateVisual(item.ev.title, exCompactBudget))}</text>
        <text x="${(item.x + item.w - 10).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="9.8">${escapeXml(exTime)}</text>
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

  const pageOffsetX = tr?.pageSlideOffsetX ?? 0;
  const pageOpacity = tr?.pageSlideOpacity ?? 1;
  const body =
    Math.abs(pageOffsetX) > 0.1 || pageOpacity < 0.999
      ? `<g transform="translate(${pageOffsetX.toFixed(1)}, 0)" opacity="${pageOpacity.toFixed(3)}">${existingSvg}${newEv}${nowLine}</g>`
      : `${existingSvg}${newEv}${nowLine}`;

  return svgWrap(W, H, p, defs + top + lines + body + footer);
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
  const ws = input.weekSlide ?? null;
  const visualStart = ws ? ws.visualStartDate : input.startDate;
  const visualEnd = ws ? ws.visualEndDate : input.endDate;
  const evStartHr = visualStart.getHours() + visualStart.getMinutes() / 60;
  const evEndHr = visualEnd.getHours() + visualEnd.getMinutes() / 60;
  const axis = computeStableTimeAxis(input.startDate, input.endDate, input.timeAxis, 8);
  const winStart = axis.startHour;
  const winSpan = Math.max(4, axis.endHour - axis.startHour);
  const rowH = 208 / winSpan;
  const yAt = (hr: number) => gridTop + (hr - winStart) * rowH;

  const targetCol = Math.max(
    0,
    days.findIndex((d) => d.target),
  );
  const fromCol = ws ? diffCalendarDays(windowOrigin, parseDateInput(ws.fromDayKey, true)) : targetCol;
  const activeColFloat = ws ? fromCol + (targetCol - fromCol) * clamp01(ws.slideT) : targetCol;

  let cols = "";
  const activeColX = leftPad + activeColFloat * colW;
  cols += `<rect x="${(activeColX + 2).toFixed(1)}" y="${hdrY - 4}" width="${(colW - 4).toFixed(1)}" height="${H - hdrY - 10}" rx="8" fill="${p.blueSoft}" fill-opacity="0.36"/>`;

  days.forEach((day, idx) => {
    const x = leftPad + idx * colW;
    const isHighlightCol = Math.abs(idx - activeColFloat) < 0.45;
    if (!isHighlightCol && day.wknd) {
      cols += `<rect x="${x + 2}" y="${gridTop}" width="${colW - 4}" height="${H - gridTop - 14}" rx="6" fill="${p.weekendBg}"/>`;
    }
    cols += `<text x="${x + colW / 2}" y="${hdrY + 8}" text-anchor="middle" fill="${isHighlightCol ? p.blue : p.text3}" font-size="9.5" font-weight="650">${day.dow}</text>`;
    if (isHighlightCol) {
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
    days.forEach((day, colIdx) => {
      const proj = projectTimedEventOntoDay(s, e, day.date);
      if (!proj) return;
      if (proj.eHr <= winStart || proj.sHr >= winStart + winSpan) return;
      const y1 = Math.max(gridTop, yAt(proj.sHr)) + 1;
      const y2 = Math.min(gridTop + winSpan * rowH, yAt(proj.eHr)) - 1;
      const h = Math.max(16, y2 - y1);
      const x = leftPad + colIdx * colW + 4;
      ghosts += `<rect x="${x}" y="${y1}" width="${colW - 8}" height="${h}" rx="5" fill="${p.ghostBg}" stroke="${p.ghostBorder}"/>`;
      if (h >= 18) {
        ghosts += `<text x="${x + 5}" y="${y1 + 12}" fill="${p.ghostText}" font-size="8.8">${escapeXml(truncate(ev.title, 8))}</text>`;
      }
    });
  }

  const fx = activeColX + 3;
  const fy = Math.max(gridTop, yAt(evStartHr));
  const fh = Math.max(28, Math.min(gridTop + winSpan * rowH - fy, (evEndHr - evStartHr) * rowH));
  const targetEv = `
    <rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${(colW - 6).toFixed(1)}" height="${fh.toFixed(1)}" rx="6" fill="${p.blue}" fill-opacity="0.94"/>
    <text x="${(fx + 6).toFixed(1)}" y="${(fy + 13).toFixed(1)}" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(truncate(input.title, 8))}</text>
    <text x="${(fx + 6).toFixed(1)}" y="${(fy + 24).toFixed(1)}" fill="rgba(255,255,255,0.9)" font-size="8.2">${formatCompactTime(input.startDate)}</text>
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
    focusColRaw >= 0 ? focusColRaw : diffCalendarDays(windowOrigin, parseDateInput(zoom.focusDayKey, true));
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
    for (let dayIdx = 0; dayIdx < days.length; dayIdx++) {
      const proj = projectTimedEventOntoDay(s, e, days[dayIdx].date);
      if (!proj) continue;
      if (proj.eHr <= winStart || proj.sHr >= winEnd) continue;

      const isFocusDay = dayIdx === focusCol;
      const opacity = isFocusDay ? 1 : siblingOpacity;
      if (opacity <= 0.01) continue;

      const y1 = Math.max(gridTop, yAtHr(proj.sHr));
      const rawH = Math.min(gridTop + usableH, yAtHr(proj.eHr)) - y1;
      const h = Math.max(isFocusDay ? 19 : 16, Math.min(gridTop + usableH - y1, rawH));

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
        const exTime = formatProjectedTimeRange(s, e, proj.spansBefore, proj.spansAfter);
        const budget = Math.max(8, Math.floor((gw - 34) / 7.2 - exTime.length * 0.9));
        ghosts += `<g opacity="${exDayLblOp.toFixed(3)}">`;
        ghosts += `<circle cx="${(gx + 13).toFixed(1)}" cy="${(y1 + h / 2).toFixed(1)}" r="3.5" fill="${p.text3}"/>`;
        ghosts += `<text x="${(gx + 23).toFixed(1)}" y="${(y1 + h / 2 + 4).toFixed(1)}" fill="${p.text2}" font-size="11.2" font-weight="600">${escapeXml(truncateVisual(ev.title, budget))}</text>`;
        ghosts += `<text x="${(gx + gw - 10).toFixed(1)}" y="${(y1 + h / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="9.8">${escapeXml(exTime)}</text>`;
        ghosts += `</g>`;
      }
      if (exWeekLblOp > 0.01 && h >= 18) {
        ghosts += `<text x="${(gx + 5).toFixed(1)}" y="${(y1 + 12).toFixed(1)}" fill="${p.ghostText}" fill-opacity="${exWeekLblOp.toFixed(3)}" font-size="8.8">${escapeXml(truncate(ev.title, 8))}</text>`;
      }
      ghosts += `</g>`;
    }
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
  const H = 326;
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
  const cardY = 74;
  const cardH = 198;

  const targetCol = Math.max(0, diffCalendarDays(origin, parseDateInput(targetKey, true)));
  const ws = input.weekSlide ?? null;
  const fromCol = ws ? diffCalendarDays(origin, parseDateInput(ws.fromDayKey, true)) : targetCol;
  const activeColFloat = ws ? fromCol + (targetCol - fromCol) * clamp01(ws.slideT) : targetCol;
  const isSliding = Boolean(ws && ws.slideT < 0.999);

  let cards = "";
  let targetDayEvents = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(origin, i);
    const key = formatLocalDateOnly(d);
    const isToday = key === todayKey;
    const isTarget = key === targetKey;
    const isActiveCol = !isSliding ? isTarget : Math.abs(i - activeColFloat) < 0.45;
    const busy = Math.min(4, countEventsOnDay(key, input.existingEvents));
    if (isTarget) targetDayEvents = busy;

    const x = pad + i * (cardW + gap);
    const bg = !isSliding && isTarget ? p.coralSoft : isToday ? p.surface2 : p.surface;
    const brd = !isSliding && isTarget ? p.coralBorder : isToday ? p.todayRing : p.border;
    const bw = !isSliding && isTarget ? 1.6 : 1;

    cards += `
      <rect x="${x.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="${cardH}" rx="12" fill="${bg}" stroke="${brd}" stroke-width="${bw}"/>
      <text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 30}" text-anchor="middle" fill="${isActiveCol ? p.coral : p.text3}" font-size="10" font-weight="650">${DOW_UPPER[d.getDay()]}</text>
      <text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 72}" text-anchor="middle" fill="${isActiveCol ? p.text : p.text2}" font-size="24" font-weight="700">${d.getDate()}</text>
    `;

    if (!isSliding && isTarget) {
      cards += `
        <rect x="${(x + 7).toFixed(1)}" y="${cardY + 94}" width="${(cardW - 14).toFixed(1)}" height="20" rx="10" fill="${p.coral}"/>
        <text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 107}" text-anchor="middle" fill="#ffffff" font-size="8.8" font-weight="700">ALL DAY</text>
      `;
    } else if (isToday) {
      cards += `<text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 104}" text-anchor="middle" fill="${p.coral}" font-size="9" font-weight="650">TODAY</text>`;
    }

    if (busy > 0) {
      const span = (busy - 1) * 7;
      for (let b = 0; b < busy; b++) {
        const dx = x + cardW / 2 - span / 2 + b * 7;
        cards += `<circle cx="${dx.toFixed(1)}" cy="${cardY + 148}" r="2.4" fill="${isActiveCol ? p.coral : p.text3}" fill-opacity="0.78"/>`;
      }
    } else if (!isSliding && isTarget && (input.scheduleStatus ?? "ready") === "ready") {
      cards += `<text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 150}" text-anchor="middle" fill="${p.coral}" font-size="8.8" font-weight="550">Open day</text>`;
    }
  }

  let slideOverlay = "";
  if (isSliding) {
    const sx = pad + activeColFloat * (cardW + gap);
    slideOverlay = `
      <rect x="${sx.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="${cardH}" rx="12" fill="${p.coralSoft}" stroke="${p.coralBorder}" stroke-width="1.6"/>
      <rect x="${(sx + 7).toFixed(1)}" y="${cardY + 94}" width="${(cardW - 14).toFixed(1)}" height="20" rx="10" fill="${p.coral}"/>
      <text x="${(sx + cardW / 2).toFixed(1)}" y="${cardY + 107}" text-anchor="middle" fill="#ffffff" font-size="8.8" font-weight="700">ALL DAY</text>
    `;
  }

  const endWindow = addDays(origin, 6);
  const footMsg =
    targetDayEvents > 0
      ? `${targetDayEvents} other ${targetDayEvents === 1 ? "event" : "events"} on ${DOW_SHORT[input.startDate.getDay()]} · ⌥←/→ ±1d · ⌥↑/↓ ±1wk`
      : `All-day banner · Window ${MONTH_SHORT[origin.getMonth()]} ${origin.getDate()} – ${MONTH_SHORT[endWindow.getMonth()]} ${endWindow.getDate()}`;
  const footerBar = `
    <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 19}" r="3.5" fill="${p.coral}"/>
    <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footMsg)}</text>
  `;

  return svgWrap(W, H, p, top + cards + slideOverlay + footerBar);
}

function getMonthGridGeometry(year: number, month: number, variant: "month" | "far") {
  const cells = getMonthCells(year, month);
  const rows = cells.length / 7;
  const calX = 4;
  const calY = variant === "far" ? 108 : 64;
  const calW = variant === "far" ? 328 : 342;
  const headerOffset = variant === "far" ? 36 : 42;
  const cellW = calW / 7;
  const cellH = variant === "far" ? (rows > 5 ? 23 : 27) : rows > 5 ? 29 : 34;
  const cellCenter = (idx: number) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    return {
      col,
      row,
      cx: calX + col * cellW + cellW / 2,
      cy: calY + headerOffset + row * cellH + cellH / 2,
    };
  };
  return { cells, rows, calX, calY, calW, headerOffset, cellW, cellH, cellCenter };
}

function formatMonthDistanceText(deltaDays: number): string {
  if (deltaDays === 0) return "Today";
  if (deltaDays === 1) return "Tomorrow";
  if (deltaDays === -1) return "Yesterday";
  if (deltaDays > 1 && deltaDays < 7) return `In ${deltaDays} days`;
  if (deltaDays >= 7) {
    const weeksAway = Math.max(1, Math.round(deltaDays / 7));
    return `${weeksAway} ${weeksAway === 1 ? "week" : "weeks"} from today`;
  }
  return `${Math.abs(deltaDays)} days ago`;
}

function renderMonthSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  dayEventCount: number,
  conflicts: ConflictAnalysis,
): string {
  const W = 560;
  const H = 326;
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
  const targetKey = formatLocalDateOnly(input.startDate);
  const todayKey = formatLocalDateOnly(now);

  const geom = getMonthGridGeometry(year, month, "month");
  const { cells, calX, calY, cellW, cellCenter } = geom;

  const ms = input.monthSlide ?? null;
  const sameMonthSlide = Boolean(ms && ms.crossMonthDir === 0 && ms.slideT < 0.999);
  const toIdx = cells.findIndex((c) => c.dateKey === targetKey);
  const fromIdx = sameMonthSlide ? cells.findIndex((c) => c.dateKey === ms!.fromDayKey) : -1;
  const hasPillSlide = sameMonthSlide && toIdx >= 0 && fromIdx >= 0 && toIdx !== fromIdx;

  let grid = `<text x="${calX}" y="${calY + 14}" fill="${p.text}" font-size="13" font-weight="650">${MONTH_NAMES[month]} ${year}</text>`;
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
    grid += `<text x="${calX + i * cellW + cellW / 2}" y="${calY + 34}" text-anchor="middle" fill="${p.text3}" font-size="10" font-weight="600">${d}</text>`;
  });

  cells.forEach((c, idx) => {
    const { cx, cy } = cellCenter(idx);
    const isTarget = c.inMonth && c.day === targetDay;
    const isToday = c.dateKey === todayKey;

    if (isTarget && !hasPillSlide) {
      grid += `<rect x="${(cx - 15).toFixed(1)}" y="${(cy - 11).toFixed(1)}" width="30" height="22" rx="7" fill="${accent}"/>`;
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${c.day}</text>`;
    } else {
      if (isToday) {
        grid += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
      }
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="${isToday ? p.coral : c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.3}" font-size="11.5" font-weight="${isToday ? 700 : 500}">${c.day}</text>`;
      if (c.inMonth && countEventsOnDay(c.dateKey, input.existingEvents) > 0) {
        grid += `<circle cx="${cx.toFixed(1)}" cy="${(cy + 10).toFixed(1)}" r="1.7" fill="${p.text3}" fill-opacity="0.7"/>`;
      }
    }
  });

  if (hasPillSlide) {
    const fromC = cellCenter(fromIdx);
    const toC = cellCenter(toIdx);
    const t = clamp01(ms!.slideT);
    const px = fromC.cx + (toC.cx - fromC.cx) * t;
    const py = fromC.cy + (toC.cy - fromC.cy) * t;
    grid += `<rect x="${(px - 15).toFixed(1)}" y="${(py - 11).toFixed(1)}" width="30" height="22" rx="7" fill="${accent}"/>`;
    grid += `<text x="${px.toFixed(1)}" y="${(py + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${t < 0.45 ? cells[fromIdx].day : targetDay}</text>`;
  }

  if (ms && ms.crossMonthDir !== 0 && ms.slideT < 0.999) {
    const dx = ms.crossMonthDir * 28 * (1 - clamp01(ms.slideT));
    const op = 0.35 + 0.65 * clamp01(ms.slideT);
    grid = `<g transform="translate(${dx.toFixed(1)}, 0)" opacity="${op.toFixed(3)}">${grid}</g>`;
  }

  const rx = 362;
  const rw = W - rx - 4;
  const deltaDays = diffCalendarDays(now, input.startDate);
  const distText = formatMonthDistanceText(deltaDays);
  const timeText = input.isAllDay
    ? "All-day event"
    : `${formatShortTime(input.startDate)} – ${formatShortTime(input.endDate)}`;
  const primaryConflict = conflicts.overlappingTimed[0];
  const loadLine = hasConflict
    ? `
    <circle cx="${rx + 18}" cy="${calY + 188}" r="3.2" fill="${p.amber}"/>
    <text x="${rx + 26}" y="${calY + 192}" fill="${p.amber}" font-size="10.5" font-weight="600">${escapeXml(
      conflicts.overlappingTimed.length === 1
        ? `Overlaps ${truncateVisual(primaryConflict.event.title, 15)}`
        : `${conflicts.overlappingTimed.length} overlapping events`,
    )}</text>`
    : `<text x="${rx + 14}" y="${calY + 192}" fill="${p.text2}" font-size="10.5">${escapeXml(
        dayEventCount > 0
          ? `${dayEventCount} other ${dayEventCount === 1 ? "event" : "events"} that day`
          : `Calendar: ${truncate(input.calendarTitle || "Default", 16)}`,
      )}</text>`;

  const rightPanel = `
    <rect x="${rx}" y="${calY + 4}" width="${rw}" height="212" rx="12" fill="${p.surface}" stroke="${p.border}"/>
    <text x="${rx + 14}" y="${calY + 28}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">TARGET DATE</text>
    <text x="${rx + 14}" y="${calY + 52}" fill="${p.text}" font-size="17.5" font-weight="700">${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[month]} ${targetDay}</text>
    <text x="${rx + 14}" y="${calY + 70}" fill="${accent}" font-size="11.5" font-weight="600">${escapeXml(timeText)}</text>
    <line x1="${rx + 14}" y1="${calY + 88}" x2="${rx + rw - 14}" y2="${calY + 88}" stroke="${p.gridLine}"/>
    <text x="${rx + 14}" y="${calY + 110}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">DISTANCE</text>
    <text x="${rx + 14}" y="${calY + 128}" fill="${p.text2}" font-size="11.5">${escapeXml(distText)}</text>
    <line x1="${rx + 14}" y1="${calY + 144}" x2="${rx + rw - 14}" y2="${calY + 144}" stroke="${p.gridLine}" stroke-width="2"/>
    <circle cx="${rx + 16}" cy="${calY + 144}" r="3.5" fill="${p.coral}"/>
    <circle cx="${rx + rw - 16}" cy="${calY + 144}" r="4.5" fill="${accent}"/>
    <text x="${rx + 14}" y="${calY + 160}" fill="${p.text3}" font-size="9.5">${MONTH_SHORT[now.getMonth()]} ${now.getDate()}</text>
    <text x="${rx + rw - 14}" y="${calY + 160}" text-anchor="end" fill="${accent}" font-size="9.5" font-weight="600">${MONTH_SHORT[month]} ${targetDay}</text>
    ${loadLine}
  `;

  const footText = input.isAllDay
    ? "⌥←/→ ±1d · ⌥↑/↓ ±1wk · ↵ Save"
    : hasConflict
      ? "↵ Inspect Day Conflict · ⌘S Snap Free · ⌥←/→ ±1d · ⌘↵ Save"
      : "↵ Day View · ⌥←/→ ±1d · ⌥↑/↓ ±1wk · ⌘↵ Save";
  const footer = `
    <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 19}" r="3.5" fill="${accent}"/>
    <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
  `;

  return svgWrap(W, H, p, top + grid + rightPanel + footer);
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
  const H = 326;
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
  const sy = 62;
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
      <rect x="${x.toFixed(1)}" y="${sy}" width="${mw.toFixed(1)}" height="32" rx="7" fill="${fill}" fill-opacity="${isBetween ? 0.45 : 1}" stroke="${brd}"/>
      <text x="${(x + mw / 2).toFixed(1)}" y="${sy + 15}" text-anchor="middle" fill="${tc}" font-size="9.5" font-weight="650">${MONTH_SHORT[d.getMonth()]}</text>
      <text x="${(x + mw / 2).toFixed(1)}" y="${sy + 26}" text-anchor="middle" fill="${isTarget ? "rgba(255,255,255,0.85)" : p.text3}" font-size="8">${showYr ? `'${String(d.getFullYear()).slice(2)}` : ""}</text>
    `;
  }

  const year = input.startDate.getFullYear();
  const month = input.startDate.getMonth();
  const targetDay = input.startDate.getDate();
  const targetKey = formatLocalDateOnly(input.startDate);
  const geom = getMonthGridGeometry(year, month, "far");
  const { cells, calX, calY, cellW, cellCenter } = geom;

  const ms = input.monthSlide ?? null;
  const sameMonthSlide = Boolean(ms && ms.crossMonthDir === 0 && ms.slideT < 0.999);
  const toIdx = cells.findIndex((c) => c.dateKey === targetKey);
  const fromIdx = sameMonthSlide ? cells.findIndex((c) => c.dateKey === ms!.fromDayKey) : -1;
  const hasPillSlide = sameMonthSlide && toIdx >= 0 && fromIdx >= 0 && toIdx !== fromIdx;

  let grid = `<text x="${calX}" y="${calY + 12}" fill="${p.text}" font-size="12.5" font-weight="650">${MONTH_NAMES[month]} ${year}</text>`;
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
    grid += `<text x="${calX + i * cellW + cellW / 2}" y="${calY + 28}" text-anchor="middle" fill="${p.text3}" font-size="9.5" font-weight="600">${d}</text>`;
  });

  cells.forEach((c, idx) => {
    const { cx, cy } = cellCenter(idx);
    const isTarget = c.inMonth && c.day === targetDay;
    if (isTarget && !hasPillSlide) {
      grid += `<rect x="${(cx - 14).toFixed(1)}" y="${(cy - 10).toFixed(1)}" width="28" height="20" rx="7" fill="${accent}"/>`;
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${c.day}</text>`;
    } else {
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="${c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.25}" font-size="11">${c.day}</text>`;
    }
  });

  if (hasPillSlide) {
    const fromC = cellCenter(fromIdx);
    const toC = cellCenter(toIdx);
    const t = clamp01(ms!.slideT);
    const px = fromC.cx + (toC.cx - fromC.cx) * t;
    const py = fromC.cy + (toC.cy - fromC.cy) * t;
    grid += `<rect x="${(px - 14).toFixed(1)}" y="${(py - 10).toFixed(1)}" width="28" height="20" rx="7" fill="${accent}"/>`;
    grid += `<text x="${px.toFixed(1)}" y="${(py + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${t < 0.45 ? cells[fromIdx].day : targetDay}</text>`;
  }

  if (ms && ms.crossMonthDir !== 0 && ms.slideT < 0.999) {
    const dx = ms.crossMonthDir * 28 * (1 - clamp01(ms.slideT));
    const op = 0.35 + 0.65 * clamp01(ms.slideT);
    grid = `<g transform="translate(${dx.toFixed(1)}, 0)" opacity="${op.toFixed(3)}">${grid}</g>`;
  }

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
    <text x="${rx + 14}" y="${calY + 136}" fill="${p.amber}" font-size="9.5" font-weight="650" letter-spacing="0.4">CONFLICT</text>
    <text x="${rx + 14}" y="${calY + 152}" fill="${p.amber}" font-size="10.5" font-weight="600">${escapeXml(
      conflicts.overlappingTimed.length === 1
        ? `Overlaps ${truncateVisual(primaryConflict.event.title, 15)}`
        : `${conflicts.overlappingTimed.length} overlapping events`,
    )}</text>`
    : `
    <text x="${rx + 14}" y="${calY + 136}" fill="${p.text3}" font-size="10.5">Time:</text>
    <text x="${rx + 14}" y="${calY + 152}" fill="${p.text2}" font-size="10.5" font-weight="550">${escapeXml(timeLine)}</text>`;

  const guard = `
    <rect x="${rx}" y="${calY + 2}" width="${rw}" height="170" rx="12" fill="${p.surface}" stroke="${p.border}"/>
    <text x="${rx + 14}" y="${calY + 24}" fill="${p.text3}" font-size="9.5" font-weight="650" letter-spacing="0.5">${yrHeader}</text>
    <text x="${rx + 14}" y="${calY + 54}" fill="${accent}" font-size="26" font-weight="750" letter-spacing="-0.8">${year}</text>
    <text x="${rx + 14}" y="${calY + 76}" fill="${p.text}" font-size="12" font-weight="600">${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[month]} ${targetDay}</text>
    <text x="${rx + 14}" y="${calY + 95}" fill="${p.text2}" font-size="11">${deltaDays >= 0 ? `${deltaDays} days from today` : `${Math.abs(deltaDays)} days ago`}</text>
    <line x1="${rx + 14}" y1="${calY + 114}" x2="${rx + rw - 14}" y2="${calY + 114}" stroke="${p.gridLine}"/>
    ${footerMeta}
  `;

  const footText = input.isAllDay
    ? "⌥←/→ ±1d · ⌥↑/↓ ±1wk · ↵ Save"
    : hasConflict
      ? "↵ Inspect Day Conflict · ⌘S Snap Free · ⌥←/→ ±1d · ⌘↵ Save"
      : "↵ Day View · ⌥←/→ ±1d · ⌥↑/↓ ±1wk · ⌘↵ Save";
  const footer = `
    <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 19}" r="3.5" fill="${accent}"/>
    <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
  `;

  return svgWrap(W, H, p, top + strip + grid + guard + footer);
}

/**
 * Spatial Week (timed or all-day) <-> Target Month camera zoom morph (560x326).
 * Keeps the target event card/pill continuously visible and anchored while zooming
 * between the 7-day rolling week grid and the full Month calendar + summary card.
 */
function renderWeekMonthMorphSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  dayEventCount: number,
  conflicts: ConflictAnalysis,
  morph: WeekMonthMorphTransition,
): string {
  const W = 560;
  const H = 326;
  const morphT = clamp01(morph.morphT);
  const slideT = clamp01(morph.slideT);

  const weekAccent = morph.weekMode === "allday" ? p.coral : p.blue;
  const weekAccentSoft = morph.weekMode === "allday" ? p.coralSoft : p.blueSoft;
  const weekAccentBorder = morph.weekMode === "allday" ? p.coralBorder : p.blueBorder;

  const monthAccent = morph.monthSideConflict ? p.amber : p.indigo;
  const monthAccentSoft = morph.monthSideConflict ? p.amberSoft : p.indigoSoft;
  const monthAccentBorder = morph.monthSideConflict ? p.amberBorder : p.indigoBorder;

  const accent = lerpColor(weekAccent, monthAccent, morphT);
  const accentSoft = lerpColor(weekAccentSoft, monthAccentSoft, morphT);
  const accentBorder = lerpColor(weekAccentBorder, monthAccentBorder, morphT);

  const badge =
    morph.monthSideConflict && morphT >= 0.5 && morph.overlapLabel
      ? morph.overlapLabel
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

  // Month-side geometry (using the month-side date so the calendar always shows the target month)
  const monthDate = parseDateInput(morph.monthDayKey, true);
  const mYear = monthDate.getFullYear();
  const mMonth = monthDate.getMonth();
  const monthGeom = getMonthGridGeometry(mYear, mMonth, "month");
  const { cells, calX, calY, calW, cellW, cellH, cellCenter } = monthGeom;
  const todayKey = formatLocalDateOnly(now);

  const monthTargetIdx = Math.max(
    0,
    cells.findIndex((c) => c.dateKey === morph.monthDayKey),
  );
  const monthTargetPos = cellCenter(monthTargetIdx);

  // When returning Month -> Week, if the destination weekDayKey is ALSO in this month grid,
  // glide the pill cleanly across the month grid to that cell before blooming into Week view!
  const weekDestInMonthIdx = cells.findIndex((c) => c.dateKey === morph.weekDayKey);
  const monthAnchorPos =
    morph.direction === "month-to-week" && weekDestInMonthIdx >= 0
      ? (() => {
          const destPos = cellCenter(weekDestInMonthIdx);
          return {
            cx: monthTargetPos.cx + (destPos.cx - monthTargetPos.cx) * slideT,
            cy: monthTargetPos.cy + (destPos.cy - monthTargetPos.cy) * slideT,
            row: destPos.row,
            dayNum: slideT < 0.45 ? monthDate.getDate() : parseDateInput(morph.weekDayKey, true).getDate(),
          };
        })()
      : {
          cx: monthTargetPos.cx,
          cy: monthTargetPos.cy,
          row: monthTargetPos.row,
          dayNum: monthDate.getDate(),
        };

  // Week-side geometry (anchored on weekDayKey so it matches renderWeekTimedSvg / renderWeekAllDaySvg identically)
  const weekDate = parseDateInput(morph.weekDayKey, true);
  const windowOrigin = computeRollingWeekOrigin(weekDate, now);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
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
  const weekCol = Math.max(0, Math.min(6, diffCalendarDays(windowOrigin, weekDate)));

  // Compute exact Week card rectangle & Week layer SVG
  const weekLayerOpacity = clamp01(1 - morphT * 1.45);
  let weekLayerSvg = "";
  let weekCardX = 0;
  let weekCardY = 0;
  let weekCardW = 68;
  let weekCardH = 44;
  let weekCardRx = 6;

  if (morph.weekMode === "timed") {
    const leftPad = 36;
    const rightPad = 4;
    const colW = (W - leftPad - rightPad) / 7;
    const hdrY = 66;
    const gridTop = 100;
    const axis = computeStableTimeAxis(morph.visualStartDate, morph.visualEndDate, input.timeAxis, 8);
    const winStart = axis.startHour;
    const winSpan = Math.max(4, axis.endHour - axis.startHour);
    const rowH = 208 / winSpan;
    const yAt = (hr: number) => gridTop + (hr - winStart) * rowH;

    const evStartHr = morph.visualStartDate.getHours() + morph.visualStartDate.getMinutes() / 60;
    const evEndHr = morph.visualEndDate.getHours() + morph.visualEndDate.getMinutes() / 60;
    const nudgeDelta =
      morph.direction === "week-to-month" ? Math.sign(diffCalendarDays(weekDate, monthDate)) * 0.25 * slideT : 0;
    weekCardX = leftPad + (weekCol + nudgeDelta) * colW + 3;
    weekCardY = Math.max(gridTop, yAt(evStartHr));
    weekCardW = colW - 6;
    weekCardH = Math.max(28, Math.min(gridTop + winSpan * rowH - weekCardY, (evEndHr - evStartHr) * rowH));
    weekCardRx = 6;

    if (weekLayerOpacity > 0.01) {
      let cols = `<rect x="${(leftPad + weekCol * colW + 2).toFixed(1)}" y="${hdrY - 4}" width="${(colW - 4).toFixed(1)}" height="${H - hdrY - 10}" rx="8" fill="${p.blueSoft}" fill-opacity="0.36"/>`;
      weekDays.forEach((day, idx) => {
        const x = leftPad + idx * colW;
        const isTarget = idx === weekCol;
        if (!isTarget && day.wknd) {
          cols += `<rect x="${(x + 2).toFixed(1)}" y="${gridTop}" width="${(colW - 4).toFixed(1)}" height="${H - gridTop - 14}" rx="6" fill="${p.weekendBg}"/>`;
        }
        cols += `<text x="${(x + colW / 2).toFixed(1)}" y="${hdrY + 8}" text-anchor="middle" fill="${isTarget ? p.blue : p.text3}" font-size="9.5" font-weight="650">${day.dow}</text>`;
        if (isTarget) {
          cols += `<circle cx="${(x + colW / 2).toFixed(1)}" cy="${hdrY + 22}" r="10" fill="${p.blue}"/>`;
          cols += `<text x="${(x + colW / 2).toFixed(1)}" y="${hdrY + 26}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${day.num}</text>`;
        } else if (day.today) {
          cols += `<circle cx="${(x + colW / 2).toFixed(1)}" cy="${hdrY + 22}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
          cols += `<text x="${(x + colW / 2).toFixed(1)}" y="${hdrY + 26}" text-anchor="middle" fill="${p.coral}" font-size="11" font-weight="700">${day.num}</text>`;
        } else {
          cols += `<text x="${(x + colW / 2).toFixed(1)}" y="${hdrY + 26}" text-anchor="middle" fill="${p.text2}" font-size="11.5" font-weight="550">${day.num}</text>`;
        }
        if (idx > 0) {
          cols += `<line x1="${x.toFixed(1)}" y1="${gridTop}" x2="${x.toFixed(1)}" y2="${H - 14}" stroke="${p.gridLineSoft}"/>`;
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
        weekDays.forEach((day, colIdx) => {
          const proj = projectTimedEventOntoDay(s, e, day.date);
          if (!proj) return;
          if (proj.eHr <= winStart || proj.sHr >= winStart + winSpan) return;
          const y1 = Math.max(gridTop, yAt(proj.sHr)) + 1;
          const y2 = Math.min(gridTop + winSpan * rowH, yAt(proj.eHr)) - 1;
          const h = Math.max(16, y2 - y1);
          const x = leftPad + colIdx * colW + 4;
          ghosts += `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${(colW - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${p.ghostBg}" stroke="${p.ghostBorder}"/>`;
        });
      }

      const targetBandY = calY + 42 + monthAnchorPos.row * cellH + cellH / 2;
      const sx = 1 + (calW / (W - leftPad - rightPad) - 1) * morphT;
      const sy = 1 + (0.28 - 1) * morphT;
      const pivotX = weekCardX + weekCardW / 2;
      const pivotY = weekCardY + weekCardH / 2;
      const destX = monthAnchorPos.cx;
      const destY = targetBandY;
      const tx = (destX - pivotX) * morphT;
      const ty = (destY - pivotY) * morphT;
      weekLayerSvg = `<g opacity="${weekLayerOpacity.toFixed(3)}" transform="translate(${(pivotX + tx).toFixed(1)}, ${(pivotY + ty).toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) translate(${(-pivotX).toFixed(1)}, ${(-pivotY).toFixed(1)})">${cols}${hours}${ghosts}</g>`;
    }
  } else {
    const pad = 4;
    const gap = 8;
    const cardW = (W - pad * 2 - gap * 6) / 7;
    const cardY = 74;
    const cardH = 198;
    weekCardX = pad + weekCol * (cardW + gap);
    weekCardY = cardY;
    weekCardW = cardW;
    weekCardH = cardH;
    weekCardRx = 12;

    if (weekLayerOpacity > 0.01) {
      let cards = "";
      weekDays.forEach((day, idx) => {
        if (idx === weekCol) return;
        const x = pad + idx * (cardW + gap);
        const bg = day.today ? p.surface2 : p.surface;
        const brd = day.today ? p.todayRing : p.border;
        cards += `
          <rect x="${x.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="${cardH}" rx="12" fill="${bg}" stroke="${brd}"/>
          <text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 30}" text-anchor="middle" fill="${p.text3}" font-size="10" font-weight="650">${day.dow}</text>
          <text x="${(x + cardW / 2).toFixed(1)}" y="${cardY + 72}" text-anchor="middle" fill="${p.text2}" font-size="24" font-weight="700">${day.num}</text>
        `;
      });
      const sx = 1 + (calW / (W - 8) - 1) * morphT;
      const sy = 1 + (0.28 - 1) * morphT;
      const pivotX = weekCardX + weekCardW / 2;
      const pivotY = weekCardY + weekCardH / 2;
      const tx = (monthAnchorPos.cx - pivotX) * morphT;
      const ty = (monthAnchorPos.cy - pivotY) * morphT;
      weekLayerSvg = `<g opacity="${weekLayerOpacity.toFixed(3)}" transform="translate(${(pivotX + tx).toFixed(1)}, ${(pivotY + ty).toFixed(1)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) translate(${(-pivotX).toFixed(1)}, ${(-pivotY).toFixed(1)})">${cards}</g>`;
    }
  }

  // Month grid layer zooming smoothly around monthAnchorPos
  const monthGridOpacity = clamp01((morphT - 0.1) / 0.65);
  let monthLayerSvg = "";
  if (monthGridOpacity > 0.01) {
    const mScale = 1 + (1 - morphT) * 0.42;
    let grid = `<text x="${calX}" y="${calY + 14}" fill="${p.text}" font-size="13" font-weight="650">${MONTH_NAMES[mMonth]} ${mYear}</text>`;
    ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
      grid += `<text x="${(calX + i * cellW + cellW / 2).toFixed(1)}" y="${calY + 34}" text-anchor="middle" fill="${p.text3}" font-size="10" font-weight="600">${d}</text>`;
    });
    cells.forEach((c, idx) => {
      const { cx, cy } = cellCenter(idx);
      const isToday = c.dateKey === todayKey;
      if (isToday) {
        grid += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
      }
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="${isToday ? p.coral : c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.3}" font-size="11.5" font-weight="${isToday ? 700 : 500}">${c.day}</text>`;
      if (c.inMonth && countEventsOnDay(c.dateKey, input.existingEvents) > 0) {
        grid += `<circle cx="${cx.toFixed(1)}" cy="${(cy + 10).toFixed(1)}" r="1.7" fill="${p.text3}" fill-opacity="0.7"/>`;
      }
    });
    monthLayerSvg = `<g opacity="${monthGridOpacity.toFixed(3)}" transform="translate(${monthAnchorPos.cx.toFixed(1)}, ${monthAnchorPos.cy.toFixed(1)}) scale(${mScale.toFixed(3)}) translate(${(-monthAnchorPos.cx).toFixed(1)}, ${(-monthAnchorPos.cy).toFixed(1)})">${grid}</g>`;
  }

  // Right summary panel gliding in from right (or out to right when going Month -> Week)
  const panelT = easeOutCubic(clamp01((morphT - 0.32) / 0.68));
  let rightPanelSvg = "";
  if (panelT > 0.01) {
    const rx = 362;
    const rw = W - rx - 4;
    const panelDx = 26 * (1 - panelT);
    const deltaDays = diffCalendarDays(now, monthDate);
    const distText = formatMonthDistanceText(deltaDays);
    const timeText = input.isAllDay
      ? "All-day event"
      : `${formatShortTime(input.startDate)} – ${formatShortTime(input.endDate)}`;
    const primaryConflict = conflicts.overlappingTimed[0];
    const loadLine =
      morph.monthSideConflict && primaryConflict
        ? `
      <circle cx="${rx + 18}" cy="${calY + 188}" r="3.2" fill="${p.amber}"/>
      <text x="${rx + 26}" y="${calY + 192}" fill="${p.amber}" font-size="10.5" font-weight="600">${escapeXml(
        conflicts.overlappingTimed.length === 1
          ? `Overlaps ${truncateVisual(primaryConflict.event.title, 15)}`
          : `${conflicts.overlappingTimed.length} overlapping events`,
      )}</text>`
        : `<text x="${rx + 14}" y="${calY + 192}" fill="${p.text2}" font-size="10.5">${escapeXml(
            dayEventCount > 0
              ? `${dayEventCount} other ${dayEventCount === 1 ? "event" : "events"} that day`
              : `Calendar: ${truncate(input.calendarTitle || "Default", 16)}`,
          )}</text>`;

    rightPanelSvg = `
      <g opacity="${panelT.toFixed(3)}" transform="translate(${panelDx.toFixed(1)}, 0)">
        <rect x="${rx}" y="${calY + 4}" width="${rw}" height="212" rx="12" fill="${p.surface}" stroke="${p.border}"/>
        <text x="${rx + 14}" y="${calY + 28}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">TARGET DATE</text>
        <text x="${rx + 14}" y="${calY + 52}" fill="${p.text}" font-size="17.5" font-weight="700">${DOW_SHORT[monthDate.getDay()]}, ${MONTH_SHORT[mMonth]} ${monthDate.getDate()}</text>
        <text x="${rx + 14}" y="${calY + 70}" fill="${monthAccent}" font-size="11.5" font-weight="600">${escapeXml(timeText)}</text>
        <line x1="${rx + 14}" y1="${calY + 88}" x2="${rx + rw - 14}" y2="${calY + 88}" stroke="${p.gridLine}"/>
        <text x="${rx + 14}" y="${calY + 110}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">DISTANCE</text>
        <text x="${rx + 14}" y="${calY + 128}" fill="${p.text2}" font-size="11.5">${escapeXml(distText)}</text>
        <line x1="${rx + 14}" y1="${calY + 144}" x2="${rx + rw - 14}" y2="${calY + 144}" stroke="${p.gridLine}" stroke-width="2"/>
        <circle cx="${rx + 16}" cy="${calY + 144}" r="3.5" fill="${p.coral}"/>
        <circle cx="${rx + rw - 16}" cy="${calY + 144}" r="4.5" fill="${monthAccent}"/>
        <text x="${rx + 14}" y="${calY + 160}" fill="${p.text3}" font-size="9.5">${MONTH_SHORT[now.getMonth()]} ${now.getDate()}</text>
        <text x="${rx + rw - 14}" y="${calY + 160}" text-anchor="end" fill="${monthAccent}" font-size="9.5" font-weight="600">${MONTH_SHORT[mMonth]} ${monthDate.getDate()}</text>
        ${loadLine}
      </g>
    `;
  }

  // Hero Element: Continuous morph from Week event card <-> Month target date pill!
  const pillX = monthAnchorPos.cx - 15;
  const pillY = monthAnchorPos.cy - 11;
  const pillW = 30;
  const pillH = 22;
  const hx = weekCardX + (pillX - weekCardX) * morphT;
  const hy = weekCardY + (pillY - weekCardY) * morphT;
  const hw = weekCardW + (pillW - weekCardW) * morphT;
  const hh = weekCardH + (pillH - weekCardH) * morphT;
  const hrx = weekCardRx + (7 - weekCardRx) * morphT;

  const heroFill =
    morph.weekMode === "allday" ? lerpColor(p.coralSoft, monthAccent, morphT) : lerpColor(p.blue, monthAccent, morphT);
  const heroStroke =
    morph.weekMode === "allday"
      ? lerpColor(p.coralBorder, monthAccent, morphT)
      : lerpColor(p.blue, monthAccent, morphT);
  const weekLblOp = clamp01((0.48 - morphT) / 0.24);
  const pillLblOp = clamp01((morphT - 0.45) / 0.28);

  let heroSvg = `
    <rect x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" width="${hw.toFixed(1)}" height="${hh.toFixed(1)}" rx="${hrx.toFixed(1)}" fill="${heroFill}" stroke="${heroStroke}" stroke-width="${morph.weekMode === "allday" ? (1.6 - 0.6 * morphT).toFixed(1) : "0.5"}"/>
  `;
  if (weekLblOp > 0.01) {
    if (morph.weekMode === "timed") {
      heroSvg += `
        <g opacity="${weekLblOp.toFixed(3)}">
          <text x="${(hx + 6).toFixed(1)}" y="${(hy + 13).toFixed(1)}" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(truncate(input.title, 8))}</text>
          <text x="${(hx + 6).toFixed(1)}" y="${(hy + 24).toFixed(1)}" fill="rgba(255,255,255,0.9)" font-size="8.2">${formatCompactTime(morph.visualStartDate)}</text>
        </g>
      `;
    } else {
      heroSvg += `
        <g opacity="${weekLblOp.toFixed(3)}">
          <text x="${(hx + hw / 2).toFixed(1)}" y="${(hy + 30).toFixed(1)}" text-anchor="middle" fill="${p.coral}" font-size="10" font-weight="650">${DOW_UPPER[weekDate.getDay()]}</text>
          <text x="${(hx + hw / 2).toFixed(1)}" y="${(hy + 72).toFixed(1)}" text-anchor="middle" fill="${p.text}" font-size="24" font-weight="700">${weekDate.getDate()}</text>
        </g>
      `;
    }
  }
  if (pillLblOp > 0.01) {
    heroSvg += `<text x="${(hx + hw / 2).toFixed(1)}" y="${(hy + hh / 2 + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" fill-opacity="${pillLblOp.toFixed(3)}" font-size="12" font-weight="700">${monthAnchorPos.dayNum}</text>`;
  }

  // Footer smoothly fades in for Month view (and stays steady for All-day Week <-> Month)
  const footerOpacity = morph.weekMode === "allday" ? 1 : clamp01((morphT - 0.45) / 0.55);
  const footText = input.isAllDay
    ? "⌥←/→ ±1d · ⌥↑/↓ ±1wk · ↵ Save"
    : morph.monthSideConflict
      ? "↵ Inspect Day Conflict · ⌘S Snap Free · ⌥←/→ ±1d · ⌘↵ Save"
      : "↵ Day View · ⌥←/→ ±1d · ⌥↑/↓ ±1wk · ⌘↵ Save";
  const footerSvg =
    footerOpacity > 0.01
      ? `
    <g opacity="${footerOpacity.toFixed(3)}">
      <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
      <circle cx="18" cy="${H - 19}" r="3.5" fill="${accent}"/>
      <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
    </g>
  `
      : "";

  const defs = `<defs><clipPath id="wm-chart-clip"><rect x="0" y="54" width="${W}" height="${H - 54}"/></clipPath></defs>`;
  const clipped = `<g clip-path="url(#wm-chart-clip)">${weekLayerSvg}${monthLayerSvg}${rightPanelSvg}${heroSvg}</g>`;

  return svgWrap(W, H, p, defs + top + clipped + footerSvg);
}

/**
 * Spatial Month/Far <-> Single-Day Timeline camera zoom (560x326).
 * Zooms directly into or out of the target day cell on the Month/Far calendar
 * while morphing the date pill continuously into the Day Timeline event card.
 */
function renderMonthDayZoomSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  dayEventCount: number,
  conflicts: ConflictAnalysis,
  zoom: MonthDayZoomTransition,
): string {
  const W = 560;
  const H = 326;
  const zoomT = clamp01(zoom.zoomT);

  const monthBaseAccent = zoom.daySideConflict ? p.amber : zoom.monthVariant === "far" ? p.blue : p.indigo;
  const monthBaseSoft = zoom.daySideConflict ? p.amberSoft : zoom.monthVariant === "far" ? p.blueSoft : p.indigoSoft;
  const monthBaseBorder = zoom.daySideConflict
    ? p.amberBorder
    : zoom.monthVariant === "far"
      ? p.blueBorder
      : p.indigoBorder;

  const dayAccent = zoom.daySideConflict ? p.amber : p.emerald;
  const dayAccentSoft = zoom.daySideConflict ? p.amberSoft : p.emeraldSoft;
  const dayAccentBorder = zoom.daySideConflict ? p.amberBorder : p.emeraldBorder;

  const accent = lerpColor(monthBaseAccent, dayAccent, zoomT);
  const accentSoft = lerpColor(monthBaseSoft, dayAccentSoft, zoomT);
  const accentBorder = lerpColor(monthBaseBorder, dayAccentBorder, zoomT);

  const badge =
    zoom.daySideConflict && zoom.overlapLabel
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

  // Month-side cell geometry
  const monthDate = parseDateInput(zoom.monthDayKey, true);
  const mYear = monthDate.getFullYear();
  const mMonth = monthDate.getMonth();
  const mGeom = getMonthGridGeometry(mYear, mMonth, zoom.monthVariant);
  const { cells, calX, calY, cellW, cellCenter } = mGeom;
  const todayKey = formatLocalDateOnly(now);

  const monthIdx = Math.max(
    0,
    cells.findIndex((c) => c.dateKey === zoom.monthDayKey),
  );
  const cellPos = cellCenter(monthIdx);
  const pillW = zoom.monthVariant === "far" ? 28 : 30;
  const pillH = zoom.monthVariant === "far" ? 20 : 22;
  const pillX = cellPos.cx - pillW / 2;
  const pillY = cellPos.cy - pillH / 2;

  // Month layer zooming IN around cellPos and fading out
  const monthOpacity = clamp01(1 - zoomT * 1.65);
  let monthLayerSvg = "";
  if (monthOpacity > 0.01) {
    const mScale = 1 + zoomT * 0.65;
    let strip = "";
    if (zoom.monthVariant === "far") {
      const sx = 4;
      const sy = 62;
      const sw = W - 8;
      const gap = 4;
      const mw = (sw - gap * 11) / 12;
      const targetYm = mYear * 12 + mMonth;
      const nowYm = now.getFullYear() * 12 + now.getMonth();
      for (let i = 0; i < 12; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const ym = d.getFullYear() * 12 + d.getMonth();
        const isNow = i === 0;
        const isTarget = ym === targetYm;
        const isBetween = ym > nowYm && ym < targetYm;
        const x = sx + i * (mw + gap);
        const fill = isTarget ? monthBaseAccent : isNow ? p.todayBg : isBetween ? monthBaseSoft : p.surface;
        const brd = isTarget ? monthBaseAccent : isNow ? p.todayRing : p.border;
        strip += `<rect x="${x.toFixed(1)}" y="${sy}" width="${mw.toFixed(1)}" height="32" rx="7" fill="${fill}" fill-opacity="${isBetween ? 0.45 : 1}" stroke="${brd}"/>`;
        strip += `<text x="${(x + mw / 2).toFixed(1)}" y="${sy + 15}" text-anchor="middle" fill="${isTarget ? "#ffffff" : isNow ? p.coral : p.text2}" font-size="9.5" font-weight="650">${MONTH_SHORT[d.getMonth()]}</text>`;
      }
    }

    let grid = `<text x="${calX}" y="${calY + (zoom.monthVariant === "far" ? 12 : 14)}" fill="${p.text}" font-size="13" font-weight="650">${MONTH_NAMES[mMonth]} ${mYear}</text>`;
    ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
      grid += `<text x="${(calX + i * cellW + cellW / 2).toFixed(1)}" y="${calY + (zoom.monthVariant === "far" ? 28 : 34)}" text-anchor="middle" fill="${p.text3}" font-size="10" font-weight="600">${d}</text>`;
    });
    cells.forEach((c, idx) => {
      const { cx, cy } = cellCenter(idx);
      const isToday = c.dateKey === todayKey;
      if (isToday && zoom.monthVariant === "month") {
        grid += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${p.todayBg}" stroke="${p.todayRing}" stroke-width="1"/>`;
      }
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="${isToday && zoom.monthVariant === "month" ? p.coral : c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.3}" font-size="11.5" font-weight="${isToday ? 700 : 500}">${c.day}</text>`;
    });

    const rx = zoom.monthVariant === "far" ? 348 : 362;
    const rw = W - rx - 4;
    const panelDx = 26 * zoomT;
    const panelH = zoom.monthVariant === "far" ? 170 : 212;
    const panelY = zoom.monthVariant === "far" ? calY + 2 : calY + 4;
    const rightCard = `<g transform="translate(${panelDx.toFixed(1)}, 0)"><rect x="${rx}" y="${panelY}" width="${rw}" height="${panelH}" rx="12" fill="${p.surface}" stroke="${p.border}"/></g>`;

    monthLayerSvg = `
      <g opacity="${monthOpacity.toFixed(3)}">
        ${strip}
        <g transform="translate(${cellPos.cx.toFixed(1)}, ${cellPos.cy.toFixed(1)}) scale(${mScale.toFixed(3)}) translate(${(-cellPos.cx).toFixed(1)}, ${(-cellPos.cy).toFixed(1)})">${grid}</g>
        ${rightCard}
      </g>
    `;
  }

  // Day Timeline geometry
  const axis = computeStableTimeAxis(input.startDate, input.endDate, input.timeAxis, 8);
  const winStart = axis.startHour;
  const winEnd = axis.endHour;
  const winSpan = Math.max(4, winEnd - winStart);
  const startY = 70;
  const usableH = 208;
  const rowH = usableH / winSpan;
  const yAtHr = (hr: number) => startY + Math.max(0, Math.min(winSpan, hr - winStart)) * rowH;
  const yAtDate = (d: Date) => yAtHr(d.getHours() + d.getMinutes() / 60);

  const laneX = 64;
  const laneW = W - laneX - 8;
  const gap = 8;
  const halfW = (laneW - gap) / 2;

  const targetCardW = zoom.daySideConflict ? halfW : laneW;
  const targetCardX = zoom.daySideConflict ? laneX + halfW + gap : laneX;
  const targetCardY = Math.max(startY, yAtDate(zoom.visualStartDate));
  const targetCardH = Math.max(26, Math.min(startY + usableH - targetCardY, yAtDate(zoom.visualEndDate) - targetCardY));

  // Day layer expanding cleanly from slight zoom-out (0.86 -> 1.0)
  const dayOpacity = clamp01((zoomT - 0.16) / 0.65);
  let dayLayerSvg = "";
  const splitKeys = new Set(zoom.splitEventKeys);
  if (dayOpacity > 0.01) {
    let lines = "";
    const step = winSpan > 9 ? 2 : 1;
    for (let hr = winStart; hr <= winEnd; hr += step) {
      const y = yAtHr(hr);
      const lbl = hr === 0 || hr === 24 ? "12 AM" : hr < 12 ? `${hr} AM` : hr === 12 ? "12 PM" : `${hr - 12} PM`;
      lines += `<text x="44" y="${y + 4}" text-anchor="end" fill="${p.text3}" font-size="10.5">${lbl}</text>`;
      lines += `<line x1="56" y1="${y}" x2="${W - 4}" y2="${y}" stroke="${p.gridLineSoft}"/>`;
    }

    let existingSvg = "";
    const zoomDayDate = parseDateInput(zoom.dayKey, true);
    const zoomExisting = layoutDayExistingEvents({
      existingEvents: input.existingEvents,
      dayDate: zoomDayDate,
      winStart,
      winEnd,
      startY,
      usableH,
      yAtHr,
      laneX,
      laneW,
      halfW,
      gap,
      splitT: zoom.daySideConflict ? 1 : 0,
      splitKeys: zoom.daySideConflict ? splitKeys : new Set<string>(),
      visualStart: zoom.visualStartDate,
      yNew1: targetCardY,
    });
    for (const item of zoomExisting) {
      const exTime = item.timeLabel;
      const isTiny = item.h < 22;
      const charW = isTiny ? 6.4 : 7.2;
      const budget = Math.max(6, Math.floor((item.w - 32) / charW - exTime.length * 0.9));
      const cardRx = isTiny ? 5.5 : 8;
      existingSvg += `
        <rect x="${item.x.toFixed(1)}" y="${item.y1.toFixed(1)}" width="${item.w.toFixed(1)}" height="${item.h.toFixed(1)}" rx="${cardRx}" fill="${p.ghostBg}" stroke="${p.ghostBorder}" stroke-width="1.2"/>
        ${
          item.h >= 40
            ? `
          <circle cx="${(item.x + 14).toFixed(1)}" cy="${(item.y1 + 14).toFixed(1)}" r="3.5" fill="${p.text3}"/>
          <text x="${(item.x + 24).toFixed(1)}" y="${(item.y1 + 18).toFixed(1)}" fill="${p.text2}" font-size="11.5" font-weight="600">${escapeXml(truncateVisual(item.ev.title, Math.max(10, Math.floor((item.w - 34) / 7.6))))}</text>
          <text x="${(item.x + 14).toFixed(1)}" y="${(item.y1 + 32).toFixed(1)}" fill="${p.text3}" font-size="10">${escapeXml(item.isSplit ? `Existing · ${exTime}` : exTime)}</text>
        `
            : isTiny
              ? `
          <circle cx="${(item.x + 11).toFixed(1)}" cy="${(item.y1 + item.h / 2).toFixed(1)}" r="2.7" fill="${p.text3}"/>
          <text x="${(item.x + 19).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3.2).toFixed(1)}" fill="${p.text2}" font-size="9.8" font-weight="600">${escapeXml(truncateVisual(item.ev.title, budget))}</text>
          <text x="${(item.x + item.w - 8).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="8.8">${escapeXml(exTime)}</text>
        `
              : `
          <circle cx="${(item.x + 13).toFixed(1)}" cy="${(item.y1 + item.h / 2).toFixed(1)}" r="3.5" fill="${p.text3}"/>
          <text x="${(item.x + 23).toFixed(1)}" y="${(item.y1 + item.h / 2 + 4).toFixed(1)}" fill="${p.text2}" font-size="11.2" font-weight="600">${escapeXml(truncateVisual(item.ev.title, budget))}</text>
          <text x="${(item.x + item.w - 10).toFixed(1)}" y="${(item.y1 + item.h / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${p.text3}" font-size="9.8">${escapeXml(exTime)}</text>
        `
        }
      `;
    }

    let nowLine = "";
    const nowHr = now.getHours() + now.getMinutes() / 60;
    if (zoom.dayKey === todayKey && nowHr >= winStart && nowHr <= winEnd) {
      const yNow = yAtHr(nowHr);
      const nowLbl = `NOW ${formatCompactTime(now)}`;
      nowLine = `
        <line x1="56" y1="${yNow.toFixed(1)}" x2="${W - 4}" y2="${yNow.toFixed(1)}" stroke="${p.coral}" stroke-width="1.5"/>
        <circle cx="56" cy="${yNow.toFixed(1)}" r="3.5" fill="${p.coral}"/>
        <rect x="${W - 76}" y="${(yNow - 9).toFixed(1)}" width="72" height="18" rx="9" fill="${p.coral}"/>
        <text x="${W - 40}" y="${(yNow + 3.5).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${escapeXml(nowLbl)}</text>
      `;
    }

    const dScale = 0.88 + 0.12 * zoomT;
    const pivotX = targetCardX + targetCardW / 2;
    const pivotY = targetCardY + targetCardH / 2;
    dayLayerSvg = `<g opacity="${dayOpacity.toFixed(3)}" transform="translate(${pivotX.toFixed(1)}, ${pivotY.toFixed(1)}) scale(${dScale.toFixed(3)}) translate(${(-pivotX).toFixed(1)}, ${(-pivotY).toFixed(1)})">${lines}${existingSvg}${nowLine}</g>`;
  }

  // Hero Element: Date pill -> Day Timeline event card
  const hx = pillX + (targetCardX - pillX) * zoomT;
  const hy = pillY + (targetCardY - pillY) * zoomT;
  const hw = pillW + (targetCardW - pillW) * zoomT;
  const hh = pillH + (targetCardH - pillH) * zoomT;
  const hrx = 7 + zoomT;

  const heroFill = lerpColor(monthBaseAccent, dayAccentSoft, clamp01(zoomT * 1.35));
  const heroStroke = lerpColor(monthBaseAccent, dayAccentBorder, clamp01(zoomT * 1.35));
  const pillLblOp = clamp01((0.42 - zoomT) / 0.25);
  const dayLblOp = hw >= 130 ? clamp01((zoomT - 0.45) / 0.28) : 0;

  let heroSvg = `
    <rect x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" width="${hw.toFixed(1)}" height="${hh.toFixed(1)}" rx="${hrx.toFixed(1)}" fill="${heroFill}" stroke="${heroStroke}" stroke-width="${(0.8 + 0.7 * zoomT).toFixed(1)}"/>
  `;
  if (pillLblOp > 0.01) {
    heroSvg += `<text x="${(hx + hw / 2).toFixed(1)}" y="${(hy + hh / 2 + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" fill-opacity="${pillLblOp.toFixed(3)}" font-size="12" font-weight="700">${monthDate.getDate()}</text>`;
  }
  if (dayLblOp > 0.01) {
    const newTime = `${formatCompactTime(input.startDate)}–${formatCompactTime(input.endDate)}`;
    const durLabel = formatDurationLabel(input.startDate, input.endDate, false);
    const newTimeCompact = hw >= 360 ? `${newTime} · ${durLabel}` : newTime;
    const budget = Math.max(8, Math.floor((hw - 34) / 7.2 - newTimeCompact.length * 0.9));
    heroSvg += `
      <g opacity="${dayLblOp.toFixed(3)}">
        <circle cx="${(hx + 13).toFixed(1)}" cy="${(hy + hh / 2).toFixed(1)}" r="3.5" fill="${dayAccent}"/>
        <text x="${(hx + 23).toFixed(1)}" y="${(hy + hh / 2 + 4).toFixed(1)}" fill="${p.text}" font-size="11.2" font-weight="650">${escapeXml(truncateVisual(input.title, budget))}</text>
        <text x="${(hx + hw - 10).toFixed(1)}" y="${(hy + hh / 2 + 3.5).toFixed(1)}" text-anchor="end" fill="${dayAccent}" font-size="9.8" font-weight="600">${newTimeCompact}</text>
      </g>
    `;
  }

  // Footer stays steady at y = H - 32 across Month <-> Day!
  const footText =
    zoomT >= 0.5
      ? zoom.daySideConflict
        ? conflicts.nextFreeStart
          ? `Next free slot: ${formatShortTime(conflicts.nextFreeStart)} (press ⌘S to snap · ⌥↑/↓ ±30m)`
          : "Press ⌥↑ / ⌥↓ to shift ±30m · ⌥←/→ ±1d · ↵ save anyway"
        : dayEventCount === 0
          ? "Clear · Open day · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
          : "Clear · No conflicts · ⌥↑/↓ ±30m · ⌥←/→ ±1d · ↵ save"
      : zoom.daySideConflict
        ? "↵ Inspect Day Conflict · ⌘S Snap Free · ⌥←/→ ±1d · ⌘↵ Save"
        : "↵ Day View · ⌥←/→ ±1d · ⌥↑/↓ ±1wk · ⌘↵ Save";
  const footer = `
    <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 19}" r="3.5" fill="${accent}"/>
    <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
  `;

  const defs = `<defs><clipPath id="md-chart-clip"><rect x="0" y="54" width="${W}" height="${H - 88}"/></clipPath></defs>`;
  const clipped = `<g clip-path="url(#md-chart-clip)">${monthLayerSvg}${dayLayerSvg}${heroSvg}</g>`;

  return svgWrap(W, H, p, defs + top + clipped + footer);
}

/**
 * Smooth Target Month <-> 12-Month Horizon morph (shared 560x326 canvas).
 * Slides the 12-month horizon strip in/out at top while gliding the calendar grid
 * and summary panel between Month and Far-Out geometry.
 */
function renderMonthFarMorphSvg(
  input: VizInput,
  p: Palette,
  now: Date,
  dayEventCount: number,
  conflicts: ConflictAnalysis,
  morph: MonthFarMorphTransition,
): string {
  const W = 560;
  const H = 326;
  const farT = clamp01(morph.farT);
  const slideT = clamp01(morph.slideT);

  const hasConflict = !input.isAllDay && conflicts.overlappingTimed.length > 0;
  const monthAccent = hasConflict ? p.amber : p.indigo;
  const farAccent = hasConflict ? p.amber : p.blue;
  const accent = lerpColor(monthAccent, farAccent, farT);
  const accentSoft = lerpColor(hasConflict ? p.amberSoft : p.indigoSoft, hasConflict ? p.amberSoft : p.blueSoft, farT);
  const accentBorder = lerpColor(
    hasConflict ? p.amberBorder : p.indigoBorder,
    hasConflict ? p.amberBorder : p.blueBorder,
    farT,
  );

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

  // 12-month horizon strip sliding down from top divider
  const stripOpacity = clamp01(farT * 1.45);
  let strip = "";
  if (stripOpacity > 0.01) {
    const sx = 4;
    const sy = 50 + 12 * easeOutCubic(farT);
    const sw = W - 8;
    const gap = 4;
    const mw = (sw - gap * 11) / 12;
    const targetYm = input.startDate.getFullYear() * 12 + input.startDate.getMonth();
    const nowYm = now.getFullYear() * 12 + now.getMonth();
    strip += `<g opacity="${stripOpacity.toFixed(3)}">`;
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
        <rect x="${x.toFixed(1)}" y="${sy.toFixed(1)}" width="${mw.toFixed(1)}" height="32" rx="7" fill="${fill}" fill-opacity="${isBetween ? 0.45 : 1}" stroke="${brd}"/>
        <text x="${(x + mw / 2).toFixed(1)}" y="${(sy + 15).toFixed(1)}" text-anchor="middle" fill="${tc}" font-size="9.5" font-weight="650">${MONTH_SHORT[d.getMonth()]}</text>
        <text x="${(x + mw / 2).toFixed(1)}" y="${(sy + 26).toFixed(1)}" text-anchor="middle" fill="${isTarget ? "rgba(255,255,255,0.85)" : p.text3}" font-size="8">${showYr ? `'${String(d.getFullYear()).slice(2)}` : ""}</text>
      `;
    }
    strip += `</g>`;
  }

  // Interpolated Month grid
  const year = input.startDate.getFullYear();
  const month = input.startDate.getMonth();
  const targetDay = input.startDate.getDate();
  const targetKey = formatLocalDateOnly(input.startDate);
  const cells = getMonthCells(year, month);
  const rows = cells.length / 7;

  const calX = 4;
  const calY = 64 + (108 - 64) * farT;
  const calW = 342 + (328 - 342) * farT;
  const headerOffset = 42 + (36 - 42) * farT;
  const cellW = calW / 7;
  const mCellH = rows > 5 ? 29 : 34;
  const fCellH = rows > 5 ? 23 : 27;
  const cellH = mCellH + (fCellH - mCellH) * farT;

  const cellPosAt = (idx: number) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    return {
      cx: calX + col * cellW + cellW / 2,
      cy: calY + headerOffset + row * cellH + cellH / 2,
    };
  };

  const toIdx = cells.findIndex((c) => c.dateKey === targetKey);
  const fromIdx = cells.findIndex((c) => c.dateKey === morph.fromDayKey);
  const hasPillGlide = toIdx >= 0 && fromIdx >= 0 && toIdx !== fromIdx;

  let grid = `<text x="${calX}" y="${(calY + 14 - 2 * farT).toFixed(1)}" fill="${p.text}" font-size="${(13 - 0.5 * farT).toFixed(1)}" font-weight="650">${MONTH_NAMES[month]} ${year}</text>`;
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => {
    grid += `<text x="${(calX + i * cellW + cellW / 2).toFixed(1)}" y="${(calY + 34 - 6 * farT).toFixed(1)}" text-anchor="middle" fill="${p.text3}" font-size="${(10 - 0.5 * farT).toFixed(1)}" font-weight="600">${d}</text>`;
  });

  const pillW = 30 - 2 * farT;
  const pillH = 22 - 2 * farT;

  cells.forEach((c, idx) => {
    const { cx, cy } = cellPosAt(idx);
    const isTarget = c.inMonth && c.day === targetDay;
    if (isTarget && !hasPillGlide) {
      grid += `<rect x="${(cx - pillW / 2).toFixed(1)}" y="${(cy - pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="7" fill="${accent}"/>`;
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${c.day}</text>`;
    } else {
      grid += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" fill="${c.inMonth ? p.text2 : p.text3}" fill-opacity="${c.inMonth ? 1 : 0.28}" font-size="11.2">${c.day}</text>`;
    }
  });

  if (hasPillGlide) {
    const fPos = cellPosAt(fromIdx);
    const tPos = cellPosAt(toIdx);
    const px = fPos.cx + (tPos.cx - fPos.cx) * slideT;
    const py = fPos.cy + (tPos.cy - fPos.cy) * slideT;
    grid += `<rect x="${(px - pillW / 2).toFixed(1)}" y="${(py - pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="7" fill="${accent}"/>`;
    grid += `<text x="${px.toFixed(1)}" y="${(py + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${targetDay}</text>`;
  }

  // Right card morphing smoothly between Month (362, 68, 212) and Far (348, 110, 170)
  const rx = 362 + (348 - 362) * farT;
  const rw = W - rx - 4;
  const ry = 68 + (110 - 68) * farT;
  const rh = 212 + (170 - 212) * farT;
  const monthCardOp = clamp01(1 - farT * 2.2);
  const farCardOp = clamp01((farT - 0.35) / 0.55);
  const deltaDays = diffCalendarDays(now, input.startDate);
  const distText = formatMonthDistanceText(deltaDays);
  const timeText = input.isAllDay
    ? "All-day event"
    : `${formatShortTime(input.startDate)} – ${formatShortTime(input.endDate)}`;
  const yrHeader = year !== now.getFullYear() ? "YEAR CHECK" : "FAR HORIZON";

  const rightCard = `
    <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="12" fill="${p.surface}" stroke="${p.border}"/>
    ${
      monthCardOp > 0.01
        ? `<g opacity="${monthCardOp.toFixed(3)}">
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 24).toFixed(1)}" fill="${p.text3}" font-size="10" font-weight="600" letter-spacing="0.5">TARGET DATE</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 48).toFixed(1)}" fill="${p.text}" font-size="17.5" font-weight="700">${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[month]} ${targetDay}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 66).toFixed(1)}" fill="${accent}" font-size="11.5" font-weight="600">${escapeXml(timeText)}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 124).toFixed(1)}" fill="${p.text2}" font-size="11.5">${escapeXml(distText)}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 188).toFixed(1)}" fill="${p.text2}" font-size="10.5">${escapeXml(dayEventCount > 0 ? `${dayEventCount} other events that day` : `Calendar: ${truncate(input.calendarTitle || "Default", 16)}`)}</text>
          </g>`
        : ""
    }
    ${
      farCardOp > 0.01
        ? `<g opacity="${farCardOp.toFixed(3)}">
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 22).toFixed(1)}" fill="${p.text3}" font-size="9.5" font-weight="650" letter-spacing="0.5">${yrHeader}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 52).toFixed(1)}" fill="${accent}" font-size="26" font-weight="750" letter-spacing="-0.8">${year}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 74).toFixed(1)}" fill="${p.text}" font-size="12" font-weight="600">${DOW_SHORT[input.startDate.getDay()]}, ${MONTH_SHORT[month]} ${targetDay}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 93).toFixed(1)}" fill="${p.text2}" font-size="11">${deltaDays >= 0 ? `${deltaDays} days from today` : `${Math.abs(deltaDays)} days ago`}</text>
            <text x="${(rx + 14).toFixed(1)}" y="${(ry + 150).toFixed(1)}" fill="${p.text2}" font-size="10.5" font-weight="550">${escapeXml(timeText)}</text>
          </g>`
        : ""
    }
  `;

  const footText = input.isAllDay
    ? "⌥←/→ ±1d · ⌥↑/↓ ±1wk · ↵ Save"
    : hasConflict
      ? "↵ Inspect Day Conflict · ⌘S Snap Free · ⌥←/→ ±1d · ⌘↵ Save"
      : "↵ Day View · ⌥←/→ ±1d · ⌥↑/↓ ±1wk · ⌘↵ Save";
  const footer = `
    <rect x="4" y="${H - 32}" width="${W - 8}" height="26" rx="7" fill="${p.surface}" stroke="${p.border}"/>
    <circle cx="18" cy="${H - 19}" r="3.5" fill="${accent}"/>
    <text x="29" y="${H - 15}" fill="${p.text2}" font-size="10.8">${escapeXml(footText)}</text>
  `;

  return svgWrap(W, H, p, top + strip + grid + rightCard + footer);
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
    svg = input.monthDayZoom
      ? renderMonthDayZoomSvg(input, p, now, dayEventCount, conflicts, input.monthDayZoom)
      : renderDayTimelineSvg(input, p, now, conflicts, dayEventCount);
  } else if (!input.preferMonthView && !input.isAllDay && conflicts.overlappingTimed.length > 0 && isNearTerm) {
    kind = "conflict";
    label = "Conflict Warning";
    svg = input.monthDayZoom
      ? renderMonthDayZoomSvg(input, p, now, dayEventCount, conflicts, input.monthDayZoom)
      : input.weekDayZoom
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
  } else if (!input.preferMonthView && deltaDays === 0 && !input.isAllDay) {
    kind = "same-day";
    label = "Today Timeline";
    svg = input.monthDayZoom
      ? renderMonthDayZoomSvg(input, p, now, dayEventCount, conflicts, input.monthDayZoom)
      : input.weekDayZoom
        ? renderWeekDayZoomSvg(input, p, now, conflicts, dayEventCount, input.weekDayZoom)
        : renderDayTimelineSvg(input, p, now, conflicts, dayEventCount);
  } else if (!input.preferMonthView && isNearTerm && !input.isAllDay) {
    kind = "week-timed";
    label = "7-Day Week View";
    svg = input.weekMonthMorph
      ? renderWeekMonthMorphSvg(input, p, now, dayEventCount, conflicts, input.weekMonthMorph)
      : input.weekDayZoom
        ? renderWeekDayZoomSvg(input, p, now, conflicts, dayEventCount, input.weekDayZoom)
        : renderWeekTimedSvg(input, p, now);
  } else if (!input.preferMonthView && isNearTerm && input.isAllDay) {
    kind = "week-allday";
    label = "7-Day Strip";
    svg = input.weekMonthMorph
      ? renderWeekMonthMorphSvg(input, p, now, dayEventCount, conflicts, input.weekMonthMorph)
      : renderWeekAllDaySvg(input, p, now);
  } else if (deltaDays > 90 || input.startDate.getFullYear() > now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0)) {
    kind = "far";
    label = "12-Month Horizon";
    svg = input.monthFarMorph
      ? renderMonthFarMorphSvg(input, p, now, dayEventCount, conflicts, input.monthFarMorph)
      : input.monthDayZoom
        ? renderMonthDayZoomSvg(input, p, now, dayEventCount, conflicts, input.monthDayZoom)
        : renderFarOutSvg(input, p, now, conflicts);
  } else {
    kind = "month";
    label = "Target Month";
    svg = input.weekMonthMorph
      ? renderWeekMonthMorphSvg(input, p, now, dayEventCount, conflicts, input.weekMonthMorph)
      : input.monthDayZoom
        ? renderMonthDayZoomSvg(input, p, now, dayEventCount, conflicts, input.monthDayZoom)
        : input.monthFarMorph
          ? renderMonthFarMorphSvg(input, p, now, dayEventCount, conflicts, input.monthFarMorph)
          : renderMonthSvg(input, p, now, dayEventCount, conflicts);
  }

  const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  return { kind, label, svg, dataUri, conflicts, dayEventCount };
}

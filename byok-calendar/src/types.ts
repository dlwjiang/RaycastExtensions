export type LLMProvider = NonNullable<Preferences["provider"]>;

export interface CalendarInfo {
  id: string;
  title: string;
  source: string;
  color: string;
  isDefault: boolean;
}

export interface CalendarSelectionResult {
  calendarId?: string;
  ambiguousMatches?: CalendarInfo[];
  query?: string;
  source: "suggested" | "preference" | "default" | "none";
}

export interface ParsedEvent {
  title: string;
  startDate: string; // ISO-8601 with local offset or YYYY-MM-DD when isAllDay
  endDate: string; // ISO-8601 with local offset or YYYY-MM-DD when isAllDay (inclusive)
  isAllDay: boolean;
  location: string;
  notes: string;
  url: string;
  alertMinutes: number | null;
  suggestedCalendar: string | null;
  sourceTimezone?: string | null;
  sourceTimeSummary?: string | null;
  alternateDates?: string[];
}

export interface ExistingCalendarEvent {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
  calendarTitle: string;
  calendarColor: string;
}

export interface CreateEventPayload {
  calendarId?: string;
  calendarName?: string;
  title: string;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
  location?: string;
  notes?: string;
  url?: string;
  alertMinutes?: number[];
}

export interface CreatedEventResult {
  eventId: string;
  title: string;
  calendarId: string;
  calendarTitle: string;
  calendarSource: string;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
}

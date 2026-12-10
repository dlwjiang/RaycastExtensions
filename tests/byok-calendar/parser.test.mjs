import assert from "node:assert/strict";
import test from "node:test";
import { parseStrictDateInput, resolveCalendarSelection } from "../../byok-calendar/dist-test/date-utils.js";
import {
  buildOpenAICompatibleBody,
  extractJSONObject,
  getEffectiveModel,
  getScopedApiKey,
  normalizeParsedEvent,
  validateCustomBaseUrl,
} from "../../byok-calendar/dist-test/llm.js";
import {
  computeDayTransitionFrame,
  computeStableTimeAxis,
  computeWeekDayZoomFrame,
  detectConflicts,
  renderEventVisualization,
} from "../../byok-calendar/dist-test/viz.js";

test("extractJSONObject handles plain JSON, markdown fences, and extra prose", () => {
  const plain = extractJSONObject('{"title":"Lunch","isAllDay":false}');
  assert.equal(plain.title, "Lunch");

  const fenced = extractJSONObject('```json\n{"title":"Dentist","alertMinutes":30}\n```');
  assert.equal(fenced.title, "Dentist");
  assert.equal(fenced.alertMinutes, 30);

  const wrapped = extractJSONObject('Here is your event:\n{"title":"Flight","location":"SFO"}\nDone!');
  assert.equal(wrapped.location, "SFO");
});

test("normalizeParsedEvent rejects malformed responses and invalid dates", () => {
  assert.throws(() => normalizeParsedEvent({}, 60, null), /title/i);

  assert.throws(
    () =>
      normalizeParsedEvent(
        {
          title: "Bad bool",
          startDate: "2026-12-17T10:00:00+08:00",
          isAllDay: "false",
        },
        60,
        null,
      ),
    /boolean isAllDay/i,
  );

  assert.throws(
    () =>
      normalizeParsedEvent(
        {
          title: "Impossible date",
          startDate: "2027-02-30",
          isAllDay: true,
        },
        60,
        null,
      ),
    /invalid startDate/i,
  );

  assert.throws(
    () =>
      normalizeParsedEvent(
        {
          title: "Inverted times",
          startDate: "2026-12-17T14:00:00+08:00",
          endDate: "2026-12-17T13:00:00+08:00",
          isAllDay: false,
        },
        60,
        null,
      ),
    /not after startDate/i,
  );
});

test("normalizeParsedEvent applies default duration only when endDate is omitted", () => {
  const timed = normalizeParsedEvent(
    {
      title: "Team Sync",
      startDate: "2026-12-17T14:00:00+08:00",
      endDate: null,
      isAllDay: false,
      alertMinutes: 15,
    },
    45,
    10,
  );
  assert.equal(timed.title, "Team Sync");
  assert.equal(timed.isAllDay, false);
  assert.equal(timed.alertMinutes, 15);
  const s = new Date(timed.startDate).getTime();
  const e = new Date(timed.endDate).getTime();
  assert.equal(e - s, 45 * 60_000);

  const allDay = normalizeParsedEvent(
    {
      title: "Offsite",
      startDate: "2026-12-20",
      endDate: "2026-12-22",
      isAllDay: true,
    },
    60,
    null,
  );
  assert.equal(allDay.isAllDay, true);
  assert.equal(allDay.startDate, "2026-12-20");
  assert.equal(allDay.endDate, "2026-12-22");
  assert.equal(allDay.alertMinutes, null);
});

test("parseStrictDateInput rejects rolled-over calendar dates", () => {
  assert.equal(parseStrictDateInput("2027-02-30", true), null);
  assert.equal(parseStrictDateInput("2027-02-29T10:00:00+08:00", false), null);
  assert.equal(parseStrictDateInput("2026-04-31", true), null);

  const validLeap = parseStrictDateInput("2028-02-29", true);
  assert.ok(validLeap);
  assert.equal(validLeap.getFullYear(), 2028);
  assert.equal(validLeap.getMonth(), 1);
  assert.equal(validLeap.getDate(), 29);
});

test("getEffectiveModel resolves provider defaults, presets, OpenRouter prefixing, and overrides", () => {
  const basePrefs = {
    provider: "openai",
    modelPreset: "auto",
    model: "",
    defaultDurationMinutes: "60",
    defaultAlertMinutes: "none",
  };
  assert.equal(getEffectiveModel(basePrefs), "gpt-6-luna");
  assert.equal(getEffectiveModel({ ...basePrefs, provider: "gemini" }), "gemini-2.5-flash-lite");
  assert.equal(getEffectiveModel({ ...basePrefs, provider: "anthropic" }), "claude-haiku-4-5");
  assert.equal(getEffectiveModel({ ...basePrefs, provider: "openrouter" }), "openai/gpt-6-luna");
  assert.equal(
    getEffectiveModel({ ...basePrefs, provider: "openrouter", modelPreset: "gemini-3-flash" }),
    "google/gemini-3-flash",
  );
  assert.equal(getEffectiveModel({ ...basePrefs, provider: "openai", modelPreset: "gpt-6.1-terra" }), "gpt-6.1-terra");
  assert.equal(
    getEffectiveModel({ ...basePrefs, provider: "openai", modelPreset: "gpt-6.1-terra", model: "my-custom-id" }),
    "my-custom-id",
  );
});

test("getScopedApiKey never leaks another provider's key", () => {
  const prefs = {
    provider: "custom",
    openaiApiKey: "sk-openai-secret",
    anthropicApiKey: "sk-ant-secret",
    geminiApiKey: "AIza-secret",
    openrouterApiKey: "sk-or-secret",
    customApiKey: "",
    defaultDurationMinutes: "60",
    defaultAlertMinutes: "none",
  };
  assert.equal(getScopedApiKey(prefs), undefined);
  assert.equal(getScopedApiKey({ ...prefs, provider: "openai" }), "sk-openai-secret");
  assert.equal(getScopedApiKey({ ...prefs, provider: "gemini" }), "AIza-secret");
});

test("validateCustomBaseUrl enforces https for non-loopback hosts", () => {
  assert.equal(validateCustomBaseUrl("http://localhost:11434/v1/"), "http://localhost:11434/v1");
  assert.equal(validateCustomBaseUrl("http://127.0.0.1:8080/v1"), "http://127.0.0.1:8080/v1");
  assert.equal(validateCustomBaseUrl("https://api.groq.com/openai/v1/"), "https://api.groq.com/openai/v1");
  assert.throws(() => validateCustomBaseUrl("http://192.168.1.50:11434/v1"), /https:\/\//i);
  assert.throws(() => validateCustomBaseUrl("http://api.example.com/v1"), /https:\/\//i);
});

test("buildOpenAICompatibleBody sets reasoning_effort=none for GPT-6 and omits temperature for GPT-5", () => {
  const opts = { includeJsonFormat: true, includeTemperature: true, includeReasoningNone: true };

  const lunaBody = buildOpenAICompatibleBody("gpt-6-luna", "sys", "usr", opts);
  assert.equal(lunaBody.reasoning_effort, "none");
  assert.equal(lunaBody.temperature, 0);
  assert.deepEqual(lunaBody.response_format, { type: "json_object" });

  const gpt5Body = buildOpenAICompatibleBody("gpt-5-mini", "sys", "usr", opts);
  assert.equal(gpt5Body.reasoning_effort, undefined);
  assert.equal(gpt5Body.temperature, undefined);

  const gpt4oBody = buildOpenAICompatibleBody("gpt-4o-mini", "sys", "usr", opts);
  assert.equal(gpt4oBody.reasoning_effort, undefined);
  assert.equal(gpt4oBody.temperature, 0);
});

test("resolveCalendarSelection flags ambiguous names and resolves Title (Source) cleanly", () => {
  const calendars = [
    { id: "1", title: "Calendar", source: "iCloud", color: "#007AFF", isDefault: true },
    { id: "2", title: "Calendar", source: "Google", color: "#4285F4", isDefault: false },
    { id: "3", title: "Work", source: "Google", color: "#0F9D58", isDefault: false },
  ];

  const ambiguous = resolveCalendarSelection(calendars, null, "Calendar");
  assert.equal(ambiguous.calendarId, undefined);
  assert.equal(ambiguous.ambiguousMatches?.length, 2);

  const disambiguated = resolveCalendarSelection(calendars, null, "Calendar (Google)");
  assert.equal(disambiguated.calendarId, "2");

  const exactWork = resolveCalendarSelection(calendars, "Work", "Calendar (Google)");
  assert.equal(exactWork.calendarId, "3");
});

test("normalizeParsedEvent preserves valid sourceTimezone and deduped alternateDates", () => {
  const parsed = normalizeParsedEvent(
    {
      title: "Investor Call",
      startDate: "2026-12-15T01:00:00+08:00",
      endDate: "2026-12-15T01:30:00+08:00",
      isAllDay: false,
      sourceTimezone: "PST",
      sourceTimeSummary: "Mon, Dec 14 · 9:00 AM PST",
      alternateDates: ["2026-12-15", "2026-12-22", "2027-02-30", "2026-12-08"],
    },
    60,
    null,
  );
  assert.equal(parsed.sourceTimezone, "PST");
  assert.equal(parsed.sourceTimeSummary, "Mon, Dec 14 · 9:00 AM PST");
  assert.deepEqual(parsed.alternateDates, ["2026-12-22", "2026-12-08"]);
});

test("detectConflicts finds timed overlaps and computes next free slot", () => {
  const start = new Date(2026, 11, 11, 15, 0, 0);
  const end = new Date(2026, 11, 11, 16, 0, 0);
  const existing = [
    {
      id: "e1",
      title: "1:1 with Alex",
      startDate: new Date(2026, 11, 11, 14, 30, 0).toISOString(),
      endDate: new Date(2026, 11, 11, 15, 30, 0).toISOString(),
      isAllDay: false,
      calendarTitle: "Work",
      calendarColor: "#3B82F6",
    },
  ];
  const res = detectConflicts(start, end, false, existing);
  assert.equal(res.overlappingTimed.length, 1);
  assert.equal(res.overlappingTimed[0].overlapMinutes, 30);
  assert.ok(res.nextFreeStart);
  assert.equal(res.nextFreeStart.getHours(), 15);
  assert.equal(res.nextFreeStart.getMinutes(), 30);
});

test("renderEventVisualization routes across all modes and escapes XML safely", () => {
  const now = new Date(2026, 11, 10, 11, 57, 0);

  const sameDay = renderEventVisualization({
    title: "Call <Mom> & Dad",
    startDate: new Date(2026, 11, 10, 14, 0, 0),
    endDate: new Date(2026, 11, 10, 14, 30, 0),
    isAllDay: false,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(sameDay.kind, "same-day");
  assert.ok(sameDay.dataUri.startsWith("data:image/svg+xml;base64,"));
  assert.ok(sameDay.svg.includes("&lt;Mom&gt; &amp; Dad"));
  assert.ok(!sameDay.svg.includes("NaN"));
  assert.ok(!sameDay.svg.includes('rect x="0.5" y="0.5"'));

  const dayBeforeToday = renderEventVisualization({
    title: "Retro",
    startDate: new Date(2026, 11, 9, 14, 0, 0),
    endDate: new Date(2026, 11, 9, 15, 0, 0),
    isAllDay: false,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(dayBeforeToday.kind, "week-timed");

  const weekTimed = renderEventVisualization({
    title: "Coffee",
    startDate: new Date(2026, 11, 11, 14, 30, 0),
    endDate: new Date(2026, 11, 11, 15, 15, 0),
    isAllDay: false,
    existingEvents: [],
    appearance: "light",
    now,
  });
  assert.equal(weekTimed.kind, "week-timed");

  const weekAllDay = renderEventVisualization({
    title: "Review",
    startDate: new Date(2026, 11, 13, 0, 0, 0),
    endDate: new Date(2026, 11, 13, 0, 0, 0),
    isAllDay: true,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(weekAllDay.kind, "week-allday");

  const month = renderEventVisualization({
    title: "Dentist",
    startDate: new Date(2027, 0, 14, 10, 0, 0),
    endDate: new Date(2027, 0, 14, 11, 0, 0),
    isAllDay: false,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(month.kind, "month");

  const multiDay = renderEventVisualization({
    title: "Tokyo Trip",
    startDate: new Date(2027, 0, 18, 0, 0, 0),
    endDate: new Date(2027, 0, 23, 0, 0, 0),
    isAllDay: true,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(multiDay.kind, "multi-day");

  const crossMonth = renderEventVisualization({
    title: "Holiday",
    startDate: new Date(2026, 11, 29, 0, 0, 0),
    endDate: new Date(2027, 0, 4, 0, 0, 0),
    isAllDay: true,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(crossMonth.kind, "cross-month");

  const far = renderEventVisualization({
    title: "Passport",
    startDate: new Date(2027, 7, 12, 0, 0, 0),
    endDate: new Date(2027, 7, 12, 0, 0, 0),
    isAllDay: true,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(far.kind, "far");

  const overnight = renderEventVisualization({
    title: "Red-Eye",
    startDate: new Date(2026, 11, 11, 22, 30, 0),
    endDate: new Date(2026, 11, 12, 6, 15, 0),
    isAllDay: false,
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(overnight.kind, "overnight");

  const tz = renderEventVisualization({
    title: "Investor Call",
    startDate: new Date(2026, 11, 15, 1, 0, 0),
    endDate: new Date(2026, 11, 15, 1, 30, 0),
    isAllDay: false,
    sourceTimezone: "PST",
    sourceTimeSummary: "Mon, Dec 14 · 9:00 AM PST",
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(tz.kind, "timezone");

  const ambig = renderEventVisualization({
    title: "Dinner",
    startDate: new Date(2026, 11, 18, 19, 0, 0),
    endDate: new Date(2026, 11, 18, 20, 0, 0),
    isAllDay: false,
    alternateDates: ["2026-12-11", "2026-12-25"],
    existingEvents: [],
    appearance: "dark",
    now,
  });
  assert.equal(ambig.kind, "ambiguous");
});

test("computeStableTimeAxis keeps axis stationary on nudges and pans only past bounds", () => {
  const s1 = new Date(2026, 11, 11, 19, 0, 0);
  const e1 = new Date(2026, 11, 11, 20, 0, 0);
  const initial = computeStableTimeAxis(s1, e1, null, 8);
  assert.equal(initial.endHour - initial.startHour, 8);
  assert.ok(initial.startHour <= 19 && initial.endHour >= 20);

  // Moving ±30m / ±2h inside the window keeps the EXACT same axis reference
  const s2 = new Date(2026, 11, 11, 17, 30, 0);
  const e2 = new Date(2026, 11, 11, 18, 30, 0);
  const afterUp = computeStableTimeAxis(s2, e2, initial, 8);
  assert.strictEqual(afterUp, initial);

  const s3 = new Date(2026, 11, 11, 20, 30, 0);
  const e3 = new Date(2026, 11, 11, 21, 30, 0);
  const afterDown = computeStableTimeAxis(s3, e3, initial, 8);
  assert.strictEqual(afterDown, initial);

  // Pushing above startHour pans up cleanly
  const sOut = new Date(2026, 11, 11, initial.startHour - 1, 0, 0);
  const eOut = new Date(2026, 11, 11, initial.startHour, 0, 0);
  const panned = computeStableTimeAxis(sOut, eOut, initial, 8);
  assert.ok(panned.startHour < initial.startHour);
  assert.ok(panned.startHour <= sOut.getHours() && panned.endHour >= eOut.getHours());
});

test("renderConflictSvg uses compact 1-line layout for short overlaps and clips hatch behind text", () => {
  const now = new Date(2026, 11, 10, 11, 0, 0);
  const existingShort = [
    {
      id: "e1",
      title: "Ethan in 上海",
      startDate: new Date(2026, 11, 11, 14, 0, 0).toISOString(),
      endDate: new Date(2026, 11, 11, 15, 0, 0).toISOString(),
      isAllDay: false,
      calendarTitle: "Calendar",
      calendarColor: "#3B82F6",
    },
  ];

  const shortConflict = renderEventVisualization({
    title: "Dinner with John",
    startDate: new Date(2026, 11, 11, 14, 0, 0),
    endDate: new Date(2026, 11, 11, 15, 0, 0),
    isAllDay: false,
    existingEvents: existingShort,
    appearance: "light",
    now,
  });

  assert.equal(shortConflict.kind, "conflict");
  assert.ok(shortConflict.svg.includes('clip-path="url(#cf-clip-ex)"'));
  assert.ok(shortConflict.svg.includes('clip-path="url(#cf-clip-new)"'));
  assert.ok(!shortConflict.svg.includes("Existing ·"));
  assert.ok(!shortConflict.svg.includes("· New"));
  assert.ok(
    shortConflict.svg.indexOf('url(#cf-hatch)" clip-path="url(#cf-clip-ex)"') <
      shortConflict.svg.lastIndexOf("Ethan in 上海"),
  );
  assert.ok(
    shortConflict.svg.indexOf('url(#cf-hatch)" clip-path="url(#cf-clip-new)"') <
      shortConflict.svg.lastIndexOf("Dinner with John"),
  );

  const existingLong = [
    {
      id: "e2",
      title: "Architecture Workshop",
      startDate: new Date(2026, 11, 11, 14, 0, 0).toISOString(),
      endDate: new Date(2026, 11, 11, 16, 0, 0).toISOString(),
      isAllDay: false,
      calendarTitle: "Work",
      calendarColor: "#3B82F6",
    },
  ];
  const longConflict = renderEventVisualization({
    title: "Design Review",
    startDate: new Date(2026, 11, 11, 14, 0, 0),
    endDate: new Date(2026, 11, 11, 16, 0, 0),
    isAllDay: false,
    existingEvents: existingLong,
    appearance: "dark",
    now,
  });

  assert.equal(longConflict.kind, "conflict");
  assert.ok(longConflict.svg.includes("Existing · 2p–4p"));
  assert.ok(longConflict.svg.includes("2p–4p · New"));
});

test("single-day conflict <-> clear transition shares geometry and stages slide/split interpolation", () => {
  const now = new Date(2026, 11, 10, 13, 15, 0);
  const existing = [
    {
      id: "e1",
      title: "Ethan in 上海",
      startDate: new Date(2026, 11, 10, 14, 0, 0).toISOString(),
      endDate: new Date(2026, 11, 10, 15, 0, 0).toISOString(),
      isAllDay: false,
      calendarTitle: "Calendar",
      calendarColor: "#3B82F6",
    },
  ];
  const fromStart = new Date(2026, 11, 10, 14, 30, 0);
  const fromEnd = new Date(2026, 11, 10, 15, 30, 0);
  const toStart = new Date(2026, 11, 10, 15, 0, 0);
  const toEnd = new Date(2026, 11, 10, 16, 0, 0);

  const conflictViz = renderEventVisualization({
    title: "Dinner with John",
    startDate: fromStart,
    endDate: fromEnd,
    isAllDay: false,
    existingEvents: existing,
    appearance: "light",
    now,
  });
  const clearViz = renderEventVisualization({
    title: "Dinner with John",
    startDate: toStart,
    endDate: toEnd,
    isAllDay: false,
    existingEvents: existing,
    appearance: "light",
    now,
  });

  // Both single-day states share the exact same canvas height and NOW line
  assert.equal(conflictViz.kind, "conflict");
  assert.equal(clearViz.kind, "same-day");
  assert.ok(conflictViz.svg.includes('viewBox="0 0 560 326"'));
  assert.ok(clearViz.svg.includes('viewBox="0 0 560 326"'));
  assert.ok(conflictViz.svg.includes("NOW 1:15p"));
  assert.ok(clearViz.svg.includes("NOW 1:15p"));

  // Leaving conflict: slide vertically clear first while staying 2-col, then widen to 1-col
  const leaveEarly = computeDayTransitionFrame(
    "leave-conflict",
    0.25,
    fromStart,
    fromEnd,
    toStart,
    toEnd,
    ["e1"],
    "30m Overlap",
  );
  assert.equal(leaveEarly.splitT, 1);
  assert.ok(leaveEarly.visualStartDate.getTime() > fromStart.getTime());
  assert.ok(leaveEarly.hatchOpacity < 1);

  const leaveMid = computeDayTransitionFrame(
    "leave-conflict",
    0.65,
    fromStart,
    fromEnd,
    toStart,
    toEnd,
    ["e1"],
    "30m Overlap",
  );
  assert.equal(leaveMid.visualStartDate.getTime(), toStart.getTime());
  assert.ok(leaveMid.splitT > 0 && leaveMid.splitT < 1);
  assert.equal(leaveMid.hatchOpacity, 0);

  const midViz = renderEventVisualization({
    title: "Dinner with John",
    startDate: toStart,
    endDate: toEnd,
    isAllDay: false,
    existingEvents: existing,
    appearance: "light",
    now,
    dayTransition: leaveMid,
  });
  assert.equal(midViz.kind, "same-day");
  assert.ok(!midViz.svg.includes("NaN"));

  // Entering conflict: split columns first while still vertically clear, then slide into overlap
  const enterEarly = computeDayTransitionFrame(
    "enter-conflict",
    0.2,
    toStart,
    toEnd,
    fromStart,
    fromEnd,
    ["e1"],
    "30m Overlap",
  );
  assert.ok(enterEarly.splitT > 0);
  assert.equal(enterEarly.visualStartDate.getTime(), toStart.getTime());
  assert.equal(enterEarly.hatchOpacity, 0);

  const enterEnd = computeDayTransitionFrame(
    "enter-conflict",
    1,
    toStart,
    toEnd,
    fromStart,
    fromEnd,
    ["e1"],
    "30m Overlap",
  );
  assert.equal(enterEnd.splitT, 1);
  assert.equal(enterEnd.colorT, 1);
  assert.equal(enterEnd.hatchOpacity, 1);
  assert.equal(enterEnd.visualStartDate.getTime(), fromStart.getTime());
});

test("week <-> today zoom transition shares viewBox and stages slide/zoom cleanly", () => {
  const now = new Date(2026, 11, 10, 12, 30, 0);
  const tomorrowStart = new Date(2026, 11, 11, 14, 0, 0);
  const tomorrowEnd = new Date(2026, 11, 11, 15, 0, 0);
  const todayStart = new Date(2026, 11, 10, 14, 0, 0);
  const todayEnd = new Date(2026, 11, 10, 15, 0, 0);

  const weekViz = renderEventVisualization({
    title: "Dinner with John",
    startDate: tomorrowStart,
    endDate: tomorrowEnd,
    isAllDay: false,
    existingEvents: [],
    appearance: "light",
    now,
  });
  const dayViz = renderEventVisualization({
    title: "Dinner with John",
    startDate: todayStart,
    endDate: todayEnd,
    isAllDay: false,
    existingEvents: [],
    appearance: "light",
    now,
  });

  // Both views share the exact same 560x326 canvas
  assert.ok(weekViz.svg.includes('viewBox="0 0 560 326"'));
  assert.ok(dayViz.svg.includes('viewBox="0 0 560 326"'));

  // week-to-day: slides horizontally into today's column first, then zooms open
  const earlyIn = computeWeekDayZoomFrame(
    "week-to-day",
    0.2,
    "2026-12-10",
    "2026-12-11",
    tomorrowStart,
    tomorrowEnd,
    todayStart,
    todayEnd,
    false,
    [],
  );
  assert.ok(earlyIn.slideT > 0.5);
  assert.equal(earlyIn.zoomT, 0);

  const midIn = computeWeekDayZoomFrame(
    "week-to-day",
    0.6,
    "2026-12-10",
    "2026-12-11",
    tomorrowStart,
    tomorrowEnd,
    todayStart,
    todayEnd,
    false,
    [],
  );
  assert.equal(midIn.slideT, 1);
  assert.ok(midIn.zoomT > 0.2 && midIn.zoomT < 0.8);

  const midSvg = renderEventVisualization({
    title: "Dinner with John",
    startDate: todayStart,
    endDate: todayEnd,
    isAllDay: false,
    existingEvents: [],
    appearance: "light",
    now,
    weekDayZoom: midIn,
  });
  assert.equal(midSvg.kind, "same-day");
  assert.ok(midSvg.svg.includes('id="wd-chart-clip"'));
  assert.ok(!midSvg.svg.includes("NaN"));

  // day-to-week: zooms back out into today's column first, then slides to tomorrow
  const earlyOut = computeWeekDayZoomFrame(
    "day-to-week",
    0.35,
    "2026-12-10",
    "2026-12-11",
    todayStart,
    todayEnd,
    tomorrowStart,
    tomorrowEnd,
    false,
    [],
  );
  assert.ok(earlyOut.zoomT > 0.1 && earlyOut.zoomT < 0.9);
  assert.equal(earlyOut.slideT, 0);

  const lateOut = computeWeekDayZoomFrame(
    "day-to-week",
    0.85,
    "2026-12-10",
    "2026-12-11",
    todayStart,
    todayEnd,
    tomorrowStart,
    tomorrowEnd,
    false,
    [],
  );
  assert.equal(lateOut.zoomT, 0);
  assert.ok(lateOut.slideT > 0.5);
});

test("detectConflicts checks next-day timed events when searching for nextFreeStart", () => {
  const existing = [
    {
      id: "e1",
      title: "Late Sync",
      startDate: new Date(2026, 11, 11, 21, 0, 0).toISOString(),
      endDate: new Date(2026, 11, 11, 22, 30, 0).toISOString(),
      isAllDay: false,
      calendarTitle: "Work",
      calendarColor: "#3B82F6",
    },
    {
      id: "e2",
      title: "Midnight Maintenance",
      startDate: new Date(2026, 11, 12, 0, 0, 0).toISOString(),
      endDate: new Date(2026, 11, 12, 1, 0, 0).toISOString(),
      isAllDay: false,
      calendarTitle: "Work",
      calendarColor: "#3B82F6",
    },
  ];

  // 21:30-23:30 (2h) blocked until 22:30 -> 22:30-00:30 would collide with 00:00-01:00 next day!
  const analysis = detectConflicts(
    new Date(2026, 11, 11, 21, 30, 0),
    new Date(2026, 11, 11, 23, 30, 0),
    false,
    existing,
  );
  assert.equal(analysis.overlappingTimed.length, 1);
  assert.equal(analysis.nextFreeStart, null);
});

test("renderEventVisualization does not claim clear schedule while loading or errored", () => {
  const now = new Date(2026, 11, 10, 11, 0, 0);
  const start = new Date(2026, 11, 10, 14, 0, 0);
  const end = new Date(2026, 11, 10, 15, 0, 0);

  const loadingViz = renderEventVisualization({
    title: "Coffee",
    startDate: start,
    endDate: end,
    isAllDay: false,
    existingEvents: [],
    scheduleStatus: "loading",
    appearance: "light",
    now,
  });
  assert.ok(loadingViz.svg.includes("Checking schedule"));
  assert.ok(!loadingViz.svg.includes("Clear ·"));

  const errorViz = renderEventVisualization({
    title: "Coffee",
    startDate: start,
    endDate: end,
    isAllDay: false,
    existingEvents: [],
    scheduleStatus: "error",
    appearance: "light",
    now,
  });
  assert.ok(errorViz.svg.includes("Schedule unavailable"));
  assert.ok(!errorViz.svg.includes("Clear ·"));
});

test("7-day week view starts on Today as the first column for upcoming events", () => {
  // Friday Dec 11 -> Tomorrow is Saturday Dec 12: first column must be FRI 11, not SUN 6
  const now = new Date(2026, 11, 11, 1, 5, 0);
  const viz = renderEventVisualization({
    title: "Dinner with Bob",
    startDate: new Date(2026, 11, 12, 21, 0, 0),
    endDate: new Date(2026, 11, 12, 22, 0, 0),
    isAllDay: false,
    existingEvents: [],
    appearance: "dark",
    now,
  });

  assert.equal(viz.kind, "week-timed");
  const friIdx = viz.svg.indexOf(">FRI<");
  const satIdx = viz.svg.indexOf(">SAT<");
  const sunIdx = viz.svg.indexOf(">SUN<");
  const thuIdx = viz.svg.indexOf(">THU<");
  assert.ok(friIdx > 0 && friIdx < satIdx && satIdx < sunIdx && sunIdx < thuIdx);
  // Should not show past Sunday Dec 6
  assert.ok(!viz.svg.includes(">6<"));
  assert.ok(viz.svg.includes(">17<"));
});

test("conflicts more than a week out stay in month/far view instead of jumping into day timeline", () => {
  const now = new Date(2026, 11, 11, 1, 5, 0);

  // Sunday Dec 20 (deltaDays = 9, past the right edge of the first month row) with an overlapping event
  const monthConflict = renderEventVisualization({
    title: "Dinner with Bob",
    startDate: new Date(2026, 11, 20, 20, 0, 0),
    endDate: new Date(2026, 11, 20, 21, 0, 0),
    isAllDay: false,
    existingEvents: [
      {
        id: "e-nextwk",
        title: "Tennis",
        startDate: new Date(2026, 11, 20, 19, 30, 0).toISOString(),
        endDate: new Date(2026, 11, 20, 21, 0, 0).toISOString(),
        isAllDay: false,
        calendarTitle: "Calendar",
        calendarColor: "#3B82F6",
      },
    ],
    appearance: "dark",
    now,
  });

  assert.equal(monthConflict.kind, "month");
  assert.equal(monthConflict.conflicts.overlappingTimed.length, 1);
  assert.ok(monthConflict.svg.includes("60m Overlap"));
  assert.ok(monthConflict.svg.includes("Overlaps Tennis"));
  assert.ok(monthConflict.svg.includes("December 2026"));

  // Far-out (>90 days) with conflict stays in far view
  const farConflict = renderEventVisualization({
    title: "Dentist",
    startDate: new Date(2027, 4, 10, 14, 0, 0),
    endDate: new Date(2027, 4, 10, 15, 0, 0),
    isAllDay: false,
    existingEvents: [
      {
        id: "e-far",
        title: "Flight",
        startDate: new Date(2027, 4, 10, 13, 0, 0).toISOString(),
        endDate: new Date(2027, 4, 10, 16, 0, 0).toISOString(),
        isAllDay: false,
        calendarTitle: "Travel",
        calendarColor: "#3B82F6",
      },
    ],
    appearance: "dark",
    now,
  });

  assert.equal(farConflict.kind, "far");
  assert.equal(farConflict.conflicts.overlappingTimed.length, 1);
  assert.ok(farConflict.svg.includes("60m Overlap"));
  assert.ok(farConflict.svg.includes("Overlaps Flight"));

  // Near-term conflict (Tomorrow, deltaDays = 1) still uses single-day conflict timeline
  const nearConflict = renderEventVisualization({
    title: "Dinner with Bob",
    startDate: new Date(2026, 11, 12, 20, 0, 0),
    endDate: new Date(2026, 11, 12, 21, 0, 0),
    isAllDay: false,
    existingEvents: [
      {
        id: "e-tmrw",
        title: "Tennis",
        startDate: new Date(2026, 11, 12, 19, 30, 0).toISOString(),
        endDate: new Date(2026, 11, 12, 21, 0, 0).toISOString(),
        isAllDay: false,
        calendarTitle: "Calendar",
        calendarColor: "#3B82F6",
      },
    ],
    appearance: "dark",
    now,
  });

  assert.equal(nearConflict.kind, "conflict");
});

test("forceDayView renders single-day timeline for future dates both clear and conflicting", () => {
  const now = new Date(2026, 11, 11, 1, 5, 0);
  const start = new Date(2026, 11, 20, 20, 0, 0);
  const end = new Date(2026, 11, 20, 21, 0, 0);

  const clearDay = renderEventVisualization({
    title: "Dinner with Bob",
    startDate: start,
    endDate: end,
    isAllDay: false,
    existingEvents: [],
    appearance: "dark",
    now,
    forceDayView: true,
  });
  assert.equal(clearDay.kind, "same-day");
  assert.equal(clearDay.label, "Day Timeline");
  assert.ok(clearDay.svg.includes("8 PM"));
  assert.ok(clearDay.svg.includes("In 9 days"));
  assert.ok(!clearDay.svg.includes("NOW "));

  const conflictDay = renderEventVisualization({
    title: "Dinner with Bob",
    startDate: start,
    endDate: end,
    isAllDay: false,
    existingEvents: [
      {
        id: "e-nextwk",
        title: "Tennis",
        startDate: new Date(2026, 11, 20, 19, 30, 0).toISOString(),
        endDate: new Date(2026, 11, 20, 21, 0, 0).toISOString(),
        isAllDay: false,
        calendarTitle: "Calendar",
        calendarColor: "#3B82F6",
      },
    ],
    appearance: "dark",
    now,
    forceDayView: true,
  });
  assert.equal(conflictDay.kind, "conflict");
  assert.ok(conflictDay.svg.includes("60m Overlap"));
  assert.ok(conflictDay.svg.includes("Tennis"));
});

test("resolveCalendarSelection honors savedDefaultCalendarId and falls back cleanly if removed", () => {
  const cals = [
    { id: "c-icloud", title: "Calendar", source: "iCloud", color: "#3B82F6", isDefault: true },
    { id: "c-google", title: "Calendar", source: "Google", color: "#10B981", isDefault: false },
    { id: "c-work", title: "Work", source: "Google", color: "#8B5CF6", isDefault: false },
  ];

  // Saved default calendar ID beats system default
  const savedHit = resolveCalendarSelection(cals, null, undefined, "c-google");
  assert.equal(savedHit.calendarId, "c-google");
  assert.equal(savedHit.source, "preference");

  // Saved default calendar ID also disambiguates ambiguous LLM suggestions
  const narrowed = resolveCalendarSelection(cals, "Calendar", undefined, "c-google");
  assert.equal(narrowed.calendarId, "c-google");
  assert.equal(narrowed.source, "suggested");

  // Explicit unambiguous LLM suggestion still overrides saved default
  const explicit = resolveCalendarSelection(cals, "Work", undefined, "c-google");
  assert.equal(explicit.calendarId, "c-work");
  assert.equal(explicit.source, "suggested");

  // Missing/deleted saved calendar ID falls back gracefully to system default
  const stale = resolveCalendarSelection(cals, null, undefined, "c-deleted");
  assert.equal(stale.calendarId, "c-icloud");
  assert.equal(stale.source, "default");
});

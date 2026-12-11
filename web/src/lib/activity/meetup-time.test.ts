import { describe, expect, it } from "vitest";
import { formatSeoul, quickTimes, seoulLocalToIso, seoulPickerMax, seoulPickerMin } from "./meetup-time";

describe("meet-up times (Seoul)", () => {
  it("reads a picker value as Seoul time", () => {
    expect(seoulLocalToIso("2026-11-07T15:00")).toBe("2026-11-07T06:00:00.000Z");
    expect(seoulLocalToIso("2026-11-01T08:30")).toBe("2026-10-31T23:30:00.000Z");
  });

  it("rejects impossible or malformed values", () => {
    expect(seoulLocalToIso("2026-11-31T10:00")).toBeNull();
    expect(seoulLocalToIso("2026-11-07 15:00")).toBeNull();
    expect(seoulLocalToIso("2026-11-07T25:00")).toBeNull();
  });

  it("shows instants in Seoul time", () => {
    expect(formatSeoul("2026-11-07T06:00:00.000Z")).toBe("Sat 7 Nov, 3:00 pm");
  });

  it("starts the picker at the next hour in Seoul", () => {
    expect(seoulPickerMin(new Date("2026-11-01T15:30:00Z"))).toBe("2026-11-02T01:00");
  });
});

describe("quick meet-up times", () => {
  it("offers tomorrow at 6 pm and the coming weekend at 2 pm, in time order", () => {
    // Friday 11 Dec 2026, 10:00 in Seoul: the picker starts at 11:00. Tomorrow is Saturday.
    const friday = new Date("2026-12-11T01:00:00Z");
    expect(quickTimes("2026-12-11", seoulPickerMin(friday), seoulPickerMax(friday))).toEqual([
      { label: "Tomorrow, 2 pm", value: "2026-12-12T14:00" },
      { label: "Tomorrow, 6 pm", value: "2026-12-12T18:00" },
      { label: "Sun 13 Dec, 2 pm", value: "2026-12-13T14:00" },
    ]);
  });

  it("midweek", () => {
    // Tuesday 15 Dec, 9 pm in Seoul.
    expect(quickTimes("2026-12-15", "2026-12-15T22:00", "2027-02-13T21:00")).toEqual([
      { label: "Tomorrow, 6 pm", value: "2026-12-16T18:00" },
      { label: "Sat 19 Dec, 2 pm", value: "2026-12-19T14:00" },
      { label: "Sun 20 Dec, 2 pm", value: "2026-12-20T14:00" },
    ]);
  });

  it("goes by today's date, not by where the picker happens to start", () => {
    // 23:30 Saturday in Seoul: the picker starts at 00:00 Sunday, but tomorrow is still Sunday.
    const late = new Date("2026-12-12T14:30:00Z");
    expect(seoulPickerMin(late)).toBe("2026-12-13T00:00");
    expect(quickTimes("2026-12-12", seoulPickerMin(late), seoulPickerMax(late))).toEqual([
      { label: "Tomorrow, 2 pm", value: "2026-12-13T14:00" },
      { label: "Tomorrow, 6 pm", value: "2026-12-13T18:00" },
      { label: "Sat 19 Dec, 2 pm", value: "2026-12-19T14:00" },
    ]);
    // Even if the picker asked for more notice and started at 01:00 the day after tomorrow:
    // tomorrow's times drop out, they don't move to another day.
    expect(quickTimes("2026-12-12", "2026-12-14T01:00", "2027-02-01T00:00").map((t) => t.label)).toEqual(["Sat 19 Dec, 2 pm"]);
  });

  it("across a month and a year end", () => {
    expect(quickTimes("2026-12-31", "2026-12-31T13:00", "2027-03-01T12:00").map((t) => t.value)).toEqual(["2027-01-01T18:00", "2027-01-02T14:00", "2027-01-03T14:00"]);
  });

  it("never offers a time outside the picker's bounds", () => {
    expect(quickTimes("2026-12-11", "2026-12-11T11:00", "2026-12-12T15:00").map((t) => t.value)).toEqual(["2026-12-12T14:00"]);
    expect(quickTimes("2026-12-11", "2026-12-12T19:00", "2026-12-20T00:00").map((t) => t.value)).toEqual(["2026-12-13T14:00"]);
    expect(quickTimes("not a day", "2026-12-11T11:00", "2026-12-20T00:00")).toEqual([]);
  });
});

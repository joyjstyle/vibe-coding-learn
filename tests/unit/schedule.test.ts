import { describe, expect, it } from "vitest";
import { formatMinutes } from "@/lib/schedule";

describe("wording", () => {
  it("states estimated times", () => {
    expect(formatMinutes(90)).toBe("about 90 minutes");
    expect(formatMinutes(360, "hours")).toBe("about 6 hours");
    expect(formatMinutes(390, "hours")).toBe("about 6 hours 30 minutes");
    expect(formatMinutes(60, "hours")).toBe("about 1 hour");
  });
});

import { describe, expect, it } from "vitest";
import { activeTopAds, getTopAdDelayMs, type TopAd } from "../packages/ads/src/top-ad-rotation";

const sample: TopAd = { id: "a1", title: "Notice", durationSec: 8, expiresAt: "2027-01-01T00:00:10.000Z" };

describe("top ad rotation policy", () => {
  it("filters expired and malformed ads", () => {
    expect(activeTopAds([sample, { ...sample, id: "expired", expiresAt: "2026-01-01T00:00:00Z" }, { ...sample, id: "bad", durationSec: 0 }], Date.parse("2026-12-31T23:59:59Z")).map((ad) => ad.id)).toEqual(["a1"]);
  });

  it("uses durationSec as the normal rotation interval", () => {
    expect(getTopAdDelayMs({ id: "a", title: "A", durationSec: 4 }, 0)).toBe(4000);
  });

  it("removes an ad at expiresAt even when its duration is longer", () => {
    expect(getTopAdDelayMs(sample, Date.parse("2027-01-01T00:00:04Z"))).toBe(6000);
  });

  it("fails closed on invalid expiry timestamps", () => {
    expect(activeTopAds([{ ...sample, expiresAt: "not-a-date" }], Date.now())).toEqual([]);
  });
});

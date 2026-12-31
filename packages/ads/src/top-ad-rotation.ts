export type TopAd = {
  id: string;
  title: string;
  description?: string;
  durationSec: number;
  expiresAt?: string | number;
};

export function topAdExpiryMs(ad: TopAd): number | null {
  if (ad.expiresAt === undefined) return null;
  const value = typeof ad.expiresAt === "number" ? ad.expiresAt : Date.parse(ad.expiresAt);
  return Number.isFinite(value) ? value : 0;
}

export function activeTopAds(ads: readonly TopAd[], nowMs = Date.now()): TopAd[] {
  return ads.filter((ad) => {
    if (!ad.id || !ad.title.trim() || !Number.isFinite(ad.durationSec) || ad.durationSec <= 0) return false;
    const expiry = topAdExpiryMs(ad);
    return expiry === null || expiry > nowMs;
  });
}

export function getTopAdDelayMs(ad: TopAd, nowMs = Date.now()): number {
  const duration = Math.max(1, Math.floor(ad.durationSec * 1000));
  const expiry = topAdExpiryMs(ad);
  return expiry === null ? duration : Math.max(0, Math.min(duration, expiry - nowMs));
}

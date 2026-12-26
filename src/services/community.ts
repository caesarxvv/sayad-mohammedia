// Community catch aggregates per spot (ready to be hydrated from an anonymized backend view).

export interface SpotCommunityStats {
  reports: number;
  lastCaught: string | null;
  bySpecies?: Record<string, number>;
}

export type CommunityMap = Record<string, SpotCommunityStats>;

export function spotTotals(community: CommunityMap | null | undefined, spotId: string): SpotCommunityStats {
  if (!community || !spotId) return { reports: 0, lastCaught: null };
  const entry = community[spotId];
  if (!entry) return { reports: 0, lastCaught: null };
  return {
    reports: Number(entry.reports) || 0,
    lastCaught: entry.lastCaught ?? null,
    bySpecies: entry.bySpecies,
  };
}

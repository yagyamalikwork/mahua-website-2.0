/**
 * What `scripts/build_map.mjs` generates for each property map
 * (`lib/vann-map-art.ts`, `lib/tola-map-art.ts`). Geography only — every label
 * is copy and lives in content/.
 */
export type GeoPoint = { readonly lat: number; readonly lon: number };

/** The projection both the build and `PropertyMap` place points with — see `lib/map-projection.mjs`. */
export type MapGeo = {
  readonly lonMin: number;
  readonly latMax: number;
  readonly latRef: number;
  readonly unitsPerDegree: number;
};

export type MapArt = {
  readonly viewBox: { readonly width: number; readonly height: number };
  readonly geo: MapGeo;
  /**
   * Traced region outlines in viewBox units. `core` only where a source
   * distinguishes it; `water` only where a map draws any — Mahua Tola has
   * drawn none since 24 Dec 2026 (the Mahua team: the Irai backwaters are
   * "not that necessary as it is also not shown in the attached map", and
   * Tadoba Lake went with them by the client's ruling the same day).
   */
  readonly regions: { readonly park: string; readonly water?: string; readonly core?: string };
  /**
   * Road centre-lines in viewBox units, drawn as strokes. `local` may be "".
   * Absent on a map that draws no road at all — Mahua Tola since 21 Dec 2026,
   * whose one highway is named at the map's edge instead (client: "remove the
   * golden lines they are adding clutter").
   */
  readonly roads?: { readonly highway: string; readonly local: string };
  /**
   * Lines traced off the source that bound nothing on their own, as OPEN
   * centre-lines in viewBox units, drawn as strokes. `zones`: the white lines
   * dividing the core into its zones, edge to edge, clipped to the traced core —
   * Mahua Tola only, since 24 Dec 2026, from the Mahua team's own map (the
   * client: "The reference map has core zones marked as well with their
   * respective boundaries so we need to be on our map"). Absent on a map that
   * draws none; the build proves what they divide (scripts/lib/zones.mjs).
   */
  readonly lines?: { readonly zones: string };
  /**
   * Points measured off the source map, by name: the Pench signboard's gates
   * and label anchors; on Tola, every gate icon and zone name on the team's map
   * (24 Dec 2026) — and where its highway meets the frame's edge, which the
   * build computes from the frame it chose.
   */
  readonly measured: Readonly<Record<string, GeoPoint>>;
  /** How well the source was pinned to the real world, for the record and the tests. */
  readonly fit: {
    readonly residualsKm: Readonly<Record<string, number>>;
    readonly scaleBarRatio: number | null;
  };
};

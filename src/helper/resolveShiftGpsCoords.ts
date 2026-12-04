export type ShiftGpsCoords = {
  lat: string;
  long: string;
  accuracy: string;
};

export type ResolveShiftGpsInput = {
  shiftLogHistory?: unknown;
  shiftLogs?: unknown;
  latitude?: string | number | null;
  longitude?: string | number | null;
  gpsAccuracy?: string | number | null;
};

type ShiftLogLike = {
  status?: string;
  latitude?: unknown;
  longitude?: unknown;
  accuracy?: unknown;
  timestamp?: string;
};

export function hasValidShiftGeo(
  latitude: unknown,
  longitude: unknown
): boolean {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
}

function toCoords(
  latitude: unknown,
  longitude: unknown,
  accuracy: unknown
): ShiftGpsCoords | null {
  if (!hasValidShiftGeo(latitude, longitude)) {
    return null;
  }

  return {
    lat: String(latitude),
    long: String(longitude),
    accuracy: String(accuracy ?? 0)
  };
}

function parseShiftLogs(input: ResolveShiftGpsInput): ShiftLogLike[] {
  if (Array.isArray(input.shiftLogHistory)) {
    return input.shiftLogHistory as ShiftLogLike[];
  }

  if (!input.shiftLogs) {
    return [];
  }

  try {
    const parsed =
      typeof input.shiftLogs === 'string'
        ? (JSON.parse(input.shiftLogs) as unknown)
        : input.shiftLogs;
    return Array.isArray(parsed) ? (parsed as ShiftLogLike[]) : [];
  } catch {
    return [];
  }
}

function visitFallbackCoords(
  input: ResolveShiftGpsInput
): ShiftGpsCoords | null {
  return toCoords(input.latitude, input.longitude, input.gpsAccuracy);
}

export function resolveShiftGpsCoords(input: ResolveShiftGpsInput): {
  startCoords: ShiftGpsCoords | null;
  endCoords: ShiftGpsCoords | null;
} {
  const visitFallback = visitFallbackCoords(input);
  const sortedLogs = [...parseShiftLogs(input)].sort(
    (a, b) =>
      new Date(a.timestamp ?? 0).getTime() -
      new Date(b.timestamp ?? 0).getTime()
  );

  if (sortedLogs.length === 0) {
    return {
      startCoords: visitFallback,
      endCoords: visitFallback
    };
  }

  const startLog =
    sortedLogs.find((log) => log.status === 'START') ?? sortedLogs[0];
  const startCoords =
    toCoords(startLog?.latitude, startLog?.longitude, startLog?.accuracy) ??
    visitFallback;

  const endCandidates = sortedLogs.filter(
    (log) => log.status === 'END' || log.status === 'SUBMITTED'
  );
  const endLogWithGeo = [...endCandidates]
    .reverse()
    .find((log) => hasValidShiftGeo(log.latitude, log.longitude));
  const endLog =
    endLogWithGeo ??
    endCandidates[endCandidates.length - 1] ??
    sortedLogs[sortedLogs.length - 1];

  const endCoords =
    toCoords(endLog?.latitude, endLog?.longitude, endLog?.accuracy) ??
    visitFallback;

  return { startCoords, endCoords };
}

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

export type GraphRoom = {
  id: string;
  displayName: string;
  emailAddress?: string;
  building?: string;
  capacity?: number;
};

export type AvailabilityResult = {
  roomEmail: string;
  start: string;
  end: string;
  status: "free" | "busy" | "unknown";
  nextBusyStart?: string;
  nextBusyEnd?: string;
};

export async function graphFetch<T>(
  path: string,
  token: string,
  options?: RequestInit
): Promise<{ status: number; data?: T; error?: string; requestId?: string }> {
  const res = await fetch(`${GRAPH_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options?.headers ?? {})
    }
  });

  const requestId = res.headers.get("request-id") ?? res.headers.get("client-request-id") ?? undefined;
  if (!res.ok) {
    let error = res.statusText;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body?.error?.message) {
        error = body.error.message;
      }
    } catch {
      // ignore parse errors
    }
    return { status: res.status, error, requestId };
  }

  const data = (await res.json()) as T;
  return { status: res.status, data, requestId };
}

export function normalizeRooms(rooms: GraphRoom[]) {
  return rooms.map((room) => ({
    id: room.id,
    name: room.displayName,
    email: room.emailAddress ?? "",
    location: room.building ?? undefined,
    capacity: room.capacity ?? undefined
  }));
}

export function summarizeAvailability(
  roomEmail: string,
  start: string,
  end: string,
  scheduleItems?: Array<{ start?: { dateTime?: string }; end?: { dateTime?: string } }>
): AvailabilityResult {
  if (!scheduleItems) {
    return { roomEmail, start, end, status: "unknown" };
  }

  if (scheduleItems.length === 0) {
    return { roomEmail, start, end, status: "free" };
  }

  const next = scheduleItems.find((item) => item.start?.dateTime && item.end?.dateTime);
  return {
    roomEmail,
    start,
    end,
    status: "busy",
    nextBusyStart: next?.start?.dateTime,
    nextBusyEnd: next?.end?.dateTime
  };
}

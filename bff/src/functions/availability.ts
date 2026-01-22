import { app, HttpRequest } from "@azure/functions";
import { getBearerToken, jsonError } from "../shared/http.js";
import { graphFetch, summarizeAvailability, AvailabilityResult } from "../shared/graph.js";

type AvailabilityRequest = {
  start?: string;
  end?: string;
  roomEmails?: string[];
};

type GraphScheduleItem = {
  start?: { dateTime?: string };
  end?: { dateTime?: string };
};

type GraphSchedule = {
  scheduleId: string;
  scheduleItems: GraphScheduleItem[];
};

type GraphScheduleResponse = {
  value: GraphSchedule[];
};

app.http("availability", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "availability",
  handler: async (request: HttpRequest) => {
    const token = getBearerToken(request);
    if (!token) {
      return jsonError(401, "Missing or invalid Authorization header.");
    }

    let payload: AvailabilityRequest;
    try {
      payload = (await request.json()) as AvailabilityRequest;
    } catch {
      return jsonError(400, "Invalid JSON body.");
    }

    const start = payload.start?.trim();
    const end = payload.end?.trim();
    const roomEmails = payload.roomEmails?.filter((email) => email && email.trim().length > 0) ?? [];

    if (!start || !end || roomEmails.length === 0) {
      return jsonError(400, "start, end, and roomEmails are required.");
    }

    const body = {
      schedules: roomEmails,
      startTime: { dateTime: start, timeZone: "UTC" },
      endTime: { dateTime: end, timeZone: "UTC" },
      availabilityViewInterval: 30
    };

    const result = await graphFetch<GraphScheduleResponse>("/me/calendar/getSchedule", token, {
      method: "POST",
      body: JSON.stringify(body)
    });
    if (result.error) {
      return {
        status: result.status,
        jsonBody: { error: result.error, requestId: result.requestId }
      };
    }

    const value = result.data?.value ?? [];
    const availability: AvailabilityResult[] = roomEmails.map((email) => {
      const schedule = value.find((item) => item.scheduleId === email);
      return summarizeAvailability(email, start, end, schedule?.scheduleItems);
    });

    return { status: 200, jsonBody: { availability } };
  }
});

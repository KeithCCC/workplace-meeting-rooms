import { app, HttpRequest } from "@azure/functions";
import { getBearerToken, jsonError } from "../shared/http.js";
import { graphFetch, normalizeRooms, GraphRoom } from "../shared/graph.js";

type RoomsResponse = { value: GraphRoom[] };

app.http("rooms", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "rooms",
  handler: async (request: HttpRequest) => {
    const token = getBearerToken(request);
    if (!token) {
      return jsonError(401, "Missing or invalid Authorization header.");
    }

    const select = "id,displayName,emailAddress,building,capacity";
    const result = await graphFetch<RoomsResponse>(`/places/microsoft.graph.room?$select=${select}`, token);
    if (result.error) {
      return {
        status: result.status,
        jsonBody: { error: result.error, requestId: result.requestId }
      };
    }

    const rooms = normalizeRooms(result.data?.value ?? []);
    return { status: 200, jsonBody: { rooms } };
  }
});

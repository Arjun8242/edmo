import { NextRequest } from "next/server";
import { handleAuthentication, getSessionUser } from "./session";
import { InputValidationError, RequestError, json, requireThat } from "./http";
import { handleCampaignRequest } from "./service";

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }
  const directHost = request.headers.get("host");
  if (directHost && origin === `${request.nextUrl.protocol}//${directHost}`) {
    return true;
  }
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const forwardedHost = (request.headers.get("x-forwarded-host") ?? directHost)
    ?.split(",")[0]
    ?.trim();
  if (forwardedProto && forwardedHost) {
    return origin === `${forwardedProto}://${forwardedHost}`;
  }

  return origin === request.nextUrl.origin;
}

export async function handleRequest(request: NextRequest) {
  const method = request.method;
  const path = request.nextUrl.pathname
    .replace(/^\/api\/?/, "")
    .replace(/\/+$/, "");

  try {
    const isRead = method === "GET" || method === "HEAD";
    if (!isRead) {
      requireThat(isSameOrigin(request), 403, "Use the same site.");
    }
    const response = await handleAuthentication(request, path);
    if (response) {
      return response;
    }
    const user = await getSessionUser(request.cookies.get("session")?.value);
    requireThat(user, 401, "Sign in again.");
    requireThat(user.role === "MARKETING", 403, "Marketing access required.");

    return await handleCampaignRequest(
      user.id,
      isRead ? "GET" : method,
      path,
      isRead ? null : await request.json(),
    );
  } catch (e) {
    if (e instanceof RequestError) {
      return json(
        {
          code: e.status === 422 ? "VALIDATION_FAILED" : "REQUEST_FAILED",
          issues: e.issues,
        },
        e.status,
      );
    }
    if (e instanceof InputValidationError) {
      return json({ issues: e.issues }, 400);
    }
    if (e instanceof SyntaxError) {
      return json({ issues: [{ message: "Invalid JSON" }] }, 400);
    }
    console.error(
      "[API 500]",
      method,
      request.nextUrl.pathname,
      e instanceof Error ? e.message : "Unexpected error",
    );

    return json(
      {
        issues: [
          { message: "Request failed. Check database setup and retry." },
        ],
      },
      500,
    );
  }
}

import { NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { db } from "./db";
import { json, parseInput } from "./http";

const placeholderPattern =
  /^(replace|change|example|secret|placeholder)([-_]|$)/i;

export function sessionSecret() {
  const key = process.env.SESSION_SECRET;
  if (!key || key.length < 32 || placeholderPattern.test(key)) {
    throw Error("Missing or insecure SESSION_SECRET configuration");
  }

  return new TextEncoder().encode(key);
}

export async function getSessionUser(token?: string) {
  if (!token) {
    return null;
  }
  const session = await jwtVerify(token, sessionSecret(), {
    algorithms: ["HS256"],
    requiredClaims: ["exp", "sub"],
  }).catch(() => null);

  return session?.payload.sub
    ? db.user.findUnique({ where: { id: session.payload.sub } })
    : null;
}

export async function handleAuthentication(request: NextRequest, path: string) {
  const method = request.method;
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  if (method === "POST" && path === "auth/logout") {
    const response = json({ ok: true });
    response.cookies.set("session", "", { ...cookie, maxAge: 0 });

    return response;
  }
  if (method === "POST" && path === "auth/login") {
    const { demoAccount } = parseInput(
      z.strictObject({ demoAccount: z.enum(["marketing", "advisor"]) }),
      await request.json(),
    );
    const user = await db.user.findUniqueOrThrow({
      where: { email: demoAccount + "@example.edu" },
    });
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setExpirationTime("8h")
      .sign(sessionSecret());
    const response = json(user);
    response.cookies.set("session", token, { ...cookie, maxAge: 28800 });

    return response;
  }
}

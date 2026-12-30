import { NextResponse } from "next/server";
import { z } from "zod";
import type { Issue } from "../domain/compliance";

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export class RequestError extends Error {
  public issues: Issue[];

  constructor(
    public status: number,
    message: string,
    public field = "request",
    issues?: Issue[],
  ) {
    super(message);
    this.issues = issues ?? [{ field, message }];
  }
}

export class InputValidationError extends Error {
  constructor(public issues: { field: string; message: string }[]) {
    super("Invalid request payload.");
  }
}

export function parseInput<T>(schema: z.ZodType<T>, payload: unknown): T {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new InputValidationError(
      parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    );
  }

  return parsed.data;
}

export function requireThat(
  condition: unknown,
  status: number,
  message: string,
  field = "request",
): asserts condition {
  if (!condition) {
    throw new RequestError(status, message, field);
  }
}

export function requireNoIssues(issues: Issue[]) {
  if (issues.length > 0) {
    throw new RequestError(422, issues[0].message, issues[0].field, issues);
  }
}

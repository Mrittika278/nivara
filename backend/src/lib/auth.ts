export interface AuthenticatedCaller {
  userId: string;
  email: string;
  role: string;
  groups: string[];
  centreName?: string;
  shelterId?: string;
}

interface HttpApiEvent {
  requestContext?: {
    authorizer?: {
      jwt?: {
        claims?: Record<string, string | string[] | undefined>;
      };
    };
  };
}

/**
 * Extracts verified identity & Cognito group claims injected by
 * API Gateway HTTP API JWT Authorizer. Never trusts client-supplied role headers.
 */
export function getCaller(event: HttpApiEvent): AuthenticatedCaller | null {
  const claims = event.requestContext?.authorizer?.jwt?.claims;
  if (!claims || !claims.sub) return null;

  const rawGroups = claims["cognito:groups"];
  const groups = Array.isArray(rawGroups)
    ? rawGroups
    : typeof rawGroups === "string"
    ? rawGroups
        .replace(/^\[|\]$/g, "")
        .split(/[\s,]+/)
        .filter(Boolean)
    : [];

  return {
    userId: String(claims.sub),
    email: String(claims.email ?? ""),
    role: groups[0] ?? String(claims["custom:role"] ?? "Donor"),
    groups,
    centreName: claims["custom:centreName"]
      ? String(claims["custom:centreName"])
      : undefined,
    shelterId: claims["custom:shelterId"]
      ? String(claims["custom:shelterId"])
      : undefined,
  };
}

export function hasAnyRole(
  caller: AuthenticatedCaller,
  allowed: string[]
): boolean {
  return (
    caller.groups.some((g) => allowed.includes(g)) ||
    allowed.includes(caller.role)
  );
}

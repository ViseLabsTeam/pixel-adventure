import type { CampaignMode } from "@umbral/protocol";

function publicHostname(hostname: string) {
  const name = hostname.toLowerCase();
  if (
    !name.includes(".") ||
    name === "localhost" ||
    name.endsWith(".localhost") ||
    name.endsWith(".local") ||
    name.endsWith(".internal") ||
    name.startsWith("[")
  )
    return false;
  if (!/^\d+(?:\.\d+){3}$/.test(name)) return true;
  const octets = name.split(".").map(Number);
  if (octets.some((part) => part > 255)) return false;
  const [first, second] = octets;
  return !(
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first >= 224 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19))
  );
}

function parseOrigin(input: string) {
  try {
    const url = new URL(input);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    return url;
  } catch {
    return null;
  }
}

export function normalizeInvitationOrigin(input: string, mode: CampaignMode) {
  const url = parseOrigin(input);
  if (!url) return null;
  if (mode === "ONLINE")
    return url.protocol === "https:" && publicHostname(url.hostname)
      ? url.origin
      : null;
  const host = url.hostname.replace(/\.$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    /^127\.\d+\.\d+\.\d+$/.test(host) ||
    ["0.0.0.0", "[::]", "[::1]"].includes(host)
  )
    return null;
  return url.origin;
}

function privateIPv4(ip: unknown): ip is string {
  if (typeof ip !== "string") return false;
  const parts = ip.split(".");
  if (
    parts.length !== 4 ||
    !parts.every(
      (part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) < 256,
    )
  )
    return false;
  const [first, second] = parts.map(Number);
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

export function isLocalHost(origin: string) {
  const url = parseOrigin(origin);
  return !!url && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

// El lanzador solo informa la IP. El navegador conserva protocolo y puerto.
export function detectedInvitation(
  data: unknown,
  currentOrigin: string,
  now: number,
) {
  if (
    !isLocalHost(currentOrigin) ||
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    !("ip" in data) ||
    !privateIPv4(data.ip) ||
    !("updatedAt" in data) ||
    typeof data.updatedAt !== "number" ||
    !Number.isSafeInteger(data.updatedAt) ||
    data.updatedAt < 0 ||
    !Number.isFinite(now) ||
    Math.abs(now - data.updatedAt) > 20_000
  )
    return null;
  const url = new URL(currentOrigin);
  url.hostname = data.ip;
  return { origin: url.origin, expiresAt: data.updatedAt + 20_001 };
}

export function detectedInvitationOrigin(
  data: unknown,
  currentOrigin: string,
  now: number,
): string | null {
  return detectedInvitation(data, currentOrigin, now)?.origin ?? null;
}

export function invitationUrl(
  origin: string,
  code: string,
  mode: CampaignMode,
) {
  const normalized = normalizeInvitationOrigin(origin, mode);
  return normalized ? `${normalized}/#/join/${encodeURIComponent(code)}` : null;
}

export function chooseInvitationOrigin({
  mode,
  currentOrigin,
  configuredOrigin,
  savedOrigin,
  detectedOrigin,
}: {
  mode: CampaignMode;
  currentOrigin: string;
  configuredOrigin?: string;
  savedOrigin?: string | null;
  detectedOrigin?: string | null;
}) {
  const current = normalizeInvitationOrigin(currentOrigin, mode);
  if (current) return current;
  if (mode === "LOCAL") {
    const detected = detectedOrigin && parseOrigin(detectedOrigin);
    if (detected && privateIPv4(detected.hostname)) return detected.origin;
  }
  return (
    (mode === "ONLINE" &&
      savedOrigin &&
      normalizeInvitationOrigin(savedOrigin, mode)) ||
    (configuredOrigin && normalizeInvitationOrigin(configuredOrigin, mode)) ||
    ""
  );
}

function invitationKey(campaignId: string) {
  return `umbral.invitation.${campaignId}`;
}

export function loadInvitationOrigin(campaignId: string) {
  return localStorage.getItem(invitationKey(campaignId));
}

export function saveInvitationOrigin(
  campaignId: string,
  mode: CampaignMode,
  origin: string,
) {
  const normalized = normalizeInvitationOrigin(origin, mode);
  if (normalized) localStorage.setItem(invitationKey(campaignId), normalized);
}

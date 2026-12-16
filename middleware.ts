import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { UserRole } from "@/lib/types";
import { AUTH_COOKIE_NAME, ROLE_DEFAULT_ROUTES } from "@/lib/constants/roles";

const ROUTE_ROLES: Record<string, UserRole> = {
  "/farmer": "Farmer",
  "/transporter": "Transporter",
  "/warehouse": "WarehouseAdmin",
  "/retailer": "Retailer",
};

const K: number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function utf8ToBytes(str: string): number[] {
  const encoded = encodeURIComponent(str);
  const out: number[] = [];
  for (let i = 0; i < encoded.length; i++) {
    if (encoded[i] === "%") {
      out.push(parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      out.push(encoded.charCodeAt(i));
    }
  }
  return out;
}

function sha256(message: number[]): number[] {
  const bytes = message.slice();
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
  bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w: number[] = new Array<number>(64);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const digest: number[] = [];
  for (const v of [h0, h1, h2, h3, h4, h5, h6, h7]) {
    digest.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  }
  return digest;
}

function hmacSha256Base64Url(secret: string, data: string): string {
  let key = utf8ToBytes(secret);
  if (key.length > 64) key = sha256(key);
  const ipad: number[] = new Array<number>(64);
  const opad: number[] = new Array<number>(64);
  for (let i = 0; i < 64; i++) {
    const kb = i < key.length ? key[i] : 0;
    ipad[i] = kb ^ 0x36;
    opad[i] = kb ^ 0x5c;
  }
  const mac = sha256(opad.concat(sha256(ipad.concat(utf8ToBytes(data)))));
  let binary = "";
  for (let i = 0; i < mac.length; i++) binary += String.fromCharCode(mac[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64UrlJson<T>(value: string): T {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  let escaped = "";
  for (let i = 0; i < binary.length; i++) {
    escaped += "%" + binary.charCodeAt(i).toString(16).padStart(2, "0");
  }
  return JSON.parse(decodeURIComponent(escaped)) as T;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function verifiedRole(token: string): { role: UserRole | null; reason: string } {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return { role: null, reason: "format" };
    const [headerPart, payloadPart, signaturePart] = parts;
    const header = decodeBase64UrlJson<{ alg?: string }>(headerPart);
    if (header.alg !== "HS256") return { role: null, reason: "alg" };
    const secret = process.env.JWT_SECRET || "agri_supply_chain_prod_secret_2026_x9z";
    const expected = hmacSha256Base64Url(secret, `${headerPart}.${payloadPart}`);
    if (!timingSafeEqual(expected, signaturePart)) return { role: null, reason: "sig" };
    const payload = decodeBase64UrlJson<{ role?: UserRole; exp?: number }>(payloadPart);
    if (!payload.role || !Object.values(ROUTE_ROLES).includes(payload.role)) return { role: null, reason: "role" };
    if (!payload.exp || payload.exp * 1000 <= Date.now()) return { role: null, reason: "exp" };
    return { role: payload.role, reason: "ok" };
  } catch (err) {
    console.error("[middleware] JWT verification error:", err);
    return { role: null, reason: "err" };
  }
}

function readCookieToken(request: NextRequest): string | undefined {
  const fromApi = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (fromApi) return fromApi;
  const header = request.headers.get("cookie") || "";
  const match = header.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${AUTH_COOKIE_NAME}=`));
  if (!match) return undefined;
  const raw = match.slice(AUTH_COOKIE_NAME.length + 1);
  try { return decodeURIComponent(raw); } catch { return raw; }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const route = Object.keys(ROUTE_ROLES).find((prefix) => pathname.startsWith(prefix));
  if (!route) return NextResponse.next();

  const token = readCookieToken(request);
  const { role, reason } = token ? verifiedRole(token) : { role: null, reason: "missing" };
  if (!role) {
    const response = NextResponse.redirect(new URL(`/login?callbackUrl=${encodeURIComponent(pathname)}`, request.url));
    response.cookies.delete(AUTH_COOKIE_NAME);
    response.headers.set("x-auth-reason", reason);
    return response;
  }

  const requiredRole = ROUTE_ROLES[route];
  if (role !== requiredRole) {
    return NextResponse.redirect(new URL(ROLE_DEFAULT_ROUTES[role], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/farmer/:path*", "/transporter/:path*", "/warehouse/:path*", "/retailer/:path*"],
};

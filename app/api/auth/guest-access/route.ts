import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createGuestAccess, getGuestAccess } from "@/lib/auth";
import { authAttemptsCounter } from "@/lib/metrics";

export const runtime = "nodejs";

const GUEST_USERNAME = "pemilih";
const GUEST_PASSWORD = "smkbisahebat123";

export async function GET() {
  if (!(await getGuestAccess())) {
    return NextResponse.json(
      { error: "Login pemilih kelas 10 dan 11 diperlukan." },
      { status: 401 },
    );
  }

  return NextResponse.json({ role: "guest" });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Data login tidak valid." }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Data login tidak valid." }, { status: 400 });
  }

  const username =
    "username" in body && typeof body.username === "string"
      ? body.username.trim().toLocaleLowerCase("en-US")
      : "";
  const password = "password" in body && typeof body.password === "string" ? body.password : "";

  if (!username || !password || password.length > 64) {
    return NextResponse.json({ error: "Username dan password wajib diisi." }, { status: 400 });
  }

  const submittedHash = createHash("sha256").update(password).digest();
  const expectedHash = createHash("sha256").update(GUEST_PASSWORD).digest();
  const passwordMatches = timingSafeEqual(submittedHash, expectedHash);
  if (username !== GUEST_USERNAME || !passwordMatches) {
    authAttemptsCounter.inc({ role: "guest", result: "failure" });
    return NextResponse.json({ error: "Username atau password pemilih salah." }, { status: 401 });
  }

  await createGuestAccess();
  authAttemptsCounter.inc({ role: "guest", result: "success" });
  return NextResponse.json({ role: "guest" });
}

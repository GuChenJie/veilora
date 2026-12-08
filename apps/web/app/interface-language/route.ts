import { NextResponse } from "next/server";
import { siteOrigin } from "../site";

export async function POST(request: Request) {
  const data = await request.formData();
  const language = data.get("language");
  if (language !== "zh-CN" && language !== "en")
    return new Response(null, { status: 400 });
  const origin = new URL(siteOrigin);
  const referer = request.headers.get("referer");
  let returnTo = "/";
  if (referer && URL.canParse(referer)) {
    const previous = new URL(referer);
    if (
      previous.origin === origin.origin &&
      (previous.pathname === "/" || /^\/works\/[^/]+$/.test(previous.pathname))
    )
      returnTo = previous.pathname + previous.search;
  }
  const response = NextResponse.redirect(new URL(returnTo, origin), 303);
  response.cookies.set("veilora_language", language, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: origin.protocol === "https:",
  });
  return response;
}

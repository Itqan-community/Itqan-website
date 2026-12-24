import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "@/lib/i18n";
import { findNewsletterIssueReadUrl } from "@/lib/mailerlite";
import { parseIssueParam } from "@/lib/newsletter-issue-number";

export const dynamic = "force-dynamic";

function redirectNoStore(url: string | URL): NextResponse {
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/[locale]/newsletter/[issue]">
) {
  const { locale, issue } = await ctx.params;
  if (!hasLocale(locale)) {
    return new Response("Not found", { status: 404 });
  }

  const archive = new URL(`/${locale}/newsletter`, request.url);
  if (locale === "en") {
    return redirectNoStore(archive);
  }

  const issueNumber = parseIssueParam(issue);
  if (issueNumber === null) {
    return new Response("Not found", { status: 404 });
  }

  let target: string | null = null;
  try {
    target = await findNewsletterIssueReadUrl(issueNumber);
  } catch (error) {
    console.error(
      `Failed to resolve newsletter issue ${issueNumber}:`,
      error
    );
  }

  return redirectNoStore(target ?? archive);
}

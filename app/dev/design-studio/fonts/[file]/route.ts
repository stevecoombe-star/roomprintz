import { readFile } from "node:fs/promises";
import path from "node:path";

import { notFound } from "next/navigation";

import { assertDesignStudioDevelopmentOnly } from "../../../dev-only";

export const dynamic = "force-dynamic";

function fontResponse(bytes: Buffer, type: string): Response {
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ file: string }> },
): Promise<Response> {
  assertDesignStudioDevelopmentOnly();
  const { file } = await context.params;
  switch (file) {
    case "quicksand-medium.woff2":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/quicksand/Quicksand-Medium.woff2")),
        "font/woff2",
      );
    case "quicksand-semibold.woff2":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/quicksand/Quicksand-SemiBold.woff2")),
        "font/woff2",
      );
    case "dm-sans.woff2":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/dm-sans/DMSans[opsz,wght].woff2")),
        "font/woff2",
      );
    case "inter-variable.woff2":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/inter/InterVariable.woff2")),
        "font/woff2",
      );
    case "lato-regular.ttf":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/lato/Lato-Regular.ttf")),
        "font/ttf",
      );
    case "lato-medium.ttf":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/lato/Lato-Medium.ttf")),
        "font/ttf",
      );
    case "lato-semibold.ttf":
      return fontResponse(
        await readFile(path.join(process.cwd(), "brand/fonts/lato/Lato-SemiBold.ttf")),
        "font/ttf",
      );
    default:
      notFound();
  }
}

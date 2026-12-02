import { readFile } from "node:fs/promises";
import path from "node:path";

import { assertDesignStudioDevelopmentOnly } from "../../dev-only";

export const dynamic = "force-dynamic";

const WORDMARK_FILE = "brand/logos/VibodeLogo.svg";

export async function GET(): Promise<Response> {
  assertDesignStudioDevelopmentOnly();
  const bytes = await readFile(path.join(process.cwd(), WORDMARK_FILE));
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

import { mkdirSync } from "node:fs";
import path from "node:path";
import { writeBarcodeVideo } from "./barcode-video.mjs";
import { BARCODE_VIDEO, FAKE_URL, SCANNED_ISBN } from "./constants.mjs";

/**
 * Before any test: the fake camera's video (a book barcode), and the fake
 * Supabase's requests put back as they started (a fake reused from an earlier
 * local run still has that run's requests).
 */
export default async function globalSetup() {
  mkdirSync(path.dirname(BARCODE_VIDEO), { recursive: true });
  writeBarcodeVideo(BARCODE_VIDEO, SCANNED_ISBN);
  // The fake is normally up by now (webServer starts first); if it isn't, it starts fresh anyway.
  await fetch(`${FAKE_URL}/__reset`, { method: "POST" }).catch(() => undefined);
}

import { ImageResponse } from "next/og";
import { AppIconArt } from "@/lib/app-icon";

const SIZES: Record<string, { px: number; padding: number }> = {
  "192": { px: 192, padding: 0 },
  "512": { px: 512, padding: 0 },
  // Maskable icons need the art inside the central safe zone.
  maskable: { px: 512, padding: 96 },
};

export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_request: Request, { params }: RouteContext<"/pwa-icon/[size]">) {
  const { size } = await params;
  const spec = SIZES[size];
  if (!spec) return new Response("Not found", { status: 404 });
  return new ImageResponse(<AppIconArt size={spec.px} padding={spec.padding} />, { width: spec.px, height: spec.px });
}

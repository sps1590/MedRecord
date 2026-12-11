import { ImageResponse } from "next/og";
import { AppIconArt } from "@/lib/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  // iOS rounds the corners itself, so fill the whole square.
  return new ImageResponse(<AppIconArt size={180} padding={18} />, size);
}

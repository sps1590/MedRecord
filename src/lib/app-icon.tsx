/** The app icon drawn for ImageResponse (PNG icons for phones and the install prompt). */
export function AppIconArt({ size, padding = 0 }: { size: number; padding?: number }) {
  const inner = size - padding * 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #1a9e9a, #16708f)",
        borderRadius: padding ? 0 : size * 0.22,
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 32 32">
        <path d="M10 7.5h8.5l4 4V24a1.5 1.5 0 0 1-1.5 1.5H10A1.5 1.5 0 0 1 8.5 24V9A1.5 1.5 0 0 1 10 7.5Z" fill="#fff" />
        <path d="M18.5 7.5v3a1 1 0 0 0 1 1h3" fill="none" stroke="#167a8a" strokeWidth={1.2} />
        <path
          d="M10.5 18.5h2.6l1.4-3.2 2.2 6 1.6-2.8h2.2"
          fill="none"
          stroke="#16858a"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

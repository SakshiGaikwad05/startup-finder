import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Daily Startup Finder: Startups Hiring for People Like You";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#131210",
          padding: "72px 84px",
          color: "#f4f2ee",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -180,
            right: -120,
            width: 700,
            height: 700,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(34,93,220,0.42), transparent 66%)",
            display: "flex",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 62,
              height: 62,
              borderRadius: 18,
              background: "linear-gradient(135deg, #3a77f0, #1c4bb5)",
            }}
          >
            <div
              style={{
                display: "flex",
                width: 20,
                height: 20,
                borderRadius: 4,
                background: "#ffffff",
                transform: "rotate(45deg)",
              }}
            />
          </div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, letterSpacing: -0.5 }}>
            Daily Startup <span style={{ color: "#93bcfd" }}>Finder</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 26, maxWidth: 900 }}>
          <div style={{ display: "flex", fontSize: 20, letterSpacing: 4, color: "#93bcfd", fontWeight: 700 }}>
            YOUR DAILY SIGNAL
          </div>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.04, letterSpacing: -3 }}>
            Startups hiring for people like you.
          </div>
          <div style={{ display: "flex", fontSize: 27, lineHeight: 1.35, color: "#b6b1a8" }}>
            A daily shortlist with verified openings and the reason for every match.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 20, color: "#9a958c" }}>
          <div style={{ display: "flex", width: 10, height: 10, borderRadius: 999, background: "#10b981" }} />
          No sign-up · Resume read once, never stored · Free to use
        </div>
      </div>
    ),
    { ...size }
  );
}

import { ImageResponse } from "next/og";

export const alt =
  "Talk2Me — Practice speaking English out loud with native accents, mock interviews, and offline drills";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#050914",
          padding: "42px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#0C1426",
            borderRadius: "36px",
            border: "2px solid #C9A962",
            padding: "56px 64px",
          }}
        >
          {/* Top brand row */}
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <div
              style={{
                width: "68px",
                height: "68px",
                borderRadius: "18px",
                backgroundColor: "#14223E",
                border: "2px solid #D8BE82",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              <div
                style={{
                  width: "6px",
                  height: "20px",
                  borderRadius: "4px",
                  backgroundColor: "#D8BE82",
                  display: "flex",
                }}
              />
              <div
                style={{
                  width: "6px",
                  height: "36px",
                  borderRadius: "4px",
                  backgroundColor: "#D8BE82",
                  display: "flex",
                }}
              />
              <div
                style={{
                  width: "6px",
                  height: "26px",
                  borderRadius: "4px",
                  backgroundColor: "#D8BE82",
                  display: "flex",
                }}
              />
              <div
                style={{
                  width: "6px",
                  height: "16px",
                  borderRadius: "4px",
                  backgroundColor: "#D8BE82",
                  display: "flex",
                }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: "42px",
                  fontWeight: 800,
                  color: "#F4F2EC",
                  letterSpacing: "-0.02em",
                  display: "flex",
                }}
              >
                Talk2Me
              </div>
              <div
                style={{
                  fontSize: "20px",
                  fontWeight: 600,
                  color: "#D8BE82",
                  display: "flex",
                }}
              >
                Free English Speaking Practice
              </div>
            </div>
          </div>

          {/* Main Headline */}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div
              style={{
                fontSize: "62px",
                fontWeight: 800,
                color: "#F4F2EC",
                lineHeight: 1.12,
                letterSpacing: "-0.03em",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <span>Practice speaking English</span>
              <span style={{ color: "#D8BE82" }}>
                out loud, with confidence.
              </span>
            </div>
            <div
              style={{
                fontSize: "26px",
                color: "#CBD5E1",
                display: "flex",
              }}
            >
              No account needed · Built for global calls, interviews &amp; everyday fluency
            </div>
          </div>

          {/* Feature Pills */}
          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
            {[
              "Native Accents",
              "Mock Interviews",
              "Teleprompter",
              "100% Offline Drills",
            ].map((label) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  padding: "14px 26px",
                  borderRadius: "999px",
                  backgroundColor: "#14223E",
                  border: "1.5px solid #C9A962",
                  color: "#F4F2EC",
                  fontSize: "22px",
                  fontWeight: 700,
                }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}

import { ImageResponse } from "next/og";

export const alt = "Convo — Private Real-Time Messaging, Calls, Channels & Reels";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background:
            "linear-gradient(135deg, #0ea5a0 0%, #008f76 48%, #064e4b 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div
            style={{
              width: "76px",
              height: "76px",
              borderRadius: "22px",
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.22)",
            }}
          >
            <svg width="48" height="48" viewBox="0 0 64 64" fill="none">
              <path
                d="M44.5 22.8A16.5 16.5 0 0 0 15.8 31.2c0 1.9 1.6 3.5 3.5 3.5h3.2c1.8 0 3.3-1.4 3.5-3.2a8.2 8.2 0 0 1 13.7-5.4c1.4 1.2 3.5 1.1 4.7-.3l.1-.1a3.4 3.4 0 0 0 0-4.9Z"
                fill="#008f76"
              />
              <path
                d="M15.8 33.4A16.5 16.5 0 0 0 43.2 43.5l5.4 2.7a1.5 1.5 0 0 0 2.1-1.7l-1.4-5.2a3.3 3.3 0 0 0-5.4-1.6 8.2 8.2 0 0 1-13.9-4.5c-.2-1.8-1.7-3.2-3.5-3.2h-7.2c-1.9 0-3.5 1.5-3.5 3.4Z"
                fill="#0ea5a0"
              />
              <circle cx="44.8" cy="31.5" r="3.8" fill="#25d366" />
            </svg>
          </div>
          <span style={{ fontSize: "38px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Convo
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "900px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Private messaging, calls, channels &amp; reels.
          </div>
          <div style={{ fontSize: "26px", color: "rgba(255,255,255,0.86)", lineHeight: 1.4 }}>
            Fast real-time conversations with end-to-end encryption, voice &amp; video calls, and custom illustrated themes.
          </div>
        </div>

        <div style={{ display: "flex", gap: "14px", fontSize: "20px" }}>
          {["Encrypted Chats", "Voice & Video Calls", "Status & Reels", "Broadcast Channels"].map(
            (pill) => (
              <div
                key={pill}
                style={{
                  padding: "10px 20px",
                  borderRadius: "999px",
                  background: "rgba(255,255,255,0.16)",
                  border: "1px solid rgba(255,255,255,0.28)",
                }}
              >
                {pill}
              </div>
            )
          )}
        </div>
      </div>
    ),
    size
  );
}

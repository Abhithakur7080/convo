<h1 align="center" style="font-size: 36px;"><img src="https://github.com/Abhithakur7080/convo/assets/119639453/7c1fda02-5125-479f-bc91-4b5b457eafde" width="30"/> CONVO</h1>

# Convo

A **full-screen Discord & WhatsApp-inspired encrypted chat app** where registered members can **message any other registered person directly** (one click from the sidebar — just like Discord Direct Messages), chat in **Group Channels**, post **24h Status updates**, and share **Reels**, all with **AES-256-GCM End-to-End Encryption**.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` — you will be directed to `/login`. Sign up with a new account or click any of the **3 dummy accounts** (password: `password123`):

| Name | Email | Password |
| --- | --- | --- |
| Aarav Sharma | `aarav@convo.local` | `password123` |
| Maya Patel | `maya@convo.local` | `password123` |
| Kabir Verma | `kabir@convo.local` | `password123` |

## End-to-End Encryption (Web Crypto API)

- **Algorithm:** `AES-256-GCM` with a fresh random 96-bit IV per message and per uploaded image (`src/lib/e2ee.ts`).
- **Zero-Plaintext Server:** `./data/convo-db.json` and `public/uploads/*.bin` store **only ciphertext** (`text` is always `""` on encrypted messages, and channel previews show `Encrypted message` / `Encrypted photo`).
- **Private Room Keys:** Click the **Lock / Fingerprint** pill in any channel header to:
  - Verify the active SHA-256 key fingerprint (`XXXX-XXXX`).
  - Set a custom passphrase (derived via `PBKDF2-SHA256`, 100,000 iterations).
  - Generate a random 256-bit room key.
  - Copy an encrypted invite link (`/?channel=<id>#key=<base64url>`). Because URL `#fragments` are never sent in HTTP requests, the server never sees your key.

## Default Channels

Starts clean (zero demo users and zero fake messages) with 4 public channels stored in `./data/convo-db.json`:

- **General** — Open global chat for everyone
- **Tech & Code** — Share builds, questions, bugs, and ideas
- **Random** — Casual talk, memes, music, and everything else
- **Announcements** — Updates and community highlights

Anyone can create additional public channels using the **`+`** button in the sidebar.

## API Endpoints

- `GET /api/channels` — List all public channels + live online count
- `POST /api/channels` — Create a new public channel
- `GET /api/channels/[channelId]/messages` — Fetch messages in a channel
- `POST /api/channels/[channelId]/messages` — Post a message (optimistic + live SSE broadcast)
- `GET /api/events` — Public SSE stream (`forum:message`, `forum:channel`, `forum:presence`)
- `POST /api/upload` — Upload an image attachment (PNG/JPEG/WebP/GIF, max 5 MB)
- `POST /api/contact` — Submit feedback or support message

## gRPC Server (`proto/chat.proto`)

```bash
npm run grpc
```

Exposes `convo.forum.v1.ForumService` (`ListChannels`, `ListMessages`, `SendMessage`, and server-streaming `StreamMessages`) on `0.0.0.0:50051`.

## Scripts

- `npm run dev` — Start Next.js dev server
- `npm run grpc` — Start standalone gRPC server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint 9 flat config (`eslint .`)
- `npm run build` — Production build
- `npm start` — Start production server

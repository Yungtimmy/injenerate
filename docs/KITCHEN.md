# Saved characters and Kitchen

The studio can save a character, and a download also records that combination. Kitchen at `/kitchen` is the admin gallery of those rows.

## Architecture choice

The v1 app was a static export. Saving and Kitchen now run as a Next.js server on Vercel:

- `POST /api/characters` validates the selection against `src/data/manifest.json`, rate-limits, and writes the document.
- Kitchen pages check the admin session on the server before any saved character is loaded.
- The Firebase service account stays on the server. The browser never receives it.

Cloud Firestore holds the saved characters. Firebase Authentication signs Kitchen admins in. Firestore security rules deny client reads and writes of saved characters. The Admin SDK bypasses those rules only after the server has validated the save or confirmed the admin session.

If the Firebase env vars are missing, `/studio` still works. Save and download still composite the PNG. The save request fails with a toast.

Firebase Storage needs the paid Blaze plan, so previews stay in Firestore as compressed WebP images. A custom background upload is stored in a sibling document so each document stays under the 1 MiB limit.

## Schema

`saved_characters/{id}`

| field | meaning |
|---|---|
| `id` | SHA-256 of visitor id and combination |
| `visitorId` | anonymous id kept in the browser |
| `comboKey` | trait picks + background (+ upload fingerprint) |
| `pick` | every trait category |
| `backgroundId` | catalog background, or `bg-upload` |
| `name` | optional visitor name, up to 80 characters |
| `source` | `save` or `download` |
| `previewBytes` | compressed composite preview for Kitchen |
| `hasUpload` | true when a custom background was stored |
| `createdAt` / `updatedAt` | first save and latest save |

The document id is derived from visitor and combination, so saving the same character twice updates that document. If the first write came from Download and the same visitor later taps Save, `source` becomes `save`. A later download does not change a `save` document back to `download`.

`saved_character_uploads/{id}` stores the custom background image for that character.

`admins/{uid}` lists Firebase Auth user ids that may open Kitchen.

`save_rate_limits/{visitorId}` counts new combinations per visitor per hour.

## Security rules

`firestore.rules` denies all client access to saved characters, uploads, and rate-limit documents. An authenticated admin may read only their own `admins/{uid}` document. Clients cannot write admin records.

The Next.js server validates every save against the manifest before the Admin SDK writes.

Abuse protection: 30 new combinations per visitor per hour, plus payload size caps.

## Environment variables

| name | where | purpose |
|---|---|---|
| `FIREBASE_PROJECT_ID` | server | Firebase project id |
| `FIREBASE_CLIENT_EMAIL` | server | service account email |
| `FIREBASE_PRIVATE_KEY` | server | service account private key, with `\n` for newlines |
| `FIREBASE_API_KEY` | server | Web API key used by the Kitchen login route |

Never put the service account key in a `NEXT_PUBLIC_` variable.

Optional emulator vars: `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`.

## Create an admin

1. Create a Firebase project. This repo does not create one.
2. Enable Cloud Firestore and Email/Password sign-in.
3. Create a service account key and set the env vars above.
4. In Authentication, add a user with email and password. Turn off public sign-ups if you do not want visitors creating accounts.
5. Copy that user's UID and create the admin document:

```
admins/{uid}
```

The document can be empty, or hold `{ "email": "admin@example.com" }`. Create it in the Firebase console. Clients cannot write this collection.

6. Deploy `firestore.rules` when you choose to. This change does not deploy.
7. Open `/kitchen` and sign in with that email and password.

## Local emulator

```bash
npx firebase emulators:start --only auth,firestore --project demo-injenerate
```

Then set the emulator vars from `.env.example` in `.env.local` and run `npm run dev`. Create an emulator user and an `admins/{uid}` document before signing in to Kitchen.

# Google Drive setup

Drawings and documents are stored in Google Drive, with **one or more Google accounts per project**. The application keeps only
the details (drawing number, revision, who uploaded, approvals, the Drive file reference) in its database. The files
themselves live only in that project's Google Drives; they are never kept on the Server or in the database.

The Server needs **one** "OAuth client" from Google Cloud. With it, the Principal Admin (or someone they allow)
connects each project to its own Google accounts. You set up the OAuth client once; after that, connecting a project takes a minute.

Nobody else ever needs a project's Google password: people use the Admin app, and the Server fetches files for them.

---

## What you need

| Item | Value |
| --- | --- |
| Google Cloud API | **Google Drive API** |
| OAuth client type | **Web application** |
| Scopes | `https://www.googleapis.com/auth/drive.file`, `openid`, `email` |
| Local redirect URI | `http://localhost:4000/api/v1/storage/google/callback` |
| Live redirect URI | `https://architect-management-arqc.onrender.com/api/v1/storage/google/callback` (the Render Server address, see step 4) |
| Encryption | `STORAGE_TOKEN_KEY`: 64 hex characters (AES-256-GCM key for the saved Google sign-ins) |
| Extra packages | None. `google-auth-library` is already in `Server/package.json`. |

### Environment variables (Server)

| Name | Required | What it is |
| --- | --- | --- |
| `GOOGLE_OAUTH_CLIENT_ID` | Yes | The OAuth client's Client ID (ends in `.apps.googleusercontent.com`). |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Yes | The OAuth client's Client secret. Secret. |
| `GOOGLE_OAUTH_REDIRECT_URI` | Yes | Exactly one of the redirect URIs above, matching the Server it is set on. |
| `STORAGE_TOKEN_KEY` | Yes | 64 hex characters. Secret. Never change it once a project is connected. |
| `ADMIN_APP_URL` | Live only | Where the Admin app runs, e.g. `https://<your-admin>.vercel.app`. Google returns the Principal Admin there. Defaults to the first `CORS_ORIGINS` entry. |
| `STORAGE_DRIVER` | No | `google` (default). `fake` keeps files in memory and is for automated tests only. |
| `UPLOAD_MAX_BYTES_CEILING` | No | Hard upper limit for one file in bytes (default 500 MB). The everyday limit, 100 MB to start, is edited in the app. |

Until all four required values are set, the project page says *"Google Drive has not been set up on the Server yet"*
and the Connect button stays disabled.

---

## 1. Create a Google Cloud project

1. Open <https://console.cloud.google.com/> and sign in with the company Google account that will own the setup
   (it does not need to be one of the project accounts).
2. Open the project picker at the top → **New project**. Name it `Aditya Constructions Admin` → **Create**.
3. Make sure the new project is selected in the picker.

## 2. Turn on the Google Drive API

1. Open <https://console.cloud.google.com/apis/library/drive.googleapis.com>.
2. Click **Enable**.

## 3. Set up the sign-in screen (Google Auth Platform)

1. Open <https://console.cloud.google.com/auth/overview> → **Get started**.
2. **App information**: app name `Aditya Constructions`, user support e-mail: yours.
3. **Audience**: **External** (project accounts are usually separate Gmail or Workspace accounts).
4. **Contact information**: your e-mail. Agree to the policy → **Create**.
5. **Data Access** → **Add or remove scopes**. Tick only:
   - `.../auth/drive.file` – *See, edit, create and delete only the specific Google Drive files you use with this app*
   - `openid`
   - `.../auth/userinfo.email`

   → **Update** → **Save**. The app never sees the rest of anyone's Drive: only the folders and files it creates.
6. **Branding** (optional): add the logo and the home page address.
7. **Audience** → **Publish app** so the status is **In production**.
   - While the app is in *Testing*, Google expires every saved sign-in after 7 days, and each project would need
     reconnecting every week. Do not leave it in Testing.
   - `drive.file` is not a "sensitive" or "restricted" scope, so Google does not require a security review. Until branding
     is verified, Google may show *"Google hasn't verified this app"* on the sign-in screen; the Principal Admin clicks
     **Advanced → Go to Aditya Constructions (unsafe)** to continue. This is expected for an internal tool.

## 4. Create the OAuth client

1. **Clients** → **Create client**.
2. Application type: **Web application**. Name: `Admin Server`.
3. **Authorised JavaScript origins**: leave empty (the browser never talks to Google directly).
4. **Authorised redirect URIs** → add both, exactly, without a trailing slash:

   ```
   http://localhost:4000/api/v1/storage/google/callback
   https://architect-management-arqc.onrender.com/api/v1/storage/google/callback
   ```

   The second one is the live Server on Render (the address the Admin app's `vercel.json` forwards `/api` to). If the
   Server moves to its own domain later, add `https://<that domain>/api/v1/storage/google/callback` here as well and
   change `GOOGLE_OAUTH_REDIRECT_URI` on Render.
5. **Create**. Copy the **Client ID** and **Client secret**. If Google offers the JSON file, keep it somewhere private;
   never put it in the project folder or in Git.

## 5a. Put the values in the local Server (`Server/.env`)

```
GOOGLE_OAUTH_CLIENT_ID=<the Client ID>
GOOGLE_OAUTH_CLIENT_SECRET=<the Client secret>
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:4000/api/v1/storage/google/callback
```

`STORAGE_TOKEN_KEY` is already filled in by `npm run setup` (it is in your `Server/.env` now). Then restart the Server
(`npm run dev` from the `Architect` folder). `Server/.env` is git-ignored; never commit it.

## 5b. Put the values on the live Server (Render)

In the Render dashboard → the Server service → **Environment**, add:

```
GOOGLE_OAUTH_CLIENT_ID=<the Client ID>
GOOGLE_OAUTH_CLIENT_SECRET=<the Client secret>
GOOGLE_OAUTH_REDIRECT_URI=https://architect-management-arqc.onrender.com/api/v1/storage/google/callback
STORAGE_TOKEN_KEY=<a NEW 64-hex key for production>
ADMIN_APP_URL=https://<the Admin app address on Vercel>
```

Make the production key on your own computer and paste it into Render (do not reuse the local one):

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Also run the new database migrations on the live database (`npm run db:deploy` in `Server`, as for earlier releases).

**Keep `STORAGE_TOKEN_KEY` safe.** Store a copy with your database backups (but separately from them). Without it, the
saved sign-ins cannot be read and every project must be reconnected. Changing it has the same effect.

## 6. Connect the first project

1. Sign in to the Admin app as the **Principal Admin**.
2. **Drawings & Documents** → choose the project → **Connect Google Drive** (or **Projects** → the project →
   **File storage** card). Each project is connected separately.
3. Google opens. Choose (or sign in to) **that project's Google account**, then allow access.
4. You return to the page you started from with *"Google Drive connected"*. The project's **File storage** card now shows the account e-mail and how much storage is used.
5. In that Google account's Drive you will find:

   ```
   AC-001 – <project name>/
     Drawings/
       Architectural/  Structural/  Civil/  Electrical/  Plumbing/  HVAC/  Fire Fighting/  Interior/  Landscape/  IT / ELV/ …
     Documents/
     Transmittals/
   ```

6. Open **Drawings & Documents**, choose the project, and upload a small PDF to confirm everything works.

## What the integration does

- **Connect / Reconnect / Check connection / Disconnect** on the project's *File Storage* card. The Principal Admin
  sees these buttons and the account details, and can allow others: **Projects → the project → Team → ⋯ → Permissions →
  Manage Google Drive storage**, or through a role. Only a Principal Admin can give or take away this permission. The
  Server refuses everyone else, whatever the browser sends.
- **Secure sign-in**: one-time `state` (only its hash is stored, valid 10 minutes, bound to the person who
  started it) and PKCE. The refresh token is encrypted with AES-256-GCM using `STORAGE_TOKEN_KEY` and never leaves the
  Server. Access tokens are fetched when needed and refreshed automatically by Google's library.
- **Several accounts per project**: *Add Another Google Drive* opens Google's account chooser; the account you sign in to
  there is the one that is connected (never the Google Cloud owner's account by default). One account is the **Primary**:
  new files go there. Changing the Primary affects later uploads only; nothing is moved.
- **Every file remembers its account** and is always opened from it. Keep old accounts connected. *Turn off new uploads*
  keeps an account for its old files only. *Reconnect* accepts only that same Google account.
- **Disconnect** is refused while the account holds files of the project. If the same Google account is used by another
  project, disconnecting it here does not affect that project.
- **Older files**: files uploaded before several accounts were possible are linked to an account only when the history
  proves it. Otherwise the card says so, and *Check Connection* asks Google which account really holds them.
- **Folders**: created automatically on connect, and re-created by *Check connection* if someone deletes one in Drive.
- **Storage space**: the card shows used and free space of that Google account (checked at most every 30 minutes, and on
  every Check connection). It warns from 85% and strongly from 95%. People who upload are told when it is almost full.
  An upload that would not fit is refused before any data is sent.
- **Uploads**: resumable, sent in 8 MB pieces from the browser through the Server straight into Drive. The Server never
  holds a whole file in memory or on disk. A drawing record is only created after Drive confirms the complete file.
- **Viewing and downloading**: always through the Server with a single-use, one-minute link, after a fresh permission
  check. Drive links are never given out, and no file is shared publicly.
- **Move to Trash**: deleting a document in the app moves its files to that account's Google Drive Trash, where they can
  be recovered for 30 days.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| *Google Drive has not been set up on the Server yet* | One of the four required values is missing. Check `Server/.env` (or Render), restart the Server. |
| Google shows `redirect_uri_mismatch` | The redirect URI in Google Cloud (step 4) and `GOOGLE_OAUTH_REDIRECT_URI` must match exactly: `http` vs `https`, port, no trailing slash. |
| Google shows `access_denied` / *app is in testing* | Publish the app (step 3.7), or add the account as a test user. |
| *Needs reconnecting* | The account's password changed or access was removed. Click **Reconnect** and sign in with the same account. |
| *That is a different Google account* | To reconnect, choose the same account as before. For a new account use **Add Another Google Drive**. |
| *Storage is almost full / full* | Add another Google Drive and set it as Primary, or free up space in that account and click **Check Connection**. |
| Every project needs reconnecting after 7 days | The app is still in *Testing*. Publish it (step 3.7), then reconnect once. |

## Good to know

- Do not move or rename the app's folders in Drive by hand, and do not share them publicly.
- *Disconnect* never deletes anything in Google Drive.
- Malware: the app only accepts PDF, DWG, DXF, DOC, DOCX, XLS, XLSX, JPG, JPEG, PNG and WEBP, and checks each file's
  real type from its first bytes (a renamed `.exe` is refused). Google Drive scans stored files for viruses; a file
  Google flags as harmful is refused on download (the app never overrides that), and the person sees a clear message.
  See `Server/README.md` → *Uploads and malware* for the full plan.

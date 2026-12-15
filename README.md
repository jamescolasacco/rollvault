# RollVault

RollVault organizes film and digital photos into rolls. Group your rolls into archives and share a single roll or your whole portfolio.

> **RollVault is a free public service.** Sign up and start sharing your photography today. The source code is open for transparency and community contributions.

## Features

*   **Cinematic Roll View:** A horizontally scrolling strip viewer where frames fill the screen, with a full-screen lightbox — zoom, pan, swipe, arrow keys.
*   **Public Profiles:** A sleek public profile page where you can share your entire portfolio (`rollvault.io/u/username`).
*   **Archives:** Organize your rolls into thematic collections (e.g., "Summer '23", "Portraits").
*   **Drag & Drop Uploading:** Batch upload high-res scans with per-file progress and per-file retry.
*   **Frame captions** — In the roll editor, choose **Add caption** or tap an existing caption to see the full frame above your text. Save with Enter or **Save caption**, or press Escape to cancel. Saving an empty caption clears it.
*   **Capture details** — Pick film or digital when creating or editing a roll. Search by camera, lens, stock, format or sensor. Type `film` or `digital` to find rolls by medium.
*   **Cover Customization:** Set custom cover images or let RollVault automatically select the first frame.
*   **Live Vault Metrics:** Keep track of your total frames, rolls, and archives.
*   **Command Palette:** ⌘K to jump to any roll or archive.
*   **Account Security:** Email verification, optional authenticator app MFA (TOTP), password reset, and login via email or username.

## Profile links

In **Profile**, choose **Add link** below your bio. Paste a supported social profile URL or choose a platform and enter a handle. Choose **Done** to collapse the editor. Tap a link to edit or remove it. With two or more links, choose **Reorder** and drag the handles or use the up and down arrows. Choose **Save profile** to publish up to eight links in the order shown.

Only accounts on the ADMIN tier can add a **Website**. The server checks the account tier on save and when displaying the profile. Social links point directly to the chosen platform without tracking parameters. Bios stay plain text.

## Adding photos to a new roll

Choose or drop scans or digital photos before filling in the details. Up to three
photos upload at once. RollVault keeps the processed images in private storage
until you create the roll. Clearing or replacing the selection cancels the old
batch. Abandoned files expire after an hour.

The editor opens with the finished photos in filename order and continues any
remaining uploads. Keep the tab open until they finish. If private storage is
full or the selection expires, the editor can upload from the original files.

## Full-resolution downloads

Downloads are off by default on new rolls. Turn on **Allow downloads** when creating
a roll or in **Roll details**. Anyone with the link can open a frame and use
the download button. Turning downloads off also blocks previously copied
download links. Viewers can still save the gallery previews.

On new rolls, JPG uploads retain their original bytes, including any GPS or other
embedded metadata, even if details are hidden in the gallery. Other image
formats get a full-resolution JPG conversion. Rolls created before this feature
have no download option. Adding photos to those rolls saves only WebP previews,
and changing dates or replacing all the photos does not change eligibility.

## Digital collections

Choose Digital, select photos, and use Create and upload. Titles and descriptions are optional. Add more photos later from the editor. Each photo has its own camera, lens, ISO, aperture, shutter speed, focal length, and calendar date from EXIF when present. A matching camera can supply the sensor format. Photos with missing metadata are still accepted. Film scans keep their roll-level settings.

The export date defaults to the earliest capture day in the first batch, even if
that photo finishes uploading last. Photos without a capture date are skipped.
You can change or clear the date. Later batches and photo edits leave it alone.

Use Edit details on a photo or select up to 200 photos and choose Edit details. Mixed values stay separate unless you set or clear that field. Edits affect RollVault records only.

Shared settings appear below the photo when you open it full screen. Use the info button or press `i` to hide or show them as you browse. Reopening the viewer shows them again. Turn off Show photo details in gallery to hide the displayed fields. This does not edit downloadable files. This setting is independent of profile listing.

The importer reads a limited set of technical tags before rendering WebP copies. Gallery previews exclude embedded GPS, serial numbers and author information. Private original JPGs retain all embedded metadata. XMP-only settings and proprietary maker notes are not imported. Previously uploaded photos inherit existing digital roll details where available. Missing tags cannot be recovered from older web copies.

## Camera and lens suggestions

Film rolls use the development date. Choosing a digital body in the film form switches to the digital collection workflow. Use the same searchable catalogs to correct individual digital photos or a selection.

The [digital camera catalog](lib/digitalCameras.json) stores a name, zero-based source index, sensor format (blank when unknown), and optional aliases for each entry. Search `canon r8`, `eos r8` or `r8` to find the Canon EOS R8. The catalog includes phones, regional variants, and older compacts. See the [source notices](public/camera-sources.txt) for dataset credits and licenses.

Camera searches understand punctuation and alternate names. For instance, `xr10`, `ricoh xr 10`
and `kr-10x` find the Ricoh XR-10. Its entry in the [camera archive](lib/filmCameraArchive.json)
links to a scanned manual. The archive supplements the common models in [filmCameras.ts](lib/filmCameras.ts).

Tap a metadata field to see your recent entries after a short pause. Focusing a field alone
leaves the form quiet. While you type, only matching saved entries appear. Choose **Search catalog**
to look past a recent match. Otherwise, after a 300 ms pause with no recent match, RollVault
searches locally once the query is specific enough. Short codes like `R8` and `35` work.
Exposure settings use saved values only. A search never adds anything to your history.

For lenses, type a maker like `ricoh` to see three matches at a time,
or include a focal length and aperture like `rikenon 50 1.7`. Fixed lenses include the camera name.
For example, `7artisan` finds 7Artisans photo and cine lenses, `7 artisans 35 t1.5` finds
the Dream 35mm T1.5 and `ttartisan 35 f1.4` finds the separate TTArtisan models.
For common digital systems, ambiguous searches favor native lenses. With a Canon EOS R8, try `50 1.8` or `rf28`. You can still select adapted lenses or save custom text.

The camera archive and [lens catalog](lib/filmLenses.json) record each model's name, a zero-based
index into the file's sources list and any search aliases. Entries include regional variants and
different editions of a model. References include [Ricoh's film camera archive](https://www.ricoh-imaging.co.jp/japan/products/ricoh-filmcamera/cameralist/index.html),
[Butkus camera manuals](https://www.butkus.org/chinon/), [Collection Appareils](https://www.collection-appareils.fr/),
[35mm.org](https://35mm.org/), [The Lens DB](https://thelensdb.com/), [ExifTool lens identification tables](https://github.com/exiftool/exiftool/tree/master/lib/Image/ExifTool)
and the [CC0 Camera Gear Database](https://github.com/kapsikkum/camera-gear-database).

Selected lens names and mount information were adapted from [Glass Bodies](https://glassbodies.com/)
by [iwillpat](https://glassbodies.com/about/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
RollVault standardized model names and focal length units, added search aliases and removed duplicates.

## Film catalog

Record the film format separately from the stock. A roll of 120 can have 6×6, 6×7 or another frame size.
Search frame sizes by film type or dimensions in either orientation, for example `120`, `6x7` or `7x6`.
Choose a pair from Format & frame to fill both fields together. You can also select a format alone or use Custom to enter either field separately. Existing rolls keep their original values.

[Catalog credits](https://rollvault.io/film-sources) and the [supplementary data](public/film-archive.json)
include the origin of each additional product name. The supplementary catalog adapts
[The Big Film Database](https://github.com/dxdatabase/Open-source-film-database) © 2018 Dxdatabase
and [Antoine Merino’s extension](https://github.com/Merinorus/Open-source-film-database).
It is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Names were selected, normalized and merged with additional labels, speeds and aliases.
For database records, use the line number in the specified Git blob. For packaging records,
use the item index in [dekuNukem’s Film Packaging Archive](https://github.com/dekuNukem/Film-Packaging).
Numeric source references index the URLs in the data file. No scans are redistributed.

## Install RollVault

On an iPhone or iPad, open RollVault in Safari and choose **Share → Add to
Home Screen**. Turn on **Open as Web App** if shown, then tap **Add**. On
Android, use Chrome’s **Add to Home screen → Install** or the **Install
RollVault** button at the bottom of the dashboard when available.

The icon opens your vault in its own window. You may need to sign in the
first time. RollVault requires an internet connection.

## Sharing rolls

Public profiles and archives show the newest roll dates first by default.
Digital rolls use the export date and film rolls use the development date.
Pinned rolls stay at the top of the profile. Undated rolls come last, and
the most recently added roll wins a tie. Under **Profile → Roll order**,
you can choose **Roll date · oldest first** or **Recently added** instead.

Unlisted rolls and archives remain accessible to anyone who has their link.
Unlisting an archive removes its rolls from the profile, pins and other public
archives. The archive link still shows its members, except for rolls that were
individually unlisted. Those require their own direct links.

Append `#frame-2` to a roll URL to open the second frame in the viewer.
The number follows the position in the strip, so reordering the roll can
change which photo opens.

## Tech Stack

*   **Framework:** [Next.js](https://nextjs.org/) (App Router)
*   **Language:** TypeScript
*   **Styling:** Tailwind CSS v4 with a custom token layer, Radix UI primitives, Framer Motion
*   **Database:** SQLite / Prisma ORM
*   **Authentication:** NextAuth.js (Credentials Provider)

## Contributing

RollVault's source is open so the community can follow along, report bugs, and contribute improvements. If you'd like to run a local development environment to contribute:

1.  **Clone the repository**
    ```bash
    git clone https://github.com/jamescolasacco/rollvault.git
    cd rollvault
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Set up environment variables**
    Create a `.env` file in the root directory:
    ```env
    DATABASE_URL="file:./dev.db"
    NEXTAUTH_SECRET="generate-a-random-32-char-string-here"
    NEXTAUTH_URL="http://localhost:3012"
    APP_NAME="RollVault"
    APP_BASE_URL="http://localhost:3012"

    # Email delivery (Resend)
    RESEND_API_KEY="re_xxx"
    EMAIL_FROM="RollVault <no-reply@yourdomain.com>"
    EMAIL_REPLY_TO="support@yourdomain.com"
    ```

4.  **Initialize the database**
    ```bash
    npx prisma db push
    ```

5.  **Run the development server**
    ```bash
    npm run dev
    ```

6.  **Seed a verified account (optional)**

    Signing up normally requires an emailed verification code, which needs
    Resend configured. For local work, seed an account with sample rolls
    instead:

    ```bash
    npx tsx scripts/seed-dev.ts
    ```

## Verification

Run `npm run lint`, `npm test` and `npm run build` before deploying. The tests
use temporary SQLite databases and simulate email delivery. For manual checks,
try `/demo#frame-2` on a phone and with a keyboard, then verify a shared link
in a signed-out browser after changing the roll's visibility.

See [DEPLOYING.md](DEPLOYING.md) for deployment and rollback instructions.

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

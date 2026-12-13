# RollVault

RollVault is a beautiful, minimalist digital archive for analog photographers. Organize your developed film rolls, group them into archives, and share your photography portfolio through a cinematic horizontal film-strip interface — all in one place.

> **RollVault is a free public service.** Sign up and start sharing your film photography today. The source code is open for transparency and community contributions.

## Features

*   **Cinematic Roll View:** A horizontally scrolling strip viewer where frames fill the screen, with a full-screen lightbox — zoom, pan, swipe, arrow keys.
*   **Public Profiles:** A sleek public profile page where you can share your entire portfolio (`rollvault.io/u/username`).
*   **Archives:** Organize your rolls into thematic collections (e.g., "Summer '23", "Portraits").
*   **Drag & Drop Uploading:** Batch upload high-res scans with per-file progress and per-file retry.
*   **Film Metadata** — Search film stocks and cameras by name, model or shorthand as you create or edit a roll. Pick a stock to fill its ISO, reuse recent lenses and labs, or enter your own details. Search your vault by any of these fields.
*   **Cover Customization:** Set custom cover images or let RollVault automatically select the first frame.
*   **Live Vault Metrics:** Keep track of your total frames, rolls, and archives.
*   **Command Palette:** ⌘K to jump to any roll or archive.
*   **Account Security:** Email verification, optional authenticator app MFA (TOTP), password reset, and login via email or username.

## Lens suggestions

The lens field shows your most recently used lenses first. While any recent entry matches,
only those matches appear. Once you type three letters or digits with no match in your history,
RollVault looks for model names locally. Add a focal length or aperture to narrow broad searches.
For example, `7artisan` finds 7Artisans photo and cine lenses, `7 artisans 35 t1.5` finds
the Dream 35mm T1.5 and `ttartisan 35 f1.4` finds the separate TTArtisan models.
You can always save your own text, including a custom lens or an unbranded focal length.

The [lens catalog](lib/filmLenses.json) records each model's name, a zero-based index into
the sources list and any search aliases. References include manufacturer catalogs, historical
lens tables, and the [CC0 Camera Gear Database](https://github.com/kapsikkum/camera-gear-database).

## Film catalog

Record the film format separately from the stock. A roll of 120 can have 6×6, 6×7 or another frame size.
Search frame sizes by film type or dimensions in either orientation, for example `120`, `6x7` or `7x6`.
Both fields are optional and support free text. RollVault never guesses a format for older rolls.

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

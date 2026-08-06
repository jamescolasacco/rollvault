# RollVault

RollVault is a beautiful, minimalist digital archive for analog photographers. Organize your developed film rolls, group them into archives, and share your photography portfolio through a cinematic horizontal film-strip interface — all in one place.

> **RollVault is a free public service.** Sign up and start sharing your film photography today. The source code is open for transparency and community contributions.

## Features

*   **Cinematic Roll View:** A horizontally scrolling strip viewer where frames fill the screen, with a full-screen lightbox — zoom, pan, swipe, arrow keys.
*   **Public Profiles:** A sleek public profile page where you can share your entire portfolio (`rollvault.io/u/username`).
*   **Archives:** Organize your rolls into thematic collections (e.g., "Summer '23", "Portraits").
*   **Drag & Drop Uploading:** Batch upload high-res scans with per-file progress and per-file retry.
*   **Film Metadata:** Record the stock, camera, lens, box speed and lab for each roll — and search your vault by any of them.
*   **Cover Customization:** Set custom cover images or let RollVault automatically select the first frame.
*   **Live Vault Metrics:** Keep track of your total frames, rolls, and archives.
*   **Command Palette:** ⌘K to jump to any roll or archive.
*   **Account Security:** Email verification, optional authenticator app MFA (TOTP), password reset, and login via email or username.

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

> **Upgrading an existing deployment?** The schema and image pipeline both
> changed — see [DEPLOYING.md](DEPLOYING.md) for the required steps.

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

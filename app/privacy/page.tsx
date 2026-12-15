import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What RollVault stores, who can see your photos and how to manage your data.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader>
        <Link href="/" className="ml-auto inline-flex min-h-11 items-center gap-2 text-sm text-text-muted hover:text-text">
          <ArrowLeft aria-hidden size={15} /> Home
        </Link>
      </SiteHeader>
      <main className="mx-auto max-w-2xl px-5 pt-10 pb-20 sm:px-8 sm:pt-16">
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Privacy policy</h1>
        <p className="mt-3 text-sm text-text-muted">
          Effective <time dateTime="2026-12-15">December 15, 2026</time>
        </p>
        <p className="mt-8 text-lg leading-relaxed">
          Your RollVault profile is public. Rolls and archives appear there by default.
          Unlisting hides them from your profile. Anyone with a direct link can still
          view them without signing in.
        </p>

        <div className="mt-8 space-y-8 border-t border-line pt-8 leading-relaxed text-text-muted [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:tracking-tight [&_h2]:text-text [&_p]:mt-3">
          <section>
            <h2>What people can see</h2>
            <p>
              Your profile shows your username and any avatar, bio and links you add.
              People who open a roll can see its photos, captions, shared notes,
              film details and development or export date. Anyone with a direct image
              link can open the image. Viewers can save and share copies.
            </p>
            <p>
              Digital rolls show photo details by default. You can edit these details
              or turn off their display for a roll. Its export date stays visible and
              may come from the earliest photo you selected when creating it.
            </p>
          </section>
          <section>
            <h2>What happens when you select photos</h2>
            <p>
              When you start a new roll, the photos you select begin uploading to
              temporary storage before you finish the form. These uploads stay private
              until you add them to a roll.
            </p>
            <p>
              RollVault creates resized images and thumbnails for display. It reads
              embedded photo information (EXIF) to fill in digital camera, lens,
              sensor, exposure, focal length and capture date details. It strips
              embedded GPS coordinates from gallery previews. The photos and
              captions themselves can still reveal locations.
            </p>
          </section>
          <section>
            <h2>Full-resolution downloads</h2>
            <p>
              For new rolls, we keep a separate full-resolution JPG for each photo
              so you can enable downloads later. We keep uploaded JPGs unchanged
              and convert other formats to JPG. Rolls created before this feature
              have no download option. When you add photos to those rolls, we
              keep only the resized previews.
            </p>
            <p>
              Downloads are off by default. Turning them on lets anyone with a roll or
              download link save these files, including on unlisted rolls. Original
              JPGs can contain GPS coordinates, dates, camera serial numbers and other
              embedded data, even when gallery details are hidden or edited. Remove
              sensitive information from the file before uploading.
            </p>
            <p>
              Turning downloads off blocks new requests for the full-resolution files.
              People can still save gallery previews and keep copies they already have.
              Deleting a photo also removes its full-resolution file from the active site.
            </p>
          </section>
          <section>
            <h2>Your account and browser</h2>
            <p>
              We store your email address, username, password hash, plan and preferences
              to run your account. We use verification and password reset records,
              failed sign-in attempts and an optional two-factor authentication secret
              to protect access. Your sign-in email stays off your public profile.
            </p>
            <p>
              Cookies and browser storage keep you signed in, protect forms and remember
              where you left off. RollVault doesn’t track you across other sites or
              embed cross-site advertising trackers. Do Not Track signals don’t change
              how the site works.
            </p>
          </section>
          <section>
            <h2>Services that handle data</h2>
            <p>
              Our hosting provider stores account records and images. Our servers and
              Cloudflare process requests, including IP addresses, browser information,
              requested URLs and timing, to deliver and protect the site. Resend
              processes email addresses and message contents to send verification,
              password reset and security emails. Other sites you visit through
              profile links have their own privacy policies.
            </p>
          </section>
          <section>
            <h2>How long data stays</h2>
            <p>
              Unattached uploads expire after one hour and empty, unverified accounts
              expire after 24 hours. Cleanup runs periodically. Verified accounts
              and saved photos have no automatic expiry. After deletion, backups,
              caches and copies saved by other people may still contain the data.
            </p>
          </section>
          <section>
            <h2>Review, edit or delete your data</h2>
            <p>
              You can edit your profile and account details in your vault. You can also
              change visibility, edit captions and photo details, or delete individual
              photos and rolls. Removing an archive keeps the rolls inside it.
            </p>
            <p>
              For privacy questions, a copy of your data or account deletion, start a
              new email from your account address to the reply address shown in a
              RollVault account email. Leave out passwords, verification codes and
              reset links.
            </p>
          </section>
          <section>
            <h2>Policy changes</h2>
            <p>
              We post updates on this page with a new effective date and describe
              significant changes here.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}

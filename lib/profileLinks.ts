export type ProfileLink = { platform: string; value: string };
export const MAX_PROFILE_LINKS = 8;
const MAX_LENGTH = 1024;

type Network = {
  id: string;
  label: string;
  host: string;
  aliases?: string[];
  prefix?: string;
  alternatePath?: RegExp;
  pattern?: RegExp;
  reserved?: string[];
  placeholder?: string;
};

// Social destinations are built from a known host, a fixed path and one
// validated handle. Never publish a pasted social URL as-is.
const networks: Network[] = [
  { id: "instagram", label: "Instagram", host: "instagram.com", pattern: /^[\w.]{1,30}$/,
    reserved: ["accounts", "direct", "explore", "p", "reel", "reels", "stories", "tv"] },
  { id: "threads", label: "Threads", host: "threads.com", aliases: ["threads.net"], prefix: "@", pattern: /^[\w.]{1,30}$/ },
  { id: "tiktok", label: "TikTok", host: "tiktok.com", prefix: "@", pattern: /^[\w.]{1,24}$/ },
  { id: "youtube", label: "YouTube", host: "youtube.com", aliases: ["m.youtube.com"], prefix: "@",
    pattern: /^[\p{L}\p{M}\p{N}_.·-]{1,30}$/u, alternatePath: /^channel\/UC[\w-]{22}$/ },
  { id: "x", label: "X", host: "x.com", aliases: ["twitter.com", "mobile.twitter.com"], pattern: /^\w{1,15}$/,
    reserved: ["home", "i", "intent", "messages", "search", "share"] },
  { id: "bluesky", label: "Bluesky", host: "bsky.app", prefix: "profile/", placeholder: "name.bsky.social",
    pattern: /^(?:[a-z0-9][a-z0-9-]*\.)+[a-z][a-z0-9-]*$/i },
  { id: "facebook", label: "Facebook", host: "facebook.com", aliases: ["m.facebook.com"], pattern: /^[a-z0-9.]+$/i,
    reserved: ["groups", "pages", "reel", "share", "watch"] },
  { id: "flickr", label: "Flickr", host: "flickr.com", prefix: "photos/", pattern: /^[\w.-]+(?:@N\d{2})?$/i },
  { id: "vsco", label: "VSCO", host: "vsco.co" },
  { id: "500px", label: "500px", host: "500px.com", prefix: "p/" },
  { id: "glass", label: "Glass", host: "glass.photo" },
  { id: "vero", label: "VERO", host: "vero.co" },
  { id: "behance", label: "Behance", host: "behance.net", reserved: ["gallery", "search"] },
  { id: "pinterest", label: "Pinterest", host: "pinterest.com", reserved: ["pin", "search"] },
  { id: "linkedin", label: "LinkedIn", host: "linkedin.com", prefix: "in/" },
  { id: "github", label: "GitHub", host: "github.com", pattern: /^[a-z0-9-]{1,39}$/i },
  { id: "soundcloud", label: "SoundCloud", host: "soundcloud.com" },
  { id: "spotify", label: "Spotify", host: "open.spotify.com", prefix: "artist/", pattern: /^[A-Za-z0-9]{22}$/,
    alternatePath: /^user\/[\w-]{1,100}$/, placeholder: "Profile or artist URL" },
];

export const PROFILE_PLATFORMS = [
  ...networks.map(({ id, label, placeholder }) => ({ id, label, placeholder: placeholder ?? "@username or profile URL" })),
  { id: "website", label: "Website", placeholder: "example.com" },
];

function webUrl(text: string) {
  if (/[\s\\\p{Cc}]/u.test(text) || text.startsWith("/") || /^(?!https?:)[a-z][\w+.-]*:/i.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i.test(url.hostname) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function socialHandle(network: Network, text: string): string | null {
  if (network.alternatePath?.test(text)) return text;
  let handle = text.replace(/^@/, "");
  if (text.includes("/")) {
    const url = webUrl(text);
    if (!url || url.port || ![network.host, ...(network.aliases ?? [])].includes(url.hostname.replace(/^www\./, ""))) return null;
    let path = url.pathname.slice(1).replace(/\/$/, "");
    if (network.id === "flickr") path = path.replace(/^people\//, "photos/");
    if (network.id === "vsco") path = path.replace(/\/gallery$/, "");
    if (network.alternatePath?.test(path)) return path;
    if (network.id === "facebook" && path === "profile.php") path = url.searchParams.get("id")?.match(/^\d+$/)?.[0] ?? "";
    const prefix = network.prefix ?? "";
    if (!path.startsWith(prefix)) return null;
    try {
      handle = decodeURIComponent(path.slice(prefix.length));
    } catch {
      return null;
    }
  }
  if (handle.length > 253 || !/[\p{L}\p{N}_]/u.test(handle) || handle.includes("..") ||
      /(^\.|\.$|\.php$)/i.test(handle) || network.reserved?.includes(handle.toLowerCase())) return null;
  return (network.pattern ?? /^[\w.-]{1,100}$/).test(handle) ? handle : null;
}

export function detectSocialPlatform(text: string) {
  const value = text.trim();
  if (value.includes("/") && value.length <= MAX_LENGTH && webUrl(value)) {
    return networks.find((network) => socialHandle(network, value))?.id;
  }
}

export function profileLinkHref({ platform, value }: ProfileLink) {
  if (platform === "website") return value;
  const network = networks.find((n) => n.id === platform)!;
  const prefix = network.alternatePath?.test(value) ? "" : network.prefix ?? "";
  return `https://${network.host}/${prefix}${value}`;
}

// The compact editor uses the same labels and order as the public profile.
// Include the handle or path when several links would have the same name.
export function profileLinkItems(links: ProfileLink[]) {
  const items = links.map((link) => {
    const href = profileLinkHref(link);
    const site = link.platform === "website" ? new URL(href) : null;
    const name = site ? site.hostname.replace(/^www\./, "") :
      PROFILE_PLATFORMS.find(({ id }) => id === link.platform)!.label;
    const detail = site ? site.pathname + site.search + site.hash : ` · ${link.value}`;
    return { href, name, detail, description: site ? href : name + detail };
  });
  return items.map(({ href, name, detail, description }) => ({
    href, description,
    label: items.filter((item) => item.name === name).length > 1 ? name + detail : name,
  }));
}

const WEBSITE_RESTRICTED = "Only admins can add custom websites.";

function parseLink(input: unknown, isAdmin: boolean): ProfileLink | string {
  if (!input || typeof input !== "object" || !("platform" in input) || !("value" in input)
      || typeof input.value !== "string" || input.value.length > MAX_LENGTH) return "Enter a valid profile link.";
  const platform = input.platform;
  const text = input.value.trim();
  if (platform === "website") {
    if (!isAdmin) return WEBSITE_RESTRICTED;
    const url = webUrl(text);
    return url && url.href.length <= MAX_LENGTH ? { platform, value: url.href } : "Enter a website address like example.com.";
  }
  const network = networks.find((n) => n.id === platform);
  if (!network) return "Choose a supported social platform.";
  const value = socialHandle(network, text);
  if (!value) {
    return network.id === "spotify"
      ? "Paste your Spotify profile or artist URL."
      : `Enter your ${network.label} username or profile URL.`;
  }
  return { platform: network.id, value };
}

type Result = { links: ProfileLink[] } | { error: string; index?: number; forbidden?: boolean };

export function parseProfileLinks(input: unknown, isAdmin: boolean): Result {
  if (!Array.isArray(input) || input.length > MAX_PROFILE_LINKS) {
    return { error: `Add up to ${MAX_PROFILE_LINKS} profile links.` };
  }
  const links: ProfileLink[] = [];
  const seen = new Set<string>();
  for (const [index, item] of input.entries()) {
    const link = parseLink(item, isAdmin);
    if (typeof link === "string") return { error: link, index, forbidden: link === WEBSITE_RESTRICTED };
    const href = profileLinkHref(link);
    const key = ["website", "spotify", "youtube"].includes(link.platform) ? href : href.toLowerCase();
    if (seen.has(key)) return { error: "This link is already on your profile.", index };
    seen.add(key);
    links.push(link);
  }
  return { links };
}

// A change in account tier must hide websites immediately, even on old profiles.
export function readProfileLinks(stored: string | null, tier: string): ProfileLink[] {
  if (!stored) return [];
  try {
    const items: unknown = JSON.parse(stored);
    if (!Array.isArray(items)) return [];
    return items.slice(0, MAX_PROFILE_LINKS).flatMap((item) => {
      const link = parseLink(item, tier === "ADMIN");
      return typeof link === "string" ? [] : [link];
    });
  } catch {
    return [];
  }
}

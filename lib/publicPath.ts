import { notFound, redirect } from "next/navigation";

/** Usernames are stored lowercase, so /u/Cola should reach the same page as /u/cola. */
export function missingPublicPage(username: string, path = ""): never {
  const lowercase = username.toLowerCase();
  if (lowercase !== username) redirect(`/u/${lowercase}${path}`);
  notFound();
}

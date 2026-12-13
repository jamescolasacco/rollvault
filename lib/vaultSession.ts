import { cache } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "./auth";

// Layouts, metadata and pages can start in parallel. Each must guard its own
// queries. React shares this validation only within the current request.
export const requireVaultSession = cache(async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.emailVerified || !session.user.name) {
    redirect("/login");
  }
  return { ...session, user: { ...session.user, name: session.user.name } };
});

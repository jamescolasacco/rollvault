import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      emailVerified: boolean;
      mfaEnabled: boolean;
    };
  }

  interface User {
    credentialVersion?: string;
    emailVerified?: boolean;
    mfaEnabled?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    name?: string | null;
    credentialVersion?: string;
    emailVerified?: boolean;
    mfaEnabled?: boolean;
  }
}

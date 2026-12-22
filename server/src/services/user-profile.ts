import type { User } from "better-auth";
import type { UserProfile } from "@alpha/shared";

export async function buildUserProfile(user: User): Promise<UserProfile> {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.image ?? null,
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt
  };
}

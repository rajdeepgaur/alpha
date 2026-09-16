import type { User } from "better-auth";
import type { UserPlan, UserProfile } from "@alpha/shared";
import { getEntitlement } from "../middleware/quota.js";

export async function buildUserProfile(user: User): Promise<UserProfile> {
  const entitlement = await getEntitlement(user.id);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.image ?? null,
    plan: entitlement.plan as UserPlan,
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt
  };
}

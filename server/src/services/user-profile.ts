import type { UserPlan, UserProfile } from "@alpha/shared";
import type { JwtClaims } from "../middleware/auth.js";
import { getEntitlement } from "../middleware/quota.js";

export async function buildUserProfile(claims: JwtClaims): Promise<UserProfile> {
  const entitlement = await getEntitlement(claims.sub);

  return {
    id: claims.sub,
    email: claims.email,
    name: claims.name,
    avatarUrl: claims.avatarUrl,
    plan: entitlement.plan as UserPlan,
    createdAt: claims.createdAt
  };
}

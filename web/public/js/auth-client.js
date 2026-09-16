import { createAuthClient } from "better-auth/client";
import { API_ORIGIN } from "./config.js";

export const authClient = createAuthClient({ baseURL: API_ORIGIN });

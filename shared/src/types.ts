import { z } from "zod";
import {
  VerdictSchema,
  TradeSetupSchema,
  TechnicalConfluencesSchema,
  AnalysisResponseSchema,
  AnalyzeRequestSchema,
  ChatMessageSchema,
  ChatRequestSchema,
  ChatResponseSchema,
  UserPlanSchema,
  UserProfileSchema,
  UsageStatusSchema
} from "./schemas.js";

export type Verdict = z.infer<typeof VerdictSchema>;
export type TradeSetup = z.infer<typeof TradeSetupSchema>;
export type TechnicalConfluences = z.infer<typeof TechnicalConfluencesSchema>;
export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
export type UserPlan = z.infer<typeof UserPlanSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type UsageStatus = z.infer<typeof UsageStatusSchema>;

/**
 * Message passing protocol between Chrome Extension components
 */
export type ExtensionMessage =
  | { type: "CAPTURE_VISIBLE_TAB" }
  | { type: "CAPTURE_VISIBLE_TAB_SUCCESS"; dataUrl: string }
  | { type: "CAPTURE_VISIBLE_TAB_ERROR"; error: string }
  | { type: "GET_AUTH_STATE" }
  | { type: "GET_AUTH_STATE_RESPONSE"; user: UserProfile | null; token: string | null }
  | { type: "LOGOUT" };


import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Single shared client instance. `server-only` makes any accidental import
// from a client component fail the build, on top of the fact that no
// "use client" file imports this module — belt and suspenders for keeping
// ANTHROPIC_API_KEY out of the browser bundle.
export const anthropic = new Anthropic();

export const HAIKU_MODEL = "claude-haiku-4-5";
export const SONNET_MODEL = "claude-sonnet-5";

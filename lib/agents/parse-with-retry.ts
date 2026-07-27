import "server-only";

/**
 * Structured outputs are validated client-side (zodOutputFormat's safeParse)
 * after the model responds — an occasional malformed response (wrong enum
 * value, missed required field) throws rather than silently passing. This
 * wrapper retries once with a stricter reminder before giving up, since a
 * single retry meaningfully raises the success rate for a public demo where
 * there's no human in the loop to intervene.
 */
export async function callWithRetry<T>(
  attemptFn: (attempt: number) => Promise<{ parsed_output: T | null }>,
  maxAttempts = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const message = await attemptFn(attempt);
      if (message.parsed_output) {
        return message.parsed_output;
      }
      lastError = new Error(
        "Model returned no parsable output (empty or refused response)",
      );
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export const STRICT_RETRY_REMINDER =
  "Your previous response did not match the required JSON schema exactly. Follow it precisely this time — respond with only the JSON object, matching every required field and type.";

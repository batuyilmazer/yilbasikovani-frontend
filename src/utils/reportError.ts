/**
 * The one place errors that the UI swallowed are reported. Logs to the console for now;
 * an error tracker (Sentry or similar) plugs in here without touching the callers.
 */
export function reportError(context: string, error: unknown): void {
  console.error(`[${context}]`, error);
}

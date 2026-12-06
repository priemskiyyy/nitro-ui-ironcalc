/** What an error says, for the status line. */
export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : JSON.stringify(error);

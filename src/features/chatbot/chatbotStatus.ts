export function chatbotIsAvailable(status: { enabled?: unknown } | null | undefined): boolean {
  return status?.enabled === true;
}

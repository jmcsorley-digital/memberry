// Server-only: reads ADMIN_NOTIFICATION_EMAIL at call time so no personal
// address is hardcoded in the repository. Returns null when unset.
export function getAdminNotificationEmail(): string | null {
  const value = process.env['ADMIN_NOTIFICATION_EMAIL']?.trim()
  return value ? value : null
}
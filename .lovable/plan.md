## Sidebar + topbar cleanup

Four small chrome tweaks. No backend work.

### 1. Remove "Account" group from the sidebar
In `src/components/app-sidebar.tsx`, drop the `account` array and its `renderGroup("Account", account)` call. Settings stays reachable from the avatar dropdown in the topbar ("Account & reminders").

### 2. Remove the streak pill from the topbar
In `src/components/app-topbar.tsx`, delete the streak `Tooltip` block (the flame pill). Keep the profile fetch as-is for now — the avatar/initials still use it — just stop rendering the pill. The dashboard streak card is unaffected.

### 3. Move the sidebar collapse trigger into the sidebar footer
- Remove `<SidebarTrigger />` from the topbar (`app-topbar.tsx`).
- Add a `SidebarFooter` to `app-sidebar.tsx` containing two icon buttons side by side:
  - Sidebar collapse toggle (`SidebarTrigger` with the panel icon).
  - Light/dark theme toggle (sun/moon icon).
- When the sidebar is collapsed, the two buttons stack vertically so they still fit the narrow rail.

### 4. Add a light/dark mode toggle
No theme system exists yet, so add a minimal one:
- New `src/components/theme-provider.tsx`: reads `localStorage` (`yu:theme`) inside `useEffect` (avoiding SSR hydration mismatch per project rules), toggles the `dark` class on `document.documentElement`, exposes `useTheme()` with `theme` and `toggle`.
- Mount `<ThemeProvider>` inside `_authenticated/route.tsx` around the shell (auth routes are `ssr: false`, so this is safe).
- The footer button calls `toggle()` and swaps sun/moon icons.

Default theme: whatever the user last picked, falling back to `prefers-color-scheme`. No settings-page control for now — just the sidebar footer button.

### Files touched
- `src/components/app-sidebar.tsx` — remove Account group, add footer with two buttons.
- `src/components/app-topbar.tsx` — remove SidebarTrigger and streak pill.
- `src/components/theme-provider.tsx` — new.
- `src/routes/_authenticated/route.tsx` — wrap shell in `ThemeProvider`.

### Out of scope
- Streak logic itself (still recorded on review; still shown on dashboard card).
- A theme picker in Settings.
- System-preference live sync after first load.

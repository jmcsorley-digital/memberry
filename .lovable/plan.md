# Fix the critical PDF export security issue

## The issue
Workbook "Download PDF" uses the PDF library jspdf (latest release, 4.2.1). jspdf bundles an older version of a page-cleaning helper (DOMPurify) with a known flaw. jspdf has no newer release, so the fix is to force the helper to its patched version (3.4.17).

## Steps
1. Pin the patched DOMPurify version (3.4.17) for the whole project, so jspdf uses it instead of the vulnerable one. No app code changes.
2. Reinstall and confirm the project lockfile now lists only the patched version.
3. Re-run the dependency scan to confirm the critical (and related high) jspdf findings are gone, then mark the finding fixed.
4. Test workbook PDF export in the preview (download works, file opens) to confirm nothing broke.

## Out of scope
Other non-critical findings from build tools (browserslist, js-yaml, zod, etc.) are left alone unless you want them handled separately.

## Technical details
- Add `"dompurify": "3.4.17"` to a top-level `overrides` block in package.json (bun reads `overrides`; the existing `pnpm.overrides` stays).
- `bun install`, then check `bun.lock` for dompurify entries.
- `security--dependency_scan`, then `manage_security_finding` mark_as_fixed for `supply_chain / vulnerable_dependencies_critical`.
- Playwright: open a workbook, click export, assert a PDF download occurs.

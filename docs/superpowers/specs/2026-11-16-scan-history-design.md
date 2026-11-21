# Automatic projects, host groups and URL scan history

Status: approved by the user; implemented locally on codex/scan-history.

## Intent and agreed scope

Group all scans of the same normalized URL, regardless of who submitted them.
Organize scan lists into automatic project → hostname → URL groups, with score
history on individual reports. A project is the registrable domain and its
subdomains, not a user-owned object. Each hostname is a separate second-level group.
Keep each scan as a separate report with its existing URL and deletion token.
The initial release compares scores; detailed header differences are deferred.

## Approaches

1. Add history to reports only. Smaller change, but duplicate URLs remain in lists.
2. Group lists and add report history. Selected by the user; addresses both repeated
   list entries and progress over time.
   Subsequently expanded by the user to automatic project → host → URL grouping.
3. User-managed projects spanning arbitrary domains. Not selected: adds ownership
   and membership management that the requested automatic grouping does not need.

Use the existing reports as the source of truth, with aggregation at read time.
A separate group table would add synchronization and deletion bookkeeping without
being necessary for the initial release. Revisit materialization if measurements
show that grouped queries are too expensive.

## Proposed behavior

- Apply grouping to both the homepage recent scans and the full reports list.
- Initially show projects, ordered by most recent scan. Expanding a project loads
  its hosts; expanding a host loads its URLs. Each level has independent pagination,
  loading and retry states. Use accessible expand/collapse buttons.
- Project rows show the project key, host count, unique URL count, surviving scan
  count and latest scan date. Host rows show hostname, URL count, scan count and
  latest scan date. Do not show aggregate scores or trends at these two levels.
- Each URL row shows URL, latest scan date and score, total surviving scan count,
  and score difference from the immediately preceding scan when comparable.
- A URL row links to the latest report. Default order at each level is latest scan
  first, with deterministic group-key tie-breaking.
- Report history contains a score chart and dated links to individual reports,
  with the currently viewed report highlighted. An old report retains its own
  score and date; newer scans do not replace its content.
- History loads the latest 30 points initially, with pagination for older scans.
  Identify the displayed date range explicitly. If the current report is outside
  that range, identify this and retain a separate current-report summary.
- Compare a viewed report against its chronological predecessor, not against a
  newer scan. Positive, negative and zero differences have text labels as well as
  visual styling. A single scan displays no trend and explains that another scan
  is needed.
- The chart uses actual timestamps and has an accessible text/table equivalent.
- History errors do not prevent viewing the report; allow retrying history alone.
- Deleting a scan removes that point and recalculates the count/latest/previous
  values on subsequent reads. Empty URL, host and project groups disappear.

## Identity and comparability

Reuse the existing URL normalization: remove query and fragment, normalize the
trailing slash. Keep HTTP/HTTPS, www/non-www and different paths separate. Group
by the stored requested URL, not the final redirect target. Do not rewrite old
URLs in this change.

Derive the hostname using URL parsing and the automatic project key using a
Public Suffix List-aware parser, including its private suffix rules. Do not use
the final two hostname labels as a shortcut. Thus example.co.uk and its subdomains
share a project, while separate tenants under private hosting suffixes remain
separate projects. Pin the parser/list dependency; updates that change grouping
must recompute existing keys consistently.

Hostname groups ignore protocol and port; full URLs still distinguish them.
Normalize hostname casing, IDN representation and terminal DNS dot for group keys
without rewriting stored report URLs. For IP literals or hosts without a
registrable domain, use the canonical hostname as the project key, if such URLs
are accepted by existing validation. Do not broaden scan validation in this work.

For example, project example.com contains distinct host groups example.com,
www.example.com and app.example.com. A project confers no ownership or access
rights; all existing public-report behavior remains intact.

Add a nullable scoring-version field. New scans store an explicit current version;
existing rows remain unknown. Only label a difference as improvement, deterioration
or unchanged when both versions are known and equal. Historical scores remain
visible, with a comparability explanation for unknown/different versions. Connect all chronological chart points and show date/time axis ticks, per the
subsequent user request. Retain the comparability explanation and suppress trend
claims for unknown/different versions. Future scoring-rule changes must
bump this version.

## Implementation boundaries

Extend the repository/use-case/API layers with grouped summaries and paginated
project/host/URL listings, plus history resolved from a report hash. Store indexed
hostname and project keys on reports and backfill existing rows using the same
parser as new scans. Verify backfill completeness before enabling grouped reads;
prepare a deployment sequence that accounts for scans created during backfill.
Keep reports as the source of truth rather than introducing user-managed projects.
Return only public summary fields; never
include deletion tokens in history. Fetch history separately from report details.
Use deterministic date/hash tie-breaking and cursors, including equal scores and
timestamps. Group before pagination; do not fetch all reports into the browser.
Preserve existing report links and raw-list API compatibility using an explicit
grouped mode or separate endpoint. Existing score sort, if used in grouped mode,
sorts URL groups by the latest score. Project and host groups have no score sort.
Review query plans and add indexes appropriate to each hierarchy level.

Implementation may choose endpoint names, SQL shape and chart rendering to fit
existing conventions. No accounts, scheduled scanning, alerts, averages, header
diffs or deployment are part of this scope.

## Verification

Cover URL isolation, latest/previous selection, tied timestamps, grouped pagination,
single-scan and equal-score cases, version compatibility, deletion effects and
absence of sensitive fields. Cover distinct subdomains within one project,
multi-label public suffixes, private hosting suffixes, canonical hostname handling,
backfill completeness and counts/pagination at each level. Check hierarchy and
history loading/error states and mobile layout.
Run targeted tests, repository lint and production build. Apply and verify the
schema migration locally before reporting the change ready.

## Follow-up: history size and legacy comparisons

User requested a shorter history and confirmed scoring rules had not changed.
History now loads 10 points per page. NULL versions resolve to a fixed legacy
baseline (2026-11-16), independent of future CURRENT_SCORING_VERSION updates.
Only actual version mismatches prevent comparisons. Stored scores stay unchanged.

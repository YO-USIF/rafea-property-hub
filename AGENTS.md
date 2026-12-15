# Architecture rules

- Assignment-order contractor options must include the saved name independently of the current catalogue, so editing preserves manual names and names unavailable to the current user.
- Weekly payment allocations are stored atomically as schedule JSON with beneficiary name snapshots and optimistic timestamp checks, so catalogue changes preserve names and concurrent edits do not silently overwrite a saved distribution.
- Weekly scheduling uses its own permission key and database ownership policies; a schedule is a proposal and never posts expenses or marks invoices/extracts paid; only manager/admin-approved (transferred) payments are deducted from party balances, computed by name from extracts only (contractors, minus paid extracts and approved extract payments via installmentTotals, same as the dues statement) and invoices (suppliers); approval rights are enforced by the schedule trigger.
- Contractor dues statements reuse the weekly payment name-snapshot balance rules and group work by project ID (external projects by name); unallocated transfers reduce only contractor totals, because schedules have no project reference.
- Contractor statement reads are owner-scoped for employees, paginated, and fail visibly on any source error, so missing permissions or API limits never appear as a complete balance.
- Extract payments are stored in installments_approvals with per-payment amounts; paid = approved amounts (or full when status مدفوع) via src/lib/extractInstallments.ts, shared by dues, print and list so they never disagree.
- AuthContext lives in src/hooks/authContext.ts, separate from AuthProvider/useAuth, so hot reloads of useAuth.tsx never split provider and consumers onto different context objects (blank screen).

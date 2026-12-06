# Architecture rules

- Assignment-order contractor options must include the saved name independently of the current catalogue, so editing preserves manual names and names unavailable to the current user.
- Weekly payment allocations are stored atomically as schedule JSON with beneficiary name snapshots and optimistic timestamp checks, so catalogue changes preserve names and concurrent edits do not silently overwrite a saved distribution.
- Weekly scheduling uses its own permission key and database ownership policies; a schedule is a proposal and never posts expenses or marks invoices/extracts paid.
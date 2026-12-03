-- Candidate successor; requires existing quota candidate19. No Production execution.
-- Existing rows remain unrevoked; grants, amounts, usage and allocations are preserved.
ALTER TABLE continuity_quota_units ADD COLUMN revoked_at TEXT;
ALTER TABLE continuity_quota_units ADD COLUMN revocation_source_id TEXT;
ALTER TABLE continuity_quota_units ADD COLUMN revocation_payload_json TEXT;

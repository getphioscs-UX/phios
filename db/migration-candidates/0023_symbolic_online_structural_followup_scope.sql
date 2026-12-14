-- Additive candidate. Apply only to explicitly isolated local QA fixtures.
-- Existing rows and old formal writes default to the original delivered scope.
ALTER TABLE account_report_followup_grants
  ADD COLUMN grant_scope TEXT NOT NULL DEFAULT 'DELIVERED_REPORT'
    CHECK (grant_scope IN ('DELIVERED_REPORT', 'STRUCTURAL_QA_NOT_CUSTOMER_RELEASE'));

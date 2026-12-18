-- PREPARED ONLY. Requires exact production migration approval and fresh restore bookmark.
-- Original Product registry remains MYR canonical; each immutable order/purchase carries actual sales currency.
-- No pricing, order identity, encrypted field, entitlement, refund or subscription rewrite.
PRAGMA defer_foreign_keys = ON;
CREATE TABLE _global_pricing_purchases_v1 (
  purchase_id TEXT PRIMARY KEY,
  customer_id TEXT,
  product_id TEXT NOT NULL,
  checkout_attempt_id TEXT NOT NULL UNIQUE,
  stripe_checkout_session_id TEXT NOT NULL UNIQUE,
  stripe_payment_intent_id TEXT,
  stripe_customer_id TEXT,
  buyer_email_ciphertext TEXT,
  buyer_email_hash TEXT,
  buyer_name_ciphertext TEXT,
  currency TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  refunded_amount_minor INTEGER NOT NULL DEFAULT 0,
  purchase_state TEXT NOT NULL DEFAULT 'payment_pending',
  paid_at TEXT,
  refunded_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (currency IN ('MYR','USD')),
  CHECK (amount_minor > 0),
  CHECK (refunded_amount_minor >= 0),
  CHECK (refunded_amount_minor <= amount_minor),
  CHECK (purchase_state IN (
    'payment_pending', 'purchased', 'refunded', 'revoked'
  )),
  FOREIGN KEY (product_id) REFERENCES commerce_products(product_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (checkout_attempt_id)
    REFERENCES commerce_checkout_attempts(checkout_attempt_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
);
INSERT INTO _global_pricing_purchases_v1 (purchase_id,customer_id,product_id,checkout_attempt_id,stripe_checkout_session_id,stripe_payment_intent_id,stripe_customer_id,buyer_email_ciphertext,buyer_email_hash,buyer_name_ciphertext,currency,amount_minor,refunded_amount_minor,purchase_state,paid_at,refunded_at,revoked_at,created_at,updated_at) SELECT purchase_id,customer_id,product_id,checkout_attempt_id,stripe_checkout_session_id,stripe_payment_intent_id,stripe_customer_id,buyer_email_ciphertext,buyer_email_hash,buyer_name_ciphertext,currency,amount_minor,refunded_amount_minor,purchase_state,paid_at,refunded_at,revoked_at,created_at,updated_at FROM commerce_purchases;
DROP TABLE commerce_purchases;
ALTER TABLE _global_pricing_purchases_v1 RENAME TO commerce_purchases;
PRAGMA defer_foreign_keys = OFF;

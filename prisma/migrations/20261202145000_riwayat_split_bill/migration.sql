CREATE TABLE "split_bill_history" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "request_key" VARCHAR(100) NOT NULL,
    "input_hash" CHAR(64) NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "split_bill_history_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "split_bill_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "split_bill_history_user_id_request_key_key" ON "split_bill_history"("user_id", "request_key");
CREATE INDEX "split_bill_history_user_id_created_at_id_idx" ON "split_bill_history"("user_id", "created_at" DESC, "id" DESC);

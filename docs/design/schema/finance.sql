-- finance-bc: invoices, payments, deposits (a liability, not revenue) and refunds.
-- PostgreSQL 18. One database per bounded context: run this file in its own, empty one.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- The columns every table has (BaseEntity), copied into each one with LIKE.
CREATE TABLE base_columns (
    id             uuid        NOT NULL DEFAULT uuidv7(),
    created_at     timestamptz NOT NULL DEFAULT now(),
    created_by     uuid,
    updated_at     timestamptz NOT NULL DEFAULT now(),
    updated_by     uuid,
    is_deleted     boolean     NOT NULL DEFAULT false,
    deleted_reason varchar,
    deleted_at     timestamptz,
    deleted_by     uuid
);

-- The rate in force on the day an invoice is issued, copied onto its lines.
CREATE TABLE tax_rates (
    LIKE base_columns INCLUDING DEFAULTS,
    code        varchar       NOT NULL,
    rate        numeric(5, 2) NOT NULL,
    valid_from  timestamptz   NOT NULL,
    valid_until timestamptz,
    CONSTRAINT pk_tax_rates PRIMARY KEY (id),
    CONSTRAINT chk_tax_rates_rate CHECK (rate BETWEEN 0 AND 100),
    CONSTRAINT excl_tax_rates_period EXCLUDE USING gist (
        code WITH =,
        tstzrange(valid_from, valid_until) WITH &&
    ) WHERE (NOT is_deleted)
);

-- What can be charged, and whether VAT applies to it. A line copies the answer.
CREATE TABLE charge_types (
    LIKE base_columns INCLUDING DEFAULTS,
    code       varchar NOT NULL,
    name_th    varchar NOT NULL,
    name_en    varchar,
    is_taxable boolean NOT NULL,
    CONSTRAINT pk_charge_types PRIMARY KEY (id),
    CONSTRAINT uq_charge_types_code UNIQUE (code),
    -- A deposit is money owed back, not a sale.
    CONSTRAINT chk_charge_types_deposit CHECK (code <> 'SECURITY_DEPOSIT' OR NOT is_taxable)
);

INSERT INTO tax_rates (code, rate, valid_from) VALUES ('VAT', 7, '2000-01-01 00:00+07');
INSERT INTO charge_types (code, name_th, name_en, is_taxable) VALUES
    ('ROOM_CHARGE_DAILY', 'ค่าห้องรายวัน', 'Daily room charge', true),
    ('ROOM_CHARGE_MONTHLY', 'ค่าเช่ารายเดือน', 'Monthly rent', false),
    ('SECURITY_DEPOSIT', 'ค่ามัดจำ', 'Security deposit', false),
    ('UTILITY_WATER', 'ค่าน้ำ', 'Water', true),
    ('UTILITY_ELECTRIC', 'ค่าไฟ', 'Electricity', true),
    ('SERVICE_FEE', 'ค่าบริการเสริม', 'Extra service', true),
    -- Not decided yet: see the design notes.
    ('DAMAGE_FEE', 'ค่าเสียหาย', 'Damage', false),
    ('CANCELLATION_FEE', 'ค่าปรับยกเลิก', 'Cancellation fee', false);

CREATE TABLE invoices (
    LIKE base_columns INCLUDING DEFAULTS,
    invoice_number  varchar        NOT NULL,
    kind            varchar        NOT NULL,
    status          varchar        NOT NULL DEFAULT 'DRAFT',
    reservation_id  uuid           NOT NULL, -- appointment-bc
    guest_id        uuid           NOT NULL, -- guest-bc
    guest_name_th   varchar,                 -- copied when issued
    guest_name_en   varchar,
    cycle_starts_at timestamptz,
    cycle_ends_at   timestamptz,
    issued_at       timestamptz,
    due_at          timestamptz,
    sub_total       numeric(18, 4) NOT NULL DEFAULT 0,
    vat_amount      numeric(18, 4) NOT NULL DEFAULT 0,
    total           numeric(18, 4) NOT NULL DEFAULT 0,
    paid_amount     numeric(18, 4) NOT NULL DEFAULT 0,
    currency        varchar(3)     NOT NULL DEFAULT 'THB',
    voided_at       timestamptz,
    void_reason     varchar,
    CONSTRAINT pk_invoices PRIMARY KEY (id),
    CONSTRAINT uq_invoices_invoice_number UNIQUE (invoice_number),
    CONSTRAINT chk_invoices_kind
        CHECK (kind IN ('INITIAL', 'RECURRING', 'CHECKOUT', 'PENALTY')),
    -- Overdue is not stored: it is due_at in the past and not yet PAID.
    CONSTRAINT chk_invoices_status
        CHECK (status IN ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID')),
    CONSTRAINT chk_invoices_amounts CHECK (paid_amount >= 0 AND paid_amount <= total)
);
-- The monthly job may run twice; a cycle is billed once.
CREATE UNIQUE INDEX uq_invoices_reservation_id_cycle_starts_at
    ON invoices (reservation_id, cycle_starts_at)
    WHERE kind = 'RECURRING' AND status <> 'VOID' AND NOT is_deleted;
CREATE UNIQUE INDEX uq_invoices_reservation_id_initial
    ON invoices (reservation_id) WHERE kind = 'INITIAL' AND status <> 'VOID' AND NOT is_deleted;
CREATE INDEX idx_invoices_status_due_at ON invoices (status, due_at);
CREATE INDEX idx_invoices_reservation_id ON invoices (reservation_id);

CREATE TABLE invoice_items (
    LIKE base_columns INCLUDING DEFAULTS,
    invoice_id       uuid           NOT NULL,
    charge_type_code varchar        NOT NULL,
    is_taxable       boolean        NOT NULL,
    vat_rate         numeric(5, 2)  NOT NULL DEFAULT 0,
    vat_amount       numeric(18, 4) NOT NULL DEFAULT 0,
    -- A part of a month: monthly rent * prorated_days / 30, never more than the monthly rent.
    prorated_days    smallint,
    description_th varchar        NOT NULL,
    description_en varchar,
    qty            numeric(18, 4) NOT NULL,
    unit_price     numeric(18, 4) NOT NULL,
    line_total     numeric(18, 4) NOT NULL,
    source_type    varchar,       -- METER_READING, DAMAGE_ITEM
    source_id      uuid,          -- utility-bc or housekeeping-bc
    CONSTRAINT pk_invoice_items PRIMARY KEY (id),
    CONSTRAINT fk_invoice_items_invoice_id FOREIGN KEY (invoice_id) REFERENCES invoices (id),
    CONSTRAINT fk_invoice_items_charge_type_code
        FOREIGN KEY (charge_type_code) REFERENCES charge_types (code),
    CONSTRAINT chk_invoice_items_vat CHECK (
        (is_taxable AND vat_amount >= 0) OR (NOT is_taxable AND vat_rate = 0 AND vat_amount = 0)
    ),
    CONSTRAINT chk_invoice_items_deposit
        CHECK (charge_type_code <> 'SECURITY_DEPOSIT' OR NOT is_taxable),
    CONSTRAINT chk_invoice_items_prorated_days CHECK (prorated_days BETWEEN 1 AND 31)
);
CREATE INDEX idx_invoice_items_invoice_id ON invoice_items (invoice_id);
-- One reading or one damage is charged once.
CREATE UNIQUE INDEX uq_invoice_items_source_type_source_id
    ON invoice_items (source_type, source_id) WHERE source_id IS NOT NULL AND NOT is_deleted;

CREATE TABLE payments (
    LIKE base_columns INCLUDING DEFAULTS,
    payment_number    varchar        NOT NULL,
    idempotency_key   varchar        NOT NULL,
    reservation_id    uuid           NOT NULL, -- appointment-bc
    method            varchar        NOT NULL,
    status            varchar        NOT NULL DEFAULT 'PENDING',
    amount            numeric(18, 4) NOT NULL,
    currency          varchar(3)     NOT NULL DEFAULT 'THB',
    gateway_reference varchar,
    slip_file_key     varchar,
    paid_at           timestamptz,
    verified_at       timestamptz,
    verified_by       uuid,
    failure_reason    varchar,
    CONSTRAINT pk_payments PRIMARY KEY (id),
    CONSTRAINT uq_payments_payment_number UNIQUE (payment_number),
    CONSTRAINT uq_payments_idempotency_key UNIQUE (idempotency_key),
    CONSTRAINT chk_payments_method
        CHECK (method IN ('PROMPTPAY', 'CREDIT_CARD', 'BANK_TRANSFER', 'CASH')),
    CONSTRAINT chk_payments_status
        CHECK (status IN (
            'PENDING', 'VERIFYING', 'SUCCEEDED', 'FAILED', 'CANCELLED',
            -- The money is in but the room is gone: all of it goes back.
            'PAYMENT_LATE_REFUND_REQUIRED'
        )),
    CONSTRAINT chk_payments_amount CHECK (amount > 0)
);
CREATE UNIQUE INDEX uq_payments_method_gateway_reference
    ON payments (method, gateway_reference) WHERE gateway_reference IS NOT NULL;

-- One transfer may settle several invoices, and an invoice may be paid in parts.
CREATE TABLE payment_allocations (
    LIKE base_columns INCLUDING DEFAULTS,
    payment_id uuid           NOT NULL,
    invoice_id uuid           NOT NULL,
    amount     numeric(18, 4) NOT NULL,
    CONSTRAINT pk_payment_allocations PRIMARY KEY (id),
    CONSTRAINT fk_payment_allocations_payment_id
        FOREIGN KEY (payment_id) REFERENCES payments (id),
    CONSTRAINT fk_payment_allocations_invoice_id
        FOREIGN KEY (invoice_id) REFERENCES invoices (id),
    CONSTRAINT uq_payment_allocations_payment_id_invoice_id UNIQUE (payment_id, invoice_id),
    CONSTRAINT chk_payment_allocations_amount CHECK (amount > 0)
);

CREATE TABLE deposit_ledgers (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id  uuid           NOT NULL, -- appointment-bc
    status          varchar        NOT NULL DEFAULT 'HELD',
    held_amount     numeric(18, 4) NOT NULL,
    deducted_amount numeric(18, 4) NOT NULL DEFAULT 0,
    refunded_amount numeric(18, 4) NOT NULL DEFAULT 0,
    forfeited_amount numeric(18, 4) NOT NULL DEFAULT 0,
    -- A manager gave back what the rules would have kept.
    is_overridden   boolean        NOT NULL DEFAULT false,
    override_reason varchar,
    overridden_by   uuid,
    overridden_at   timestamptz,
    version         integer        NOT NULL DEFAULT 1,
    CONSTRAINT pk_deposit_ledgers PRIMARY KEY (id),
    CONSTRAINT uq_deposit_ledgers_reservation_id UNIQUE (reservation_id),
    CONSTRAINT chk_deposit_ledgers_status
        CHECK (status IN ('HELD', 'PARTIALLY_REFUNDED', 'FULLY_REFUNDED', 'FORFEITED')),
    -- Never give back or keep more than was taken.
    CONSTRAINT chk_deposit_ledgers_amounts CHECK (
        held_amount > 0 AND deducted_amount >= 0 AND refunded_amount >= 0
        AND forfeited_amount >= 0
        AND deducted_amount + refunded_amount + forfeited_amount <= held_amount
    ),
    CONSTRAINT chk_deposit_ledgers_override CHECK (
        NOT is_overridden OR (
            btrim(coalesce(override_reason, '')) <> ''
            AND overridden_by IS NOT NULL AND overridden_at IS NOT NULL
        )
    )
);

CREATE TABLE refunds (
    LIKE base_columns INCLUDING DEFAULTS,
    refund_number            varchar        NOT NULL,
    idempotency_key          varchar        NOT NULL,
    reservation_id           uuid           NOT NULL, -- appointment-bc
    deposit_ledger_id        uuid,
    payment_id               uuid,
    amount                   numeric(18, 4) NOT NULL,
    reason                   varchar        NOT NULL,
    status                   varchar        NOT NULL DEFAULT 'REQUESTED',
    -- Raised by the system. A gateway payment goes back by itself; a bank transfer waits here
    -- until staff type the account.
    is_automatic             boolean        NOT NULL DEFAULT false,
    bank_code                varchar,
    account_name             varchar,
    account_number_encrypted bytea,
    gateway_reference        varchar,
    approved_at              timestamptz,
    approved_by              uuid,
    completed_at             timestamptz,
    CONSTRAINT pk_refunds PRIMARY KEY (id),
    CONSTRAINT fk_refunds_deposit_ledger_id
        FOREIGN KEY (deposit_ledger_id) REFERENCES deposit_ledgers (id),
    CONSTRAINT fk_refunds_payment_id FOREIGN KEY (payment_id) REFERENCES payments (id),
    CONSTRAINT uq_refunds_refund_number UNIQUE (refund_number),
    CONSTRAINT uq_refunds_idempotency_key UNIQUE (idempotency_key),
    CONSTRAINT chk_refunds_status CHECK (status IN (
        'REQUESTED', 'APPROVED', 'PROCESSING', 'COMPLETED', 'FAILED', 'REJECTED'
    )),
    CONSTRAINT chk_refunds_amount CHECK (amount > 0),
    -- Money goes back from somewhere: a deposit, or a payment.
    CONSTRAINT chk_refunds_origin CHECK (num_nonnulls(deposit_ledger_id, payment_id) = 1)
);

-- A late payment is returned once.
CREATE UNIQUE INDEX uq_refunds_payment_id_automatic ON refunds (payment_id)
    WHERE is_automatic AND status NOT IN ('FAILED', 'REJECTED') AND NOT is_deleted;

-- Append only: the history behind the totals of a ledger.
CREATE TABLE deposit_transactions (
    LIKE base_columns INCLUDING DEFAULTS,
    deposit_ledger_id uuid           NOT NULL,
    type              varchar        NOT NULL,
    amount            numeric(18, 4) NOT NULL,
    invoice_id        uuid,
    refund_id         uuid,
    reason            varchar,
    CONSTRAINT pk_deposit_transactions PRIMARY KEY (id),
    CONSTRAINT fk_deposit_transactions_deposit_ledger_id
        FOREIGN KEY (deposit_ledger_id) REFERENCES deposit_ledgers (id),
    CONSTRAINT fk_deposit_transactions_invoice_id
        FOREIGN KEY (invoice_id) REFERENCES invoices (id),
    CONSTRAINT fk_deposit_transactions_refund_id
        FOREIGN KEY (refund_id) REFERENCES refunds (id),
    CONSTRAINT chk_deposit_transactions_type CHECK (type IN (
        'RECEIVE', 'DEDUCT_DAMAGE', 'DEDUCT_UNPAID_INVOICE', 'FORFEIT', 'FORFEIT_REVERSAL',
        'REFUND'
    )),
    CONSTRAINT chk_deposit_transactions_reversal_reason
        CHECK (type <> 'FORFEIT_REVERSAL' OR btrim(coalesce(reason, '')) <> ''),
    CONSTRAINT chk_deposit_transactions_amount CHECK (amount > 0)
);
CREATE INDEX idx_deposit_transactions_deposit_ledger_id
    ON deposit_transactions (deposit_ledger_id);

-- After check-out the deposit waits for the room inspection and, for a monthly stay, the last
-- meter reading. They arrive from two contexts in either order.
CREATE TABLE deposit_settlements (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id           uuid        NOT NULL, -- appointment-bc
    is_reading_required      boolean     NOT NULL,
    -- Left before the contract's minimum term: the deposit is forfeited unless overridden.
    is_early_termination     boolean     NOT NULL DEFAULT false,
    inspection_received_at   timestamptz,
    final_reading_received_at timestamptz,
    settled_at               timestamptz,
    CONSTRAINT pk_deposit_settlements PRIMARY KEY (id),
    CONSTRAINT uq_deposit_settlements_reservation_id UNIQUE (reservation_id),
    CONSTRAINT chk_deposit_settlements_ready CHECK (
        settled_at IS NULL OR (
            inspection_received_at IS NOT NULL
            AND (NOT is_reading_required OR final_reading_received_at IS NOT NULL)
        )
    )
);

-- Locked with SELECT ... FOR UPDATE to give out the next number.
CREATE TABLE document_number_counters (
    LIKE base_columns INCLUDING DEFAULTS,
    document_type varchar  NOT NULL,
    year          smallint NOT NULL,
    last_number   integer  NOT NULL DEFAULT 0,
    CONSTRAINT pk_document_number_counters PRIMARY KEY (id),
    CONSTRAINT uq_document_number_counters_document_type_year UNIQUE (document_type, year)
);

-- Written in the same transaction as the change it reports; a relay sends it after the commit.
CREATE TABLE outbox_events (
    LIKE base_columns INCLUDING DEFAULTS,
    event_type     varchar     NOT NULL,
    aggregate_type varchar     NOT NULL,
    aggregate_id   uuid        NOT NULL,
    payload        jsonb       NOT NULL,
    status         varchar     NOT NULL DEFAULT 'PENDING',
    attempt_count  integer     NOT NULL DEFAULT 0,
    available_at   timestamptz NOT NULL DEFAULT now(),
    sent_at        timestamptz,
    last_error     varchar,
    CONSTRAINT pk_outbox_events PRIMARY KEY (id),
    CONSTRAINT chk_outbox_events_status CHECK (status IN ('PENDING', 'SENT', 'FAILED'))
);
CREATE INDEX idx_outbox_events_status_available_at ON outbox_events (status, available_at);

-- A delivery that arrives twice must act once.
CREATE TABLE processed_events (
    LIKE base_columns INCLUDING DEFAULTS,
    event_id     uuid    NOT NULL,
    event_type   varchar NOT NULL,
    CONSTRAINT pk_processed_events PRIMARY KEY (id),
    CONSTRAINT uq_processed_events_event_id UNIQUE (event_id)
);

DROP TABLE base_columns;

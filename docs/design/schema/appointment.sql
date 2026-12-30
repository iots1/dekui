-- appointment-bc: reservations, room allocation, inventory and contracts.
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

CREATE TABLE cancellation_policies (
    LIKE base_columns INCLUDING DEFAULTS,
    code            varchar       NOT NULL,
    stay_type       varchar       NOT NULL,
    name_th         varchar       NOT NULL,
    name_en         varchar,
    free_hours      integer       NOT NULL DEFAULT 0,
    penalty_percent numeric(5, 2) NOT NULL DEFAULT 0,
    CONSTRAINT pk_cancellation_policies PRIMARY KEY (id),
    CONSTRAINT chk_cancellation_policies_stay_type CHECK (stay_type IN ('DAILY', 'MONTHLY')),
    CONSTRAINT chk_cancellation_policies_penalty CHECK (penalty_percent BETWEEN 0 AND 100)
);
CREATE UNIQUE INDEX uq_cancellation_policies_code ON cancellation_policies (code)
    WHERE NOT is_deleted;

CREATE TABLE reservations (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_number     varchar        NOT NULL,
    stay_type              varchar        NOT NULL,
    status                 varchar        NOT NULL DEFAULT 'PENDING_PAYMENT',
    starts_at              timestamptz    NOT NULL,
    ends_at                timestamptz    NOT NULL,
    hold_expires_at        timestamptz,
    -- Cancelled because nobody paid in time. A payment that still arrives confirms it again only
    -- if the room can be taken; otherwise finance-bc returns the money.
    is_hold_expired        boolean        NOT NULL DEFAULT false,
    -- The stay this one carries on from, such as a daily stay turned monthly.
    previous_reservation_id uuid,
    checked_in_at          timestamptz,
    checked_out_at         timestamptz,
    guest_id               uuid           NOT NULL, -- guest-bc
    guest_name_th          varchar,                 -- copied when booked
    guest_name_en          varchar,
    guest_phone            varchar,
    estimated_total        numeric(18, 4) NOT NULL,
    currency               varchar(3)     NOT NULL DEFAULT 'THB',
    source                 varchar        NOT NULL DEFAULT 'FRONT_DESK',
    external_reference     varchar,                 -- the OTA's booking number
    cancellation_policy_id uuid,
    penalty_percent        numeric(5, 2)  NOT NULL DEFAULT 0, -- copied from the policy
    cancelled_at           timestamptz,
    cancelled_by           uuid,
    cancel_reason          varchar,
    version                integer        NOT NULL DEFAULT 1, -- optimistic lock
    CONSTRAINT pk_reservations PRIMARY KEY (id),
    CONSTRAINT fk_reservations_previous_reservation_id
        FOREIGN KEY (previous_reservation_id) REFERENCES reservations (id),
    CONSTRAINT chk_reservations_previous CHECK (previous_reservation_id <> id),
    CONSTRAINT chk_reservations_hold_expired CHECK (NOT is_hold_expired OR status = 'CANCELLED'),
    CONSTRAINT fk_reservations_cancellation_policy_id
        FOREIGN KEY (cancellation_policy_id) REFERENCES cancellation_policies (id),
    CONSTRAINT uq_reservations_reservation_number UNIQUE (reservation_number),
    CONSTRAINT chk_reservations_stay_type CHECK (stay_type IN ('DAILY', 'MONTHLY')),
    CONSTRAINT chk_reservations_status CHECK (status IN (
        'PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'
    )),
    CONSTRAINT chk_reservations_period CHECK (ends_at > starts_at),
    CONSTRAINT chk_reservations_hold
        CHECK (status <> 'PENDING_PAYMENT' OR hold_expires_at IS NOT NULL)
);
CREATE UNIQUE INDEX uq_reservations_source_external_reference
    ON reservations (source, external_reference)
    WHERE external_reference IS NOT NULL AND NOT is_deleted;
-- One stay is carried on once.
CREATE UNIQUE INDEX uq_reservations_previous_reservation_id ON reservations (previous_reservation_id)
    WHERE previous_reservation_id IS NOT NULL AND status <> 'CANCELLED' AND NOT is_deleted;

-- Tax, deposit and billing rules differ by kind of stay, so a reservation never changes kind.
CREATE FUNCTION keep_stay_type() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'stay_type cannot change; make a new reservation' USING ERRCODE = 'check_violation';
END $$;
CREATE TRIGGER trg_reservations_keep_stay_type BEFORE UPDATE OF stay_type ON reservations
    FOR EACH ROW WHEN (OLD.stay_type IS DISTINCT FROM NEW.stay_type)
    EXECUTE FUNCTION keep_stay_type();

CREATE INDEX idx_reservations_status_starts_at ON reservations (status, starts_at);
CREATE INDEX idx_reservations_guest_id ON reservations (guest_id);
CREATE INDEX idx_reservations_hold_expires_at ON reservations (hold_expires_at)
    WHERE status = 'PENDING_PAYMENT';

-- Everyone who sleeps in the room; TM.30 needs each of them.
CREATE TABLE reservation_guests (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id uuid    NOT NULL,
    guest_id       uuid    NOT NULL, -- guest-bc
    guest_name_th  varchar,
    guest_name_en  varchar,
    is_primary     boolean NOT NULL DEFAULT false,
    CONSTRAINT pk_reservation_guests PRIMARY KEY (id),
    CONSTRAINT fk_reservation_guests_reservation_id
        FOREIGN KEY (reservation_id) REFERENCES reservations (id)
);
CREATE UNIQUE INDEX uq_reservation_guests_reservation_id_guest_id
    ON reservation_guests (reservation_id, guest_id) WHERE NOT is_deleted;
CREATE UNIQUE INDEX uq_reservation_guests_primary
    ON reservation_guests (reservation_id) WHERE is_primary AND NOT is_deleted;

-- A room move closes one allocation and opens another, so the past stays readable.
CREATE TABLE room_allocations (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id uuid        NOT NULL,
    room_type_id   uuid        NOT NULL, -- property-bc
    room_id        uuid,                 -- property-bc; empty until a room is chosen
    room_number    varchar,
    starts_at      timestamptz NOT NULL,
    ends_at        timestamptz NOT NULL,
    is_active      boolean     NOT NULL DEFAULT true,
    released_at    timestamptz,
    CONSTRAINT pk_room_allocations PRIMARY KEY (id),
    CONSTRAINT fk_room_allocations_reservation_id
        FOREIGN KEY (reservation_id) REFERENCES reservations (id),
    CONSTRAINT chk_room_allocations_period CHECK (ends_at > starts_at),
    -- Two bookings never hold one room at the same moment, whoever commits first. The end is
    -- open: a room is free again at the instant its guest leaves.
    CONSTRAINT excl_room_allocations_room_id_period EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    ) WHERE (room_id IS NOT NULL AND is_active AND NOT is_deleted)
);
CREATE INDEX idx_room_allocations_reservation_id ON room_allocations (reservation_id);

-- A booking by room type has no room to exclude on, so each night is counted as well.
CREATE TABLE room_type_inventories (
    LIKE base_columns INCLUDING DEFAULTS,
    room_type_id   uuid        NOT NULL, -- property-bc
    night_at       timestamptz NOT NULL, -- midnight of the business day
    total_count    integer     NOT NULL,
    blocked_count  integer     NOT NULL DEFAULT 0, -- maintenance
    reserved_count integer     NOT NULL DEFAULT 0, -- held and confirmed
    version        integer     NOT NULL DEFAULT 1,
    CONSTRAINT pk_room_type_inventories PRIMARY KEY (id),
    CONSTRAINT uq_room_type_inventories_room_type_id_night_at UNIQUE (room_type_id, night_at),
    CONSTRAINT chk_room_type_inventories_counts CHECK (
        blocked_count >= 0 AND reserved_count >= 0
        AND blocked_count + reserved_count <= total_count
    )
);

-- MONTHLY reservations only. Every contract is billed on the 1st; a first or last cycle that is
-- not whole is prorated (see the design notes).
CREATE TABLE contract_terms (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id      uuid           NOT NULL,
    contract_number     varchar        NOT NULL,
    signed_at           timestamptz,   -- null while it is a draft
    monthly_rent        numeric(18, 4) NOT NULL,
    deposit_amount      numeric(18, 4) NOT NULL,
    advance_rent_months smallint       NOT NULL DEFAULT 1,
    payment_due_day     smallint       NOT NULL DEFAULT 5, -- of the month
    notice_days         smallint       NOT NULL DEFAULT 30,
    notice_given_at     timestamptz,
    move_out_at         timestamptz,
    -- The parties as they were when signing; a signed paper does not follow later edits.
    lessor_name         varchar,
    lessor_address      varchar,
    lessor_phone        varchar,
    tenant_name         varchar,
    tenant_address      varchar,
    tenant_phone        varchar,
    file_key            varchar,       -- the scan of the signed paper
    CONSTRAINT pk_contract_terms PRIMARY KEY (id),
    CONSTRAINT fk_contract_terms_reservation_id
        FOREIGN KEY (reservation_id) REFERENCES reservations (id),
    CONSTRAINT uq_contract_terms_reservation_id UNIQUE (reservation_id),
    CONSTRAINT uq_contract_terms_contract_number UNIQUE (contract_number),
    CONSTRAINT chk_contract_terms_amounts
        CHECK (monthly_rent > 0 AND deposit_amount >= 0 AND advance_rent_months >= 0),
    -- The standard contract: deposit and rent in advance are at most three months of rent.
    CONSTRAINT chk_contract_terms_money_up_front
        CHECK (deposit_amount + advance_rent_months * monthly_rent <= 3 * monthly_rent),
    -- A bill goes out on the 1st, at least three days before it is due.
    CONSTRAINT chk_contract_terms_due_day CHECK (payment_due_day BETWEEN 4 AND 28),
    CONSTRAINT chk_contract_terms_notice CHECK (notice_days BETWEEN 0 AND 30),
    CONSTRAINT chk_contract_terms_signed CHECK (
        signed_at IS NULL OR num_nulls(
            lessor_name, lessor_address, tenant_name, tenant_address
        ) = 0
    ),
    CONSTRAINT chk_contract_terms_move_out CHECK (notice_given_at IS NULL OR move_out_at IS NOT NULL)
);

-- The room as handed over, attached to the contract: one line per thing in it.
CREATE TABLE contract_inspection_items (
    LIKE base_columns INCLUDING DEFAULTS,
    contract_terms_id uuid     NOT NULL,
    position          smallint NOT NULL,
    name_th           varchar  NOT NULL,
    name_en           varchar,
    quantity          smallint NOT NULL,
    is_normal         boolean, -- null until looked at
    note              varchar,
    CONSTRAINT pk_contract_inspection_items PRIMARY KEY (id),
    CONSTRAINT fk_contract_inspection_items_contract_terms_id
        FOREIGN KEY (contract_terms_id) REFERENCES contract_terms (id),
    CONSTRAINT chk_contract_inspection_items_quantity CHECK (quantity >= 0),
    CONSTRAINT chk_contract_inspection_items_note
        CHECK (is_normal IS NOT FALSE OR btrim(coalesce(note, '')) <> '')
);
CREATE UNIQUE INDEX uq_contract_inspection_items_contract_terms_id_position
    ON contract_inspection_items (contract_terms_id, position) WHERE NOT is_deleted;

CREATE TABLE contract_renewals (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id   uuid           NOT NULL,
    previous_ends_at timestamptz    NOT NULL,
    new_ends_at      timestamptz    NOT NULL,
    monthly_rent     numeric(18, 4) NOT NULL,
    CONSTRAINT pk_contract_renewals PRIMARY KEY (id),
    CONSTRAINT fk_contract_renewals_reservation_id
        FOREIGN KEY (reservation_id) REFERENCES reservations (id),
    CONSTRAINT chk_contract_renewals_period CHECK (new_ends_at > previous_ends_at)
);

CREATE TABLE reservation_status_histories (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id uuid    NOT NULL,
    from_status    varchar,
    to_status      varchar NOT NULL,
    reason         varchar,
    CONSTRAINT pk_reservation_status_histories PRIMARY KEY (id),
    CONSTRAINT fk_reservation_status_histories_reservation_id
        FOREIGN KEY (reservation_id) REFERENCES reservations (id)
);
CREATE INDEX idx_reservation_status_histories_reservation_id
    ON reservation_status_histories (reservation_id);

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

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

-- MONTHLY reservations only.
CREATE TABLE contract_terms (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id      uuid           NOT NULL,
    monthly_rent        numeric(18, 4) NOT NULL,
    deposit_amount      numeric(18, 4) NOT NULL,
    advance_rent_months smallint       NOT NULL DEFAULT 1,
    min_term_months     smallint       NOT NULL,
    billing_day         smallint       NOT NULL,
    notice_days         smallint       NOT NULL DEFAULT 30,
    file_key            varchar,
    CONSTRAINT pk_contract_terms PRIMARY KEY (id),
    CONSTRAINT fk_contract_terms_reservation_id
        FOREIGN KEY (reservation_id) REFERENCES reservations (id),
    CONSTRAINT uq_contract_terms_reservation_id UNIQUE (reservation_id),
    -- Every month has a 28th.
    CONSTRAINT chk_contract_terms_billing_day CHECK (billing_day BETWEEN 1 AND 28)
);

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

-- guest-bc: who stays, how they are identified, TM.30 and points.
-- PostgreSQL 18. One database per bounded context: run this file in its own, empty one.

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

CREATE TABLE guests (
    LIKE base_columns INCLUDING DEFAULTS,
    title_code       varchar,
    title_th         varchar,
    title_en         varchar,
    first_name_th    varchar,
    first_name_en    varchar,
    last_name_th     varchar,
    last_name_en     varchar,
    phone            varchar,
    email            varchar,
    nationality_code varchar(3) NOT NULL,
    nationality_th   varchar,
    nationality_en   varchar,
    birth_at         timestamptz,
    CONSTRAINT pk_guests PRIMARY KEY (id),
    -- A foreign guest may have no name in Thai, but everyone has a name.
    CONSTRAINT chk_guests_name CHECK (first_name_th IS NOT NULL OR first_name_en IS NOT NULL)
);
CREATE INDEX idx_guests_phone ON guests (phone);

-- Personal data: the number is encrypted by the application, and found again by its keyed hash.
CREATE TABLE guest_identifications (
    LIKE base_columns INCLUDING DEFAULTS,
    guest_id             uuid       NOT NULL,
    type                 varchar    NOT NULL,
    number_encrypted     bytea      NOT NULL,
    number_hash          varchar    NOT NULL,
    number_last4         varchar(4) NOT NULL,
    issuing_country_code varchar(3) NOT NULL,
    expired_at           timestamptz,
    file_key             varchar,
    is_verified          boolean    NOT NULL DEFAULT false,
    verified_at          timestamptz,
    verified_by          uuid,
    CONSTRAINT pk_guest_identifications PRIMARY KEY (id),
    CONSTRAINT fk_guest_identifications_guest_id FOREIGN KEY (guest_id) REFERENCES guests (id),
    CONSTRAINT chk_guest_identifications_type
        CHECK (type IN ('NATIONAL_ID', 'PASSPORT', 'OTHER'))
);
CREATE UNIQUE INDEX uq_guest_identifications_type_country_hash
    ON guest_identifications (type, issuing_country_code, number_hash) WHERE NOT is_deleted;
CREATE INDEX idx_guest_identifications_guest_id ON guest_identifications (guest_id);

-- One report for each foreign guest of each stay.
CREATE TABLE tm30_reports (
    LIKE base_columns INCLUDING DEFAULTS,
    guest_id         uuid        NOT NULL,
    reservation_id   uuid        NOT NULL, -- appointment-bc
    arrived_at       timestamptz NOT NULL,
    due_at           timestamptz NOT NULL,
    status           varchar     NOT NULL DEFAULT 'PENDING',
    submitted_at     timestamptz,
    reference_number varchar,
    CONSTRAINT pk_tm30_reports PRIMARY KEY (id),
    CONSTRAINT fk_tm30_reports_guest_id FOREIGN KEY (guest_id) REFERENCES guests (id),
    CONSTRAINT chk_tm30_reports_status CHECK (status IN ('PENDING', 'SUBMITTED', 'FAILED'))
);
CREATE UNIQUE INDEX uq_tm30_reports_guest_id_reservation_id
    ON tm30_reports (guest_id, reservation_id) WHERE NOT is_deleted;
CREATE INDEX idx_tm30_reports_status_due_at ON tm30_reports (status, due_at);

-- Kept from appointment-bc's events, to show without asking it.
CREATE TABLE stay_histories (
    LIKE base_columns INCLUDING DEFAULTS,
    guest_id       uuid        NOT NULL,
    reservation_id uuid        NOT NULL, -- appointment-bc
    stay_type      varchar     NOT NULL,
    room_number    varchar     NOT NULL,
    checked_in_at  timestamptz NOT NULL,
    checked_out_at timestamptz,
    CONSTRAINT pk_stay_histories PRIMARY KEY (id),
    CONSTRAINT fk_stay_histories_guest_id FOREIGN KEY (guest_id) REFERENCES guests (id),
    CONSTRAINT uq_stay_histories_guest_id_reservation_id UNIQUE (guest_id, reservation_id),
    CONSTRAINT chk_stay_histories_stay_type CHECK (stay_type IN ('DAILY', 'MONTHLY'))
);

-- Append only: a guest's balance is the sum.
CREATE TABLE loyalty_transactions (
    LIKE base_columns INCLUDING DEFAULTS,
    guest_id       uuid    NOT NULL,
    reservation_id uuid,             -- appointment-bc
    points         integer NOT NULL,
    reason         varchar NOT NULL,
    CONSTRAINT pk_loyalty_transactions PRIMARY KEY (id),
    CONSTRAINT fk_loyalty_transactions_guest_id FOREIGN KEY (guest_id) REFERENCES guests (id),
    CONSTRAINT chk_loyalty_transactions_points CHECK (points <> 0)
);
CREATE INDEX idx_loyalty_transactions_guest_id ON loyalty_transactions (guest_id);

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

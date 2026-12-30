-- utility-bc: water and electricity meters of monthly stays.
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

CREATE TABLE meters (
    LIKE base_columns INCLUDING DEFAULTS,
    room_id       uuid           NOT NULL, -- property-bc
    room_number   varchar        NOT NULL,
    type          varchar        NOT NULL,
    serial_number varchar        NOT NULL,
    max_value     numeric(18, 4) NOT NULL, -- where the dial turns over to zero
    is_active     boolean        NOT NULL DEFAULT true,
    CONSTRAINT pk_meters PRIMARY KEY (id),
    CONSTRAINT chk_meters_type CHECK (type IN ('WATER', 'ELECTRIC'))
);
CREATE UNIQUE INDEX uq_meters_room_id_type ON meters (room_id, type)
    WHERE is_active AND NOT is_deleted;

-- A tenant pays what the supplier charges: the whole bill (VAT included) over its units. The
-- price is derived and rounded down, so it can never be above cost, and there is no minimum.
CREATE TABLE utility_rates (
    LIKE base_columns INCLUDING DEFAULTS,
    type           varchar        NOT NULL,
    bill_amount    numeric(18, 4) NOT NULL,
    bill_units     numeric(18, 4) NOT NULL,
    unit_price     numeric(18, 4) NOT NULL
        GENERATED ALWAYS AS (trunc(bill_amount / bill_units, 4)) STORED,
    valid_from     timestamptz    NOT NULL,
    valid_until    timestamptz,
    CONSTRAINT pk_utility_rates PRIMARY KEY (id),
    CONSTRAINT chk_utility_rates_bill CHECK (bill_amount >= 0 AND bill_units > 0),
    CONSTRAINT chk_utility_rates_type CHECK (type IN ('WATER', 'ELECTRIC')),
    CONSTRAINT excl_utility_rates_period EXCLUDE USING gist (
        type WITH =,
        tstzrange(valid_from, valid_until) WITH &&
    ) WHERE (NOT is_deleted)
);

CREATE TABLE meter_readings (
    LIKE base_columns INCLUDING DEFAULTS,
    meter_id        uuid           NOT NULL,
    reservation_id  uuid           NOT NULL, -- appointment-bc
    kind            varchar        NOT NULL,
    cycle_starts_at timestamptz,
    value           numeric(18, 4) NOT NULL,
    previous_value  numeric(18, 4),
    units_used      numeric(18, 4) NOT NULL DEFAULT 0,
    unit_price      numeric(18, 4) NOT NULL DEFAULT 0, -- copied from the rate
    amount          numeric(18, 4) NOT NULL DEFAULT 0,
    read_at         timestamptz    NOT NULL,
    read_by         uuid,
    photo_key       varchar,
    CONSTRAINT pk_meter_readings PRIMARY KEY (id),
    CONSTRAINT fk_meter_readings_meter_id FOREIGN KEY (meter_id) REFERENCES meters (id),
    CONSTRAINT chk_meter_readings_kind CHECK (kind IN ('INITIAL', 'MONTHLY', 'FINAL')),
    CONSTRAINT chk_meter_readings_values CHECK (value >= 0 AND units_used >= 0),
    CONSTRAINT chk_meter_readings_cycle CHECK (kind <> 'MONTHLY' OR cycle_starts_at IS NOT NULL)
);
CREATE UNIQUE INDEX uq_meter_readings_meter_id_reservation_id_kind_cycle
    ON meter_readings (meter_id, reservation_id, kind, cycle_starts_at) NULLS NOT DISTINCT
    WHERE NOT is_deleted;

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

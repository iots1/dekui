-- property-bc: buildings, room types, rooms and base rates.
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

CREATE TABLE buildings (
    LIKE base_columns INCLUDING DEFAULTS,
    code    varchar NOT NULL,
    name_th varchar NOT NULL,
    name_en varchar,
    -- Who lets the rooms, as written in a rental contract.
    lessor_name      varchar,
    lessor_address   varchar,
    lessor_phone     varchar,
    lessor_signatory varchar,
    CONSTRAINT pk_buildings PRIMARY KEY (id)
);
CREATE UNIQUE INDEX uq_buildings_code ON buildings (code) WHERE NOT is_deleted;

CREATE TABLE floors (
    LIKE base_columns INCLUDING DEFAULTS,
    building_id uuid     NOT NULL,
    level       smallint NOT NULL,
    name_th     varchar,
    name_en     varchar,
    CONSTRAINT pk_floors PRIMARY KEY (id),
    CONSTRAINT fk_floors_building_id FOREIGN KEY (building_id) REFERENCES buildings (id)
);
CREATE UNIQUE INDEX uq_floors_building_id_level ON floors (building_id, level) WHERE NOT is_deleted;

CREATE TABLE room_types (
    LIKE base_columns INCLUDING DEFAULTS,
    code           varchar  NOT NULL,
    name_th        varchar  NOT NULL,
    name_en        varchar,
    description_th varchar,
    description_en varchar,
    max_guests     smallint NOT NULL,
    size_sqm       numeric(8, 2),
    is_active      boolean  NOT NULL DEFAULT true,
    CONSTRAINT pk_room_types PRIMARY KEY (id),
    CONSTRAINT chk_room_types_max_guests CHECK (max_guests > 0)
);
CREATE UNIQUE INDEX uq_room_types_code ON room_types (code) WHERE NOT is_deleted;

CREATE TABLE rooms (
    LIKE base_columns INCLUDING DEFAULTS,
    floor_id     uuid    NOT NULL,
    room_type_id uuid    NOT NULL,
    number       varchar NOT NULL,
    -- Whether the room can be given out. Who is in it belongs to appointment-bc.
    status       varchar NOT NULL DEFAULT 'CLEAN',
    CONSTRAINT pk_rooms PRIMARY KEY (id),
    CONSTRAINT fk_rooms_floor_id FOREIGN KEY (floor_id) REFERENCES floors (id),
    CONSTRAINT fk_rooms_room_type_id FOREIGN KEY (room_type_id) REFERENCES room_types (id),
    CONSTRAINT chk_rooms_status CHECK (status IN ('CLEAN', 'DIRTY', 'MAINTENANCE'))
);
CREATE UNIQUE INDEX uq_rooms_floor_id_number ON rooms (floor_id, number) WHERE NOT is_deleted;
CREATE INDEX idx_rooms_room_type_id ON rooms (room_type_id);

CREATE TABLE rate_plans (
    LIKE base_columns INCLUDING DEFAULTS,
    room_type_id   uuid           NOT NULL,
    stay_type      varchar        NOT NULL,
    name_th        varchar        NOT NULL,
    name_en        varchar,
    -- Per night when DAILY, per month when MONTHLY.
    amount         numeric(18, 4) NOT NULL,
    deposit_amount numeric(18, 4) NOT NULL DEFAULT 0,
    advance_months smallint       NOT NULL DEFAULT 0,
    min_units      smallint       NOT NULL DEFAULT 1,
    valid_from     timestamptz    NOT NULL,
    valid_until    timestamptz,
    CONSTRAINT pk_rate_plans PRIMARY KEY (id),
    CONSTRAINT fk_rate_plans_room_type_id FOREIGN KEY (room_type_id) REFERENCES room_types (id),
    CONSTRAINT chk_rate_plans_stay_type CHECK (stay_type IN ('DAILY', 'MONTHLY')),
    CONSTRAINT chk_rate_plans_amount CHECK (amount >= 0 AND deposit_amount >= 0),
    CONSTRAINT chk_rate_plans_valid CHECK (valid_until IS NULL OR valid_until > valid_from),
    -- One price at a time for a room type and a kind of stay.
    CONSTRAINT excl_rate_plans_period EXCLUDE USING gist (
        room_type_id WITH =,
        stay_type WITH =,
        tstzrange(valid_from, valid_until) WITH &&
    ) WHERE (NOT is_deleted)
);

CREATE TABLE amenities (
    LIKE base_columns INCLUDING DEFAULTS,
    code    varchar NOT NULL,
    name_th varchar NOT NULL,
    name_en varchar,
    CONSTRAINT pk_amenities PRIMARY KEY (id)
);
CREATE UNIQUE INDEX uq_amenities_code ON amenities (code) WHERE NOT is_deleted;

CREATE TABLE room_type_amenities (
    LIKE base_columns INCLUDING DEFAULTS,
    room_type_id uuid NOT NULL,
    amenity_id   uuid NOT NULL,
    CONSTRAINT pk_room_type_amenities PRIMARY KEY (id),
    CONSTRAINT fk_room_type_amenities_room_type_id
        FOREIGN KEY (room_type_id) REFERENCES room_types (id),
    CONSTRAINT fk_room_type_amenities_amenity_id
        FOREIGN KEY (amenity_id) REFERENCES amenities (id)
);
CREATE UNIQUE INDEX uq_room_type_amenities_room_type_id_amenity_id
    ON room_type_amenities (room_type_id, amenity_id) WHERE NOT is_deleted;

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

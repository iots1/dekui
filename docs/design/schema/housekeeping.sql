-- housekeeping-bc: cleaning, inspection, damage and maintenance.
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

CREATE TABLE cleaning_schedules (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id uuid        NOT NULL, -- appointment-bc
    room_id        uuid        NOT NULL, -- property-bc
    room_number    varchar     NOT NULL,
    interval_days  smallint    NOT NULL DEFAULT 7,
    next_at        timestamptz NOT NULL,
    is_active      boolean     NOT NULL DEFAULT true,
    CONSTRAINT pk_cleaning_schedules PRIMARY KEY (id),
    CONSTRAINT chk_cleaning_schedules_interval_days CHECK (interval_days > 0)
);
CREATE UNIQUE INDEX uq_cleaning_schedules_reservation_id
    ON cleaning_schedules (reservation_id) WHERE is_active AND NOT is_deleted;

CREATE TABLE cleaning_tasks (
    LIKE base_columns INCLUDING DEFAULTS,
    room_id              uuid        NOT NULL, -- property-bc
    room_number          varchar     NOT NULL,
    reservation_id       uuid,                 -- appointment-bc
    cleaning_schedule_id uuid,
    type                 varchar     NOT NULL,
    status               varchar     NOT NULL DEFAULT 'PENDING',
    priority             smallint    NOT NULL DEFAULT 0,
    assignee_id          uuid,                 -- iam
    scheduled_at         timestamptz NOT NULL,
    started_at           timestamptz,
    finished_at          timestamptz,
    CONSTRAINT pk_cleaning_tasks PRIMARY KEY (id),
    CONSTRAINT fk_cleaning_tasks_cleaning_schedule_id
        FOREIGN KEY (cleaning_schedule_id) REFERENCES cleaning_schedules (id),
    CONSTRAINT chk_cleaning_tasks_type CHECK (type IN ('CHECKOUT', 'RECURRING', 'ON_REQUEST')),
    CONSTRAINT chk_cleaning_tasks_status
        CHECK (status IN ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'DONE', 'CANCELLED'))
);
CREATE INDEX idx_cleaning_tasks_status_scheduled_at ON cleaning_tasks (status, scheduled_at);

CREATE TABLE room_inspections (
    LIKE base_columns INCLUDING DEFAULTS,
    reservation_id   uuid        NOT NULL, -- appointment-bc
    room_id          uuid        NOT NULL, -- property-bc
    cleaning_task_id uuid,
    inspected_at     timestamptz,
    inspected_by     uuid,
    has_damage       boolean     NOT NULL DEFAULT false,
    CONSTRAINT pk_room_inspections PRIMARY KEY (id),
    CONSTRAINT fk_room_inspections_cleaning_task_id
        FOREIGN KEY (cleaning_task_id) REFERENCES cleaning_tasks (id)
);
CREATE UNIQUE INDEX uq_room_inspections_reservation_id_room_id
    ON room_inspections (reservation_id, room_id) WHERE NOT is_deleted;

CREATE TABLE damage_items (
    LIKE base_columns INCLUDING DEFAULTS,
    room_inspection_id uuid           NOT NULL,
    description_th     varchar        NOT NULL,
    description_en     varchar,
    charge_amount      numeric(18, 4) NOT NULL,
    photo_keys         varchar[]      NOT NULL DEFAULT '{}',
    CONSTRAINT pk_damage_items PRIMARY KEY (id),
    CONSTRAINT fk_damage_items_room_inspection_id
        FOREIGN KEY (room_inspection_id) REFERENCES room_inspections (id),
    CONSTRAINT chk_damage_items_charge_amount CHECK (charge_amount >= 0)
);

CREATE TABLE maintenance_requests (
    LIKE base_columns INCLUDING DEFAULTS,
    room_id          uuid        NOT NULL, -- property-bc
    room_number      varchar     NOT NULL,
    title_th         varchar     NOT NULL,
    title_en         varchar,
    description_th   varchar,
    description_en   varchar,
    status           varchar     NOT NULL DEFAULT 'OPEN',
    is_blocking_room boolean     NOT NULL DEFAULT false,
    reported_at      timestamptz NOT NULL DEFAULT now(),
    resolved_at      timestamptz,
    CONSTRAINT pk_maintenance_requests PRIMARY KEY (id),
    CONSTRAINT chk_maintenance_requests_status
        CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED'))
);
CREATE INDEX idx_maintenance_requests_room_id_status ON maintenance_requests (room_id, status);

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

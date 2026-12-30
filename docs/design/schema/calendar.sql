-- calendar-bc: calendars, events and their series, attendees and reminders.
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

CREATE TABLE calendars (
    LIKE base_columns INCLUDING DEFAULTS,
    code     varchar NOT NULL,
    name_th  varchar NOT NULL,
    name_en  varchar,
    color    varchar NOT NULL DEFAULT 'BLUE',
    owner_id uuid,    -- iam; empty for a calendar the whole property shares
    CONSTRAINT pk_calendars PRIMARY KEY (id),
    CONSTRAINT chk_calendars_color
        CHECK (color IN ('BLUE', 'GREEN', 'RED', 'YELLOW', 'PURPLE', 'GREY'))
);
CREATE UNIQUE INDEX uq_calendars_code ON calendars (code) WHERE NOT is_deleted;

-- What one user ticked in the list of calendars. No row means shown.
CREATE TABLE calendar_preferences (
    LIKE base_columns INCLUDING DEFAULTS,
    calendar_id uuid    NOT NULL,
    user_id     uuid    NOT NULL, -- iam
    is_visible  boolean NOT NULL DEFAULT true,
    CONSTRAINT pk_calendar_preferences PRIMARY KEY (id),
    CONSTRAINT fk_calendar_preferences_calendar_id
        FOREIGN KEY (calendar_id) REFERENCES calendars (id)
);
CREATE UNIQUE INDEX uq_calendar_preferences_user_id_calendar_id
    ON calendar_preferences (user_id, calendar_id) WHERE NOT is_deleted;

-- One row is one event, or a whole series when it has a rule. An occurrence that was changed or
-- cancelled on its own is a row too: it names its series and the start it takes the place of.
CREATE TABLE events (
    LIKE base_columns INCLUDING DEFAULTS,
    calendar_id        uuid        NOT NULL,
    title_th           varchar     NOT NULL,
    title_en           varchar,
    description        varchar,
    location           varchar,
    room_id            uuid,       -- property-bc; an event never blocks the room
    room_number        varchar,
    is_all_day         boolean     NOT NULL DEFAULT false,
    starts_at          timestamptz NOT NULL,
    ends_at            timestamptz NOT NULL,
    time_zone          varchar     NOT NULL DEFAULT 'Asia/Bangkok',
    recurrence_rule    varchar,    -- RFC 5545 RRULE, without the "RRULE:" prefix
    recurrence_ends_at timestamptz, -- end of the last occurrence; empty while the series has no end
    recurring_event_id uuid,
    original_starts_at timestamptz,
    status             varchar     NOT NULL DEFAULT 'CONFIRMED',
    version            integer     NOT NULL DEFAULT 1, -- optimistic lock
    CONSTRAINT pk_events PRIMARY KEY (id),
    CONSTRAINT fk_events_calendar_id FOREIGN KEY (calendar_id) REFERENCES calendars (id),
    CONSTRAINT fk_events_recurring_event_id
        FOREIGN KEY (recurring_event_id) REFERENCES events (id),
    CONSTRAINT chk_events_period CHECK (ends_at > starts_at),
    -- A whole day runs from midnight to midnight where the event is.
    CONSTRAINT chk_events_all_day CHECK (
        NOT is_all_day OR (
            (starts_at AT TIME ZONE time_zone)::time = '00:00'
            AND (ends_at AT TIME ZONE time_zone)::time = '00:00'
        )
    ),
    CONSTRAINT chk_events_status CHECK (status IN ('CONFIRMED', 'CANCELLED')),
    -- A single event is deleted; only an occurrence of a series is cancelled.
    CONSTRAINT chk_events_cancelled
        CHECK (status <> 'CANCELLED' OR recurring_event_id IS NOT NULL),
    CONSTRAINT chk_events_occurrence
        CHECK ((recurring_event_id IS NULL) = (original_starts_at IS NULL)),
    CONSTRAINT chk_events_occurrence_rule
        CHECK (recurring_event_id IS NULL OR recurrence_rule IS NULL),
    CONSTRAINT chk_events_recurrence_ends
        CHECK (recurrence_ends_at IS NULL OR recurrence_rule IS NOT NULL)
);
CREATE UNIQUE INDEX uq_events_recurring_event_id_original_starts_at
    ON events (recurring_event_id, original_starts_at) WHERE NOT is_deleted;
CREATE INDEX idx_events_calendar_id_starts_at ON events (calendar_id, starts_at);
CREATE INDEX idx_events_period ON events USING gist (tstzrange(starts_at, ends_at))
    WHERE recurrence_rule IS NULL AND NOT is_deleted;
CREATE INDEX idx_events_series ON events (starts_at, recurrence_ends_at)
    WHERE recurrence_rule IS NOT NULL AND NOT is_deleted;

CREATE TABLE event_attendees (
    LIKE base_columns INCLUDING DEFAULTS,
    event_id        uuid        NOT NULL,
    user_id         uuid,       -- iam
    guest_id        uuid,       -- guest-bc
    display_name    varchar     NOT NULL,
    email           varchar,
    is_organizer    boolean     NOT NULL DEFAULT false,
    response_status varchar     NOT NULL DEFAULT 'NEEDS_ACTION',
    responded_at    timestamptz,
    CONSTRAINT pk_event_attendees PRIMARY KEY (id),
    CONSTRAINT fk_event_attendees_event_id FOREIGN KEY (event_id) REFERENCES events (id),
    CONSTRAINT chk_event_attendees_response
        CHECK (response_status IN ('NEEDS_ACTION', 'ACCEPTED', 'TENTATIVE', 'DECLINED'))
);
CREATE UNIQUE INDEX uq_event_attendees_event_id_email
    ON event_attendees (event_id, lower(email)) WHERE email IS NOT NULL AND NOT is_deleted;
CREATE UNIQUE INDEX uq_event_attendees_organizer
    ON event_attendees (event_id) WHERE is_organizer AND NOT is_deleted;
CREATE INDEX idx_event_attendees_event_id ON event_attendees (event_id);

CREATE TABLE event_reminders (
    LIKE base_columns INCLUDING DEFAULTS,
    event_id       uuid    NOT NULL,
    method         varchar NOT NULL DEFAULT 'POPUP',
    minutes_before integer NOT NULL,
    CONSTRAINT pk_event_reminders PRIMARY KEY (id),
    CONSTRAINT fk_event_reminders_event_id FOREIGN KEY (event_id) REFERENCES events (id),
    CONSTRAINT chk_event_reminders_method CHECK (method IN ('POPUP', 'EMAIL')),
    CONSTRAINT chk_event_reminders_minutes CHECK (minutes_before BETWEEN 0 AND 40320)
);
CREATE UNIQUE INDEX uq_event_reminders_event_id_method_minutes_before
    ON event_reminders (event_id, method, minutes_before) WHERE NOT is_deleted;

-- One reminder of one occurrence goes out once.
CREATE TABLE reminder_deliveries (
    LIKE base_columns INCLUDING DEFAULTS,
    reminder_id          uuid        NOT NULL,
    occurrence_starts_at timestamptz NOT NULL,
    delivered_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_reminder_deliveries PRIMARY KEY (id),
    CONSTRAINT fk_reminder_deliveries_reminder_id
        FOREIGN KEY (reminder_id) REFERENCES event_reminders (id),
    CONSTRAINT uq_reminder_deliveries_reminder_id_occurrence_starts_at
        UNIQUE (reminder_id, occurrence_starts_at)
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

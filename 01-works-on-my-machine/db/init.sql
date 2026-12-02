-- Runs once, the first time the Postgres container starts with an empty volume.

CREATE TABLE pokemon (
    id      SERIAL PRIMARY KEY,
    dex     INTEGER NOT NULL CHECK (dex BETWEEN 1 AND 1025),
    name    TEXT    NOT NULL,
    types   TEXT    NOT NULL,
    trainer TEXT    NOT NULL CHECK (trainer IN ('Jessie', 'James', 'Meowth', 'Giovanni')),
    level   INTEGER NOT NULL CHECK (level BETWEEN 1 AND 100)
);

INSERT INTO pokemon (dex, name, types, trainer, level) VALUES
    (24,  'Arbok',      'Poison',       'Jessie',   32),
    (202, 'Wobbuffet',  'Psychic',      'Jessie',   30),
    (110, 'Weezing',    'Poison',       'James',    33),
    (71,  'Victreebel', 'Grass/Poison', 'James',    31),
    (52,  'Meowth',     'Normal',       'Meowth',   25),
    (53,  'Persian',    'Normal',       'Giovanni', 48),
    (112, 'Rhydon',     'Ground/Rock',  'Giovanni', 55),
    (150, 'Mewtwo',     'Psychic',      'Giovanni', 70);

-- Cada revancha conserva el identificador de campaña, pero nunca su revisión.
CREATE TABLE abyss_results (
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  cleared integer NOT NULL CHECK (cleared >= 0),
  challenge text NOT NULL,
  classes text[] NOT NULL CHECK (cardinality(classes) BETWEEN 2 AND 6),
  finished_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, revision)
);

CREATE INDEX abyss_top ON abyss_results
  (cleared DESC, finished_at, campaign_id, revision);
CREATE INDEX abyss_personal_best ON abyss_results (campaign_id, cleared DESC);

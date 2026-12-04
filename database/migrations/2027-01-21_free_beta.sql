-- Free beta: while free_beta is on, every lesson that costs Kim cương (is_premium) is open to all and
-- nothing is charged to open it. is_premium itself is left as it is, so switching off locks them again.
-- free_beta_until (Vietnam day, optional): the switch turns itself off after that day.
-- Switched in the web admin (/admin/gems). Read by lib/growthConfig.ts freeBeta(). Safe to run again.

ALTER TABLE growth_settings ADD COLUMN IF NOT EXISTS free_beta boolean NOT NULL DEFAULT false;
ALTER TABLE growth_settings ADD COLUMN IF NOT EXISTS free_beta_until date;

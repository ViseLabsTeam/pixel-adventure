-- Ampliar los asientos sin alterar la identidad de las plazas existentes.
ALTER TABLE campaign_players
  DROP CONSTRAINT campaign_players_slot_check,
  ADD CONSTRAINT campaign_players_slot_check CHECK (slot BETWEEN 0 AND 5);

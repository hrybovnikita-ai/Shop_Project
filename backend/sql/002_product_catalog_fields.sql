ALTER TABLE products
  ADD COLUMN IF NOT EXISTS rating NUMERIC(2,1) NOT NULL DEFAULT 4.5
    CHECK (rating >= 0 AND rating <= 5);
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS badge TEXT;
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS old_price NUMERIC(10,2)
    CHECK (old_price IS NULL OR old_price >= 0);

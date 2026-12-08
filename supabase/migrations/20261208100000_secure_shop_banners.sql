ALTER TABLE public."ShopBanner" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."ShopBanner" FROM anon, authenticated;

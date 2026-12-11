-- ============================================================================
-- AFRIQUE BUSINESS — Compteur de vues des annonces (v3.2.0, 2026-12-11)
-- À appliquer dans le SQL Editor du projet Supabase « BUSINESS »
-- (wlvzjhpfcvwcgyelpsnx). Script idempotent : réexécutable sans danger.
--
-- L'application fonctionne déjà sans cette migration (dégradation propre) ;
-- une fois appliquée, chaque ouverture de fiche incrémente le compteur,
-- affiché sur la fiche et totalisé dans l'espace vendeur (Profil > Vues).
-- ============================================================================

-- 1. Colonne compteur (défaut 0, jamais négative)
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS views bigint NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'listings_views_non_negative'
  ) THEN
    ALTER TABLE public.listings
      ADD CONSTRAINT listings_views_non_negative CHECK (views >= 0);
  END IF;
END $$;

-- 2. RPC d'incrément atomique.
--    SECURITY DEFINER : nécessaire car la RLS n'autorise l'UPDATE qu'au
--    propriétaire, alors qu'un visiteur (même non connecté) doit pouvoir
--    compter une vue. La fonction ne fait QUE +1 sur une annonce active
--    et retourne le nouveau total : aucune autre donnée n'est modifiable.
CREATE OR REPLACE FUNCTION public.increment_listing_views(p_listing_id uuid)
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.listings
     SET views = views + 1
   WHERE id = p_listing_id
     AND status = 'active'
  RETURNING views;
$$;

-- 3. Droits d'exécution : visiteurs anonymes + utilisateurs connectés
REVOKE ALL ON FUNCTION public.increment_listing_views(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_listing_views(uuid) TO anon, authenticated;

-- Vérification (optionnel) :
-- SELECT id, title, views FROM public.listings ORDER BY views DESC LIMIT 5;

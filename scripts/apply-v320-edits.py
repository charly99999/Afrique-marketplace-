#!/usr/bin/env python3
"""Éditions fonctionnelles v3.2.0 — chaque remplacement est vérifié."""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []

def edit(rel, pairs):
    p = ROOT / rel
    txt = p.read_text()
    for old, new in pairs:
        if old not in txt:
            fails.append(f"{rel}: INTROUVABLE -> {old[:90]!r}")
        else:
            txt = txt.replace(old, new, 1)
    p.write_text(txt)
    print("OK", rel)

# ---------- supabaseData : champ views + incrément RPC tolérant ----------
edit("src/lib/supabaseData.ts", [
    ("  edited_at?: string | null;\n  created_at: string;",
     "  edited_at?: string | null;\n  views?: number | null;\n  created_at: string;"),
])
with open(ROOT / "src/lib/supabaseData.ts", "a") as f:
    f.write('''
/**
 * Incrémente le compteur de vues d'une annonce via la RPC
 * `increment_listing_views` (voir supabase/migrations/20261211_listing_views.sql).
 * Dégradation propre : si la colonne/RPC n'existe pas encore côté Supabase,
 * l'appel échoue silencieusement et l'app continue de fonctionner.
 * Une seule vue comptée par annonce et par session de navigation.
 */
const viewedListingIds = new Set<string>();

export async function incrementListingViews(listingId: string): Promise<number | null> {
  if (!listingId || viewedListingIds.has(listingId)) return null;
  viewedListingIds.add(listingId);
  try {
    const { data, error } = await supabase.rpc('increment_listing_views', {
      p_listing_id: listingId,
    });
    if (error) return null;
    return typeof data === 'number' ? data : null;
  } catch {
    return null;
  }
}
''')
print("OK supabaseData incrementListingViews")

# ---------- App.tsx : chargement, lien direct ?annonce=, vues ----------
edit("src/App.tsx", [
    ("  const [listings, setListings] = useState<Listing[]>([]);",
     "  const [listings, setListings] = useState<Listing[]>([]);\n  const [listingsLoading, setListingsLoading] = useState(true);"),
    ("""  const loadListings = async () => {
    setListingsError(null);""",
     """  const loadListings = async () => {
    setListingsError(null);
    setListingsLoading(true);"""),
    ("""    } catch (err: any) {
      console.error('loadListings error:', err);
      setListingsError(err?.message || 'Impossible de charger les annonces. Vérifiez votre connexion.');
    }
  };""",
     """    } catch (err: any) {
      console.error('loadListings error:', err);
      setListingsError(err?.message || 'Impossible de charger les annonces. Vérifiez votre connexion.');
    } finally {
      setListingsLoading(false);
    }
  };

  // Ouvre une fiche annonce et synchronise l'URL (?annonce=<id>) pour le partage
  const openListing = (listing: Listing) => {
    setSelectedListing(listing);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('annonce', listing.id);
      url.hash = '';
      window.history.replaceState(null, '', url.pathname + url.search);
    } catch {
      /* URL non modifiable : la fiche s'ouvre quand même */
    }
  };"""),
    ("        status: l.status,\n        createdAt: l.created_at,",
     "        status: l.status,\n        viewsCount: typeof l.views === 'number' ? l.views : undefined,\n        createdAt: l.created_at,"),
    # deep link : ?annonce= et /annonce/<id> en plus des anciens formats
    ("""        // Check query param
        if (!targetId && search) {
          const params = new URLSearchParams(search);
          targetId = params.get('ad') || params.get('listing');
        }""",
     """        // Check query param (?annonce=<id> est le format officiel de partage)
        if (!targetId && search) {
          const params = new URLSearchParams(search);
          targetId = params.get('annonce') || params.get('ad') || params.get('listing');
        }

        // Check path: /annonce/<id>
        if (!targetId) {
          const pathMatch = window.location.pathname.match(/^\\/annonce\\/([a-zA-Z0-9_\\-]+)/);
          if (pathMatch) targetId = pathMatch[1];
        }"""),
    ("          status: data.status || 'active',\n          createdAt: data.created_at,",
     "          status: data.status || 'active',\n          viewsCount: typeof data.views === 'number' ? data.views : undefined,\n          createdAt: data.created_at,"),
    # passer isLoading + openListing aux vues
    ("              listingsError={listingsError}\n              onRetryLoad={loadListings}\n              onSelectListing={(l) => setSelectedListing(l)}",
     "              listingsError={listingsError}\n              isLoading={listingsLoading}\n              onRetryLoad={loadListings}\n              onSelectListing={openListing}"),
    ("""              searchQuery={searchQuery}
              dataSaver={dataSaver}
              onSelectListing={(l) => setSelectedListing(l)}""",
     """              searchQuery={searchQuery}
              dataSaver={dataSaver}
              isLoading={listingsLoading}
              onSelectListing={openListing}"""),
    ("              onSelectListing={(l) => setSelectedListing(l)}\n            />\n          ) : null}",
     "              onSelectListing={openListing}\n            />\n          ) : null}"),
    # fermeture : nettoyer aussi ?annonce=
    ("""          if (url.searchParams.has('ad')) {
            url.searchParams.delete('ad');
            changed = true;
          }""",
     """          if (url.searchParams.has('annonce')) {
            url.searchParams.delete('annonce');
            changed = true;
          }
          if (url.searchParams.has('ad')) {
            url.searchParams.delete('ad');
            changed = true;
          }"""),
])

# ---------- FeedView : squelettes, total, section téléchargement, lien ?annonce= ----------
edit("src/components/FeedView.tsx", [
    ("import { SafeImage } from './SafeImage';",
     "import { SafeImage } from './SafeImage';\nimport { ListingSkeletons } from './ListingSkeletons';"),
    ("  listingsError?: string | null;",
     "  listingsError?: string | null;\n  isLoading?: boolean;"),
    ("  listingsError = null,\n  onRetryLoad,",
     "  listingsError = null,\n  isLoading = false,\n  onRetryLoad,"),
    ("    const directAdUrl = `${origin}/?ad=${listing.id}#ad-${listing.id}`;",
     "    const directAdUrl = `${origin}/?annonce=${listing.id}`;"),
    ("""        {filteredListings.length === 0 ? (""",
     """        {isLoading && listings.length === 0 ? (
          <ListingSkeletons />
        ) : filteredListings.length === 0 ? ("""),
    ("""          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">""",
     """          <>
            <p className="text-xs font-semibold text-[#596273] mb-3" aria-live="polite">
              <span className="text-[#172033] font-black tabular-nums">{filteredListings.length}</span>{' '}
              {filteredListings.length > 1 ? 'annonces' : 'annonce'}
              {selectedCategory === 'ALL' && !activeSearch
                ? scopeAllAfrica
                  ? ' dans toute l\\'Afrique'
                  : ` en ${countryConfig.name}`
                : ' correspondant à votre recherche'}
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">"""),
    # section téléchargement en bas du flux
    ("""          {/* Load More Button */}""",
     """          {/* Télécharger l'application (Android / iPhone / iPad) */}
          <PWAInstallButton variant="section" className="mt-8" />

          {/* Load More Button */}"""),
])

# ---------- ExploreView : squelettes + compteur propre ----------
edit("src/components/ExploreView.tsx", [
    ("import { SafeImage } from './SafeImage';",
     "import { SafeImage } from './SafeImage';\nimport { ListingSkeletons } from './ListingSkeletons';"),
    ("  dataSaver?: boolean;\n  onSelectListing: (listing: Listing) => void;",
     "  dataSaver?: boolean;\n  isLoading?: boolean;\n  onSelectListing: (listing: Listing) => void;"),
    ("  dataSaver = false,\n  onSelectListing,",
     "  dataSaver = false,\n  isLoading = false,\n  onSelectListing,"),
    ("""      {/* Results Count */}
      <div className="mb-3 text-xs font-semibold text-[#596273]">
        <span>{filtered.length} annonce(s) trouvée(s)</span>
      </div>

      {/* Listings Grid */}
      {filtered.length === 0 ? (""",
     """      {/* Results Count */}
      {!isLoading && (
        <div className="mb-3 text-xs font-semibold text-[#596273]" aria-live="polite">
          <span className="text-[#172033] font-black tabular-nums">{filtered.length}</span>{' '}
          <span>{filtered.length > 1 ? 'annonces trouvées' : 'annonce trouvée'}</span>
        </div>
      )}

      {/* Listings Grid */}
      {isLoading && listings.length === 0 ? (
        <ListingSkeletons />
      ) : filtered.length === 0 ? ("""),
])

# ---------- ListingDetailModal : fond flouté, vues, partage WhatsApp ----------
edit("src/components/ListingDetailModal.tsx", [
    ("import { rpcGetContactPhone, submitReport, toggleFavorite, getFavoriteListingIds, downloadImageSafely } from '../lib/supabaseData';",
     "import { rpcGetContactPhone, submitReport, toggleFavorite, getFavoriteListingIds, downloadImageSafely, incrementListingViews } from '../lib/supabaseData';"),
    ("  ChevronLeft, ChevronRight, Download\n} from 'lucide-react';",
     "  ChevronLeft, ChevronRight, Download, Eye, Link2\n} from 'lucide-react';"),
    ("  const [isFav, setIsFav] = useState(false);",
     "  const [isFav, setIsFav] = useState(false);\n  const [viewsCount, setViewsCount] = useState<number | undefined>(undefined);"),
    ("""    setSelectedImageIdx(0);
    setSellerPhone(null);""",
     """    setSelectedImageIdx(0);
    setSellerPhone(null);
    setViewsCount(listing.viewsCount);

    // Compteur de vues : incrément à l'ouverture (silencieux si la colonne
    // Supabase n'existe pas encore, voir incrementListingViews).
    incrementListingViews(listing.id).then((total) => {
      if (typeof total === 'number') setViewsCount(total);
    }).catch(() => {});"""),
    ("  const directAdUrl = `${origin}/?ad=${listing.id}#ad-${listing.id}`;",
     "  const directAdUrl = `${origin}/?annonce=${listing.id}`;"),
    # partage WhatsApp + copie du lien direct
    ("""  const effectiveContactPhone = listing.contact_phone || seller.phone || sellerPhone;""",
     """  const handleShareWhatsApp = () => {
    const text = `🛍️ *${listing.title}*\\n💰 Prix : *${safePrice.toLocaleString()} ${safeCurrency}*\\n📍 Lieu : ${listing.city || ''}, ${countryConfig.name}\\n👉 Voir l'annonce sur *Afrique Business* :\\n${directAdUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopyLink = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(directAdUrl).then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2500);
      }).catch(() => appToast('Copie automatique bloquée par le navigateur.', 'error'));
    } else {
      appToast('Copie non supportée sur ce navigateur.', 'info');
    }
  };

  const effectiveContactPhone = listing.contact_phone || seller.phone || sellerPhone;"""),
    # galerie : fond flouté au lieu des bandes noires
    ("""            <div className="relative bg-black w-full aspect-4/3 sm:aspect-16/9 flex items-center justify-center overflow-hidden group">
              <SafeImage
                src={images[selectedImageIdx]}
                alt={listing.title}
                loading="eager"
                className="w-full h-full object-contain cursor-zoom-in"
                onClick={() => setIsFullscreenPhoto(true)}
              />""",
     """            <div className="relative bg-[#141418] w-full aspect-4/3 sm:aspect-16/9 flex items-center justify-center overflow-hidden group">
              {/* Fond flouté de la même photo : fini les bandes noires sur les photos portrait */}
              <img
                src={images[selectedImageIdx]}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-70 pointer-events-none"
              />
              <SafeImage
                src={images[selectedImageIdx]}
                alt={listing.title}
                loading="eager"
                className="relative w-full h-full object-contain cursor-zoom-in drop-shadow-2xl"
                onClick={() => setIsFullscreenPhoto(true)}
              />"""),
    # vues + date sous le titre (après les pills catégorie)
    ("""                {/* Edited at notice */}""",
     """                {/* Vues de l'annonce */}
                {typeof viewsCount === 'number' && (
                  <p className="text-[11px] text-[#596273] mt-2 flex items-center gap-1.5 font-semibold">
                    <Eye className="w-3.5 h-3.5 text-[#C69A35]" />
                    <span className="tabular-nums">{viewsCount.toLocaleString('fr-FR')}</span>
                    <span>{viewsCount > 1 ? 'vues' : 'vue'}</span>
                  </p>
                )}

                {/* Partager l'annonce (lien direct) */}
                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs min-h-[40px]"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Partager sur WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5E8EF] hover:border-[#C69A35]/60 text-[#172033] text-xs font-bold transition-colors cursor-pointer shadow-xs min-h-[40px]"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#C69A35]" />
                    Copier le lien
                  </button>
                </div>

                {/* Edited at notice */}"""),
])

# ---------- ProfileView : total des vues + section téléchargement ----------
edit("src/components/ProfileView.tsx", [
    ("import { SafeImage, SafeAvatar } from './SafeImage';",
     "import { SafeImage, SafeAvatar } from './SafeImage';\nimport { PWAInstallButton } from './PWAInstallButton';"),
    ("  const favoritesCount = favoriteListings.length;",
     """  const favoritesCount = favoriteListings.length;
  // Total des vues des annonces du vendeur (0 tant que la colonne Supabase
  // `views` n'est pas créée : l'affichage reste propre dans les deux cas).
  const totalViews = userListings.reduce(
    (sum, l: any) => sum + (typeof l.views === 'number' ? l.views : 0),
    0
  );"""),
    ('        <div className="grid grid-cols-4 gap-2 mt-4 pt-3.5 border-t border-[#E5E8EF] text-center">',
     '        <div className="grid grid-cols-5 gap-2 mt-4 pt-3.5 border-t border-[#E5E8EF] text-center">'),
    ("""          <div className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF]">
            <span className="text-sm font-black text-rose-600 block tabular-nums">{favoritesCount}</span>
            <span className="text-[10px] text-[#596273] font-medium">Favoris</span>
          </div>
        </div>""",
     """          <div className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF]">
            <span className="text-sm font-black text-rose-600 block tabular-nums">{favoritesCount}</span>
            <span className="text-[10px] text-[#596273] font-medium">Favoris</span>
          </div>

          <div className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF]">
            <span className="text-sm font-black text-[#172033] block tabular-nums">{totalViews.toLocaleString('fr-FR')}</span>
            <span className="text-[10px] text-[#596273] font-medium">Vues</span>
          </div>
        </div>"""),
])

if fails:
    print("\nÉCHECS :")
    [print(" -", f) for f in fails]
    sys.exit(1)
print("\nToutes les éditions appliquées.")

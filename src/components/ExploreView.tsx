import React, { useState } from 'react';
import { Listing, CountryCode } from '../types';
import { AFRICAN_COUNTRIES } from '../data/countries';
import { convertAndFormatPrice } from '../lib/currency';
import { CategoryKey } from '../lib/supabaseData';
import { CATEGORIES_LIST, CategoryGoldIcon } from '../data/categories';
import { 
  Search, Grid, ShieldCheck, ArrowUpDown, Package
} from 'lucide-react';
import { SafeImage } from './SafeImage';
import { ListingSkeletons } from './ListingSkeletons';

interface ExploreViewProps {
  listings: Listing[];
  currentCountry: CountryCode;
  viewerCurrency: string;
  searchQuery?: string;
  dataSaver?: boolean;
  isLoading?: boolean;
  onSelectListing: (listing: Listing) => void;
  onQuickSell: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  listings,
  currentCountry,
  viewerCurrency,
  searchQuery: externalSearchQuery = '',
  dataSaver = false,
  isLoading = false,
  onSelectListing,
  onQuickSell,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<CategoryKey | 'ALL'>('ALL');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | 'neuf' | 'occasion'>('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [sortBy, setSortBy] = useState<'recent' | 'price_asc' | 'price_desc'>('recent');
  const [visibleCount, setVisibleCount] = useState(24);

  const countryConfig = AFRICAN_COUNTRIES[currentCountry] || AFRICAN_COUNTRIES.CI;
  const activeSearch = search.trim() || externalSearchQuery.trim();

  React.useEffect(() => {
    setVisibleCount(24);
  }, [activeSearch, selectedCat, conditionFilter, verifiedOnly, maxPrice, sortBy]);

  const filtered = listings.filter((l) => {
    if (selectedCat !== 'ALL' && l.category !== selectedCat) return false;
    if (verifiedOnly && !l.seller?.verified) return false;
    if (conditionFilter !== 'ALL' && l.condition !== conditionFilter) return false;
    if (maxPrice && l.price > Number(maxPrice)) return false;
    if (activeSearch) {
      const q = activeSearch.toLowerCase();
      return (
        (l.title || '').toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.description || '').toLowerCase().includes(q) ||
        (l.subcategory || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (sortBy === 'price_asc') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price_desc') {
    filtered.sort((a, b) => b.price - a.price);
  } else {
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 pb-28 text-[#172033] bg-[#F8F9FC] min-h-screen">
      {/* Search & Header */}
      <div className="mb-4 space-y-3">
        <div>
          <h2 className="text-lg font-black text-[#172033] tracking-tight">
            Explorer les Annonces
          </h2>
          <p className="text-xs text-[#596273]">
            Filtrez et découvrez les meilleures opportunités en {countryConfig.name} et partout en Afrique
          </p>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#596273] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par mot-clé, produit, ville..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E5E8EF] text-base sm:text-xs text-[#172033] placeholder-[#596273] font-medium focus:border-[#C69A35] focus:outline-none transition-all shadow-xs"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => setSelectedCat('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer min-h-[44px] flex items-center gap-1.5 shadow-xs ${
              selectedCat === 'ALL'
                ? 'bg-linear-to-r from-[#C69A35] to-[#E7C875] text-[#172033] font-extrabold'
                : 'bg-white border border-[#E5E8EF] text-[#596273] hover:text-[#172033]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Toutes catégories</span>
          </button>
          {CATEGORIES_LIST.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCat(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer min-h-[44px] flex items-center gap-1.5 shadow-xs ${
                selectedCat === c.id
                  ? 'bg-linear-to-r from-[#C69A35] to-[#E7C875] text-[#172033] font-extrabold'
                  : 'bg-white border border-[#E5E8EF] text-[#596273] hover:text-[#172033]'
              }`}
            >
              <CategoryGoldIcon
                categoryKey={c.id}
                className={`w-3.5 h-3.5 ${selectedCat === c.id ? 'text-[#172033]' : 'text-[#C69A35]'}`}
              />
              <span>{c.label}</span>
            </button>
          ))}
        </div>

        {/* Sub-Filters: Verified, Condition, Max Price */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setVerifiedOnly(!verifiedOnly)}
              className={`px-3 py-1.5 rounded-xl border font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs ${
                verifiedOnly
                  ? 'bg-[#C69A35]/15 border-[#C69A35] text-[#172033] font-bold'
                  : 'bg-white border-[#E5E8EF] text-[#596273] hover:text-[#172033]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#C69A35]" />
              <span>Vendeurs vérifiés</span>
            </button>

            <button
              onClick={() => setConditionFilter(conditionFilter === 'neuf' ? 'ALL' : 'neuf')}
              className={`px-3 py-1.5 rounded-xl border font-semibold cursor-pointer transition-colors shadow-xs ${
                conditionFilter === 'neuf'
                  ? 'bg-[#C69A35]/15 border-[#C69A35] text-[#172033] font-bold'
                  : 'bg-white border-[#E5E8EF] text-[#596273] hover:text-[#172033]'
              }`}
            >
              Neuf uniquement
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              placeholder={`Prix max (${countryConfig.currency})`}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-34 px-2.5 py-1.5 rounded-xl bg-white border border-[#E5E8EF] text-xs text-[#172033] placeholder-[#596273] focus:outline-none focus:border-[#C69A35] shadow-xs"
            />

            <div className="flex items-center gap-1 bg-white border border-[#E5E8EF] px-2 py-1.5 rounded-xl text-xs text-[#172033] shadow-xs">
              <ArrowUpDown className="w-3 h-3 text-[#C69A35]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-[#172033] font-semibold text-xs focus:outline-none cursor-pointer"
              >
                <option value="recent">Plus récent</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Results Count */}
      {!isLoading && (
        <div className="mb-3 text-xs font-semibold text-[#596273]" aria-live="polite">
          <span className="text-[#172033] font-black tabular-nums">{filtered.length}</span>{' '}
          <span>{filtered.length > 1 ? 'annonces trouvées' : 'annonce trouvée'}</span>
        </div>
      )}

      {/* Listings Grid */}
      {isLoading && listings.length === 0 ? (
        <ListingSkeletons />
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-[#E5E8EF] text-center space-y-3 shadow-xs">
          <Package className="w-10 h-10 text-[#596273] mx-auto opacity-50" />
          <h4 className="text-sm font-bold text-[#172033]">Aucun article ne correspond à votre recherche</h4>
          <p className="text-xs text-[#596273] max-w-xs mx-auto">
            Modifiez vos filtres ou déposez votre annonce pour proposer ce que vous recherchez.
          </p>
          <button
            onClick={onQuickSell}
            className="px-5 py-2.5 rounded-xl bg-linear-to-r from-[#C69A35] to-[#E7C875] text-[#172033] text-xs font-bold hover:brightness-105 cursor-pointer shadow-xs"
          >
            + Déposer une annonce
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filtered.slice(0, visibleCount).map((listing) => {
              const { formatted } = convertAndFormatPrice(
                listing.price,
                listing.currency,
                viewerCurrency
              );

              return (
                <div
                  key={listing.id}
                  onClick={() => onSelectListing(listing)}
                  className="rounded-2xl bg-white border border-[#E5E8EF] hover:border-[#C69A35]/50 overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="relative aspect-4/3 w-full bg-[#F1F4F9] overflow-hidden">
                    <SafeImage
                      src={dataSaver ? undefined : listing.images[0]}
                      alt={listing.title}
                      loading="lazy"
                      fallbackLabel={dataSaver && listing.images[0] ? 'Aperçu allégé (Économie)' : 'Photo indisponible'}
                      className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-300"
                    />
                    <div className="absolute top-2 left-2">
                      <span className="px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-[#C69A35] border border-[#C69A35]/30 text-[9px] font-bold shadow-xs">
                        {listing.condition === 'neuf' ? 'Neuf' : 'Occasion'}
                      </span>
                    </div>
                    <div className="absolute top-2 right-2 bg-white/95 backdrop-blur-xs px-1.5 py-0.5 rounded-md text-xs font-bold border border-[#E5E8EF] shadow-xs">
                      {AFRICAN_COUNTRIES[listing.country]?.flag || countryConfig.flag}
                    </div>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <span className="text-base font-black text-[#C69A35] tabular-nums block mb-1">
                        {formatted}
                      </span>
                      <h4 className="text-xs font-bold text-[#172033] line-clamp-2 leading-snug group-hover:text-[#C69A35] transition-colors">
                        {listing.title}
                      </h4>
                    </div>

                    <div className="pt-2 border-t border-[#E5E8EF] flex items-center justify-between text-[11px] text-[#596273]">
                      <span className="truncate">{listing.city}</span>
                      {listing.seller?.verified && (
                        <span className="flex items-center gap-1 text-[#C69A35] font-bold text-[10px]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Vérifié</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filtered.length > visibleCount && (
            <div className="pt-6 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 24)}
                className="px-6 py-3 rounded-xl bg-white hover:bg-[#F8F9FC] text-[#172033] text-xs font-bold border border-[#E5E8EF] transition-colors cursor-pointer min-h-[44px] shadow-xs"
              >
                Afficher plus d&apos;annonces ({filtered.length - visibleCount} restantes)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

import React from 'react';

/** Squelettes de chargement des cartes annonces (jamais « Aucune annonce » pendant le chargement). */
export const ListingSkeletons: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div aria-busy="true" aria-label="Chargement des annonces">
    <p className="text-xs font-semibold text-[#596273] mb-3 flex items-center gap-2">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#C69A35]/30 border-t-[#C69A35] animate-spin inline-block" />
      Chargement des annonces…
    </p>
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-white border border-[#E5E8EF] overflow-hidden shadow-xs animate-pulse"
        >
          <div className="aspect-4/3 w-full bg-[#EEF1F6]" />
          <div className="p-3.5 space-y-2.5">
            <div className="h-4 w-2/3 rounded bg-[#EEF1F6]" />
            <div className="h-3 w-full rounded bg-[#EEF1F6]" />
            <div className="h-3 w-1/2 rounded bg-[#EEF1F6]" />
            <div className="pt-2 border-t border-[#E5E8EF]">
              <div className="h-3 w-1/3 rounded bg-[#EEF1F6]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

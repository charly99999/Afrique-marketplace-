import React, { useState, useEffect } from 'react';
import { Listing, CountryCode } from '../types';
import { convertAndFormatPrice } from '../lib/currency';
import { rpcGetContactPhone, submitReport, toggleFavorite, getFavoriteListingIds, downloadImageSafely, incrementListingViews } from '../lib/supabaseData';
import { AFRICAN_COUNTRIES } from '../data/countries';
import { getCategoryItem, CategoryGoldIcon } from '../data/categories';
import { appConfirm, appToast } from '../lib/feedback';
import { LISTING_PLACEHOLDER_SVG, SafeImage, SafeAvatar } from './SafeImage';
import {
  X, ShieldCheck, Phone, MessageSquare, Share2,
  MapPin, Heart, Flag, Edit, CheckCircle, PauseCircle,
  PlayCircle, Trash2, Maximize2, Calendar, ExternalLink, Mail,
  ChevronLeft, ChevronRight, Download, Eye, Link2
} from 'lucide-react';

interface ListingDetailModalProps {
  listing: Listing | null;
  isOpen: boolean;
  onClose: () => void;
  viewerCurrency: string;
  currentUserId?: string;
  onStartChat: (sellerId: string, listingId: string, listingTitle: string) => void;
  onEditListing?: (listing: Listing) => void;
  onStatusChange?: (listingId: string, newStatus: 'active' | 'sold' | 'paused') => void;
  onDeleteListing?: (listingId: string) => void;
  onRequireAuth?: () => void;
}

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  isOpen,
  onClose,
  viewerCurrency,
  currentUserId,
  onStartChat,
  onEditListing,
  onStatusChange,
  onDeleteListing,
  onRequireAuth,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isFullscreenPhoto, setIsFullscreenPhoto] = useState(false);
  const [sellerPhone, setSellerPhone] = useState<string | null>(null);
  const [loadingPhone, setLoadingPhone] = useState(false);
  const [isFav, setIsFav] = useState(false);
  const [viewsCount, setViewsCount] = useState<number | undefined>(undefined);
  const [copySuccess, setCopySuccess] = useState(false);

  // Report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Annonce frauduleuse ou fausse');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  useEffect(() => {
    if (!listing) return;
    setSelectedImageIdx(0);
    setSellerPhone(null);
    setViewsCount(listing.viewsCount);

    // Compteur de vues : incrément à l'ouverture (silencieux si la colonne
    // Supabase n'existe pas encore, voir incrementListingViews).
    incrementListingViews(listing.id).then((total) => {
      if (typeof total === 'number') setViewsCount(total);
    }).catch(() => {});
    setReportSubmitted(false);

    // Fetch contact phone via RPC get_contact_phone with robust error handling
    const fetchPhone = async () => {
      try {
        const targetSellerId = listing?.seller?.id || listing?.user_id;
        if (!targetSellerId) return;
        setLoadingPhone(true);
        const phone = await rpcGetContactPhone(targetSellerId);
        if (phone) {
          setSellerPhone(phone);
        }
      } catch (err) {
        console.warn('Erreur récupération contact phone:', err);
      } finally {
        setLoadingPhone(false);
      }
    };

    fetchPhone();

    // Check favorite status
    if (currentUserId && listing?.id) {
      getFavoriteListingIds(currentUserId).then((ids) => {
        setIsFav(ids.includes(listing.id));
      }).catch(() => {});
    }
  }, [listing, currentUserId]);

  // IMPORTANT : tous les hooks doivent être appelés AVANT tout return conditionnel
  // (sinon erreur React #310 « Rendered more hooks than during the previous render »).

  // Parse Facebook Page attribution
  const fbAttribution = React.useMemo(() => {
    if (!listing?.description) return null;
    const desc = listing.description;
    const pageMatch = desc.match(/Publié par\s*:\s*([^\n\r]+)/i);
    const urlMatch = desc.match(/(?:Voir sur Facebook\s*:\s*|Lien Facebook\s*:\s*)(https?:\/\/[^\s\n\r]+)/i);
    const hasFbId = /\[FB_POST_ID:[^\]]+\]/.test(desc);

    if (pageMatch || urlMatch || hasFbId) {
      return {
        pageName: pageMatch ? pageMatch[1].trim() : 'Page Facebook',
        url: urlMatch ? urlMatch[1].trim() : null,
      };
    }
    return null;
  }, [listing?.description]);

  // Clean description removing raw metadata tags
  const cleanDescription = React.useMemo(() => {
    if (!listing?.description) return '';
    return listing.description
      .replace(/\[FB_POST_ID:[^\]]+\]/g, '')
      .replace(/---\s*📢\s*Publié par[^\n]+/gi, '')
      .replace(/🔗\s*Voir sur Facebook[^\n]+/gi, '')
      .trim();
  }, [listing?.description]);

  if (!isOpen || !listing) return null;

  // Safe seller object fallback
  const seller = listing.seller || {
    id: listing.user_id || 'unknown',
    name: 'Vendeur Afrique Business',
    phone: listing.contact_phone || undefined,
    whatsapp: listing.whatsapp_phone || listing.contact_phone || undefined,
    avatarUrl: undefined,
    avatar_url: undefined,
    verified: false,
    phone_verified: false,
    city: listing.city,
    country: listing.country,
    chats_enabled: true,
  };

  const isOwner = Boolean(
    currentUserId &&
      (listing.user_id === currentUserId || (seller.id && seller.id === currentUserId))
  );
  const countryConfig = AFRICAN_COUNTRIES[(listing.country || 'CI') as CountryCode] || AFRICAN_COUNTRIES.CI;
  const images = (Array.isArray(listing.images) && listing.images.length > 0)
    ? listing.images.filter((img) => typeof img === 'string' && img.trim().length > 0)
    : [LISTING_PLACEHOLDER_SVG];

  const safePrice = Number(listing.price) || 0;
  const safeCurrency = listing.currency || 'FCFA';

  const { formatted, indicativeSecondary } = convertAndFormatPrice(
    safePrice,
    safeCurrency,
    viewerCurrency
  );

  // Generate accessible direct deep-link URL for this ad
  const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://afrique-afrique.com';
  const directAdUrl = `${origin}/?annonce=${listing.id}`;

  const handleToggleFavorite = async () => {
    if (!currentUserId) {
      onRequireAuth?.();
      return;
    }
    try {
      const newStatus = await toggleFavorite(currentUserId, listing.id);
      setIsFav(newStatus);
    } catch (err: any) {
      appToast(err?.message || 'Impossible de mettre à jour vos favoris.', 'error');
    }
  };

  const handleDownloadCurrentPhoto = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = images[selectedImageIdx];
    if (!url) return;
    try {
      await downloadImageSafely(url, `${listing.title}-${selectedImageIdx + 1}`);
      appToast('Photo téléchargée.', 'success');
    } catch (err: any) {
      appToast(err?.message || 'Téléchargement impossible pour cette image.', 'error');
    }
  };

  const handleShare = () => {
    const text = `🛍️ ${listing.title}\n💰 Prix : ${safePrice.toLocaleString()} ${safeCurrency}\n📍 Lieu : ${listing.city || ''}, ${countryConfig.name}\n👉 Voir l'annonce sur Afrique Business : ${directAdUrl}`;
    if (navigator.share) {
      navigator.share({
        title: listing.title,
        text,
        url: directAdUrl,
      }).catch(() => {});
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2500);
      }).catch(() => {
        appToast("Copie automatique bloquée par le navigateur.", 'error');
      });
    } else {
      appToast("Partage non supporté sur ce navigateur.", 'info');
    }
  };

  const handleShareWhatsApp = () => {
    const text = `🛍️ *${listing.title}*\n💰 Prix : *${safePrice.toLocaleString()} ${safeCurrency}*\n📍 Lieu : ${listing.city || ''}, ${countryConfig.name}\n👉 Voir l'annonce sur *Afrique Business* :\n${directAdUrl}`;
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

  const effectiveContactPhone = listing.contact_phone || seller.phone || sellerPhone;
  const effectiveWhatsAppPhone = listing.whatsapp_phone || seller.whatsapp || effectiveContactPhone;

  const handleCall = () => {
    if (!effectiveContactPhone) return;
    window.location.href = `tel:${effectiveContactPhone.replace(/[\s\-\(\)]/g, '')}`;
  };

  const handleWhatsApp = () => {
    if (!effectiveWhatsAppPhone) return;
    const cleanDigits = effectiveWhatsAppPhone.replace(/[^\d]/g, '');
    const msg = `Bonjour, je vous contacte depuis Afrique Business au sujet de votre annonce :
« ${listing.title} »
💰 Prix : ${safePrice.toLocaleString()} ${safeCurrency}
📍 Lieu : ${listing.city || ''}

👉 Lien direct pour voir l'article :
${directAdUrl}

Est-elle toujours disponible ?`;
    window.open(`https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleStartConversation = () => {
    if (!currentUserId) {
      onRequireAuth?.();
      return;
    }
    onStartChat(seller.id, listing.id, listing.title);
    onClose();
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireAuth?.();
      return;
    }
    try {
      await submitReport({
        reporter_id: currentUserId,
        target_type: 'listing',
        target_id: listing.id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSubmitted(true);
      setTimeout(() => {
        setShowReportModal(false);
        setReportSubmitted(false);
      }, 2000);
    } catch (err: any) {
      appToast(err?.message || 'Impossible d’envoyer le signalement.', 'error');
    }
  };

  const sellerInitials = seller.name
    ? seller.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AB';

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
        <div className="relative w-full max-w-xl max-h-[92vh] sm:rounded-2xl rounded-t-3xl bg-white border border-[#E5E8EF] overflow-hidden flex flex-col shadow-2xl text-[#172033]">
          {/* Header Bar */}
          <div className="flex items-center justify-between p-3.5 border-b border-[#E5E8EF] bg-white z-10">
            <div className="flex items-center gap-2 truncate pr-2">
              <span className="text-xs font-semibold text-[#596273] flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#C69A35] shrink-0" />
                <span className="truncate">{listing.city}, {countryConfig.name}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleFavorite}
                className={`p-2 rounded-full border transition-colors cursor-pointer ${
                  isFav
                    ? 'bg-rose-50 border-rose-300 text-rose-600'
                    : 'bg-[#F1F4F9] border-[#E5E8EF] text-[#596273] hover:text-[#172033]'
                }`}
                title="Ajouter aux favoris"
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
              </button>

              <button
                onClick={handleShare}
                className="p-2 rounded-full bg-[#F1F4F9] border border-[#E5E8EF] text-[#596273] hover:text-[#172033] transition-colors cursor-pointer"
                title="Partager"
              >
                <Share2 className="w-4 h-4" />
              </button>

              <button
                onClick={onClose}
                className="p-2 rounded-full bg-[#F1F4F9] border border-[#E5E8EF] text-[#596273] hover:text-[#172033] transition-colors cursor-pointer"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Copy Toast */}
          {copySuccess && (
            <div className="bg-[#C69A35] text-[#172033] text-xs font-bold py-1.5 text-center">
              Lien copié dans le presse-papier !
            </div>
          )}

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto">
            {/* Photo Gallery */}
            <div className="relative bg-[#141418] w-full aspect-4/3 sm:aspect-16/9 flex items-center justify-center overflow-hidden group">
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
              />

              {/* Status Badge */}
              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                {listing.status === 'sold' && (
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-800/90 text-zinc-300 text-xs font-bold border border-zinc-600 shadow-md">
                    Vendu
                  </span>
                )}
                {listing.status === 'paused' && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-900/80 text-amber-200 text-xs font-bold border border-amber-600 shadow-md">
                    En pause
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-[#1A1A22] text-[#D4AF37] text-[11px] font-bold border border-[#D4AF37]/30 shadow-md">
                  {listing.condition === 'neuf' ? 'Neuf' : 'Occasion'}
                </span>
              </div>

              {/* Gallery Prev/Next arrows & counter */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/85 transition-colors cursor-pointer"
                    title="Photo précédente"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx((prev) => (prev + 1) % images.length);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/85 transition-colors cursor-pointer"
                    title="Photo suivante"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Download & Fullscreen Buttons */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                {images.length > 1 && (
                  <span className="px-2 py-1 rounded-lg bg-black/65 text-white text-[11px] font-bold tabular-nums">
                    {selectedImageIdx + 1} / {images.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleDownloadCurrentPhoto}
                  className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/90 transition-colors cursor-pointer"
                  title="Télécharger la photo"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreenPhoto(true)}
                  className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/90 transition-colors cursor-pointer"
                  title="Plein écran"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>

              {/* Thumbnails */}
              {images.length > 1 && (
                <div className="absolute bottom-3 left-3 right-3 flex gap-2 overflow-x-auto py-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-transform shrink-0 ${
                        selectedImageIdx === idx ? 'border-[#D4AF37] scale-105' : 'border-white/40 opacity-70'
                      }`}
                    >
                      <SafeImage src={img} alt={`Miniature ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Price & Title */}
              <div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-2xl sm:text-3xl font-black text-[#C69A35] tabular-nums">
                    {formatted}
                  </span>
                  {indicativeSecondary && (
                    <span className="text-xs font-semibold text-[#596273] tabular-nums">
                      ({indicativeSecondary})
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#172033] leading-snug">
                  {listing.title}
                </h2>

                {/* Category & Subcategory Pills */}
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1F4F9] border border-[#E5E8EF] text-xs font-semibold text-[#172033]">
                    <CategoryGoldIcon categoryKey={listing.category as any} className="w-3.5 h-3.5 text-[#C69A35]" />
                    <span>{getCategoryItem(listing.category as any)?.label || listing.category}</span>
                  </div>
                  {listing.subcategory && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#C69A35]/15 border border-[#C69A35]/30 text-xs font-semibold text-[#172033]">
                      {listing.subcategory}
                    </span>
                  )}
                </div>
                
                {/* Vues de l'annonce */}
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

                {/* Edited at notice */}
                {listing.edited_at && (
                  <p className="text-[11px] text-[#596273] mt-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#C69A35]" />
                    <span>Modifiée le {new Date(listing.edited_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  </p>
                )}
              </div>

              {/* Description */}
              <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF]">
                <h3 className="text-xs font-bold text-[#596273] uppercase tracking-wider mb-2">
                  Description de l'annonce
                </h3>
                <p className="text-xs sm:text-sm text-[#172033] leading-relaxed whitespace-pre-line font-normal">
                  {cleanDescription || listing.description}
                </p>
              </div>

              {/* Facebook Page Attribution Card */}
              {fbAttribution && (
                <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-[#1877F2]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#1877F2] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#1877F2] font-black uppercase tracking-wider block">
                        Publication Importée
                      </span>
                      <span className="text-xs font-bold text-[#172033]">
                        Publié par {fbAttribution.pageName}
                      </span>
                    </div>
                  </div>

                  {fbAttribution.url && (
                    <a
                      href={fbAttribution.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer"
                    >
                      <span>Voir sur Facebook</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {/* Seller Profile Card */}
              <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <SafeAvatar
                    src={seller.avatarUrl || seller.avatar_url}
                    alt={seller.name}
                    initials={sellerInitials}
                    className="w-12 h-12 rounded-full object-cover border border-[#E5E8EF] bg-white"
                    fallbackClassName="w-12 h-12 rounded-full bg-linear-to-tr from-[#C69A35] to-[#E7C875] text-[#172033] font-bold flex items-center justify-center text-sm shadow-xs"
                  />

                  <div>
                    <h4 className="text-sm font-bold text-[#172033] flex items-center gap-1.5">
                      <span>{seller.name}</span>
                      {(seller.phone_verified || seller.verified) && (
                        <span title="Numéro vérifié par SMS" className="inline-flex items-center">
                          <ShieldCheck className="w-4 h-4 text-[#C69A35]" />
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-[#596273]">
                      {listing.city || ''}, {countryConfig.name}
                    </p>
                  </div>
                </div>

                {!isOwner && (
                  <button
                    onClick={() => setShowReportModal(true)}
                    className="p-1.5 text-xs text-[#596273] hover:text-red-600 flex items-center gap-1 cursor-pointer"
                    title="Signaler cette annonce"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Signaler</span>
                  </button>
                )}
              </div>

              {/* Contact phone section */}
              {(effectiveContactPhone || effectiveWhatsAppPhone) && (
                <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#C69A35]/30 space-y-2">
                  <span className="text-[11px] font-bold text-[#C69A35] uppercase tracking-wider block">
                    Coordonnées directes du vendeur
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {effectiveContactPhone && (
                      <div className="flex items-center gap-2 text-[#172033] bg-white px-3 py-2 rounded-xl border border-[#E5E8EF]">
                        <Phone className="w-4 h-4 text-[#C69A35] shrink-0" />
                        <div>
                          <span className="text-[10px] text-[#596273] block">Appels directs</span>
                          <span className="font-mono font-bold">{effectiveContactPhone}</span>
                        </div>
                      </div>
                    )}
                    {effectiveWhatsAppPhone && (
                      <div className="flex items-center gap-2 text-[#172033] bg-white px-3 py-2 rounded-xl border border-[#E5E8EF]">
                        <span className="text-emerald-600 font-bold shrink-0 text-sm">WhatsApp</span>
                        <div>
                          <span className="text-[10px] text-[#596273] block">Messagerie WhatsApp</span>
                          <span className="font-mono font-bold">{effectiveWhatsAppPhone}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Owner Controls */}
              {isOwner && (
                <div className="p-3 rounded-xl bg-white border border-[#C69A35]/40 space-y-2 shadow-xs">
                  <span className="text-[11px] font-bold text-[#C69A35] uppercase tracking-wider block">
                    Gestion de votre annonce
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      onClick={() => {
                        onEditListing?.(listing);
                        onClose();
                      }}
                      className="py-2 px-2.5 rounded-lg bg-[#F1F4F9] hover:bg-[#E5E8EF] text-xs font-bold text-[#172033] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5 text-[#C69A35]" />
                      <span>Modifier</span>
                    </button>

                    <button
                      onClick={() => onStatusChange?.(listing.id, (listing.status === 'sold' || (listing.status as string) === 'SOLD') ? 'active' : 'sold')}
                      className="py-2 px-2.5 rounded-lg bg-[#F1F4F9] hover:bg-[#E5E8EF] text-xs font-bold text-[#172033] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{(listing.status === 'sold' || (listing.status as string) === 'SOLD') ? 'Remettre en vente' : 'Marquer Vendu'}</span>
                    </button>

                    <button
                      onClick={() => onStatusChange?.(listing.id, listing.status === 'paused' ? 'active' : 'paused')}
                      className="py-2 px-2.5 rounded-lg bg-[#F1F4F9] hover:bg-[#E5E8EF] text-xs font-bold text-[#172033] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {listing.status === 'paused' ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5 text-[#C69A35]" />
                          <span>Réactiver</span>
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
                          <span>Mettre en pause</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={async () => {
                        const confirmed = await appConfirm({
                          title: 'Supprimer cette annonce ?',
                          message: 'Voulez-vous vraiment supprimer définitivement cette annonce ?',
                          confirmText: 'Supprimer',
                          cancelText: 'Annuler',
                          danger: true,
                        });
                        if (confirmed) {
                          onDeleteListing?.(listing.id);
                          onClose();
                        }
                      }}
                      className="py-2 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-bold text-red-700 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Service Client & Assistance Officielle */}
              <div className="p-4 rounded-2xl bg-white border border-[#E5E8EF] space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <h4 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
                      Service Client & Assistance
                    </h4>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C69A35]/15 text-[#C69A35] font-bold border border-[#C69A35]/30">
                    Assistance Directe
                  </span>
                </div>

                <p className="text-[11px] text-[#596273] leading-snug">
                  Un problème avec cette annonce, une question ou besoin d'assistance ? Notre service client officiel est disponible 7j/7 :
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                  <a
                    href={`https://wa.me/2250565242349?text=${encodeURIComponent(`Bonjour Service Client Afrique Business, j'ai une question concernant l'annonce « ${listing.title} » (ID: ${listing.id})`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                  >
                    <span>WhatsApp Service Client</span>
                    <span className="text-[11px] font-mono font-bold">+225 0565242349</span>
                  </a>

                  <a
                    href={`mailto:marcarnaudkonan2@gmail.com?subject=${encodeURIComponent(`Assistance annonce: ${listing.title} (#${listing.id})`)}`}
                    className="p-2.5 rounded-xl bg-[#F1F4F9] hover:bg-[#E5E8EF] border border-[#E5E8EF] text-[#172033] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#C69A35]" />
                    <span className="text-[10px] font-mono truncate">marcarnaudkonan2@gmail.com</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          {!isOwner && (
            <div className="p-3.5 bg-white border-t border-[#E5E8EF] flex items-center gap-2 z-10 shadow-lg">
              {/* Phone button */}
              {effectiveContactPhone && (
                <button
                  onClick={handleCall}
                  className="flex-1 py-3 px-3 rounded-xl bg-[#F1F4F9] hover:bg-[#E5E8EF] text-[#172033] text-xs font-bold flex items-center justify-center gap-2 border border-[#E5E8EF] active:scale-98 transition-all cursor-pointer min-h-[44px]"
                  title={`Appeler le ${effectiveContactPhone}`}
                >
                  <Phone className="w-4 h-4 text-[#C69A35]" />
                  <span>Appeler</span>
                </button>
              )}

              {/* WhatsApp button */}
              {effectiveWhatsAppPhone && (
                <button
                  onClick={handleWhatsApp}
                  className="flex-1 py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer min-h-[44px] shadow-xs"
                  title={`Écrire sur WhatsApp au ${effectiveWhatsAppPhone}`}
                >
                  <span>WhatsApp</span>
                </button>
              )}

              {/* Message button */}
              {seller?.chats_enabled === false ? (
                <div
                  className="flex-2 py-2.5 px-3 rounded-xl bg-[#F1F4F9] border border-[#E5E8EF] text-[#596273] text-[11px] font-semibold flex items-center justify-center text-center leading-tight min-h-[44px]"
                  title="Le vendeur ne souhaite pas recevoir de messages privés"
                >
                  Ce vendeur a désactivé les messages
                </div>
              ) : (
                <button
                  onClick={handleStartConversation}
                  className="flex-2 py-3 px-3 rounded-xl bg-linear-to-r from-[#C69A35] to-[#E7C875] text-[#172033] text-xs font-bold flex items-center justify-center gap-2 shadow-sm hover:brightness-105 active:scale-98 transition-all cursor-pointer min-h-[44px]"
                >
                  <MessageSquare className="w-4 h-4 text-[#172033] stroke-[2.5]" />
                  <span>Message</span>
                </button>
              )}
            </div>

          )}
        </div>
      </div>

      {/* Fullscreen Photo Modal */}
      {isFullscreenPhoto && (
        <div
          onClick={() => setIsFullscreenPhoto(false)}
          className="fixed inset-0 z-60 bg-black/95 flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in"
        >
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
            {images.length > 1 && (
              <span className="px-2.5 py-1 rounded-full bg-zinc-800 text-white text-xs font-bold tabular-nums">
                {selectedImageIdx + 1} / {images.length}
              </span>
            )}
            <button
              type="button"
              onClick={handleDownloadCurrentPhoto}
              className="p-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white cursor-pointer"
              title="Télécharger la photo"
            >
              <Download className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFullscreenPhoto(false);
              }}
              className="p-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white cursor-pointer"
              title="Fermer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-white cursor-pointer z-10"
                title="Photo précédente"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImageIdx((prev) => (prev + 1) % images.length);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-white cursor-pointer z-10"
                title="Photo suivante"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <SafeImage
            src={images[selectedImageIdx]}
            alt={listing.title}
            loading="eager"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-lg cursor-default"
          />
        </div>
      )}

      {/* Signalement Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E5E8EF] p-5 text-[#172033] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E8EF]">
              <h3 className="text-sm font-bold flex items-center gap-2 text-red-600">
                <Flag className="w-4 h-4" />
                <span>Signaler cette annonce</span>
              </h3>
              <button
                onClick={() => setShowReportModal(false)}
                className="p-1.5 rounded-full text-[#596273] hover:text-[#172033]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportSubmitted ? (
              <div className="py-6 text-center space-y-2">
                <ShieldCheck className="w-10 h-10 text-[#C69A35] mx-auto" />
                <p className="text-xs font-bold text-[#172033]">Signalement envoyé</p>
                <p className="text-[11px] text-[#596273]">Merci de nous aider à garder Afrique Business sûr.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="py-3 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[#172033] block mb-1">Motif</label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF] text-xs text-[#172033]"
                  >
                    <option value="Annonce frauduleuse ou fausse">Annonce frauduleuse ou fausse</option>
                    <option value="Produit interdit ou illicite">Produit interdit ou illicite</option>
                    <option value="Prix trompeur ou abusif">Prix trompeur ou abusif</option>
                    <option value="Photos volées ou non conformes">Photos volées ou non conformes</option>
                    <option value="Autre motif">Autre motif</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#172033] block mb-1">Détails (Optionnel)</label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Précisez votre remarque pour notre équipe..."
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F9FC] border border-[#E5E8EF] text-xs text-[#172033] placeholder-[#596273]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
                >
                  Confirmer le signalement
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};

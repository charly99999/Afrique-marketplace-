import React, { useState, useEffect } from 'react';
import { SplashScreen } from './components/SplashScreen';
import { Header } from './components/Header';
import { BottomNav, NavTab } from './components/BottomNav';
import { FeedView } from './components/FeedView';
import { ExploreView } from './components/ExploreView';
import { PublishView } from './components/PublishView';
import { MessagesView } from './components/MessagesView';
import { CommunityView } from './components/CommunityView';
import { ProfileView } from './components/ProfileView';
import { CountryModal } from './components/CountryModal';
import { ListingDetailModal } from './components/ListingDetailModal';
import { AuthModal } from './components/AuthModal';
import { SettingsModal } from './components/SettingsModal';
import { TermsModal } from './components/TermsModal';
import { PWAUpdateToast } from './components/PWAUpdateToast';
import { FeedbackHost } from './components/FeedbackHost';
import { appToast } from './lib/feedback';

import { Listing, CountryCode, StoredUser, AppNotification } from './types';
import { 
  getCurrentUser, setCurrentUser, getStoredNotifications, 
  addNotification, markNotificationsAsRead, clearStoredNotifications, isValidUuid, getStoredListings
} from './lib/storage';
import { supabase } from './lib/supabase';
import { 
  fetchListings, createListing, updateListing, deleteListing, deleteOwnStoragePhoto,
  rpcStartConversation, getProfile, subscribeToRealtime, getAccountPhone, fetchUnreadMessagesTotal
} from './lib/supabaseData';
import { AFRICAN_COUNTRIES } from './data/countries';
import { MessageSquare, ShoppingBag } from 'lucide-react';

export default function App() {
  // Splash Screen (2 seconds as required)
  const [showSplash, setShowSplash] = useState(true);

  // App Navigation
  const [activeTab, setActiveTab] = useState<NavTab>('feed');
  const [showCommunityView, setShowCommunityView] = useState(false);

  // Country & Devise
  const [currentCountry, setCurrentCountry] = useState<CountryCode>('CI');
  const [scopeAllAfrica, setScopeAllAfrica] = useState(false);
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Display & Data Saver (White & Gold Premium default)
  const [dataSaver, setDataSaver] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // User & Auth State (Real user or null if not yet signed in)
  const [currentUser, setCurrentUserState] = useState<StoredUser | null>(() => {
    const u = getCurrentUser();
    return u && isValidUuid(u.id) ? u : null;
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authDefaultMode, setAuthDefaultMode] = useState<'LOGIN' | 'REGISTER' | 'SMS_OTP' | 'RESET_NEW_PASSWORD'>('LOGIN');

  // Modals state
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Real Listings Store
  const [listings, setListings] = useState<Listing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>(getStoredNotifications());
  const [unreadMessagesTotal, setUnreadMessagesTotal] = useState(0);

  // Detail Modal & Edit state
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  // Active chat conversation ID when jumping from listing to message
  const [targetChatConvId, setTargetChatConvId] = useState<string | null>(null);

  // Dark Mode effect
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Supabase Auth Persistence & Session Restoration & Password Recovery
  useEffect(() => {
    // 0. Detect password recovery link (or expired recovery error) from email
    const hash = typeof window !== 'undefined' ? window.location.hash || '' : '';
    const search = typeof window !== 'undefined' ? window.location.search || '' : '';
    if (hash.includes('error=') || hash.includes('error_code=') || search.includes('error_code=')) {
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
      }
      appToast('Ce lien de réinitialisation a expiré ou est invalide. Veuillez en demander un nouveau.', 'error');
      setAuthDefaultMode('LOGIN');
      setShowAuthModal(true);
    } else if (hash.includes('type=recovery') || (hash.includes('reset-password') && hash.includes('access_token='))) {
      setAuthDefaultMode('RESET_NEW_PASSWORD');
      setShowAuthModal(true);
    }

    // 1. Check existing session on boot (never keep zombie localStorage user if JWT is absent)
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      let activeSession = session;
      if (!activeSession?.user) {
        try {
          const { data: refreshData } = await supabase.auth.refreshSession();
          activeSession = refreshData?.session || null;
        } catch {
          activeSession = null;
        }
      }

      if (activeSession?.user) {
        const profile = await getProfile(activeSession.user.id);
        const fullName = profile?.full_name || activeSession.user.user_metadata?.full_name || 'Utilisateur';
        const nameParts = fullName.split(' ');
        const privPhone = await getAccountPhone(activeSession.user.id);
        const cleanEmail = (activeSession.user.email && !activeSession.user.email.includes('@afrique-business.internal') && !activeSession.user.email.includes('@afrique-business.app'))
          ? activeSession.user.email
          : undefined;

        const userObj: StoredUser = {
          id: activeSession.user.id,
          firstName: nameParts[0] || 'Utilisateur',
          lastName: nameParts.slice(1).join(' ') || '',
          fullName,
          email: cleanEmail,
          phone: privPhone || activeSession.user.phone,
          country: (profile?.country as CountryCode) || 'CI',
          city: profile?.city || 'Abidjan',
          avatarUrl: profile?.avatar_url,
          phone_verified: Boolean(profile?.phone_verified),
          activeRole: 'BUYER',
          kycLevel: 1,
          trustScore: 5.0,
          walletBalance: 0,
          registeredAt: new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
        };
        setCurrentUserState(userObj);
        setCurrentUser(userObj);
      } else {
        setCurrentUserState(null);
        setCurrentUser(null);
      }
    });

    // 2. Realtime Auth State Listener
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthDefaultMode('RESET_NEW_PASSWORD');
        setShowAuthModal(true);
      }

      if (session?.user) {
        const profile = await getProfile(session.user.id);
        const privPhone = await getAccountPhone(session.user.id);
        const fullName = profile?.full_name || session.user.user_metadata?.full_name || 'Utilisateur';
        const nameParts = fullName.split(' ');
        const cleanEmail = (session.user.email && !session.user.email.includes('@afrique-business.internal') && !session.user.email.includes('@afrique-business.app'))
          ? session.user.email
          : undefined;

        const userObj: StoredUser = {
          id: session.user.id,
          firstName: nameParts[0] || 'Utilisateur',
          lastName: nameParts.slice(1).join(' ') || '',
          fullName,
          email: cleanEmail,
          phone: privPhone || session.user.phone,
          country: (profile?.country as CountryCode) || 'CI',
          city: profile?.city || 'Abidjan',
          avatarUrl: profile?.avatar_url,
          phone_verified: Boolean(profile?.phone_verified),
          activeRole: 'BUYER',
          kycLevel: 1,
          trustScore: 5.0,
          walletBalance: 0,
          registeredAt: new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
        };
        setCurrentUserState(userObj);
        setCurrentUser(userObj);
      } else if (event === 'SIGNED_OUT') {
        setCurrentUserState(null);
        setCurrentUser(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Load real unread messages badge count and keep synchronized on realtime events
  useEffect(() => {
    if (!currentUser?.id || !isValidUuid(currentUser.id)) {
      setUnreadMessagesTotal(0);
      return;
    }
    const refreshUnread = () => {
      fetchUnreadMessagesTotal(currentUser.id).then(setUnreadMessagesTotal).catch(() => {});
    };
    refreshUnread();
    const unsubMessages = subscribeToRealtime('messages', refreshUnread);
    return () => {
      unsubMessages();
    };
  }, [currentUser?.id]);

  // Load real listings on mount and when country changes
  const loadListings = async () => {
    setListingsError(null);
    setListingsLoading(true);
    try {
      const data = await fetchListings({
        country: scopeAllAfrica ? 'ALL' : currentCountry,
        limit: 200,
      });
      const mapped: Listing[] = (data || []).map((l: any) => ({
        id: l.id,
        user_id: l.user_id,
        title: l.title,
        description: l.description,
        price: Number(l.price),
        currency: l.currency,
        category: l.category,
        country: l.country,
        city: l.city,
        images: l.images || [],
        condition: l.condition,
        contact_phone: l.contact_phone || undefined,
        whatsapp_phone: l.whatsapp_phone || undefined,
        status: l.status,
        viewsCount: typeof l.views === 'number' ? l.views : undefined,
        createdAt: l.created_at,
        edited_at: l.edited_at,
        seller: {
          id: l.seller?.id || l.user_id,
          name: l.seller?.full_name || 'Vendeur',
          phone: l.contact_phone || l.seller?.phone,
          whatsapp: l.whatsapp_phone || l.contact_phone || l.seller?.phone,
          avatarUrl: l.seller?.avatar_url,
          avatar_url: l.seller?.avatar_url,
          verified: Boolean(l.seller?.phone_verified),
          phone_verified: Boolean(l.seller?.phone_verified),
          city: l.seller?.city || l.city,
          country: l.seller?.country || l.country,
        },
      }));

      // Garantie stricte anti-doublon côté client (par ID et signature d'annonce du même vendeur)
      const seenIds = new Set<string>();
      const seenSignatures = new Set<string>();
      const uniqueListings: Listing[] = [];

      for (const item of mapped) {
        if (!item.id || seenIds.has(item.id)) continue;
        const normTitle = (item.title || '')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 20);
        const sig = `${item.user_id || 'unknown'}_${item.price}_${normTitle}_${item.city}`;
        if (seenSignatures.has(sig)) continue;

        seenIds.add(item.id);
        seenSignatures.add(sig);
        uniqueListings.push(item);
      }

      setListings(uniqueListings);
    } catch (err: any) {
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
  };

  useEffect(() => {
    loadListings();

    // Subscribe to realtime listing changes
    const unsub = subscribeToRealtime('listings', () => {
      loadListings();
    });

    return () => {
      unsub();
    };
  }, [currentCountry, scopeAllAfrica]);

  // Deep linking: parse URL hash (#ad-<id>, #/ad/<id>) or query (?ad=<id>, ?listing=<id>)
  useEffect(() => {
    const handleUrlListing = async () => {
      try {
        const hash = window.location.hash || '';
        const search = window.location.search || '';
        let targetId: string | null = null;

        // Check hash: matches #ad-123 or #/ad/123 or #ad/123
        const hashAdMatch = hash.match(/^#(?:ad-|\/ad\/|ad\/)([a-zA-Z0-9_\-]+)/);
        if (hashAdMatch) {
          targetId = hashAdMatch[1];
        }

        // Check query param (?annonce=<id> est le format officiel de partage)
        if (!targetId && search) {
          const params = new URLSearchParams(search);
          targetId = params.get('annonce') || params.get('ad') || params.get('listing');
        }

        // Check path: /annonce/<id>
        if (!targetId) {
          const pathMatch = window.location.pathname.match(/^\/annonce\/([a-zA-Z0-9_\-]+)/);
          if (pathMatch) targetId = pathMatch[1];
        }

        if (!targetId) return;

        // 1. Check if already in current loaded listings
        const existing = listings.find((l) => l.id === targetId) || getStoredListings().find((l: Listing) => l.id === targetId);
        if (existing) {
          setShowCommunityView(false);
          setActiveTab('feed');
          setSelectedListing(existing);
          return;
        }

        // 2. Otherwise fetch directly from Supabase by ID
        const { data, error } = await supabase
          .from('listings')
          .select(`
            *,
            seller:profiles!listings_user_id_fkey (
              id, full_name, avatar_url, phone_verified, city, country, chats_enabled
            )
          `)
          .eq('id', targetId)
          .maybeSingle();

        if (error || !data) {
          console.warn('Annonce introuvable pour ID:', targetId);
          return;
        }

        const directListing: Listing = {
          id: data.id,
          user_id: data.user_id,
          title: data.title,
          description: data.description,
          price: Number(data.price) || 0,
          currency: data.currency || 'FCFA',
          category: data.category,
          country: data.country || 'CI',
          city: data.city || '',
          images: Array.isArray(data.images) ? data.images : [],
          condition: data.condition || 'occasion',
          contact_phone: data.contact_phone || undefined,
          whatsapp_phone: data.whatsapp_phone || undefined,
          status: data.status || 'active',
          viewsCount: typeof data.views === 'number' ? data.views : undefined,
          createdAt: data.created_at,
          edited_at: data.edited_at,
          seller: {
            id: data.seller?.id || data.user_id,
            name: data.seller?.full_name || 'Vendeur',
            phone: data.contact_phone || data.seller?.phone,
            whatsapp: data.whatsapp_phone || data.contact_phone || data.seller?.phone,
            avatarUrl: data.seller?.avatar_url,
            avatar_url: data.seller?.avatar_url,
            verified: Boolean(data.seller?.phone_verified),
            phone_verified: Boolean(data.seller?.phone_verified),
            city: data.seller?.city || data.city,
            country: data.seller?.country || data.country,
          },
        };

        setShowCommunityView(false);
        setActiveTab('feed');
        setSelectedListing(directListing);
      } catch (err) {
        console.warn('Erreur résolution lien direct:', err);
      }
    };

    handleUrlListing();

    window.addEventListener('hashchange', handleUrlListing);
    window.addEventListener('popstate', handleUrlListing);
    return () => {
      window.removeEventListener('hashchange', handleUrlListing);
      window.removeEventListener('popstate', handleUrlListing);
    };
  }, [listings]);

  // Viewer Currency
  const viewerCurrency = AFRICAN_COUNTRIES[currentCountry]?.currency || 'XOF';

  // Handler: When user logs in or registers
  const handleAuthSuccess = async (user: StoredUser) => {
    setCurrentUserState(user);
    setCurrentUser(user);
    if (user.country) setCurrentCountry(user.country);

    addNotification({
      title: 'Connexion réussie',
      message: `Bienvenue sur Afrique Business, ${user.fullName} !`,
      type: 'AUTH',
    });
    setNotifications(getStoredNotifications());
    await loadListings();
  };

  // Handler: Logout
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setCurrentUserState(null);
    addNotification({
      title: 'Déconnexion effectuée',
      message: 'Vous êtes désormais déconnecté. Vos annonces restent en ligne.',
      type: 'AUTH',
    });
    setNotifications(getStoredNotifications());
  };

  // Handler: Save / Publish Listing (Create or Edit)
  const handlePublishSuccess = async (listingData: Listing, isEdit: boolean) => {
    let activeUser = currentUser;
    if (!activeUser) {
      activeUser = getCurrentUser();
    }
    if (!activeUser || !isValidUuid(activeUser.id)) {
      appToast('Veuillez vous reconnecter pour publier une annonce.', 'info');
      setAuthDefaultMode('LOGIN');
      setShowAuthModal(true);
      return;
    }

    const currentUserId = activeUser.id;

    try {
      if (isEdit) {
        const removedOldImages = (editingListing?.images || []).filter(
          (oldUrl) => !listingData.images.includes(oldUrl)
        );
        await updateListing(listingData.id, currentUserId, {
          title: listingData.title,
          description: listingData.description,
          price: listingData.price,
          currency: listingData.currency,
          condition: listingData.condition === 'occasion' ? 'occasion' : 'neuf',
          city: listingData.city,
          country: listingData.country,
          images: listingData.images,
          contact_phone: listingData.contact_phone,
          whatsapp_phone: listingData.whatsapp_phone,
          category: listingData.category as any,
          subcategory: listingData.subcategory || null,
        });

        if (removedOldImages.length > 0) {
          Promise.all(
            removedOldImages.map((url) => deleteOwnStoragePhoto('listings', currentUserId, url))
          ).catch(() => {});
        }

        addNotification({
          title: 'Annonce mise à jour !',
          message: `Les modifications de « ${listingData.title} » sont désormais en ligne.`,
          type: 'LISTING',
        });
      } else {
        await createListing({
          id: listingData.id,
          user_id: currentUserId,
          title: listingData.title,
          category: listingData.category as any,
          subcategory: listingData.subcategory || null,
          description: listingData.description,
          price: listingData.price,
          currency: listingData.currency,
          condition: listingData.condition === 'occasion' ? 'occasion' : 'neuf',
          country: listingData.country,
          city: listingData.city,
          images: listingData.images,
          contact_phone: listingData.contact_phone,
          whatsapp_phone: listingData.whatsapp_phone,
          status: 'active',
          seller: listingData.seller ? {
            id: currentUserId,
            full_name: listingData.seller.name || activeUser.fullName,
            avatar_url: listingData.seller.avatarUrl || activeUser.avatarUrl,
            phone_verified: Boolean(activeUser.phone_verified),
            city: listingData.city,
            country: listingData.country,
          } : undefined,
        });

        addNotification({
          title: 'Annonce publiée avec succès !',
          message: `Votre annonce « ${listingData.title} » est visible par tous les acheteurs.`,
          type: 'LISTING',
        });
      }

      await loadListings();
      setEditingListing(null);
      setActiveTab('feed');
      setShowCommunityView(false);
    } catch (err: any) {
      console.error('handlePublishSuccess error:', err);
      throw err;
    }
  };

  // Handler: Delete Listing
  const handleDeleteListing = async (listingId: string) => {
    if (!currentUser) return;
    const targetListing =
      listings.find((l) => l.id === listingId) ||
      (selectedListing?.id === listingId ? selectedListing : null);
    try {
      await deleteListing(listingId, currentUser.id);
      if (targetListing?.images && targetListing.images.length > 0) {
        Promise.all(
          targetListing.images.map((url) => deleteOwnStoragePhoto('listings', currentUser.id, url))
        ).catch(() => {});
      }
      await loadListings();
      setSelectedListing(null);

      addNotification({
        title: 'Annonce supprimée',
        message: 'Votre annonce a été retirée définitivement du catalogue.',
        type: 'LISTING',
      });
    } catch (err: any) {
      appToast(`Suppression impossible : ${err.message || 'Erreur réseau'}`, 'error');
    }
  };

  // Handler: Status change (sold, paused, active)
  const handleStatusChange = async (listingId: string, newStatus: 'active' | 'sold' | 'paused') => {
    if (!currentUser) return;
    try {
      await updateListing(listingId, currentUser.id, { status: newStatus });
      await loadListings();
      if (selectedListing && selectedListing.id === listingId) {
        setSelectedListing({ ...selectedListing, status: newStatus });
      }
      appToast(
        newStatus === 'sold'
          ? 'Annonce marquée comme vendue.'
          : newStatus === 'paused'
          ? 'Annonce mise en pause.'
          : 'Annonce réactivée.',
        'success'
      );
    } catch (err: any) {
      appToast(`Mise à jour impossible : ${err.message || 'Erreur réseau'}`, 'error');
    }
  };

  // Start chat from Listing detail
  const handleStartChatFromListing = async (sellerId: string, listingId: string, listingTitle: string) => {
    if (!currentUser) {
      setAuthDefaultMode('LOGIN');
      setShowAuthModal(true);
      return;
    }

    try {
      const convId = await rpcStartConversation(sellerId, listingId);
      setTargetChatConvId(convId);
      setActiveTab('messages');
      setShowCommunityView(false);
      setSelectedListing(null);
    } catch (err: any) {
      console.error('Error starting conversation:', err);
      appToast(err?.message || "Impossible d'ouvrir la discussion.", 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#172033]">
      {/* Splash Screen on cold start (2s duration) */}
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      {/* Main Container */}
      <div className="max-w-md sm:max-w-2xl lg:max-w-5xl mx-auto min-h-screen flex flex-col bg-[#F8F9FC] shadow-sm relative">
        {/* App Header */}
        <Header
          currentCountry={currentCountry}
          onOpenCountryModal={() => setShowCountryModal(true)}
          onOpenSettingsModal={() => setShowSettingsModal(true)}
          onOpenAuthModal={() => {
            setAuthDefaultMode('LOGIN');
            setShowAuthModal(true);
          }}
          onOpenTermsModal={() => setShowTermsModal(true)}
          notifications={notifications}
          onMarkNotificationsRead={() => {
            markNotificationsAsRead();
            setNotifications(getStoredNotifications());
          }}
          onClearNotifications={() => {
            clearStoredNotifications();
            setNotifications([]);
          }}
          currentUser={currentUser}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (activeTab !== 'feed' && activeTab !== 'explore') {
              setActiveTab('feed');
            }
          }}
          onLogoClick={() => {
            setActiveTab('feed');
            setShowCommunityView(false);
          }}
        />

        {/* View Switcher Bar: Marketplace vs Fil Social */}
        <div className="bg-white border-b border-[#E5E8EF] px-3 py-1.5 flex items-center justify-between text-xs font-bold">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowCommunityView(false);
                if (activeTab === 'sell') setActiveTab('feed');
              }}
              className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                !showCommunityView && activeTab !== 'sell'
                  ? 'bg-linear-to-r from-[#C69A35] to-[#E7C875] text-[#172033] shadow-xs'
                  : 'text-[#596273] hover:text-[#172033]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Marketplace</span>
            </button>

            <button
              onClick={() => setShowCommunityView(true)}
              className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                showCommunityView
                  ? 'bg-linear-to-r from-[#C69A35] to-[#E7C875] text-[#172033] shadow-xs'
                  : 'text-[#596273] hover:text-[#172033]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Fil Social Panafricain</span>
            </button>
          </div>

          <button
            onClick={() => {
              setScopeAllAfrica(!scopeAllAfrica);
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
              scopeAllAfrica
                ? 'bg-[#C69A35]/15 border-[#C69A35] text-[#172033]'
                : 'bg-white border-[#E5E8EF] text-[#596273] hover:text-[#172033]'
            }`}
          >
            {scopeAllAfrica ? '🌍 Toute Afrique' : `📍 ${currentCountry}`}
          </button>
        </div>

        {/* Main View Router */}
        <main className="flex-1">
          {showCommunityView ? (
            <CommunityView
              currentUserId={currentUser?.id}
              currentUserName={currentUser?.fullName}
              currentUserAvatar={currentUser?.avatarUrl}
              onRequireAuth={() => {
                setAuthDefaultMode('LOGIN');
                setShowAuthModal(true);
              }}
            />
          ) : activeTab === 'feed' ? (
            <FeedView
              listings={listings}
              currentCountry={currentCountry}
              scopeAllAfrica={scopeAllAfrica}
              viewerCurrency={viewerCurrency}
              dataSaver={dataSaver}
              searchQuery={searchQuery}
              listingsError={listingsError}
              isLoading={listingsLoading}
              onRetryLoad={loadListings}
              onSelectListing={openListing}
              onQuickSell={() => {
                if (!currentUser) {
                  setAuthDefaultMode('REGISTER');
                  setShowAuthModal(true);
                } else {
                  setEditingListing(null);
                  setActiveTab('sell');
                }
              }}
              onOpenScopeModal={() => setShowCountryModal(true)}
            />
          ) : activeTab === 'explore' ? (
            <ExploreView
              listings={listings}
              currentCountry={currentCountry}
              viewerCurrency={viewerCurrency}
              searchQuery={searchQuery}
              dataSaver={dataSaver}
              isLoading={listingsLoading}
              onSelectListing={openListing}
              onQuickSell={() => {
                if (!currentUser) {
                  setAuthDefaultMode('REGISTER');
                  setShowAuthModal(true);
                } else {
                  setEditingListing(null);
                  setActiveTab('sell');
                }
              }}
            />
          ) : activeTab === 'sell' ? (
            <PublishView
              currentCountry={currentCountry}
              currentUser={currentUser}
              editingListing={editingListing}
              onPublishSuccess={handlePublishSuccess}
              onCancel={() => {
                setEditingListing(null);
                setActiveTab('feed');
              }}
              onRequireAuth={() => {
                setAuthDefaultMode('REGISTER');
                setShowAuthModal(true);
              }}
            />
          ) : activeTab === 'messages' ? (
            <MessagesView
              currentUserId={currentUser?.id}
              activeConversationId={targetChatConvId}
              onSelectConversation={(cid) => setTargetChatConvId(cid)}
              onUnreadCountChange={(total) => setUnreadMessagesTotal(total)}
              onNavigateExplore={() => setActiveTab('explore')}
              onRequireAuth={() => {
                setAuthDefaultMode('LOGIN');
                setShowAuthModal(true);
              }}
            />
          ) : activeTab === 'profile' ? (
            <ProfileView
              currentUser={currentUser}
              currentCountry={currentCountry}
              onOpenSettings={() => setShowSettingsModal(true)}
              onOpenPublish={() => {
                setEditingListing(null);
                setActiveTab('sell');
              }}
              onEditListing={(listing) => {
                setEditingListing(listing);
                setActiveTab('sell');
              }}
              onRequireAuth={() => {
                setAuthDefaultMode('LOGIN');
                setShowAuthModal(true);
              }}
              onSelectListing={openListing}
            />
          ) : null}
        </main>

        {/* Bottom Navigation */}
        <BottomNav
          activeTab={showCommunityView ? 'feed' : activeTab}
          onTabChange={(tab) => {
            setShowCommunityView(false);
            if (tab === 'sell' && !currentUser) {
              setAuthDefaultMode('REGISTER');
              setShowAuthModal(true);
              return;
            }
            if (tab === 'sell') {
              setEditingListing(null);
            }
            setActiveTab(tab);
          }}
          unreadMessagesCount={unreadMessagesTotal}
        />
      </div>

      {/* ---------------- ACTIVE ACTION MODALS ---------------- */}
      {/* 1. Country & Currency Modal */}
      <CountryModal
        isOpen={showCountryModal}
        onClose={() => setShowCountryModal(false)}
        selectedCountry={currentCountry}
        onSelectCountry={(c) => {
          setCurrentCountry(c);
          setShowCountryModal(false);
        }}
      />

      {/* 2. Listing Detail Modal */}
      <ListingDetailModal
        listing={selectedListing}
        isOpen={Boolean(selectedListing)}
        onClose={() => {
          setSelectedListing(null);
          const url = new URL(window.location.href);
          let changed = false;
          if (url.searchParams.has('annonce')) {
            url.searchParams.delete('annonce');
            changed = true;
          }
          if (url.searchParams.has('ad')) {
            url.searchParams.delete('ad');
            changed = true;
          }
          if (url.searchParams.has('listing')) {
            url.searchParams.delete('listing');
            changed = true;
          }
          if (url.hash.includes('ad-') || url.hash.includes('/ad/')) {
            url.hash = '';
            changed = true;
          }
          if (changed) {
            window.history.replaceState(null, '', url.pathname + url.search + url.hash);
          }
        }}
        viewerCurrency={viewerCurrency}
        currentUserId={currentUser?.id}
        onStartChat={handleStartChatFromListing}
        onEditListing={(listing) => {
          setEditingListing(listing);
          setSelectedListing(null);
          setActiveTab('sell');
          setShowCommunityView(false);
        }}
        onStatusChange={handleStatusChange}
        onDeleteListing={handleDeleteListing}
        onRequireAuth={() => {
          setAuthDefaultMode('LOGIN');
          setShowAuthModal(true);
        }}
      />

      {/* 3. Auth Modal (Login / Register / SMS OTP / Forgot) */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthSuccess={handleAuthSuccess}
        defaultMode={authDefaultMode}
      />

      {/* 4. Complete Settings Modal (Facebook Style) */}
      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        currentUser={currentUser}
        onUpdateUser={(updated) => {
          setCurrentUserState(updated);
          setCurrentUser(updated);
        }}
        selectedCountry={currentCountry}
        onSelectCountry={(c) => setCurrentCountry(c)}
        dataSaver={dataSaver}
        onToggleDataSaver={() => setDataSaver(!dataSaver)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onOpenAuth={() => {
          setAuthDefaultMode('LOGIN');
          setShowAuthModal(true);
        }}
        onLogout={handleLogout}
      />

      {/* 5. Legal Terms & Charter Modal */}
      <TermsModal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />

      {/* 6. PWA Update & Offline Notifications */}
      <PWAUpdateToast />

      {/* 7. Global In-App Toasts & Confirmation Dialog */}
      <FeedbackHost />
    </div>
  );
}

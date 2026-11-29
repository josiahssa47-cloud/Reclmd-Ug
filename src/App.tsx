import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  ArrowDownRight,
  ImagePlus,
  Mail,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OwnerStudioModal } from './components/OwnerStudioModal';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductEditorModal } from './components/ProductEditorModal';
import { TopBar } from './components/TopBar';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
} from './firebase';
import {
  BLUEPRINT_LIMITS,
  buildWhatsAppUrl,
  CartItem,
  DEFAULT_STORE_SETTINGS,
  Product,
  STARTER_PRODUCTS,
  StoreSettings,
} from './types';
import { compressImageFileToDataUrl } from './utils/image';

const BAG_STORAGE_KEY = 'reclmd_ug_bag_v1';

type SortOption = 'featured' | 'price_asc' | 'price_desc';

function Storefront() {
  const [cloudProducts, setCloudProducts] = useState<Product[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [hasCloudSettings, setHasCloudSettings] = useState(false);

  const [heroSaving, setHeroSaving] = useState(false);
  const [heroStatus, setHeroStatus] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [previewAsCustomer, setPreviewAsCustomer] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [localExtraCategories, setLocalExtraCategories] = useState<string[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [bag, setBag] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(BAG_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [bagOpen, setBagOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [bagFeedback, setBagFeedback] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bag));
    } catch {
      // Ignore storage quota errors
    }
  }, [bag]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Product[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
          isLocalStarter: false,
        }));
        setCloudProducts(list);
        setCloudLoaded(true);
      },
      (err) => {
        setCloudLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const settingsRef = doc(db, 'storeSettings', 'main');
    const unsub = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StoreSettings>;
          setStoreSettings({
            ...DEFAULT_STORE_SETTINGS,
            ...data,
            categories:
              Array.isArray(data.categories) && data.categories.length > 0
                ? data.categories
                : DEFAULT_STORE_SETTINGS.categories,
          });
          setHasCloudSettings(true);
          setHeroImgFailed(false);
        } else {
          setHasCloudSettings(false);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'storeSettings/main');
      }
    );
    return () => unsub();
  }, []);

  const hasCloudProducts = cloudProducts.length > 0;
  const products = hasCloudProducts ? cloudProducts : STARTER_PRODUCTS;
  const isOwner = isAdminEmail(user?.email, user?.emailVerified);
  // Show inline upload/edit affordances to signed-in owners (unless previewing as shopper),
  // or during initial pre-publish setup before any cloud products or settings exist.
  const canEdit = isOwner
    ? !previewAsCustomer
    : !hasCloudProducts && !hasCloudSettings;

  const sideCategories = useMemo(() => {
    const list = [...storeSettings.categories];
    localExtraCategories.forEach((c) => {
      if (!list.includes(c)) list.push(c);
    });
    products.forEach((p) => {
      if (p.cat && !list.includes(p.cat)) list.push(p.cat);
    });
    return ['all', ...list];
  }, [storeSettings.categories, localExtraCategories, products]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    products.forEach((p) => {
      counts[p.cat] = (counts[p.cat] || 0) + 1;
    });
    return counts;
  }, [products]);

  const visibleProducts = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const filtered = products.filter((p) => {
      const catMatch = selectedCategory === 'all' || p.cat === selectedCategory;
      if (!catMatch) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        p.cat.toLowerCase().includes(term) ||
        (p.sizes || '').toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term)
      );
    });

    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    return filtered;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);

  async function saveStoreSettingsPatch(
    patch: Partial<StoreSettings>,
    activeUserOverride?: User | null
  ) {
    let activeUser = activeUserOverride ?? user;
    if (!activeUser) {
      try {
        const res = await signInWithPopup(auth, googleProvider);
        activeUser = res.user;
      } catch (err) {
        setHeroStatus(err instanceof Error ? err.message : 'Sign-in cancelled.');
        return false;
      }
    }

    if (!isAdminEmail(activeUser.email, activeUser.emailVerified)) {
      setHeroStatus('Only store owner accounts can update site settings.');
      return false;
    }

    const merged: StoreSettings = {
      ...storeSettings,
      ...patch,
    };

    try {
      await setDoc(doc(db, 'storeSettings', 'main'), {
        heroImg: (merged.heroImg || '').slice(0, BLUEPRINT_LIMITS.PRODUCT_IMG_MAX),
        heroTitle: (merged.heroTitle || DEFAULT_STORE_SETTINGS.heroTitle).slice(
          0,
          BLUEPRINT_LIMITS.HERO_TITLE_MAX
        ),
        heroSubtitle: (merged.heroSubtitle || '').slice(
          0,
          BLUEPRINT_LIMITS.HERO_SUBTITLE_MAX
        ),
        aboutTitle: (merged.aboutTitle || '').slice(0, BLUEPRINT_LIMITS.ABOUT_TITLE_MAX),
        aboutBody: (merged.aboutBody || '').slice(0, BLUEPRINT_LIMITS.ABOUT_BODY_MAX),
        whatsappNumber: (merged.whatsappNumber || '').slice(
          0,
          BLUEPRINT_LIMITS.WHATSAPP_MAX
        ),
        storeEmail: (merged.storeEmail || '').slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
        deliveryFee: Math.max(0, Number(merged.deliveryFee) || 0),
        freeDeliveryThreshold: Math.max(
          0,
          Number(merged.freeDeliveryThreshold) || 0
        ),
        categories: merged.categories.slice(0, BLUEPRINT_LIMITS.CATEGORIES_MAX),
        updatedBy: activeUser.uid,
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeSettings/main');
    }
  }

  async function handleHeroFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setHeroSaving(true);
    setHeroStatus('Optimizing main image…');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1440, 0.84);
      const ok = await saveStoreSettingsPatch({ heroImg: dataUrl });
      if (ok) {
        setHeroImgFailed(false);
        setHeroStatus('');
      }
    } catch (err) {
      setHeroStatus(
        err instanceof Error ? err.message : 'Could not upload main image.'
      );
    } finally {
      setHeroSaving(false);
      e.target.value = '';
    }
  }

  function handleAddToBag(product: Product) {
    if (product.status === 'sold_out') return;
    setBag((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { product, quantity: 1 }];
    });
    setBagFeedback(`Added ${product.name} to Bag`);
    window.setTimeout(() => setBagFeedback(null), 2400);
  }

  function handleUpdateQty(productId: string, delta: number) {
    setBag((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveItem(productId: string) {
    setBag((prev) => prev.filter((item) => item.product.id !== productId));
  }

  async function handleCreateSideCategory(e: FormEvent) {
    e.preventDefault();
    const clean = newCategoryName
      .trim()
      .toLowerCase()
      .slice(0, BLUEPRINT_LIMITS.PRODUCT_CAT_MAX);
    if (!clean) return;
    const nextCats = storeSettings.categories.includes(clean)
      ? storeSettings.categories
      : [...storeSettings.categories, clean].slice(0, BLUEPRINT_LIMITS.CATEGORIES_MAX);

    if (isOwner) {
      await saveStoreSettingsPatch({ categories: nextCats });
    } else if (!sideCategories.includes(clean)) {
      setLocalExtraCategories((prev) => [...prev, clean]);
    }
    setSelectedCategory(clean);
    setNewCategoryName('');
    setShowAddCategory(false);
  }

  function openNewProductEditor() {
    setEditingProduct(null);
    setEditorOpen(true);
  }

  function openEditProductEditor(product: Product) {
    setEditingProduct(product);
    setEditorOpen(true);
  }

  const showHeroPhoto = Boolean(storeSettings.heroImg) && !heroImgFailed;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#efe8d8] flex flex-col">
      <TopBar
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
        onOpenOwner={() => setOwnerOpen(true)}
      />

      <main className="flex-1">
        {/* Section 1: Storefront Hero */}
        <section className="max-w-[1320px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
              <div className="space-y-5">
                <p className="text-xs uppercase tracking-[0.2em] text-[#a39d8f]">
                  Kampala · New Drop Live
                </p>
                <h1 className="font-display text-[clamp(2.4rem,4.6vw,4.2rem)] font-black leading-[0.98] tracking-[-0.03em] text-[#efe8d8] text-balance">
                  {storeSettings.heroTitle}
                </h1>
                <p className="text-base sm:text-lg text-[#a39d8f] max-w-md leading-relaxed">
                  {storeSettings.heroSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#shop"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Shop the Drop</span>
                  <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                </a>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={openNewProductEditor}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#2a2a2c] text-xs font-display font-bold text-[#efe8d8] hover:border-[#efe8d8] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    <span>Upload Product</span>
                  </button>
                ) : (
                  <a
                    href={buildWhatsAppUrl(
                      "Hi RECLMD UG, I'd like to ask about the latest drop",
                      storeSettings.whatsappNumber
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#2a2a2c] text-xs font-display font-bold text-[#efe8d8] hover:border-[#efe8d8] transition-colors whitespace-nowrap"
                  >
                    <span>Order on WhatsApp</span>
                  </a>
                )}
              </div>
            </div>

            {/* Main Hero Image Space */}
            <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#121214] border border-[#262629] aspect-[16/10] lg:aspect-auto lg:min-h-[380px] group">
              {showHeroPhoto ? (
                <>
                  <img
                    src={storeSettings.heroImg}
                    alt="RECLMD UG main campaign"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
                  />
                  {canEdit && (
                    <div className="absolute top-4 right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0a0a0a]/85 border border-[#2a2a2c] text-xs font-medium text-[#efe8d8] hover:border-[#efe8d8] cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{heroSaving ? 'Saving…' : 'Change Main Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={heroSaving}
                          onChange={handleHeroFileChange}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={heroSaving}
                        onClick={() => saveStoreSettingsPatch({ heroImg: '' })}
                        aria-label="Remove main image"
                        className="w-8 h-8 rounded-full bg-[#0a0a0a]/85 border border-[#2a2a2c] flex items-center justify-center text-[#a39d8f] hover:text-[#efe8d8] hover:border-[#efe8d8] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </>
              ) : canEdit ? (
                <label className="w-full h-full p-6 flex flex-col items-center justify-center text-center cursor-pointer">
                  <div className="w-full h-full rounded-xl border border-dashed border-[#343438] group-hover:border-[#efe8d8]/70 transition-colors flex flex-col items-center justify-center gap-3 p-6">
                    <div className="w-12 h-12 rounded-full bg-[#1a1a1d] border border-[#2a2a2c] flex items-center justify-center text-[#efe8d8]">
                      <ImagePlus className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-display text-sm font-bold text-[#efe8d8]">
                        {heroSaving ? 'Uploading main image…' : 'Upload main campaign image'}
                      </div>
                      <p className="text-xs text-[#a39d8f] max-w-xs">
                        Tap to add your hero banner or brand lookbook photo
                      </p>
                      {heroStatus && (
                        <p className="text-xs text-[#efe8d8] pt-1">{heroStatus}</p>
                      )}
                    </div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={heroSaving}
                    onChange={handleHeroFileChange}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="w-full h-full flex flex-col justify-between p-8 bg-gradient-to-br from-[#232326] via-[#141416] to-[#0a0a0a]">
                  <span className="text-xs uppercase tracking-[0.2em] text-[#a39d8f]">
                    RECLMD UG®
                  </span>
                  <span className="font-display text-2xl sm:text-3xl font-black text-[#efe8d8] leading-tight">
                    Born in Uganda. Made for everywhere.
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Editorial Ticker */}
        <div
          aria-hidden="true"
          className="border-y border-[#232326] bg-[#131315] overflow-hidden"
        >
          <div className="reclmd-marquee-track py-3 font-display text-xs font-semibold tracking-[0.18em] text-[#a39d8f]">
            {[0, 1].map((loop) => (
              <div key={loop} className="flex items-center">
                <span className="px-6">CLAIM WHAT’S YOURS</span>
                <span>·</span>
                <span className="px-6">RECLMD UG®</span>
                <span>·</span>
                <span className="px-6">KAMPALA</span>
                <span>·</span>
                <span className="px-6">SMALL RUNS</span>
                <span>·</span>
                <span className="px-6">CASH ON DELIVERY &amp; MOBILE MONEY</span>
                <span>·</span>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Side Categories + Product Catalog */}
        <section
          id="shop"
          className="max-w-[1320px] mx-auto px-5 sm:px-8 py-14 sm:py-20"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#232326]">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-[#efe8d8]">
                The Drop
              </h2>
              <p className="text-sm text-[#a39d8f] mt-1.5 tabular-nums">
                {visibleProducts.length}{' '}
                {visibleProducts.length === 1 ? 'piece' : 'pieces'} in{' '}
                <span className="capitalize text-[#efe8d8]">{selectedCategory}</span>
                {!cloudLoaded ? ' · syncing…' : ''}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <label className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-[#a39d8f] absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product, category, or size…"
                  aria-label="Search products"
                  className="w-full sm:w-64 bg-[#161618] border border-[#262629] rounded-full pl-10 pr-4 py-2 text-sm text-[#efe8d8] placeholder:text-[#a39d8f]/60 focus:border-[#efe8d8] focus:outline-none"
                />
              </label>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="bg-[#161618] border border-[#262629] rounded-full px-4 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Side Categories Rail */}
            <aside className="lg:col-span-3 lg:sticky lg:top-24 border-b lg:border-b-0 lg:border-r border-[#232326] pb-4 lg:pb-0 lg:pr-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.18em] text-[#a39d8f]">
                  Categories
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setShowAddCategory((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                )}
              </div>

              {canEdit && showAddCategory && (
                <form onSubmit={handleCreateSideCategory} className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New category…"
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_CAT_MAX}
                    className="flex-1 min-w-0 bg-[#161618] border border-[#2a2a2c] rounded-lg px-3 py-1.5 text-xs text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#efe8d8] text-[#0a0a0a] text-xs font-bold cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              )}

              <div
                role="group"
                aria-label="Filter by category"
                className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
              >
                {sideCategories.map((category) => {
                  const active = selectedCategory === category;
                  const count = categoryCounts[category] || 0;
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedCategory(category)}
                      className={`flex items-center justify-between gap-3 text-left px-3.5 py-2.5 rounded-lg text-sm capitalize transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#efe8d8] text-[#0a0a0a] font-semibold'
                          : 'text-[#a39d8f] hover:text-[#efe8d8] hover:bg-[#161618]'
                      }`}
                    >
                      <span>{category}</span>
                      <span
                        className={`text-xs tabular-nums ${
                          active ? 'text-[#0a0a0a]/70' : 'text-[#a39d8f]/60'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Product Grid */}
            <div className="lg:col-span-9">
              {visibleProducts.length === 0 && !canEdit ? (
                <div className="py-16 px-6 rounded-2xl border border-[#262629] bg-[#161618] text-center space-y-3">
                  <p className="font-display text-lg font-bold text-[#efe8d8]">
                    New pieces drop soon in {selectedCategory}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setSearchQuery('');
                    }}
                    className="px-5 py-2 rounded-full border border-[#efe8d8] text-xs font-display font-bold text-[#efe8d8] hover:bg-[#efe8d8] hover:text-[#0a0a0a] transition-colors cursor-pointer"
                  >
                    View All Pieces
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visibleProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      canEdit={canEdit}
                      onSelect={(p) => setActiveProduct(p)}
                      onAddToBag={handleAddToBag}
                      onEdit={openEditProductEditor}
                    />
                  ))}

                  {canEdit && (
                    <button
                      type="button"
                      onClick={openNewProductEditor}
                      className="group flex flex-col bg-[#121214] border border-dashed border-[#343438] rounded-2xl overflow-hidden hover:border-[#efe8d8] hover:-translate-y-0.5 transition-all duration-200 text-left cursor-pointer"
                    >
                      <div className="aspect-[3/4] w-full p-6 flex flex-col items-center justify-center text-center gap-3 bg-[#0e0e10]">
                        <div className="w-12 h-12 rounded-full bg-[#1a1a1d] border border-[#2a2a2c] group-hover:border-[#efe8d8] flex items-center justify-center text-[#efe8d8] transition-colors">
                          <ImagePlus className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <div className="font-display text-sm font-bold text-[#efe8d8]">
                            Add New Product
                          </div>
                          <p className="text-xs text-[#a39d8f] max-w-[20ch]">
                            Upload image, product name, price (UGX), sizes &amp; details
                          </p>
                        </div>
                      </div>
                      <div className="p-4 border-t border-[#232326] flex items-center justify-between text-xs text-[#a39d8f] group-hover:text-[#efe8d8]">
                        <span className="capitalize">
                          {selectedCategory === 'all' ? 'Any category' : selectedCategory}
                        </span>
                        <span className="font-display font-bold">+ Upload</span>
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 3: Our Story & Direct Ordering */}
        <section id="about" className="border-t border-[#232326] bg-[#111113]">
          <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-5 space-y-5">
              <div className="text-xs uppercase tracking-[0.18em] text-[#a39d8f]">
                About RECLMD UG®
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-black leading-[1.08] tracking-tight text-[#efe8d8] text-balance">
                {storeSettings.aboutTitle}
              </h2>
              <p className="font-display text-sm font-bold text-[#efe8d8] pt-2">
                Born in Uganda. Made for everywhere.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-4 text-base text-[#a39d8f] leading-relaxed max-w-2xl whitespace-pre-line">
                <p className="text-[#efe8d8] font-medium">
                  {storeSettings.aboutBody}
                </p>
              </div>

              <div id="order" className="pt-8 border-t border-[#232326] space-y-4">
                <h3 className="font-display text-lg font-bold text-[#efe8d8]">
                  Direct Concierge &amp; Delivery
                </h3>
                <p className="text-sm text-[#a39d8f] max-w-xl leading-relaxed">
                  Add items to your Bag for instant order confirmation, or message us directly with the piece name, your size, and delivery location in Kampala or upcountry.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href={buildWhatsAppUrl(
                      "Hi RECLMD UG, I'd like to place an order",
                      storeSettings.whatsappNumber
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>WhatsApp Us</span>
                  </a>
                  <a
                    href={`mailto:${storeSettings.storeEmail}?subject=${encodeURIComponent(
                      'RECLMD UG Order'
                    )}`}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#3a3a3e] text-[#efe8d8] font-display text-xs font-bold hover:border-[#efe8d8] transition-colors"
                  >
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    <span>Email Us</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#232326] bg-[#0a0a0a] py-8 px-5 sm:px-8">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#a39d8f]">
          <p>© 2026 RECLMD UG®. Born in Uganda. Made for everywhere.</p>
          <div className="flex items-center gap-6">
            <a
              href={`mailto:${storeSettings.storeEmail}`}
              className="hover:text-[#efe8d8] transition-colors"
            >
              {storeSettings.storeEmail}
            </a>
            <button
              type="button"
              onClick={() => setOwnerOpen(true)}
              className="hover:text-[#efe8d8] transition-colors cursor-pointer"
            >
              Owner Studio
            </button>
          </div>
        </div>
      </footer>

      {bagFeedback && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold shadow-xl flex items-center gap-3"
        >
          <span>{bagFeedback}</span>
          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="underline underline-offset-2 cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}

      <ProductDetailModal
        product={activeProduct}
        whatsappNumber={storeSettings.whatsappNumber}
        onClose={() => setActiveProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <ProductEditorModal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingProduct(null);
        }}
        user={user}
        categories={sideCategories}
        initialProduct={editingProduct}
        defaultCategory={selectedCategory}
      />

      <CartDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        items={bag}
        deliveryFeeAmount={storeSettings.deliveryFee}
        freeThresholdAmount={storeSettings.freeDeliveryThreshold}
        whatsappNumber={storeSettings.whatsappNumber}
        storeEmail={storeSettings.storeEmail}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearBag={() => setBag([])}
      />

      <OwnerStudioModal
        open={ownerOpen}
        onClose={() => setOwnerOpen(false)}
        user={user}
        products={products}
        hasCloudProducts={hasCloudProducts}
        storeSettings={storeSettings}
        previewAsCustomer={previewAsCustomer}
        onTogglePreviewAsCustomer={() => setPreviewAsCustomer((p) => !p)}
        onEditProduct={openEditProductEditor}
        onAddNewProduct={openNewProductEditor}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Storefront />
    </ErrorBoundary>
  );
}

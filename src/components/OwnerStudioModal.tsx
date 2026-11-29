import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { Eye, LogOut, PackagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
} from '../firebase';
import {
  BLUEPRINT_LIMITS,
  formatUgx,
  OrderRecord,
  OrderStatus,
  Product,
  ProductStatus,
  STARTER_PRODUCTS,
  StoreSettings,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/image';

interface OwnerStudioModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  products: Product[];
  hasCloudProducts: boolean;
  storeSettings: StoreSettings;
  previewAsCustomer: boolean;
  onTogglePreviewAsCustomer: () => void;
  onEditProduct: (product: Product) => void;
  onAddNewProduct: () => void;
}

export function OwnerStudioModal({
  open,
  onClose,
  user,
  products,
  hasCloudProducts,
  storeSettings,
  previewAsCustomer,
  onTogglePreviewAsCustomer,
  onEditProduct,
  onAddNewProduct,
}: OwnerStudioModalProps) {
  const [tab, setTab] = useState<'catalog' | 'orders' | 'site'>('catalog');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');
  const [saving, setSaving] = useState(false);

  // Site Settings form state
  const [heroImg, setHeroImg] = useState(storeSettings.heroImg);
  const [heroTitle, setHeroTitle] = useState(storeSettings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(storeSettings.heroSubtitle);
  const [aboutTitle, setAboutTitle] = useState(storeSettings.aboutTitle);
  const [aboutBody, setAboutBody] = useState(storeSettings.aboutBody);
  const [whatsappNumber, setWhatsappNumber] = useState(storeSettings.whatsappNumber);
  const [storeEmail, setStoreEmail] = useState(storeSettings.storeEmail);
  const [deliveryFee, setDeliveryFee] = useState(String(storeSettings.deliveryFee));
  const [freeThreshold, setFreeThreshold] = useState(
    String(storeSettings.freeDeliveryThreshold)
  );
  const [categories, setCategories] = useState<string[]>(storeSettings.categories);
  const [newCatInput, setNewCatInput] = useState('');
  const [siteMessage, setSiteMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    setHeroImg(storeSettings.heroImg);
    setHeroTitle(storeSettings.heroTitle);
    setHeroSubtitle(storeSettings.heroSubtitle);
    setAboutTitle(storeSettings.aboutTitle);
    setAboutBody(storeSettings.aboutBody);
    setWhatsappNumber(storeSettings.whatsappNumber);
    setStoreEmail(storeSettings.storeEmail);
    setDeliveryFee(String(storeSettings.deliveryFee));
    setFreeThreshold(String(storeSettings.freeDeliveryThreshold));
    setCategories(storeSettings.categories);
    setSiteMessage('');
  }, [open, storeSettings]);

  const isOwner = isAdminEmail(user?.email, user?.emailVerified);

  useEffect(() => {
    if (!open || !isOwner || tab !== 'orders') return;
    setOrdersLoading(true);
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: OrderRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<OrderRecord, 'id'>),
        }));
        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        setOrdersLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );
    return () => unsub();
  }, [open, isOwner, tab]);

  if (!open) return null;

  async function handleSignIn() {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }

  async function handleSeedStarterCatalog() {
    if (!user || !isOwner) return;
    setSaving(true);
    try {
      for (const item of STARTER_PRODUCTS) {
        await setDoc(doc(db, 'products', item.id), {
          name: item.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
          cat: item.cat.slice(0, BLUEPRINT_LIMITS.PRODUCT_CAT_MAX),
          price: item.price,
          sizes: item.sizes.slice(0, BLUEPRINT_LIMITS.PRODUCT_SIZES_MAX),
          description: item.description.slice(0, BLUEPRINT_LIMITS.PRODUCT_DESC_MAX),
          img: item.img.slice(0, BLUEPRINT_LIMITS.PRODUCT_IMG_MAX),
          status: item.status as ProductStatus,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(product: Product) {
    if (product.isLocalStarter) return;
    if (confirmDeleteId !== product.id) {
      setConfirmDeleteId(product.id);
      return;
    }
    try {
      await deleteDoc(doc(db, 'products', product.id));
      setConfirmDeleteId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
    }
  }

  async function handleOrderStatusChange(orderId: string, nextStatus: OrderStatus) {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  }

  async function handleHeroUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSiteMessage('Optimizing main image…');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1440, 0.84);
      setHeroImg(dataUrl);
      setSiteMessage('Main image ready — click Save Site Settings to publish.');
    } catch (err) {
      setSiteMessage(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  }

  function handleAddCategory() {
    const clean = newCatInput.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.PRODUCT_CAT_MAX);
    if (!clean) return;
    if (!categories.includes(clean) && categories.length < BLUEPRINT_LIMITS.CATEGORIES_MAX) {
      setCategories([...categories, clean]);
    }
    setNewCatInput('');
  }

  function handleRemoveCategory(catToRemove: string) {
    if (categories.length <= 1) {
      setSiteMessage('Keep at least one category.');
      return;
    }
    setCategories(categories.filter((c) => c !== catToRemove));
  }

  async function handleSaveSiteSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isOwner) return;

    const cleanHeroTitle =
      heroTitle.trim().slice(0, BLUEPRINT_LIMITS.HERO_TITLE_MAX) || 'Claim what’s yours.';
    const cleanCategories = categories.slice(0, BLUEPRINT_LIMITS.CATEGORIES_MAX);
    if (cleanCategories.length === 0) cleanCategories.push('clothing');

    const fee = Math.max(0, parseInt(deliveryFee.replace(/[^0-9]/g, ''), 10) || 0);
    const threshold = Math.max(
      0,
      parseInt(freeThreshold.replace(/[^0-9]/g, ''), 10) || 0
    );

    setSaving(true);
    setSiteMessage('Publishing site settings…');
    try {
      await setDoc(doc(db, 'storeSettings', 'main'), {
        heroImg: heroImg.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_IMG_MAX),
        heroTitle: cleanHeroTitle,
        heroSubtitle: heroSubtitle.trim().slice(0, BLUEPRINT_LIMITS.HERO_SUBTITLE_MAX),
        aboutTitle: aboutTitle.trim().slice(0, BLUEPRINT_LIMITS.ABOUT_TITLE_MAX),
        aboutBody: aboutBody.trim().slice(0, BLUEPRINT_LIMITS.ABOUT_BODY_MAX),
        whatsappNumber: whatsappNumber.trim().slice(0, BLUEPRINT_LIMITS.WHATSAPP_MAX),
        storeEmail: storeEmail.trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
        deliveryFee: fee,
        freeDeliveryThreshold: threshold,
        categories: cleanCategories,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setSiteMessage('Site settings published live.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeSettings/main');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Owner Studio"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-[#141416] border border-[#2a2a2c] rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#232326] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#efe8d8]">
              Owner Studio
            </h2>
            {isOwner && (
              <div className="flex items-center gap-1 p-1 bg-[#1b1b1e] rounded-lg">
                <button
                  type="button"
                  onClick={() => setTab('catalog')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'catalog'
                      ? 'bg-[#efe8d8] text-[#0a0a0a]'
                      : 'text-[#a39d8f] hover:text-[#efe8d8]'
                  }`}
                >
                  Products ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'orders'
                      ? 'bg-[#efe8d8] text-[#0a0a0a]'
                      : 'text-[#a39d8f] hover:text-[#efe8d8]'
                  }`}
                >
                  Orders
                </button>
                <button
                  type="button"
                  onClick={() => setTab('site')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'site'
                      ? 'bg-[#efe8d8] text-[#0a0a0a]'
                      : 'text-[#a39d8f] hover:text-[#efe8d8]'
                  }`}
                >
                  Site Settings
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isOwner && (
              <button
                type="button"
                onClick={onTogglePreviewAsCustomer}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-colors cursor-pointer ${
                  previewAsCustomer
                    ? 'bg-[#efe8d8] text-[#0a0a0a] border-[#efe8d8] font-semibold'
                    : 'border-[#2a2a2c] text-[#a39d8f] hover:text-[#efe8d8]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{previewAsCustomer ? 'Shopper Preview On' : 'Preview as Shopper'}</span>
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#2a2a2c] text-xs text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Owner Studio"
              className="w-9 h-9 rounded-full border border-[#2a2a2c] flex items-center justify-center text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!user ? (
            <div className="py-14 max-w-md mx-auto text-center space-y-5">
              <h3 className="font-display text-xl font-bold text-[#efe8d8]">
                Sign in for full store control
              </h3>
              <p className="text-sm text-[#a39d8f] leading-relaxed">
                Sign in with <span className="text-[#efe8d8]">reclmdug@gmail.com</span> to add or edit products, upload photos, customize categories and site copy, and manage live orders after publishing.
              </p>
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="button"
                onClick={handleSignIn}
                className="px-6 py-3 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : !isOwner ? (
            <div className="py-12 max-w-md mx-auto text-center space-y-4">
              <h3 className="font-display text-lg font-bold text-[#efe8d8]">
                Owner Access Required
              </h3>
              <p className="text-sm text-[#a39d8f] leading-relaxed">
                Signed in as <span className="text-[#efe8d8]">{user.email}</span>. Only authorized RECLMD UG® store accounts can modify inventory, site settings, or read customer orders.
              </p>
            </div>
          ) : tab === 'catalog' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#a39d8f]">
                  {hasCloudProducts
                    ? 'Live cloud catalog synced for every customer.'
                    : 'Starter preview shown. Publish starter slots or add your first live piece.'}
                </p>
                <div className="flex items-center gap-2.5">
                  {!hasCloudProducts && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSeedStarterCatalog}
                      className="px-4 py-2 rounded-full border border-[#3a3a3e] text-xs font-display font-bold text-[#efe8d8] hover:border-[#efe8d8] transition-colors cursor-pointer"
                    >
                      Publish Starter Slots
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onAddNewProduct();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    <span>Add Product</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#232326] border border-[#232326] rounded-2xl overflow-hidden bg-[#161618]">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-14 rounded-lg bg-[#111113] border border-[#262629] overflow-hidden shrink-0">
                        {p.img && (
                          <img
                            src={p.img}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#efe8d8] truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-[#a39d8f] tabular-nums">
                          {p.cat} · {formatUgx(p.price)} ·{' '}
                          {p.status === 'sold_out'
                            ? 'Sold Out'
                            : p.status === 'limited'
                              ? 'Limited Run'
                              : 'In Stock'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditProduct(p);
                        }}
                        className="px-3 py-1.5 rounded-full border border-[#2a2a2c] text-xs text-[#efe8d8] hover:border-[#efe8d8] cursor-pointer"
                      >
                        Edit
                      </button>
                      {!p.isLocalStarter && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#2a2a2c] text-xs text-[#a39d8f] hover:text-red-400 hover:border-red-400/50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>
                            {confirmDeleteId === p.id ? 'Tap to confirm' : 'Remove'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'orders' ? (
            <div className="space-y-4">
              {ordersLoading ? (
                <p className="text-sm text-[#a39d8f] py-8 text-center">Loading orders…</p>
              ) : orders.length === 0 ? (
                <p className="text-sm text-[#a39d8f] py-12 text-center">
                  No customer orders yet. Orders submitted from the Bag appear here live.
                </p>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-2xl bg-[#161618] border border-[#262629] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-display text-sm font-bold text-[#efe8d8]">
                          Order #{order.id}
                        </div>
                        <div className="text-xs text-[#a39d8f]">
                          {order.customerName} · {order.customerPhone} · {order.deliveryAddress}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-display text-sm font-bold text-[#efe8d8] tabular-nums">
                          {formatUgx(order.totalUgx)}
                        </span>
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="bg-[#0a0a0a] border border-[#2a2a2c] rounded-full px-3 py-1 text-xs text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="dispatched">Dispatched</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#232326] text-xs text-[#a39d8f] space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={`${order.id}-${idx}`} className="flex justify-between">
                          <span>
                            {item.quantity}x {item.name} ({item.sizes || 'Standard'})
                          </span>
                          <span className="tabular-nums text-[#efe8d8]">
                            {formatUgx(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveSiteSettings} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <span className="text-xs uppercase tracking-[0.12em] text-[#a39d8f] block">
                    Main Campaign Image
                  </span>
                  <div className="aspect-[16/10] rounded-xl bg-[#0a0a0a] border border-[#2a2a2c] overflow-hidden flex items-center justify-center">
                    {heroImg ? (
                      <img
                        src={heroImg}
                        alt="Main campaign preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-[#a39d8f]">No main image uploaded</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#2a2a2c] text-xs text-[#efe8d8] hover:border-[#efe8d8] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Main Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleHeroUpload}
                        className="sr-only"
                      />
                    </label>
                    {heroImg && (
                      <button
                        type="button"
                        onClick={() => setHeroImg('')}
                        className="px-3.5 py-2 rounded-full border border-[#2a2a2c] text-xs text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#a39d8f]">Hero Headline</span>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.HERO_TITLE_MAX}
                      value={heroTitle}
                      onChange={(e) => setHeroTitle(e.target.value)}
                      className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#a39d8f]">Hero Subtitle</span>
                    <textarea
                      rows={3}
                      maxLength={BLUEPRINT_LIMITS.HERO_SUBTITLE_MAX}
                      value={heroSubtitle}
                      onChange={(e) => setHeroSubtitle(e.target.value)}
                      className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs text-[#a39d8f]">WhatsApp Number</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.WHATSAPP_MAX}
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#a39d8f]">Store Email</span>
                  <input
                    type="email"
                    maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                    value={storeEmail}
                    onChange={(e) => setStoreEmail(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#a39d8f]">Delivery Fee (UGX)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] tabular-nums focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#a39d8f]">Free Delivery Above (UGX)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={freeThreshold}
                    onChange={(e) => setFreeThreshold(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] tabular-nums focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs uppercase tracking-[0.12em] text-[#a39d8f] block">
                  Sidebar Categories
                </span>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1b1b1e] border border-[#2a2a2c] text-xs text-[#efe8d8] capitalize"
                    >
                      <span>{c}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(c)}
                        aria-label={`Remove ${c}`}
                        className="text-[#a39d8f] hover:text-red-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 max-w-sm">
                  <input
                    type="text"
                    value={newCatInput}
                    onChange={(e) => setNewCatInput(e.target.value)}
                    placeholder="Add category…"
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_CAT_MAX}
                    className="flex-1 bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3 py-2 text-xs text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-[#2a2a2c] text-xs font-bold text-[#efe8d8] hover:border-[#efe8d8] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs text-[#a39d8f]">About Headline</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.ABOUT_TITLE_MAX}
                    value={aboutTitle}
                    onChange={(e) => setAboutTitle(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#a39d8f]">About Story</span>
                  <textarea
                    rows={3}
                    maxLength={BLUEPRINT_LIMITS.ABOUT_BODY_MAX}
                    value={aboutBody}
                    onChange={(e) => setAboutBody(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#232326]">
                <span className="text-xs text-[#efe8d8]">{siteMessage}</span>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving…' : 'Save Site Settings'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

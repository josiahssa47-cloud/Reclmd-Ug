import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { signInWithPopup, User } from 'firebase/auth';
import { ImagePlus, Trash2, Upload, X } from 'lucide-react';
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
  Product,
  ProductStatus,
} from '../types';
import { compressImageFileToDataUrl } from '../utils/image';

interface ProductEditorModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  categories: string[];
  initialProduct: Product | null;
  defaultCategory?: string;
}

export function ProductEditorModal({
  open,
  onClose,
  user,
  categories,
  initialProduct,
  defaultCategory = '',
}: ProductEditorModalProps) {
  const [name, setName] = useState('');
  const [cat, setCat] = useState('');
  const [price, setPrice] = useState('');
  const [sizes, setSizes] = useState('');
  const [description, setDescription] = useState('');
  const [img, setImg] = useState('');
  const [status, setStatus] = useState<ProductStatus>('in_stock');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialProduct) {
      setName(initialProduct.name);
      setCat(initialProduct.cat);
      setPrice(String(initialProduct.price));
      setSizes(initialProduct.sizes || '');
      setDescription(initialProduct.description || '');
      setImg(initialProduct.img || '');
      setStatus(initialProduct.status || 'in_stock');
    } else {
      setName('');
      setCat(defaultCategory && defaultCategory !== 'all' ? defaultCategory : '');
      setPrice('');
      setSizes('');
      setDescription('');
      setImg('');
      setStatus('in_stock');
    }
    setMessage('');
  }, [open, initialProduct, defaultCategory]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isOwner = isAdminEmail(user?.email, user?.emailVerified);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage('Optimizing image…');
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setImg(dataUrl);
      setMessage('Image ready.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not load image.');
    }
  }

  async function persistProduct(activeUser: User) {
    const cleanName = name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const cleanCat = cat.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.PRODUCT_CAT_MAX);
    const parsedPrice = parseInt(price.replace(/[^0-9]/g, ''), 10);
    const cleanSizes = sizes.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_SIZES_MAX);
    const cleanDesc = description.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_DESC_MAX);
    const cleanImg = img.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_IMG_MAX);

    if (!cleanName || !cleanCat || Number.isNaN(parsedPrice)) {
      setMessage('Please enter which product it is, a category, and a price in UGX.');
      return;
    }

    const isExistingCloudDoc = Boolean(initialProduct && !initialProduct.isLocalStarter);
    const productId = initialProduct ? initialProduct.id : `p${Date.now()}`;

    setSaving(true);
    setMessage('Saving product…');
    try {
      if (isExistingCloudDoc) {
        await updateDoc(doc(db, 'products', productId), {
          name: cleanName,
          cat: cleanCat,
          price: parsedPrice,
          sizes: cleanSizes,
          description: cleanDesc,
          img: cleanImg,
          status,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'products', productId), {
          name: cleanName,
          cat: cleanCat,
          price: parsedPrice,
          sizes: cleanSizes,
          description: cleanDesc,
          img: cleanImg,
          status,
          ownerId: activeUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');

    let activeUser = user;
    if (!activeUser) {
      try {
        const res = await signInWithPopup(auth, googleProvider);
        activeUser = res.user;
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'Sign-in cancelled.');
        return;
      }
    }

    if (!isAdminEmail(activeUser.email, activeUser.emailVerified)) {
      setMessage(
        `Signed in as ${activeUser.email || 'guest'}. Only store owner accounts can publish products.`
      );
      return;
    }

    await persistProduct(activeUser);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[#141416] border border-[#2a2a2c] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#232326] flex items-center justify-between gap-4">
          <h2
            id="editor-title"
            className="font-display text-lg font-bold text-[#efe8d8]"
          >
            {initialProduct ? 'Edit Product & Photo' : 'Upload & Detail Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product editor"
            className="w-9 h-9 rounded-full border border-[#2a2a2c] flex items-center justify-center text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Dedicated Image Upload Space */}
          <div className="md:col-span-5 space-y-3">
            <span className="text-xs uppercase tracking-[0.12em] text-[#a39d8f] block">
              Product Image
            </span>

            <label className="group relative aspect-[3/4] w-full rounded-2xl border-2 border-dashed border-[#343438] bg-[#0e0e10] hover:border-[#efe8d8]/70 transition-colors overflow-hidden flex flex-col items-center justify-center p-4 text-center cursor-pointer">
              {img ? (
                <>
                  <img
                    src={img}
                    alt={name || 'Product preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-xl"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 text-xs font-display font-bold text-[#efe8d8]">
                    <Upload className="w-5 h-5" />
                    <span>Replace Image</span>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#1a1a1d] border border-[#2a2a2c] mx-auto flex items-center justify-center text-[#efe8d8]">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#efe8d8]">
                      Upload product photo
                    </p>
                    <p className="text-xs text-[#a39d8f]">
                      Tap to choose JPG, PNG, or WebP from your device
                    </p>
                  </div>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {img && (
              <button
                type="button"
                onClick={() => setImg('')}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#2a2a2c] text-xs text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Photo</span>
              </button>
            )}

            <label className="block space-y-1">
              <span className="text-[11px] text-[#a39d8f]">Or paste image link</span>
              <input
                type="text"
                value={img.startsWith('data:') ? '' : img}
                onChange={(e) => setImg(e.target.value)}
                placeholder="https://…"
                className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3 py-2 text-xs text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
              />
            </label>
          </div>

          {/* Right: Product Identity, Price, Category, Sizes & Details */}
          <div className="md:col-span-7 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#a39d8f]">
                  Which product is it? (Product Name)
                </span>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. American Eagle Baggy Denim, Nike Air Max 95…"
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] placeholder:text-[#a39d8f]/50 focus:border-[#efe8d8] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Category</span>
                  <input
                    type="text"
                    required
                    list="product-editor-cats"
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_CAT_MAX}
                    value={cat}
                    onChange={(e) => setCat(e.target.value)}
                    placeholder="jeans, shoes, fragrance…"
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                  <datalist id="product-editor-cats">
                    {categories
                      .filter((c) => c !== 'all')
                      .map((c) => (
                        <option key={c} value={c} />
                      ))}
                  </datalist>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Price (UGX)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="75000"
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] tabular-nums focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Sizes / Measurements</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_SIZES_MAX}
                    value={sizes}
                    onChange={(e) => setSizes(e.target.value)}
                    placeholder="S–XL, EU 42, Waist 31 · Inseam 43"
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Availability</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductStatus)}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] focus:border-[#efe8d8] focus:outline-none"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="limited">Limited Run</option>
                    <option value="sold_out">Sold Out</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs text-[#a39d8f]">
                  Product Details (fit, fabric, condition, scent notes)
                </span>
                <textarea
                  rows={4}
                  maxLength={BLUEPRINT_LIMITS.PRODUCT_DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the piece, fabric weight, condition, or fit…"
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] placeholder:text-[#a39d8f]/50 focus:border-[#efe8d8] focus:outline-none"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-[#232326] space-y-3">
              {message && (
                <p role="status" className="text-xs text-[#efe8d8]">
                  {message}
                </p>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full border border-[#2a2a2c] text-xs font-display font-bold text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? 'Saving…'
                    : isOwner
                      ? 'Save Product'
                      : 'Sign in with Google & Save'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

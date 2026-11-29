import { useEffect, useState } from 'react';
import { MessageCircle, Shirt, ShoppingBag, X } from 'lucide-react';
import { buildWhatsAppUrl, formatUgx, Product, WHATSAPP_NUMBER } from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  whatsappNumber?: string;
  onClose: () => void;
  onAddToBag: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  whatsappNumber = WHATSAPP_NUMBER,
  onClose,
  onAddToBag,
}: ProductDetailModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const isSoldOut = product.status === 'sold_out';
  const showImage = Boolean(product.img) && !imgFailed;
  const whatsappText = `Hi RECLMD UG, I'd like to claim: ${product.name} (${
    product.sizes || 'standard'
  }) — ${formatUgx(product.price)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#161618] border border-[#2a2a2c] rounded-2xl grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-[#0a0a0a]/80 border border-[#2a2a2c] flex items-center justify-center text-[#efe8d8] hover:border-[#efe8d8] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="aspect-[3/4] bg-[#111113] md:sticky md:top-0">
          {showImage ? (
            <img
              src={product.img}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${
                isSoldOut ? 'opacity-50 grayscale' : ''
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col justify-between p-8 bg-gradient-to-br from-[#1f1f22] to-[#0a0a0a]">
              <Shirt className="w-8 h-8 text-[#a39d8f]/60" aria-hidden="true" />
              <span className="font-display text-2xl font-bold text-[#efe8d8]">
                {product.name}
              </span>
            </div>
          )}
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-[#a39d8f]">
              <span>{product.cat}</span>
              <span aria-hidden="true">·</span>
              <span>
                {product.status === 'sold_out'
                  ? 'Sold Out'
                  : product.status === 'limited'
                    ? 'Limited Run'
                    : 'In Stock'}
              </span>
            </div>

            <h2
              id="pdp-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#efe8d8] leading-tight"
            >
              {product.name}
            </h2>

            <p className="font-display text-xl font-bold text-[#efe8d8] tabular-nums">
              {formatUgx(product.price)}
            </p>

            <div className="pt-4 border-t border-[#262629] space-y-4">
              {product.sizes && (
                <div>
                  <div className="text-xs uppercase tracking-[0.12em] text-[#a39d8f] mb-1">
                    Size & Fit
                  </div>
                  <div className="text-sm font-medium text-[#efe8d8]">
                    {product.sizes}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs uppercase tracking-[0.12em] text-[#a39d8f] mb-1">
                  Piece Notes
                </div>
                <p className="text-sm text-[#a39d8f] leading-relaxed">
                  {product.description ||
                    'Curated small-run reclaimed piece inspected and ready for Kampala or nationwide delivery.'}
                </p>
              </div>

              <div>
                <div className="text-xs uppercase tracking-[0.12em] text-[#a39d8f] mb-1">
                  Delivery & Payment
                </div>
                <p className="text-sm text-[#a39d8f] leading-relaxed">
                  Same-day dispatch across Kampala. Cash on Delivery, MTN / Airtel Mobile Money, or WhatsApp confirmation.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#262629]">
            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => {
                onAddToBag(product);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>{isSoldOut ? 'Already Claimed' : 'Add to Bag'}</span>
            </button>

            <a
              href={buildWhatsAppUrl(whatsappText, whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-[#3a3a3e] text-[#efe8d8] font-display text-xs font-bold hover:border-[#efe8d8] transition-colors"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Claim via WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

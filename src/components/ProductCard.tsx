import { useState } from 'react';
import { ImagePlus, Pencil, Plus, Shirt } from 'lucide-react';
import { formatUgx, Product } from '../types';

interface ProductCardProps {
  product: Product;
  canEdit: boolean;
  onSelect: (product: Product) => void;
  onAddToBag: (product: Product) => void;
  onEdit: (product: Product) => void;
}

export function ProductCard({
  product,
  canEdit,
  onSelect,
  onAddToBag,
  onEdit,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isSoldOut = product.status === 'sold_out';
  const showImage = Boolean(product.img) && !imgFailed;

  const statusNote =
    product.status === 'sold_out'
      ? 'Sold Out'
      : product.status === 'limited'
        ? 'Limited Run'
        : null;

  return (
    <article className="group flex flex-col bg-[#161618] border border-[#262629] rounded-2xl overflow-hidden hover:border-[#efe8d8]/60 hover:-translate-y-0.5 transition-all duration-200">
      {showImage ? (
        <div className="relative aspect-[3/4] w-full bg-[#111113] overflow-hidden">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="w-full h-full block text-left cursor-pointer"
          >
            <img
              src={product.img}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                isSoldOut ? 'opacity-50 grayscale' : ''
              }`}
            />
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(product)}
              aria-label={`Edit ${product.name}`}
              className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-[#0a0a0a]/85 border border-[#2a2a2c] text-[11px] font-medium text-[#efe8d8] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:border-[#efe8d8] transition-opacity cursor-pointer"
            >
              Edit
            </button>
          )}
        </div>
      ) : canEdit ? (
        <button
          type="button"
          onClick={() => onEdit(product)}
          className="relative aspect-[3/4] w-full bg-[#111113] p-4 flex flex-col justify-between text-left cursor-pointer"
        >
          <div className="w-full h-full rounded-xl border border-dashed border-[#343438] group-hover:border-[#efe8d8]/70 transition-colors flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="w-11 h-11 rounded-full bg-[#1b1b1e] border border-[#2a2a2c] flex items-center justify-center text-[#efe8d8]">
              <ImagePlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-display font-bold text-[#efe8d8]">
                Upload product image
              </div>
              <div className="text-xs text-[#a39d8f]">
                Tap to add photo &amp; details
              </div>
            </div>
          </div>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="relative aspect-[3/4] w-full bg-[#111113] overflow-hidden text-left cursor-pointer"
        >
          <div className="w-full h-full flex flex-col justify-between p-5 bg-gradient-to-br from-[#1f1f22] via-[#141416] to-[#0a0a0a]">
            <Shirt className="w-6 h-6 text-[#a39d8f]/60" aria-hidden="true" />
            <span className="font-display text-lg font-bold leading-tight text-[#efe8d8]">
              {product.name}
            </span>
          </div>
        </button>
      )}

      <div className="p-4 flex flex-col flex-1 justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#a39d8f]">
            <span className="uppercase tracking-[0.1em] truncate">
              {product.cat}
              {product.sizes ? ` · ${product.sizes}` : ''}
            </span>
            {statusNote && (
              <span
                className={`shrink-0 font-medium ${
                  isSoldOut ? 'text-[#a39d8f]' : 'text-[#efe8d8]'
                }`}
              >
                {statusNote}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="text-base font-semibold text-[#efe8d8] leading-snug line-clamp-2 group-hover:underline underline-offset-4">
              {product.name}
            </h3>
          </button>

          {product.description ? (
            <p className="text-xs text-[#a39d8f] line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          ) : (
            canEdit && (
              <button
                type="button"
                onClick={() => onEdit(product)}
                className="text-xs text-[#a39d8f]/80 hover:text-[#efe8d8] inline-flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                <span>Add product details…</span>
              </button>
            )
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#232326]">
          <span className="text-[15px] font-semibold text-[#efe8d8] tabular-nums whitespace-nowrap">
            {formatUgx(product.price)}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(product)}
                className="px-3 py-1.5 rounded-full border border-[#3a3a3e] text-xs font-medium text-[#a39d8f] hover:text-[#efe8d8] hover:border-[#efe8d8] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Edit
              </button>
            )}
            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => onAddToBag(product)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#efe8d8] text-xs font-display font-bold text-[#efe8d8] hover:bg-[#efe8d8] hover:text-[#0a0a0a] disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[#efe8d8] disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isSoldOut ? 'Claimed' : 'Add to Bag'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

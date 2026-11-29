import React, { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  buildWhatsAppUrl,
  CartItem,
  formatUgx,
  FREE_DELIVERY_THRESHOLD,
  KAMPALA_DELIVERY_FEE,
  PaymentMethod,
  WHATSAPP_NUMBER,
} from '../types';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  deliveryFeeAmount?: number;
  freeThresholdAmount?: number;
  whatsappNumber?: string;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearBag: () => void;
}

interface ConfirmedReceipt {
  orderId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  totalUgx: number;
  summaryText: string;
}

export function CartDrawer({
  open,
  onClose,
  items,
  deliveryFeeAmount = KAMPALA_DELIVERY_FEE,
  freeThresholdAmount = FREE_DELIVERY_THRESHOLD,
  whatsappNumber = WHATSAPP_NUMBER,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const deliveryFee =
    items.length === 0 || subtotal >= freeThresholdAmount ? 0 : deliveryFeeAmount;
  const totalUgx = subtotal + deliveryFee;
  const amountToFreeDelivery = Math.max(0, freeThresholdAmount - subtotal);

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim().slice(0, BLUEPRINT_LIMITS.ORDER_NAME_MAX);
    const cleanPhone = customerPhone.trim().slice(0, BLUEPRINT_LIMITS.ORDER_PHONE_MAX);
    const cleanAddress = deliveryAddress.trim().slice(0, BLUEPRINT_LIMITS.ORDER_ADDRESS_MAX);

    if (items.length === 0) {
      setErrorMsg('Your bag is empty.');
      return;
    }
    if (items.length > BLUEPRINT_LIMITS.ORDER_ITEMS_MAX) {
      setErrorMsg('Maximum 20 distinct pieces per order.');
      return;
    }
    if (cleanName.length < 1) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (cleanPhone.length < BLUEPRINT_LIMITS.ORDER_PHONE_MIN) {
      setErrorMsg('Please enter a valid WhatsApp or phone number.');
      return;
    }
    if (cleanAddress.length < BLUEPRINT_LIMITS.ORDER_ADDRESS_MIN) {
      setErrorMsg('Please enter your delivery area or address.');
      return;
    }

    const orderId = `RCL-${Date.now().toString(36).toUpperCase()}`;
    const lineItems = items.slice(0, BLUEPRINT_LIMITS.ORDER_ITEMS_MAX).map((item) => ({
      productId: item.product.id,
      name: item.product.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      sizes: (item.product.sizes || '').slice(0, BLUEPRINT_LIMITS.PRODUCT_SIZES_MAX),
      price: item.product.price,
      quantity: item.quantity,
    }));

    const summaryLines = lineItems
      .map((l) => `- ${l.quantity}x ${l.name} (${l.sizes || 'Standard'}) @ ${formatUgx(l.price)}`)
      .join('\n');

    const summaryText = `Hi RECLMD UG, I just placed Order #${orderId}:\n${summaryLines}\nDelivery: ${
      deliveryFee === 0 ? 'Free' : formatUgx(deliveryFee)
    }\nTotal: ${formatUgx(totalUgx)}\nName: ${cleanName}\nPhone: ${cleanPhone}\nAddress: ${cleanAddress}\nPayment: ${
      paymentMethod === 'cod'
        ? 'Cash on Delivery'
        : paymentMethod === 'mobile_money'
          ? 'MTN / Airtel Mobile Money'
          : 'WhatsApp Direct'
    }`;

    setSubmitting(true);
    try {
      const orderPath = `orders/${orderId}`;
      try {
        await setDoc(doc(db, 'orders', orderId), {
          customerName: cleanName,
          customerPhone: cleanPhone,
          deliveryAddress: cleanAddress,
          paymentMethod,
          items: lineItems,
          totalUgx,
          status: 'pending',
          customerUid: auth.currentUser ? auth.currentUser.uid : 'guest',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, orderPath);
      }

      setReceipt({
        orderId,
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryAddress: cleanAddress,
        paymentMethod,
        totalUgx,
        summaryText,
      });
      onClearBag();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? 'Could not place order right now. You can also send your order directly on WhatsApp below.'
          : 'Unexpected error placing order.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[#111113] border-l border-[#262629] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#232326] flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-[#efe8d8]">
            {receipt ? 'Order Confirmed' : 'Your Bag'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            aria-label="Close bag"
            className="w-9 h-9 rounded-full border border-[#2a2a2c] flex items-center justify-center text-[#a39d8f] hover:text-[#efe8d8] hover:border-[#efe8d8] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {receipt ? (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-[#161618] border border-[#2a2a2c] space-y-3">
                <div className="flex items-center gap-2.5 text-[#efe8d8]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="font-display text-sm font-bold">
                    Order #{receipt.orderId} Confirmed
                  </span>
                </div>
                <p className="text-sm text-[#a39d8f] leading-relaxed">
                  Preparing dispatch for <span className="text-[#efe8d8]">{receipt.customerName}</span> to{' '}
                  <span className="text-[#efe8d8]">{receipt.deliveryAddress}</span>.
                </p>
                <div className="pt-3 border-t border-[#232326] flex items-center justify-between text-sm">
                  <span className="text-[#a39d8f]">Total Due</span>
                  <span className="font-display font-bold text-[#efe8d8] tabular-nums">
                    {formatUgx(receipt.totalUgx)}
                  </span>
                </div>
              </div>

              <a
                href={buildWhatsAppUrl(receipt.summaryText, whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 transition-opacity"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Send Receipt to WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  onClose();
                }}
                className="w-full py-3 rounded-full border border-[#2a2a2c] text-xs font-display font-bold text-[#efe8d8] hover:border-[#efe8d8] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-display text-base font-bold text-[#efe8d8]">
                Your bag is empty
              </p>
              <p className="text-sm text-[#a39d8f] max-w-xs mx-auto">
                Add pieces from the drop to claim them for Kampala delivery or WhatsApp dispatch.
              </p>
            </div>
          ) : (
            <>
              <div className="text-xs text-[#a39d8f] pb-3 border-b border-[#232326]">
                {amountToFreeDelivery > 0
                  ? `Add ${formatUgx(amountToFreeDelivery)} more for free Kampala delivery.`
                  : 'You qualify for free Kampala delivery.'}
              </div>

              <ul className="space-y-4">
                {items.map(({ product, quantity }) => (
                  <li
                    key={product.id}
                    className="flex gap-3.5 pb-4 border-b border-[#232326]"
                  >
                    <div className="w-16 h-20 rounded-lg bg-[#161618] border border-[#262629] overflow-hidden shrink-0">
                      {product.img ? (
                        <img
                          src={product.img}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#a39d8f] p-1 text-center">
                          {product.cat}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#efe8d8] truncate">
                            {product.name}
                          </h3>
                          <p className="text-xs text-[#a39d8f] truncate">
                            {product.cat}
                            {product.sizes ? ` · ${product.sizes}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="text-[#a39d8f] hover:text-[#efe8d8] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2">
                        <div className="inline-flex items-center border border-[#2a2a2c] rounded-full">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            aria-label="Decrease quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-medium tabular-nums text-[#efe8d8]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#a39d8f] hover:text-[#efe8d8] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[#efe8d8] tabular-nums">
                          {formatUgx(product.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 text-sm pt-1">
                <div className="flex justify-between text-[#a39d8f]">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-[#efe8d8]">{formatUgx(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#a39d8f]">
                  <span>Kampala Delivery</span>
                  <span className="tabular-nums text-[#efe8d8]">
                    {deliveryFee === 0 ? 'Free' : formatUgx(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#232326] font-display font-bold text-[#efe8d8]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatUgx(totalUgx)}</span>
                </div>
              </div>

              <form onSubmit={handleSubmitOrder} className="space-y-4 pt-2 border-t border-[#232326]">
                <div className="text-xs uppercase tracking-[0.12em] text-[#a39d8f]">
                  Delivery & Payment Details
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Full Name</span>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.ORDER_NAME_MAX}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Kato Emmanuel"
                    className="w-full bg-[#161618] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] placeholder:text-[#a39d8f]/50 focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Phone / WhatsApp Number</span>
                  <input
                    type="tel"
                    required
                    maxLength={BLUEPRINT_LIMITS.ORDER_PHONE_MAX}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. +256 772 000 000"
                    className="w-full bg-[#161618] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] placeholder:text-[#a39d8f]/50 focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs text-[#a39d8f]">Delivery Location / Address</span>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.ORDER_ADDRESS_MAX}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="e.g. Ntinda, Stretcher Road"
                    className="w-full bg-[#161618] border border-[#2a2a2c] rounded-xl px-3.5 py-2.5 text-sm text-[#efe8d8] placeholder:text-[#a39d8f]/50 focus:border-[#efe8d8] focus:outline-none"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs text-[#a39d8f] block">Payment Preference</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'cod' as const, label: 'Cash on Delivery' },
                      { id: 'mobile_money' as const, label: 'Mobile Money' },
                      { id: 'whatsapp' as const, label: 'WhatsApp' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          paymentMethod === opt.id
                            ? 'bg-[#efe8d8] text-[#0a0a0a] border-[#efe8d8]'
                            : 'bg-[#161618] text-[#a39d8f] border-[#2a2a2c] hover:text-[#efe8d8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {errorMsg && (
                  <p role="alert" className="text-xs text-red-400">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                >
                  {submitting ? 'Confirming Order…' : `Place Order · ${formatUgx(totalUgx)}`}
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

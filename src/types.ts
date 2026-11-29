export type ProductStatus = 'in_stock' | 'limited' | 'sold_out';

export type OrderStatus = 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';

export type PaymentMethod = 'cod' | 'mobile_money' | 'whatsapp';

export interface Product {
  id: string;
  name: string;
  cat: string;
  price: number;
  sizes: string;
  description: string;
  img: string;
  status: ProductStatus;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isLocalStarter?: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  sizes: string;
  price: number;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  items: OrderLineItem[];
  totalUgx: number;
  status: OrderStatus;
  customerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  heroImg: string;
  heroTitle: string;
  heroSubtitle: string;
  aboutTitle: string;
  aboutBody: string;
  whatsappNumber: string;
  storeEmail: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  categories: string[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  PRODUCT_NAME_MAX: 80,
  PRODUCT_CAT_MAX: 40,
  PRODUCT_SIZES_MAX: 80,
  PRODUCT_DESC_MAX: 500,
  PRODUCT_IMG_MAX: 700000,
  HERO_TITLE_MAX: 100,
  HERO_SUBTITLE_MAX: 260,
  ABOUT_TITLE_MAX: 140,
  ABOUT_BODY_MAX: 1000,
  WHATSAPP_MAX: 25,
  EMAIL_MAX: 120,
  CATEGORIES_MAX: 30,
  ORDER_NAME_MAX: 80,
  ORDER_PHONE_MIN: 5,
  ORDER_PHONE_MAX: 30,
  ORDER_ADDRESS_MIN: 3,
  ORDER_ADDRESS_MAX: 200,
  ORDER_ITEMS_MAX: 20,
} as const;

export const WHATSAPP_NUMBER = '256793072380';
export const STORE_EMAIL = 'reclmdug@gmail.com';
export const KAMPALA_DELIVERY_FEE = 10000;
export const FREE_DELIVERY_THRESHOLD = 150000;

export const DEFAULT_CATEGORIES = [
  'clothing',
  'jeans',
  'shoes',
  'sports',
  'club jerseys',
  'national team jerseys',
  'fragrance',
  'accessories',
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  heroImg: '',
  heroTitle: 'Claim what’s yours.',
  heroSubtitle:
    'Reclaimed streetwear, denim, jerseys, footwear, and fragrance curated in Uganda. Small runs, made to be worn hard.',
  aboutTitle: 'Fashion has no borders. Neither should ambition.',
  aboutBody:
    'RECLMD UG was born from the belief that Uganda deserves its place in the global fashion conversation. We believe in reclaiming fashion, redefining identity, and creating a culture where style isn’t dictated by trends, labels, or price tags. Every piece has value. Every individual has a style. Every generation has a voice.',
  whatsappNumber: WHATSAPP_NUMBER,
  storeEmail: STORE_EMAIL,
  deliveryFee: KAMPALA_DELIVERY_FEE,
  freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
  categories: DEFAULT_CATEGORIES,
};

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'p1795892096113',
    name: 'American Eagle Baggy Denim',
    cat: 'jeans',
    price: 75000,
    sizes: 'Waist-31inches · Inseam-43inches',
    description: '',
    img: '',
    status: 'in_stock',
    ownerId: 'starter',
    isLocalStarter: true,
  },
  {
    id: 'p1795890030498',
    name: 'Liverpool FC 2026/2027 Jersey',
    cat: 'club jerseys',
    price: 50000,
    sizes: 'XXL',
    description: '',
    img: '',
    status: 'in_stock',
    ownerId: 'starter',
    isLocalStarter: true,
  },
  {
    id: 'p1795889688437',
    name: 'Brazil 2026/2027 Home Jersey',
    cat: 'national team jerseys',
    price: 50000,
    sizes: 'L',
    description: '',
    img: '',
    status: 'in_stock',
    ownerId: 'starter',
    isLocalStarter: true,
  },
];

export function formatUgx(amount: number): string {
  return `UGX ${Math.round(amount).toLocaleString('en-US')}`;
}

export function buildWhatsAppUrl(
  message: string,
  phone: string = WHATSAPP_NUMBER
): string {
  const digits = phone.replace(/[^0-9]/g, '') || WHATSAPP_NUMBER;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(
  subject: string,
  body: string,
  email: string = STORE_EMAIL
): string {
  const cleanEmail = (email || STORE_EMAIL).trim() || STORE_EMAIL;
  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

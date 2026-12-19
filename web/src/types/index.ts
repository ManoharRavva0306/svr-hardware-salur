export type UserRole = 'owner' | 'staff' | 'customer';
export type Lang = 'en' | 'te';
export type PricingMode = 'weight_kg' | 'unit_and_kg' | 'size_variants' | 'unit';
export type OrderStatus = 'ordered' | 'arriving' | 'received' | 'dispatched';

export interface User {
  id: string;
  userCode: string;
  name: string;
  role: UserRole;
  customerType: string;
  phone: string;
  address: string;
  notes: string;
  mustChangePassword: boolean;
  isActive: boolean;
  preferredLang: Lang;
  createdAt: string;
  // Owner-only customer ledger summary fields
  creditBalance?: number;
  totalBilled?: number;
  totalPaid?: number;
  billCount?: number;
  lastBillDate?: string | null;
}

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameTe: string;
  descriptionEn: string;
  descriptionTe: string;
  icon: string;
  pricingMode: PricingMode;
  fieldSchema: {
    fields?: string[];
    defaultVariants?: string[];
    attributes?: string[];
  };
  sortOrder: number;
}

export interface ProductVariant {
  label: string;
  price?: number;
  weightKg?: number;
  perKgPrice?: number;
  stock?: number;
}

export interface Product {
  id: string;
  categoryId: string;
  categoryNameEn: string;
  categoryNameTe: string;
  nameEn: string;
  nameTe: string;
  brand: string;
  sku: string;
  descriptionEn: string;
  descriptionTe: string;
  pricingMode: PricingMode;
  unitLabel: string;
  basePrice: number | null;
  perKgPrice: number | null;
  defaultWeightKg: number;
  variants: ProductVariant[];
  specs: Record<string, string>;
  imageUrl: string;
  isFeatured: boolean;
  inStock: boolean;
  stockQty: number;
  updatedAt: string;
}

export interface BillItem {
  id: string;
  productId: string | null;
  productName: string;
  categoryName: string;
  variantLabel: string;
  weightKg: number;
  quantity: number;
  unitPrice: number;
  perKgPrice: number;
  lineTotal: number;
  pricingNote: string;
}

export interface Bill {
  id: string;
  billNumber: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  customerType: string;
  customerPhone: string;
  customerAddress?: string;
  billType: 'auto_bill' | 'manual_credit' | 'payment';
  totalAmount: number;
  paidAmount: number;
  creditAdded: number;
  paymentMode: 'credit' | 'cash' | 'upi' | 'partial';
  personWhoTook: string;
  description: string;
  billDate: string;
  createdAt: string;
  items: BillItem[];
}

export interface ProductRequest {
  id: string;
  requestCode: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  customerType: string;
  customerPhone: string;
  categoryId: string | null;
  categoryName: string;
  productId: string | null;
  productName: string;
  variantOrSpec: string;
  quantity: string;
  neededByDate: string;
  notes: string;
  imageUrls: string[];
  status: OrderStatus;
  expectedArrivalDate: string;
  transportDetails: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffShopRequest {
  id: string;
  requestCode: string;
  staffId: string;
  staffCode: string;
  staffName: string;
  categoryName: string;
  productName: string;
  quantity: string;
  urgency: 'normal' | 'urgent';
  notes: string;
  imageUrl: string;
  status: 'pending' | 'acknowledged' | 'ordered_for_shop' | 'stocked';
  ownerNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRosterItem {
  staffId: string;
  userCode: string;
  name: string;
  phone: string;
  isActive: boolean;
  status: 'present' | 'absent' | 'unmarked';
  note: string;
  updatedAt: string | null;
}

export interface AttendanceRecord {
  id: string;
  staffId: string;
  userCode?: string;
  staffName?: string;
  attendanceDate: string;
  status: 'present' | 'absent';
  note: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  titleEn: string;
  titleTe: string;
  messageEn: string;
  messageTe: string;
  audienceType: 'all' | 'customers' | 'staff' | 'specific_users';
  priority: 'normal' | 'important';
  createdAt: string;
  targets: Array<{
    id: string;
    userCode: string;
    name: string;
    customerType: string;
  }>;
}

export interface ShopSettings {
  shop_name_en: string;
  shop_name_te: string;
  tagline_en: string;
  tagline_te: string;
  phone: string;
  whatsapp_number: string;
  address_en: string;
  address_te: string;
  hours_en: string;
  hours_te: string;
  promo_banner_en: string;
  promo_banner_te: string;
  last_updated_at?: string;
  last_update_note_en?: string;
  last_update_note_te?: string;
  [key: string]: string | undefined;
}

export interface SupplierPayment {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMode: 'cash' | 'upi' | 'bank' | 'cheque';
  collectedBy: string;
  notes: string;
  createdAt: string;
}

export interface SupplierBill {
  id: string;
  billNo: string;
  shopName: string;
  place: string;
  billAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: 'pending' | 'partial' | 'settled';
  billDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  payments: SupplierPayment[];
}

export interface SupplierSummary {
  totalBillsCount: number;
  pendingBillsCount: number;
  totalBilledAmount: number;
  totalPaidAmount: number;
  totalBalancePayable: number;
}

export interface SupplierShopGroup {
  shopName: string;
  place: string;
  billsCount: number;
  pendingBillsCount: number;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
}

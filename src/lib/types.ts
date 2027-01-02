/** Shapes returned by the BilloMind mobile API (money in paise). */

export type Permission = 'pos.use' | 'sales.create' | 'sales.view' | 'sales.refund' | 'products.view' | 'products.manage' | 'stock.adjust'
  | 'customers.manage' | 'reports.view' | 'settings.manage' | 'billing.manage' | 'expenses.manage';

export type Theme = {
  key: string; c50: string; c100: string; c500: string; c600: string; c700: string; accent: string | null;
  accent_text?: string; accent_soft?: string; dark_bg?: string; dark_surface?: string; dark_line?: string; dark_text?: string;
  /** Website 1.14.3+: header and main-button colours with their text colours, page background, deal badges. */
  header?: string; on_header?: string; cta?: string; on_cta?: string; bg?: string; deal?: string;
};

export type Bootstrap = {
  api: number;
  server_version: string;
  user: { id: number; name: string; email: string; is_owner?: boolean; permissions: Permission[] };
  business: { id: number; name: string; legal_name: string | null; gstin: string | null; state_code: string; phone: string | null; email: string | null;
    address: string | null; logo: string | null; types: string[]; theme: Theme };
  features: { cafe: boolean; garments: boolean; it_services: boolean; online_store: boolean; personal?: boolean; hardware?: boolean };
  invoice: { template: string; footer: string | null; terms: string | null; upi_id: string | null; show_savings: boolean };
  branches: { id: number; name: string }[];
  /** Servers 1.16.10+: each category's rules and its "Main › Sub" path. */
  categories: { id: number; name: string; parent_id?: number | null; path?: string; rules?: CategoryRules; standard?: string | null }[];
  any_rules?: CategoryRules;
  tax_rates: { id: number; name: string; rate: number }[];
  units: Record<string, string>;
  payment_methods: Record<string, string>;
  /** Pay-later (credit) bills; missing on servers before 1.14.9. */
  credit?: { pay_later: boolean; credit_days: number };
  /** Loyalty points (servers 1.15.0+); point_value in paise. */
  loyalty?: { on: boolean; earn_per_100: number; point_value: number; min_redeem: number };
  order_types: Record<string, string>;
  states: Record<string, string>;
  product_form?: {
    size_groups: { key: string; label: string; sizes: string[] }[];
    default_sizes: string[];
    patterns: Record<string, string>;
    colours: string[];
    website_categories: WebsiteCategory[];
    default_website_category: number | null;
  };
};

export type ProductRow = {
  id: number; name: string; variant: string; sku: string; barcode: string | null; price: number; mrp: number | null; unit: string;
  is_style: boolean; parent_id: number | null; category: string | null; stock: string | null; low: boolean; image: string | null; active: boolean;
  /** Servers 1.16.10+: the website's barcode and QR link (our own barcode above stays), size, unit name, price label. */
  web_barcode?: string | null; qr_url?: string | null; size?: string | null; unit_name?: string; price_label?: string;
};

/** What a category allows (CrazyShoppe 1.38): units (usual first), sizes, sizes / colours, product details, size chart. */
export type SizeType = { key: string; name: string; pattern: string; preset: string[] };
export type SizeChart = { id?: number; name: string; unit?: string | null; columns: string[]; rows: { size: string; values: string[] }[]; note?: string | null };
export type CategoryRules = {
  category: string; units: { key: string; name: string }[]; default_unit: string;
  sizes: { types: SizeType[]; extra: string[] } | null; suggestions: string[];
  variant_options: 'size_color' | 'size' | 'color' | 'none'; fields: WebField[]; size_chart: SizeChart | null; managed: boolean; source: string;
};

/** A product detail the website category asks for (e.g. Brand, Warranty). */
export type WebField = { key: string; label: string; type: 'text' | 'number' | 'select' | 'yesno'; options: string[]; unit: string | null; required: boolean };
export type WebsiteCategory = {
  id: number; name: string; parent_id: number | null; category_id?: number | null;
  variant_options?: 'size_color' | 'size' | 'color' | 'none'; fields?: WebField[]; rules?: CategoryRules;
};
export type WebsiteInfo = {
  linked: boolean; slug: string | null; category_id: number | null; attributes: Record<string, string | number | boolean>;
  min_order_qty: number; bulk_prices: { min_qty: number; price: number }[]; error: string | null;
};
/** How the CrazyShoppe part of a product save went (the product itself is always saved). */
export type WebsiteOutcome = { ok: boolean; message: string | null; errors: Record<string, string> };

export type ProductDetail = ProductRow & {
  description: string | null; hsn_sac: string | null; category_id: number | null; tax_rate_id: number | null; tax_rate: number | null;
  price_includes_tax: boolean; cost_price: number | null; reorder_level: string; track_stock: boolean; size: string | null; color: string | null;
  fabric?: string | null; pattern?: string | null;
  website?: WebsiteInfo | null;
  /** Servers 1.16.10+: the category's rules for this item, its website category and the category's details. */
  rules?: CategoryRules; online_category_id?: number | null; details?: Record<string, string | number | boolean>;
  photos: { id: number; url: string; on_website: boolean }[];
  stock_by_branch: { branch_id: number; branch: string | null; quantity: string }[];
  variants: ProductRow[];
  movements: { type: string; change: string; balance: string; branch: string | null; reason: string | null; at: string | null }[];
};

export type Page<T> = { data: T[]; page: number; next_page: number | null; total?: number };

export type SaleRow = {
  id: number; number: string; date: string; status: 'completed' | 'cancelled'; customer: string | null; phone: string | null; gstin: string | null;
  order_type: string | null; token: number | null; total: number; paid: number; change: number; methods: string[];
  balance?: number; due_date?: string | null;
};

export type InvoiceItem = {
  name: string; variant: string; sku: string | null; hsn: string | null; unit: string; quantity: string; unit_price: number; mrp: number | null;
  /** Servers 1.16.10+: "2 kg", "3 pairs", "1 pc", or "2 × 1 L" for a measured item in a size. */
  qty_label?: string;
  rate: string; note: string | null; gross: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number; tax: number; total: number;
};

export type Invoice = {
  number: string; date: string; supply_type: string; is_b2b: boolean;
  /** Pay-later bills (servers 1.14.9+): still owed, and the date to pay by ("03 Jan 2027"). */
  balance?: number; due_date?: string | null;
  seller: { name: string; legal_name: string | null; address: string | null; phone: string | null; email: string | null; gstin: string | null; state: string; logo: string | null };
  buyer: { name: string; phone: string | null; address: string | null; gstin: string | null };
  place_of_supply: string;
  items: InvoiceItem[];
  hsn_summary: { hsn: string; rate: string; taxable: number; cgst: number; sgst: number; igst: number; cess: number; tax: number }[];
  totals: { gross: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number; tax: number; round_off: number; total: number };
  item_count: number; quantity_total: string; savings: number; amount_in_words: string;
  token: number | null; order_type: string | null; table: string | null;
  payments: { method: string; amount: number }[]; change: number; cashier: string | null; cancelled: boolean;
};

export type SaleDetail = SaleRow & {
  invoice: Invoice;
  design: { template?: string; footer?: string | null; terms?: string | null; upi_id?: string | null; show_savings?: boolean; title?: string | null };
  share_url: string;
  kot: boolean;
};

export type Totals = { gross: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number; tax: number; round_off: number; total: number };

export type Dashboard = {
  /** false for staff: sales figures are the owner's. */
  owner_view?: boolean;
  /** Owner only, servers 1.14.9+: customer dues and reminders due today or late. */
  dues?: DuesSummary;
  reminders?: { due: number; items: Pick<ReminderItem, 'kind' | 'title' | 'date' | 'state' | 'days' | 'amount'>[] };
  today: { bills: number; total: number } | null;
  yesterday: number | null;
  last7: { date: string; total: number }[];
  recent: SaleRow[];
  low_stock: { count: number; items: { id: number; name: string; variant: string; stock: string; unit: string; reorder: string }[] };
  subscription: { status: string; plan: string | null; ends_at: string | null } | null;
  month?: { bills: number; total: number } | null;
  top_today?: { name: string; qty: string; unit: string; revenue: number }[];
  payments_today?: { method: string; amount: number }[];
  price_ideas: number;
  online_orders_new: number;
  services?: { outstanding: number; overdue: number; renewals_30d: number };
  /** Owner only, servers 1.16+: this month against last month, profit and the monthly target. */
  goal?: SalesGoal;
  /** Hardware shops: leads to call back today or late. */
  leads?: { due: number; active: number; items: { id: number; name: string; need: string | null }[] };
};

export type SalesGoal = {
  total: number; prev: number; change: number | null; profit: number | null; target: number | null; percent: number | null;
  forecast: number; days_left: number; per_day_needed: number;
};

export type OpenOrderLine = { product_id: number; name: string; price: number; quantity: string; note?: string };
/** Cafés: a table's running order or a takeaway token, billed at the end. */
export type OpenOrder = {
  id: number; kind: 'table' | 'takeaway'; table: string | null; token: number; customer: string | null; phone: string | null; status: string;
  lines: OpenOrderLine[]; items: number; total: number; minutes: number; since: string | null;
};

export type Report = {
  from: string; to: string;
  kpi: { net_sales: number; bills: number; average_bill: number; items_sold: number; taxable: number; tax: number; discount: number; round_off: number;
    gross_profit: number | null; cancelled_bills: number; cancelled_value: number };
  daily: { date: string; label: string; total: number; bills: number }[];
  hourly: { total: number; bills: number }[];
  payments: { method: string; label?: string; amount: number; count?: number }[];
  items: { name: string; category: string; qty: number; revenue: number; bills: number }[];
  categories: { category: string; qty: number; revenue: number; items: number }[];
  goal?: SalesGoal;
};

export type Customer = { phone: string; name: string; bills: number; spent: number; last_at: string | null };
export type ClientRow = { id: number; name: string; contact: string | null; phone: string | null; email: string | null; gstin: string | null; services: number; due: number };

export type Renewal = {
  id: number; type: string; type_label: string; name: string; provider: string | null;
  client: { id: number; name: string; phone: string | null; email: string | null } | null;
  due: string; days: number; state: 'expired' | 'soon' | 'upcoming'; cycle: string; amount: number; invoiced: boolean; last_reminded_at: string | null;
};

export type ClientDetail = Omit<ClientRow, 'services' | 'due'> & { state_code: string | null; address: string | null; notes: string | null; services: Renewal[];
  documents: { id: number; kind: string; number: string; status: string; date: string | null; due_date: string | null; total: number; due: number; link: string | null }[] };

export type OnlineOrderRow = {
  id: number; number: string; status: string; status_label: string; payment_status: string | null; payment_method: string | null;
  customer: string | null; phone: string | null; total: number; item_count: number; placed_at: string | null; invoice: string | null;
};
export type OnlineOrderDetail = OnlineOrderRow & {
  email: string | null; address: string | null; city: string | null; postcode: string | null; notes: string | null;
  subtotal: number; discount: number; shipping: number; tax: number; carrier: string | null; tracking_number: string | null; next: string[];
  sale_id: number | null; can_bill: boolean;
  items: { id: number; name: string; options: string | null; sku: string | null; quantity: string; price: number; total: number; linked: boolean }[];
};

export type PriceIdea = {
  id: number; product: { id: number; name: string; image: string | null }; kind: 'lower' | 'raise'; my_price: number; suggested: number; text: string;
  sellers: number; lowest: number | null; at: string | null; competitors: { store: string; price: number; in_stock: boolean }[];
};

export type StaffRole = { id: number; name: string; slug: string; ready_made: boolean; people: number; permissions: string[]; assignable: boolean };
export type Staff = {
  id: number; name: string; email: string; phone: string | null; active: boolean; is_owner: boolean;
  role: { id: number; name: string } | null; branch_ids: number[]; last_seen: string | null;
};
export type Team = {
  staff: Staff[]; roles: StaffRole[]; can: { key: string; label: string }[]; owner_only: string;
  branches: { id: number; name: string }[]; limit: number | null; used: number;
};

export type DueCustomer = {
  phone: string; name: string | null; owed: number; bills: number; oldest_due: string | null; overdue: boolean; days_overdue: number; reminded_at: string | null;
  sales: { id: number; invoice_no: string; date: string; total: number; paid: number; balance: number; due_date: string | null }[];
};
export type DuesSummary = { owed: number; customers: number; overdue: number; overdue_customers: number };

export type ReminderKind = 'own' | 'follow_up' | 'gst' | 'plan' | 'dues';
export type ReminderItem = {
  key: string; kind: ReminderKind; title: string; note: string | null; date: string; amount: number | null;
  state: 'overdue' | 'today' | 'soon' | 'later'; days: number; id: number | null; link: string | null; repeat: string | null; notice: number;
};
export type OwnReminder = {
  id: number; title: string; note: string | null; amount: number | null; due_on: string; repeat: string; notify_days_before: number; done: boolean;
  document: { id: number; number: string } | null;
};
export type ReminderSettings = { pay_later: boolean; credit_days: number; whatsapp_dues: boolean; remind_every: number; gst: string; email: boolean };

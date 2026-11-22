import type { CustomerType, DiscountRule, Language, OrderItem, Product } from '../types.ts';
import { getStrictText } from '../i18n.ts';

export interface CartCalculationInput {
  items: Array<{ productId: string; quantity: number }>;
  customerType: CustomerType;
  language?: Language;
  now?: Date;
}

export interface CartCalculationResult {
  items: OrderItem[];
  subtotalRwf: number;
  totalDiscountRwf: number;
  totalAmountRwf: number;
  totalPackages: number;
}

export function calculateOrderPricing(
  input: CartCalculationInput,
  products: Product[],
  rules: DiscountRule[]
): CartCalculationResult {
  const now = input.now ?? new Date();
  const lang = input.language ?? 'en';
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Compute raw subtotal before discounts to evaluate minimum order amount rules
  let rawSubtotal = 0;
  let totalPackages = 0;
  const validRequests: Array<{ product: Product; quantity: number }> = [];

  for (const item of input.items) {
    const product = productMap.get(item.productId);
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (!product || qty <= 0) continue;
    rawSubtotal += product.retailPriceRwf * qty;
    totalPackages += qty;
    validRequests.push({ product, quantity: qty });
  }

  const activeRules = rules.filter((rule) => {
    if (!rule.active) return false;
    if (rule.startDate) {
      const start = new Date(rule.startDate);
      if (!Number.isNaN(start.getTime()) && now < start) return false;
    }
    if (rule.endDate) {
      const end = new Date(rule.endDate);
      if (!Number.isNaN(end.getTime()) && now > end) return false;
    }
    if (rule.minOrderAmountRwf > 0 && rawSubtotal < rule.minOrderAmountRwf) {
      return false;
    }
    if (rule.customerType !== 'all' && rule.customerType !== input.customerType) {
      return false;
    }
    return true;
  });

  const computedItems: OrderItem[] = [];
  let subtotalRwf = 0;
  let totalDiscountRwf = 0;
  let totalAmountRwf = 0;

  for (const { product, quantity } of validRequests) {
    // Match rules applicable to this specific product/category and quantity
    const matchingRules = activeRules.filter((rule) => {
      if (rule.productId && rule.productId !== product.id) return false;
      if (rule.categoryId && rule.categoryId !== product.categoryId) return false;
      if (quantity < rule.minQuantity) return false;
      if (rule.maxQuantity !== null && quantity > rule.maxQuantity) return false;
      return true;
    });

    // Pick highest discount percent (tie-break by priority)
    matchingRules.sort((a, b) => {
      if (b.discountPercent !== a.discountPercent) {
        return b.discountPercent - a.discountPercent;
      }
      return b.priority - a.priority;
    });

    const bestRule = matchingRules[0] ?? null;
    const baseUnitPrice = product.retailPriceRwf;

    // Also compare against explicit wholesale price if customer is wholesale/distributor/pharmacy and qty >= 5
    let discountPercent = bestRule ? bestRule.discountPercent : 0;
    let appliedRuleName = bestRule ? getStrictText(bestRule.name, lang, true) : null;

    if (
      (input.customerType === 'wholesale' ||
        input.customerType === 'distributor' ||
        input.customerType === 'pharmacy') &&
      product.wholesalePriceRwf !== null &&
      product.wholesalePriceRwf < baseUnitPrice &&
      quantity >= 5
    ) {
      const wholesaleEquivalentPct = Math.round(
        ((baseUnitPrice - product.wholesalePriceRwf) / baseUnitPrice) * 100
      );
      if (wholesaleEquivalentPct > discountPercent) {
        discountPercent = wholesaleEquivalentPct;
        appliedRuleName =
          lang === 'rw'
            ? 'Igiciro cy’ubucuruzi bunini'
            : lang === 'fr'
              ? 'Tarif Grossiste'
              : 'Wholesale Catalog Rate';
      }
    }

    const lineOriginal = baseUnitPrice * quantity;
    const discountAmountRwf = Math.round((lineOriginal * discountPercent) / 100);
    const lineTotalRwf = lineOriginal - discountAmountRwf;
    const finalUnitPriceRwf = Math.round(lineTotalRwf / quantity);

    subtotalRwf += lineOriginal;
    totalDiscountRwf += discountAmountRwf;
    totalAmountRwf += lineTotalRwf;

    computedItems.push({
      productId: product.id,
      productName: getStrictText(product.name, lang, true),
      sku: product.sku,
      quantity,
      unitPriceRwf: baseUnitPrice,
      discountPercent,
      discountAmountRwf,
      finalUnitPriceRwf,
      lineTotalRwf,
      appliedRuleName,
    });
  }

  return {
    items: computedItems,
    subtotalRwf,
    totalDiscountRwf,
    totalAmountRwf,
    totalPackages,
  };
}

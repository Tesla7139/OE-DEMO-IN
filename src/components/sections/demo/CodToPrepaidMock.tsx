"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Banknote,
  Check,
  ChevronDown,
  CircleCheck,
  Loader2,
  Lock,
  Smartphone,
  Tag,
  TriangleAlert,
} from "lucide-react";
import type { DemoProduct, DemoStore } from "@/lib/site";
import { dedupeExactTitle, readableBrand } from "@/lib/utils";
import {
  DEFAULT_ADDR,
  DEFAULT_COUNTRY,
  DEFAULT_COURIER,
  DEFAULT_EMAIL,
  DEFAULT_PHONE,
  DEFAULT_UPI,
} from "@/lib/demo-customer";
import { DemoImg } from "./DemoImg";
import { OrderDetails } from "./OrderDetails";

/**
 * COD → Prepaid: the order-status page offers a cash-on-delivery shopper an extra
 * discount to pay up front. Modelled on the live app, where the prepaid nudge sits
 * above the order and the order itself stays unpaid until they take it.
 *
 * India-specific by nature — COD is the dominant payment method here and the single
 * biggest driver of RTO, so converting it pre-dispatch is the whole point.
 */

/**
 * Unlike the other mocks this one keeps paise. The prepaid discount lands on
 * fractions (₹1,424.05 → ₹1,352.85, saving ₹71.20) and rounding it away would make
 * the "you save" line not reconcile with the totals.
 */
const money = (n: number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

/** Whole rupees — offer prices are round, so paise would just be noise. */
const money0 = (n: number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

const round2 = (n: number) => Math.round(n * 100) / 100;

const PREPAID_OFF = 0.05; // extra discount for switching off COD
const CODE_OFF = 0.05; // the SAVE5 code already applied at checkout
const CODE_NAME = "SAVE5";
const OFFER_SECONDS = 50 * 60 + 39; // the remaining slice of the prepaid window
const PROCESSING_MS = 1500; // how long the "processing payment" box holds
const ADDING_MS = 900; // how long the "adding to your order" box holds
const CONFIRMATION = "JDTNH5Z6N"; // same order as the editing window, so they agree

/** "50 mins and 39 secs" */
function humanize(total: number) {
  const m = Math.floor(Math.max(0, total) / 60);
  const s = Math.max(0, total) % 60;
  return `${m} mins and ${String(s).padStart(2, "0")} secs`;
}

function Row({
  label,
  value,
  sub,
  strong,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <div>
        <div className={strong ? "text-[15px] font-bold text-neutral-900" : "text-[13.5px] text-neutral-600"}>
          {label}
        </div>
        {sub && <div className="mt-0.5 text-[12px] text-neutral-400">{sub}</div>}
      </div>
      <div className={strong ? "text-[15px] font-bold text-neutral-900" : "text-[13.5px] text-neutral-700"}>
        {value}
      </div>
    </div>
  );
}

/**
 * Centred dialog. Portaled to body (like DemoMock's toast) so it lands above the
 * guided-tour scrim and stays in view — anchoring it inside the window would centre
 * it against the tall scrolling content instead of the viewport.
 */
function Modal({ children }: { children: React.ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[600] flex items-center justify-center bg-neutral-900/40 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm rounded-2xl border border-border bg-white p-6 text-center shadow-[0_24px_60px_-16px_rgba(15,15,25,0.45)]"
      >
        {children}
      </motion.div>
    </motion.div>,
    document.body
  );
}

/** The loading box shown while an add or a payment goes through. */
function BusyBox({ brand, title }: { brand: string; title: string }) {
  return (
    <Modal>
      <Loader2 className="mx-auto size-8 animate-spin" style={{ color: brand }} />
      <div className="mt-3.5 text-[15px] font-bold text-neutral-900">{title}</div>
      <div className="mt-1 text-[12.5px] text-neutral-500">Please don&apos;t close this window</div>
    </Modal>
  );
}

/** Read-only variant picker — the live page shows a select even with one option. */
function VariantSelect({ label }: { label: string }) {
  return (
    <div className="relative">
      <div className="rounded-lg border border-border px-3 py-2 pr-8">
        <div className="text-[10.5px] leading-none text-neutral-400">Variant</div>
        <div className="mt-1 truncate text-[12.5px] font-medium text-neutral-800">{label}</div>
      </div>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
    </div>
  );
}

/**
 * An offer card. `layout="tile"` is the horizontal "Too good to miss !" scroller;
 * `layout="wide"` is the single "You may also like this product" block.
 *
 * "Add · ₹x" puts it on the order, then that slot becomes a −qty+ stepper, the same
 * two-stage control the order-status upsell uses.
 */
function OfferCard({
  product,
  brand,
  currency,
  layout,
  qty,
  disabled,
  onAdd,
  onQty,
}: {
  product: DemoProduct;
  brand: string;
  currency: string;
  layout: "tile" | "wide";
  /** Quantity on the order (0 = not added). Reflects the order, not the click. */
  qty: number;
  disabled?: boolean;
  onAdd: (p: DemoProduct, deal: number) => void;
  onQty: (id: string, next: number) => void;
}) {
  const variantLabel = product.variants?.[0]?.title || product.variant || product.title;
  // post-purchase offers run at half price, same convention as ThankYouProducts
  const deal = Math.max(1, Math.round(product.price * 0.5));
  const fmt = (n: number) => money0(n, currency);
  const add = () => {
    if (qty > 0 || disabled) return;
    onAdd(product, deal);
  };

  // nowrap so a long price breaks between the two amounts, never mid-number
  const priceRow = (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className="whitespace-nowrap text-[13px] text-neutral-400 line-through">{fmt(product.price)}</span>
      <span className="whitespace-nowrap text-[14px] font-bold text-emerald-700">{fmt(deal)}</span>
    </div>
  );

  // Add first, then the same slot becomes a −qty+ stepper (as in ThankYouUpsell).
  const addBtn =
    qty === 0 ? (
      <button
        onClick={add}
        disabled={disabled}
        className="w-full rounded-lg py-2.5 text-[13px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
        style={{ background: brand }}
      >
        {`Add · ${fmt(deal)}`}
      </button>
    ) : (
      <div
        className="flex items-center justify-between rounded-lg"
        style={{ border: `1.5px solid ${brand}` }}
      >
        <button
          onClick={() => onQty(product.id, qty - 1)}
          aria-label={`Decrease ${product.title}`}
          className="flex size-9 items-center justify-center text-[18px] font-bold leading-none"
          style={{ color: brand }}
        >
          −
        </button>
        <span className="text-[13px] font-bold text-neutral-900">{qty}</span>
        <button
          onClick={() => onQty(product.id, qty + 1)}
          aria-label={`Increase ${product.title}`}
          className="flex size-9 items-center justify-center text-[18px] font-bold leading-none"
          style={{ color: brand }}
        >
          +
        </button>
      </div>
    );

  if (layout === "wide") {
    return (
      <div className="rounded-xl border border-border p-4">
        <div className="flex gap-4">
          <div className="size-[104px] shrink-0 overflow-hidden rounded-lg border border-border">
            <DemoImg src={product.image} alt={product.title} className="size-full object-cover" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="text-[14px] font-bold leading-snug text-neutral-900">{product.title}</div>
            {priceRow}
            <VariantSelect label={variantLabel} />
            {addBtn}
          </div>
        </div>
      </div>
    );
  }

  return (
    // Cards stretch to the tallest in the row, so the title gets an exact two-line
    // box (2 × leading-snug) and the variant + action are pinned to the bottom.
    // Otherwise a one-line title lifts the price and button out of line with the
    // cards beside it.
    <div className="flex w-[190px] shrink-0 flex-col gap-2.5 rounded-xl border border-border p-3">
      <div className="aspect-square w-full overflow-hidden rounded-lg border border-border">
        <DemoImg src={product.image} alt={product.title} className="size-full object-cover" />
      </div>
      <div className="line-clamp-2 h-[2.75em] text-[13px] font-semibold leading-snug text-neutral-900">
        {product.title}
      </div>
      {priceRow}
      <div className="mt-auto flex flex-col gap-2.5">
        <VariantSelect label={variantLabel} />
        {addBtn}
      </div>
    </div>
  );
}

export function CodToPrepaidMock({
  store,
  tourRefs,
  onPaid,
  maxHeight,
  onPhone = false,
}: {
  store: DemoStore;
  tourRefs?: {
    offerCard?: React.RefObject<HTMLDivElement | null>;
    payBtn?: React.RefObject<HTMLButtonElement | null>;
  };
  onPaid?: () => void;
  /** Caps the window and scrolls inside it, matching the order-editing window. */
  maxHeight?: number;
  /** Phone-sized storefront: one column, scrolled by the phone screen around it. */
  onPhone?: boolean;
}) {
  const brand = readableBrand(store.brandColor);
  const currency = store.currency || "INR";
  const fmt = (n: number) => money(n, currency);

  const priced = store.products.filter((p) => (p.price ?? 0) > 0);
  const product = priced[0] ?? store.products[0];
  const subtotal = product?.price ?? 1499;

  // Offers exclude whatever is already in the order; colour/size variants are kept
  // so the scroller has enough cards, exactly like the live page.
  const offers = dedupeExactTitle(priced.length ? priced : store.products).filter(
    (p) => p.id !== product?.id
  );
  const tiles = offers.slice(0, 4);
  const alsoLike = offers[0];
  const codeDiscount = round2(subtotal * CODE_OFF);
  const codTotal = round2(subtotal - codeDiscount);
  const prepaidTotal = round2(codTotal * (1 - PREPAID_OFF));
  const prepaidSaving = round2(codTotal - prepaidTotal);

  const [paid, setPaid] = useState(false);
  const [balancePaid, setBalancePaid] = useState(false);
  const [extras, setExtras] = useState<{ id: string; title: string; deal: number; qty: number }[]>([]);
  // what is in flight: an add, or one of the two payments
  const [busy, setBusy] = useState<null | { kind: "adding"; product: DemoProduct; deal: number } | { kind: "prepaid" } | { kind: "balance" }>(null);
  // after an add settles, prompt to settle the balance
  const [prompt, setPrompt] = useState(false);
  const [left, setLeft] = useState(OFFER_SECONDS);

  // Counts down from mount, so SSR and first client render agree (no Date.now).
  useEffect(() => {
    if (paid) return;
    const id = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [paid]);

  // Hold the loading box, then apply whatever it was doing.
  useEffect(() => {
    if (!busy) return;
    const job = busy;
    const t = setTimeout(() => {
      setBusy(null);
      if (job.kind === "adding") {
        setBalancePaid(false);
        setExtras((xs) =>
          xs.some((x) => x.id === job.product.id)
            ? xs
            : [...xs, { id: job.product.id, title: job.product.title, deal: job.deal, qty: 1 }]
        );
        setPrompt(true); // now ask them to settle it
      } else if (job.kind === "prepaid") {
        setPaid(true);
        onPaid?.();
      } else {
        setBalancePaid(true);
      }
    }, job.kind === "adding" ? ADDING_MS : PROCESSING_MS);
    return () => clearTimeout(t);
    // onPaid identity must not restart the timer mid-flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  const pay = () => {
    if (paid || busy) return;
    setBusy({ kind: "prepaid" });
  };

  // Adding an offer after checkout charges the difference, so it lands as a balance
  // rather than silently changing the total.
  const addExtra = (p: DemoProduct, deal: number) => {
    if (busy) return;
    setBusy({ kind: "adding", product: p, deal });
  };
  // Quantity changes after the first add are instant — no loading box, no popup.
  // Dropping to zero removes the line; either way the balance reopens.
  const setExtraQty = (id: string, next: number) => {
    setBalancePaid(false);
    setExtras((xs) =>
      next <= 0 ? xs.filter((x) => x.id !== id) : xs.map((x) => (x.id === id ? { ...x, qty: next } : x))
    );
  };

  const payBalance = () => {
    if (busy) return;
    setPrompt(false);
    setBusy({ kind: "balance" });
  };

  const extrasTotal = extras.reduce((s, x) => s + x.deal * x.qty, 0);
  const balanceDue = balancePaid ? 0 : extrasTotal;
  const orderTotal = round2((paid ? prepaidTotal : codTotal) + extrasTotal);

  return (
    <div className="relative w-full text-left">
      {/* @container: in a wide demo window (rail collapsed) the page lays out like Shopify's
          checkout — columns meet at the middle, content keeps a readable width, and the
          grey summary panel fills the right half — instead of stretching edge to edge */}
      <div className="@container bg-white">
        {/* Same two-column shell as the order-editing window: actions on the left,
            order summary in a right-hand aside. */}
        <div
          className={onPhone ? "grid grid-cols-1" : `grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] @5xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] ${maxHeight ? "lg:no-scrollbar lg:h-[var(--demo-h)] lg:overflow-y-auto" : ""}`}
          style={maxHeight ? ({ "--demo-h": `${maxHeight}px` } as CSSProperties) : undefined}
        >
          {/* ================= LEFT: confirmation, prepaid nudge, offers ================= */}
          <div className={onPhone ? "p-4" : "border-border p-4 lg:border-r @5xl:px-10 @5xl:py-7 @5xl:[&>*]:ml-auto @5xl:[&>*]:max-w-[600px]"}>
            {/* confirmation header — pinned at the very top, as in the editing window */}
            <div className="mb-3 flex items-center gap-3">
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-full border-2"
                style={{ borderColor: brand, color: brand }}
              >
                <Check className="size-4" strokeWidth={3} />
              </span>
              <div className="min-w-0">
                <div className="text-xs text-neutral-500">Confirmation #{CONFIRMATION}</div>
                <div className="text-lg font-bold text-neutral-900">
                  Thank you, {DEFAULT_ADDR.first}!
                </div>
              </div>
            </div>

            {/* ---------- the prepaid nudge (or its paid confirmation) ---------- */}
            <div
              ref={tourRefs?.offerCard}
              className="relative overflow-hidden rounded-xl border border-border bg-white p-4"
            >
        <AnimatePresence mode="wait" initial={false}>
          {!paid ? (
            <motion.div
              key="offer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {/* expiry strip */}
              <div className="flex items-center gap-2.5 rounded-xl bg-[#fdf6ec] px-3.5 py-3">
                <TriangleAlert className="size-4 shrink-0 text-neutral-500" />
                <span className="text-[13.5px] text-neutral-700">
                  Offer expires in{" "}
                  <span className="font-bold text-[#c2410c]">{humanize(left)}</span>
                </span>
              </div>

              <h3 className="mt-4 text-[16px] font-bold text-neutral-900">Pay now &amp; save extra!</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
                Switch to prepaid and enjoy an exclusive discount on your order.
              </p>

              {/* the incentive */}
              <div className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3">
                <CircleCheck className="size-4 shrink-0 text-emerald-600" />
                <span className="text-[13.5px] font-semibold text-emerald-900">
                  EXTRA {Math.round(PREPAID_OFF * 100)}% OFF on prepaid
                </span>
              </div>

              {/* old vs new total */}
              <div className="mt-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[14px] text-neutral-400 line-through">{fmt(codTotal)}</span>
                  <span className="text-[16px] font-bold text-neutral-900">{fmt(prepaidTotal)}</span>
                </div>
                <span className="text-[14px] font-bold text-emerald-700">
                  You save {fmt(prepaidSaving)}
                </span>
              </div>

              <button
                ref={tourRefs?.payBtn}
                onClick={pay}
                disabled={!!busy}
                className="mt-4 w-full rounded-xl py-3.5 text-[14px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
                style={{ background: brand }}
              >
                Pay Now &amp; Get {Math.round(PREPAID_OFF * 100)}% Off
              </button>

              <div className="mt-3 flex items-center justify-center gap-2 text-[12.5px] text-neutral-500">
                <Lock className="size-3.5" />
                Secure payment via Shopify Checkout
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="paid"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="text-center"
            >
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-emerald-100">
                <Check className="size-6 text-emerald-700" strokeWidth={3} />
              </div>
              <h3 className="mt-3 text-[16px] font-bold text-neutral-900">Payment successful</h3>
              <p className="mt-1.5 text-[13.5px] text-neutral-500">
                {fmt(prepaidTotal)} paid. Now prepaid.
              </p>
              <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[13px] font-bold text-emerald-800">
                <CircleCheck className="size-3.5" />
                You saved {fmt(prepaidSaving)}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

            {/* ---------- "Too good to miss !" offer scroller ---------- */}
            {tiles.length > 0 && (
              <div className="mt-4 rounded-xl border border-border bg-white p-4">
                <h3 className="text-[15px] font-bold text-neutral-900">Too good to miss !</h3>
                <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                  {tiles.map((p) => (
                    <OfferCard
                      key={p.id}
                      product={p}
                      brand={brand}
                      currency={currency}
                      layout="tile"
                      qty={extras.find((x) => x.id === p.id)?.qty ?? 0}
                      disabled={!!busy}
                      onAdd={addExtra}
                      onQty={setExtraQty}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ---------- "You may also like this product" ---------- */}
            {alsoLike && (
              <div className="mt-4 rounded-xl border border-border bg-white p-4">
                <h3 className="text-[15px] font-bold text-neutral-900">You may also like this product</h3>
                <div className="mt-3">
                  <OfferCard
                    product={alsoLike}
                    brand={brand}
                    currency={currency}
                    layout="wide"
                    qty={extras.find((x) => x.id === alsoLike.id)?.qty ?? 0}
                    disabled={!!busy}
                    onAdd={addExtra}
                    onQty={setExtraQty}
                  />
                </div>
              </div>
            )}

            {/* ---------- contact / addresses / payment method ---------- */}
            <div className="mt-4">
              <OrderDetails
                addr={DEFAULT_ADDR}
                email={DEFAULT_EMAIL}
                phone={DEFAULT_PHONE}
                country={DEFAULT_COUNTRY}
                amount={`${fmt(orderTotal)} ${currency}`}
                paymentIcon={paid ? Smartphone : Banknote}
                paymentLabel={
                  paid
                    ? `UPI · ${DEFAULT_UPI} · ${fmt(prepaidTotal)} ${currency}`
                    : `Cash on Delivery (COD) · ${fmt(codTotal)} ${currency}`
                }
                shippingMethod={`${DEFAULT_COURIER} (${paid ? "Prepaid" : "COD"})`}
              />
            </div>
          </div>

          {/* ================= RIGHT: order summary ================= */}
          <aside className="bg-neutral-50 p-4 @5xl:px-10 @5xl:py-7 @5xl:[&>*]:max-w-[420px]">
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-neutral-900">Order 57600</div>
                <div className="mt-0.5 text-[12px] text-neutral-500">Confirmed today</div>
              </div>
              <button className="shrink-0 rounded-lg border border-border bg-white px-3 py-1.5 text-[12px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50">
                Buy again
              </button>
            </div>

            {/* line items: the original order, then anything added after checkout */}
            <div className="mt-4 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <DemoImg
                    src={product?.image}
                    alt={product?.title ?? "Item"}
                    className="size-12 rounded-lg border border-border object-cover"
                  />
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-neutral-900 text-[10px] font-bold text-white">
                    1
                  </span>
                </div>
                <div className="min-w-0 flex-1 truncate text-xs font-medium text-neutral-800">
                  {product?.title ?? "Item"}
                </div>
                <div className="shrink-0 text-xs font-semibold text-neutral-900">{fmt(subtotal)}</div>
              </div>

              {extras.map((x) => (
                <div key={x.id} className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-[10px] font-bold text-white">
                    {x.qty}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-neutral-800">{x.title}</div>
                    <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                      <Tag className="size-2.5" />
                      ADDED AFTER CHECKOUT
                    </div>
                  </div>
                  <div className="shrink-0 text-xs font-semibold text-neutral-900">
                    {fmt(x.deal * x.qty)}
                  </div>
                </div>
              ))}
            </div>

            {/* totals */}
            <div className="mt-5 space-y-1 border-t border-border pt-4 text-[12.5px]">
              <Row
                label={`Subtotal · ${1 + extras.reduce((n, x) => n + x.qty, 0)} items`}
                value={fmt(subtotal + extrasTotal)}
              />
              <Row label="Order discount" sub={CODE_NAME} value={`-${fmt(codeDiscount)}`} />
              <Row label="Shipping" value="Free" />
              {paid && (
                <Row
                  label={`Prepaid discount (${Math.round(PREPAID_OFF * 100)}%)`}
                  value={`-${fmt(prepaidSaving)}`}
                />
              )}
            </div>
            <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3">
              <span className="font-bold text-neutral-900">Total</span>
              <span className="text-lg font-bold text-neutral-900">{fmt(orderTotal)}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-neutral-400">Including {fmt(0)} GST</div>
            <div className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-emerald-600">
              <Tag className="size-3" />
              Total savings {fmt(paid ? codeDiscount + prepaidSaving : codeDiscount)}
            </div>

            {/* how the order stands right now */}
            <div className="mt-4 rounded-xl border border-border bg-white p-3">
              <div className="text-[13px] font-bold text-neutral-900">
                {fmt(orderTotal)} {currency}
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-neutral-500">
                {balanceDue > 0
                  ? `${fmt(balanceDue)} is outstanding for the items you just added.`
                  : paid
                    ? "Payment received. This order is fully paid."
                    : "This order has a pending payment, collected on delivery."}
              </p>
            </div>

            {/* ---------- balance to settle for the items just added ---------- */}
            {balanceDue > 0 && (
              <div className="mt-3 rounded-xl bg-amber-50 p-3">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium text-neutral-700">Balance due</span>
                  <span className="font-bold text-neutral-900">{fmt(balanceDue)}</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-neutral-500">
                  You added to your order. Pay the difference to confirm the changes.
                </p>
                <button
                  onClick={payBalance}
                  disabled={!!busy}
                  className="mt-2.5 w-full rounded-md py-2.5 text-[13px] font-semibold text-white transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-70"
                  style={{ background: brand }}
                >
                  Pay {fmt(balanceDue)}
                </button>
              </div>
            )}

            {balancePaid && extras.length > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[12px] font-bold text-emerald-800">
                <CircleCheck className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Balance paid. {fmt(extrasTotal)} charged for the added{" "}
                  {extras.length === 1 ? "item" : "items"}.
                </span>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* ---------- loading box, then the prompt to settle the balance ---------- */}
      <AnimatePresence>
        {busy?.kind === "adding" && <BusyBox key="adding" brand={brand} title="Adding to your order…" />}
        {(busy?.kind === "prepaid" || busy?.kind === "balance") && (
          <BusyBox key="paying" brand={brand} title="Processing payment…" />
        )}

        {prompt && balanceDue > 0 && !busy && (
          <Modal key="prompt">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-emerald-100">
              <Check className="size-6 text-emerald-700" strokeWidth={3} />
            </div>
            <h3 className="mt-3 text-[16px] font-bold text-neutral-900">Added to your order</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
              Pay the remaining balance to confirm your order.
            </p>
            <div className="mt-4 flex items-baseline justify-between rounded-xl bg-neutral-50 px-4 py-3">
              <span className="text-[13px] font-semibold text-neutral-600">Balance due</span>
              <span className="text-[16px] font-bold text-neutral-900">{fmt(balanceDue)}</span>
            </div>
            <button
              onClick={payBalance}
              className="mt-4 w-full rounded-xl py-3 text-[14px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.99]"
              style={{ background: brand }}
            >
              {`Pay ${fmt(balanceDue)} & confirm`}
            </button>
            <button
              onClick={() => setPrompt(false)}
              className="mt-2 w-full rounded-xl py-2.5 text-[13px] font-semibold text-neutral-500 transition-colors hover:bg-neutral-100"
            >
              Pay later
            </button>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

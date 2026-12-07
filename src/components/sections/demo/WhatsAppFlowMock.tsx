"use client";

import { BadgeCheck, ExternalLink, Mic, MoreVertical, Paperclip, Search, Smile } from "lucide-react";
import type { DemoStore } from "@/lib/site";
import { readableBrand } from "@/lib/utils";

// The order-confirmation message a shopper gets on WhatsApp, in a WhatsApp Web
// chat with the store's verified business account. Its button opens the
// order-editing page, which is where the shopper edits the order.

/** WhatsApp Web's light-theme colours. */
const WA = {
  header: "#f0f2f5",
  wallpaper: "#efeae2",
  bubble: "#ffffff",
  text: "#111b21",
  muted: "#667781",
  link: "#027eb5",
  notice: "#ffeecd",
};

export function WhatsAppFlowMock({ store, maxHeight = 560, onEditOrder }: { store: DemoStore; maxHeight?: number; onEditOrder?: () => void }) {
  const name = store.brandName || "Your store";
  const brand = readableBrand(store.brandColor);

  return (
    <div className="flex flex-col" style={{ height: maxHeight, color: WA.text }}>
      {/* chat header: the store as a verified business account */}
      <header className="flex shrink-0 items-center gap-3 border-b border-black/[0.06] px-4 py-2.5" style={{ background: WA.header }}>
        <Avatar store={store} brand={brand} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className="truncate text-[16px] font-medium">{name}</span>
            <BadgeCheck aria-label="Verified business" className="size-[18px] shrink-0 fill-[#1d9bf0] text-white" />
          </div>
          <div className="text-[13px]" style={{ color: WA.muted }}>Business Account</div>
        </div>
        <div className="flex items-center gap-5" style={{ color: WA.muted }}>
          <Search className="size-5" />
          <MoreVertical className="size-5" />
        </div>
      </header>

      {/* conversation */}
      <div className="no-scrollbar relative flex-1 overflow-y-auto px-4 py-4 sm:px-[6%]" style={{ background: WA.wallpaper }}>
        <Wallpaper />
        <div className="relative flex flex-col items-center gap-3">
          <span className="rounded-lg bg-white px-3 py-1 text-[12.5px] uppercase shadow-sm" style={{ color: WA.muted }}>Today</span>
          <span className="max-w-md rounded-lg px-3 py-1.5 text-center text-[12.5px] leading-snug shadow-sm" style={{ background: WA.notice, color: "#54656f" }}>
            This business uses a secure service from Meta to manage this chat.
          </span>

          {/* the order-confirmation template, received */}
          <div className="relative w-full max-w-[420px] self-start rounded-lg rounded-tl-none p-1 shadow-sm" style={{ background: WA.bubble }}>
            {/* bubble tail */}
            <svg aria-hidden viewBox="0 0 8 13" className="absolute -left-2 top-0 h-[13px] w-2" style={{ color: WA.bubble }}>
              <path fill="currentColor" d="M8 0H0l8 13z" />
            </svg>

            {/* the template's image header, taken from the live message */}
            {/* eslint-disable-next-line @next/next/no-img-element -- local template image */}
            <img src="/whatsapp/order-confirmed.png" alt="Your order is confirmed. Good job" className="block aspect-[583/304] w-full rounded-md object-cover" />

            {/* the template's text, word for word */}
            <div className="px-2 pb-1 pt-2 text-[14.2px] leading-[1.45]">
              <p>Hello Smit 👋 Thank you for shopping with Recode Studios Limited.</p>
              <p className="mt-3">Here’s your order summary:</p>
              <p className="mt-3">Order Id: 957700</p>
              <p className="mt-3">Order Total: 1273.00</p>
              <p className="mt-3">Payment Method: manual</p>
              <p className="mt-3">You can edit your order within the next 2 hours.</p>
              <p className="mt-3 font-bold">
                Please be careful of fraudulent calls , SMS and What’s App ! Recode will never call you with offers pertaining to free gifts or prizes or ask for payments through links.
              </p>
              <div className="mt-2 flex items-end justify-between gap-3">
                <span className="text-[13px]" style={{ color: WA.muted }}>• Love Recode</span>
                <span className="shrink-0 text-[11px]" style={{ color: WA.muted }}>4:04 PM</span>
              </div>
            </div>

            {/* call-to-action button: opens the order-editing page */}
            <button
              type="button"
              onClick={onEditOrder}
              className="mt-1 flex w-full items-center justify-center gap-2 border-t border-black/[0.08] py-2.5 text-[14px] font-medium transition-colors hover:bg-black/[0.03]"
              style={{ color: WA.link }}
            >
              <ExternalLink className="size-4" />
              View/Edit your order
            </button>
          </div>
        </div>
      </div>

      {/* compose bar (display only) */}
      <footer className="flex shrink-0 items-center gap-3 px-4 py-2.5" style={{ background: WA.header, color: WA.muted }}>
        <Smile className="size-6 shrink-0" />
        <Paperclip className="size-5 shrink-0" />
        <div className="flex-1 rounded-lg bg-white px-3 py-2 text-[14.5px]" style={{ color: WA.muted }}>Type a message</div>
        <Mic className="size-6 shrink-0" />
      </footer>
    </div>
  );
}

/** The store's logo in a round avatar, or its initial on the brand colour. */
function Avatar({ store, brand }: { store: DemoStore; brand: string }) {
  return (
    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-black/5">
      {store.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- store logo from its own site
        <img src={store.logo} alt="" className="size-[80%] object-contain" referrerPolicy="no-referrer" />
      ) : (
        <span className="flex size-full items-center justify-center text-[16px] font-bold text-white" style={{ background: brand }}>
          {(store.brandName || "S").charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
}

/** WhatsApp's faint doodle wallpaper, suggested with a sparse dot pattern. */
function Wallpaper() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-[0.35]"
      style={{
        backgroundImage: "radial-gradient(#d6cfc4 1.2px, transparent 1.2px), radial-gradient(#d6cfc4 1.2px, transparent 1.2px)",
        backgroundSize: "28px 28px",
        backgroundPosition: "0 0, 14px 14px",
      }}
    />
  );
}

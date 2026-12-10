"use client";

import type { ReactNode } from "react";
import { Lock } from "lucide-react";

/** An iPhone 15 at its real size in CSS px — screen 393 × 852. */
const SCREEN_W = 393;
const SCREEN_H = 852;
/** Black border between the screen and the frame's metal edge. */
const BEZEL = 5;
const PHONE_W = SCREEN_W + BEZEL * 2;
const PHONE_H = SCREEN_H + BEZEL * 2;
/** Safari address bar at the top of the screen (no status bar or notch). */
const ADDRESS_H = 62;
/** Height of the page under the address bar. */
export const PHONE_PAGE_H = SCREEN_H - ADDRESS_H;

/** Vertical room the phone leaves on the stage above and below it. */
const STAGE_PAD = 20;

/**
 * A phone, centred on the demo stage, showing a page in mobile Safari: the store's
 * address, then the page, which scrolls inside the screen.
 */
export function PhoneFrame({ height, domain, children }: { height: number; domain: string; children: ReactNode }) {
  // always life-size: on a short screen the stage grows past the window and the page scrolls
  return (
    <div className="flex items-center justify-center bg-[#eef1f7]" style={{ height: Math.max(height, PHONE_H + STAGE_PAD * 2) }}>
      <div>
        <div className="relative" style={{ width: PHONE_W, height: PHONE_H }}>
          {/* side buttons: action + volume on the left, power on the right */}
          <span aria-hidden className="absolute -left-[3px] top-[118px] h-[32px] w-[4px] rounded-l-sm bg-[#2b2e35]" />
          <span aria-hidden className="absolute -left-[3px] top-[176px] h-[62px] w-[4px] rounded-l-sm bg-[#2b2e35]" />
          <span aria-hidden className="absolute -left-[3px] top-[252px] h-[62px] w-[4px] rounded-l-sm bg-[#2b2e35]" />
          <span aria-hidden className="absolute -right-[3px] top-[200px] h-[96px] w-[4px] rounded-r-sm bg-[#2b2e35]" />

          {/* frame: a thin metal edge around a black bezel */}
          <div
            className="relative size-full rounded-[55px] bg-black shadow-[0_0_0_1.5px_#3a3d44,0_40px_80px_-30px_rgba(15,23,42,0.6)]"
            style={{ padding: BEZEL }}
          >
            <div className="relative flex size-full flex-col overflow-hidden rounded-[50px] bg-white">
              {/* Safari address bar */}
              <div className="flex shrink-0 items-center border-b border-neutral-200 px-4 pb-2 pt-4" style={{ height: ADDRESS_H }}>
                <div className="flex h-full w-full items-center justify-center gap-1.5 rounded-xl bg-neutral-100 text-[15px] text-neutral-900">
                  <Lock className="size-3.5 text-neutral-500" strokeWidth={2.5} />
                  <span className="truncate">{domain}</span>
                </div>
              </div>
              {/* the page */}
              <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">{children}</div>
              {/* home indicator */}
              <span aria-hidden className="pointer-events-none absolute bottom-2 left-1/2 h-[5px] w-[134px] -translate-x-1/2 rounded-full bg-black/85" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

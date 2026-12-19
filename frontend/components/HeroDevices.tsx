const LIGHT_CARDS = [
  { format: "7v7", venue: "Greenfield Turf", when: "7:00 PM · Vaishali Nagar", left: "3 spots left" },
  { format: "5v5", venue: "Malviya Nagar Arena", when: "8:00 PM · 60 min", left: "4 spots left" },
  { format: "7v7", venue: "SMS Stadium Turf", when: "9:00 PM · 60 min", left: "2 spots left" },
];

const DARK_CARDS = [
  { venue: "Jawahar Circle Ground", when: "Sun 7:00 AM · 11v11", left: "4 spots left" },
  { venue: "Mansarovar Sports Hub", when: "Tomorrow 6:30 AM · 7v7", left: "5 spots left" },
];

/**
 * Decorative hero mockups: the same site at phone width, in both themes.
 * Hidden from assistive tech because it repeats what the copy already says.
 */
export function HeroDevices() {
  return (
    <div className="flex w-full max-w-[400px] justify-center gap-3.5" aria-hidden="true">
      <div className="w-[160px] shrink-0 rounded-[26px] bg-[#15181B] p-[7px] shadow-[0_16px_36px_rgba(21,24,27,0.16)] sm:w-[176px]">
        <div className="flex flex-col gap-2.5 rounded-[20px] bg-[#FCFCFA] px-3.5 py-4">
          <p className="font-display text-[15px] font-bold text-[#15181B]">Today</p>
          {LIGHT_CARDS.map((card) => (
            <div
              key={card.venue}
              className="flex flex-col gap-1.5 rounded-[9px] border border-[#E4E6E3] bg-white px-[11px] py-2.5"
            >
              <span className="self-start rounded-[3px] bg-[#E7EFEA] px-1.5 py-0.5 font-display text-[9px] font-semibold tracking-[0.06em] text-[#175C43]">
                {card.format}
              </span>
              <p className="text-xs leading-tight font-semibold text-[#15181B]">{card.venue}</p>
              <p className="text-[10px] text-[#6E7680]">{card.when}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-[#175C43]">{card.left}</span>
                <span className="rounded-md bg-[#175C43] px-2.5 py-1 text-[10px] font-semibold text-white">
                  Join
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-13 w-[160px] shrink-0 rounded-[26px] bg-black p-[7px] shadow-[0_16px_36px_rgba(21,24,27,0.22)] sm:w-[176px]">
        <div className="flex flex-col gap-2.5 rounded-[20px] bg-[#111413] px-3.5 py-4">
          <p className="font-display text-[15px] font-bold text-[#ECEFEC]">Tonight</p>
          <div className="flex flex-col gap-1.5 rounded-[9px] border border-[#4E3625] bg-[#2A1B13] p-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-[11px] font-semibold text-[#E8A074]">
                A spot opened up
              </p>
              <span className="text-[11px] font-semibold text-[#E8A074]">8:42</span>
            </div>
            <p className="text-[10px] leading-snug text-[#C2AE9E]">
              Held for you until the timer runs out.
            </p>
            <span className="self-start rounded-md bg-[#4BA882] px-2.5 py-1.5 text-[10px] font-semibold text-[#0C1210]">
              Confirm spot
            </span>
          </div>
          {DARK_CARDS.map((card) => (
            <div
              key={card.venue}
              className="flex flex-col gap-1 rounded-[9px] border border-[#2B312E] bg-[#191D1B] px-[11px] py-2.5"
            >
              <p className="text-xs leading-tight font-semibold text-[#ECEFEC]">{card.venue}</p>
              <p className="text-[10px] text-[#99A29C]">{card.when}</p>
              <span className="text-[10px] font-semibold text-[#6FC29C]">{card.left}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

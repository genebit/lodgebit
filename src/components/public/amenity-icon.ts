// Picks a lucide icon for a free-text amenity or inclusion name by keyword, so the public
// residence page can show "Free WiFi" with a wifi glyph without the admin choosing icons.
// The first matching rule wins; anything unmatched gets a plain check.

import {
  AirVent,
  Bath,
  BedDouble,
  Bike,
  Car,
  Cctv,
  Check,
  CookingPot,
  Droplets,
  Fan,
  Flame,
  Lock,
  Mountain,
  SquareParking,
  Refrigerator,
  ShieldCheck,
  Sofa,
  Tv,
  Utensils,
  WashingMachine,
  WavesLadder,
  Wifi,
  type LucideIcon,
} from "lucide-react";

const RULES: [RegExp, LucideIcon][] = [
  [/wi-?fi|internet/i, Wifi],
  [/air ?con|aircon|\bac\b/i, AirVent],
  [/\bfan\b/i, Fan],
  [/cctv|camera/i, Cctv],
  [/\btv\b|netflix|youtube|cable/i, Tv],
  [/kitchen|stove|cook|rice/i, CookingPot],
  [/fridge|refrigerator/i, Refrigerator],
  [/utensil|dining|plate/i, Utensils],
  [/bed|linen|pillow|blanket/i, BedDouble],
  [/shower|bath|toilet|towel/i, Bath],
  [/water|heater/i, Droplets],
  [/motor|bike|trike|bicycle/i, Bike],
  [/garage|parking/i, SquareParking],
  [/car/i, Car],
  [/gate|secure|security|guard/i, Lock],
  [/flood|safe/i, ShieldCheck],
  [/balcony|view|terrace/i, Mountain],
  [/pool|beach/i, WavesLadder],
  [/laundry|washing/i, WashingMachine],
  [/grill|bbq|griller/i, Flame],
  [/living|sofa|lounge/i, Sofa],
];

export function amenityIcon(name: string): LucideIcon {
  return RULES.find(([re]) => re.test(name))?.[1] ?? Check;
}

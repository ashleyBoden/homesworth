import {
  Briefcase,
  GraduationCap,
  House,
  Shield,
  ShoppingCart,
  TrainFront,
} from "lucide-react";

// Slider steps 0–4. The level name is announced via aria-valuetext.
export const LEVELS = ["Off", "Low", "Medium", "High", "Top"];

// Plain-language headings for the "Your score will focus on" summary, by level.
export const GROUP_TITLES = [
  "Not counted",
  "A little",
  "Important",
  "Very important",
  "Matters most",
];

export const CATEGORIES = [
  {
    id: "housePrices",
    name: "House prices",
    description: "Median sold price and how prices are trending",
    Icon: House,
  },
  {
    id: "commute",
    name: "Commute",
    description: "Distance to the nearest big cities",
    Icon: Briefcase,
  },
  {
    id: "transport",
    name: "Getting around",
    description: "Stops and stations close to home",
    Icon: TrainFront,
  },
  {
    id: "amenities",
    name: "Amenities",
    description: "Everyday places within 1 km",
    Icon: ShoppingCart,
    types: [
      { id: "supermarkets", name: "Supermarkets" },
      { id: "gyms", name: "Gyms" },
    ],
  },
  {
    id: "schools",
    name: "Schools",
    description: "Schools within 1 km",
    Icon: GraduationCap,
    types: [
      { id: "primary", name: "Primary" },
      { id: "secondary", name: "Secondary" },
      { id: "nursery", name: "Nursery" },
    ],
  },
  {
    id: "crime",
    name: "Crime",
    description: "Recorded crime around the postcode",
    Icon: Shield,
  },
];

export const DEFAULT_CRITERIA = {
  weights: {
    housePrices: 3,
    commute: 4,
    transport: 2,
    amenities: 2,
    schools: 1,
    crime: 2,
  },
  types: {
    amenities: { supermarkets: true, gyms: true },
    schools: { primary: true, secondary: true, nursery: true },
  },
};

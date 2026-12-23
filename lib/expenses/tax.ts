import { EXPENSE_CATEGORIES } from "./options";

type Category = (typeof EXPENSE_CATEGORIES)[number]["value"];
/** `deductible` is a share from 0 to 1; null when the accountant decides. */
type Tax = { name: string; deductible: number | null };

const TRAVEL = { name: "Travel", deductible: 1 };
const MEALS = { name: "Meals", deductible: 0.5 };
const OFFICE = { name: "Office expense", deductible: 1 };
const UTILITIES = { name: "Utilities", deductible: 1 };
const EDUCATION = { name: "Other: education and training", deductible: 1 };
const SHIPPING = { name: "Other: shipping", deductible: 1 };

/** Recommended US tax categories (docs/briefs/EXPENSES.md section 10); MONIP's accountant to confirm. */
const TAX: Record<Category, Tax> = {
  airfare: TRAVEL,
  trainOrBus: TRAVEL,
  taxi: TRAVEL,
  parking: TRAVEL,
  tolls: TRAVEL,
  carRental: TRAVEL,
  lodging: TRAVEL,
  mileage: { name: "Car and truck expenses", deductible: 1 },
  businessMeal: MEALS,
  travelMeal: MEALS,
  perDiem: MEALS,
  refreshments: MEALS,
  // A party for the whole staff is 100%: the accountant corrects those.
  teamMeal: MEALS,
  clientEntertainment: { name: "Entertainment", deductible: 0 },
  stationery: OFFICE,
  printing: OFFICE,
  postage: OFFICE,
  smallEquipment: { name: "Supplies", deductible: 1 },
  phone: UTILITIES,
  internet: UTILITIES,
  software: { name: "Other: software", deductible: 1 },
  eventFee: EDUCATION,
  training: EDUCATION,
  books: EDUCATION,
  certification: EDUCATION,
  membership: { name: "Other: dues and subscriptions", deductible: 1 },
  courier: SHIPPING,
  freight: SHIPPING,
  deliveryFee: SHIPPING,
  miscellaneous: { name: "Other expenses", deductible: null },
};

export const taxFor = (category: string | null | undefined): Tax | null => TAX[category as Category] ?? null;

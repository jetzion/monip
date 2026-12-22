/** Expense categories by group (docs/briefs/EXPENSES.md section 3). Values are stored: never rename them. */
export const EXPENSE_CATEGORIES = [
  { group: "Travel", label: "Airfare", value: "airfare" },
  { group: "Travel", label: "Train or bus", value: "trainOrBus" },
  { group: "Travel", label: "Taxi or rideshare", value: "taxi" },
  { group: "Travel", label: "Mileage", value: "mileage" },
  { group: "Travel", label: "Parking", value: "parking" },
  { group: "Travel", label: "Tolls", value: "tolls" },
  { group: "Travel", label: "Car rental", value: "carRental" },
  { group: "Accommodation", label: "Hotel or lodging", value: "lodging" },
  { group: "Meals", label: "Business meal", value: "businessMeal" },
  { group: "Meals", label: "Meals while traveling (actual)", value: "travelMeal" },
  { group: "Meals", label: "Daily meal allowance (per diem)", value: "perDiem" },
  { group: "Meals", label: "Refreshments", value: "refreshments" },
  { group: "Office and work supplies", label: "Stationery", value: "stationery" },
  { group: "Office and work supplies", label: "Small equipment", value: "smallEquipment" },
  { group: "Office and work supplies", label: "Printing", value: "printing" },
  { group: "Office and work supplies", label: "Postage", value: "postage" },
  { group: "Communication", label: "Business phone", value: "phone" },
  { group: "Communication", label: "Internet", value: "internet" },
  { group: "Communication", label: "Software subscription", value: "software" },
  { group: "Client and team costs", label: "Client entertainment", value: "clientEntertainment" },
  { group: "Client and team costs", label: "Conference or event fee", value: "eventFee" },
  { group: "Client and team costs", label: "Team meal", value: "teamMeal" },
  { group: "Professional costs", label: "Training", value: "training" },
  { group: "Professional costs", label: "Books", value: "books" },
  { group: "Professional costs", label: "Certification", value: "certification" },
  { group: "Professional costs", label: "Professional membership", value: "membership" },
  { group: "Shipping and delivery", label: "Courier", value: "courier" },
  { group: "Shipping and delivery", label: "Freight", value: "freight" },
  { group: "Shipping and delivery", label: "Delivery fee", value: "deliveryFee" },
  { group: "Other business costs", label: "Approved miscellaneous expense", value: "miscellaneous" },
] as const;

export const CURRENCIES = [
  "USD", "AED", "AUD", "BBD", "BRL", "BSD", "CAD", "CHF", "CNY", "DKK", "DOP", "EUR", "GBP", "HKD",
  "ILS", "INR", "ISK", "JMD", "JPY", "KRW", "MXN", "NOK", "NZD", "PLN", "SEK", "SGD", "THB", "TRY", "ZAR",
] as const;

/** For file fields: iPhones convert HEIC photos to JPEG when only these are accepted. */
export const RECEIPT_TYPES = "image/jpeg,image/png,image/webp,application/pdf";

export const PAID_WITH = [
  { label: "Personal card", value: "personalCard" },
  { label: "Personal cash", value: "personalCash" },
  { label: "Company card", value: "companyCard" },
] as const;

export const REPORT_STATUSES = [
  { label: "Draft", value: "draft" },
  { label: "Submitted", value: "submitted" },
  { label: "Returned", value: "returned" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  { label: "Paid", value: "paid" },
] as const;

/** Steps recorded in a report's history. */
export const HISTORY_ACTIONS = [
  { label: "Submitted", value: "submit" },
  { label: "Withdrawn", value: "withdraw" },
  { label: "Approved", value: "approve" },
  { label: "Returned for changes", value: "return" },
  { label: "Rejected", value: "reject" },
  { label: "Reopened", value: "reopen" },
  { label: "Paid", value: "pay" },
] as const;

/** Statuses in which a report can still be changed. */
export const EDITABLE_STATUSES = ["draft", "returned"];

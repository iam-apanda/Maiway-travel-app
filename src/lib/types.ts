export type TravelType = "solo" | "family" | "group";
export type TripTag =
  | "beach"
  | "island"
  | "mountain"
  | "city"
  | "cold"
  | "hot"
  | "domestic"
  | "abroad"
  | "kids"
  | "elderly"
  | "disability";
export type TransportMode = "flight" | "bus" | "car" | "train";
export type PackingCategory =
  | "docs"
  | "electronics"
  | "toiletries"
  | "clothes"
  | "medicine"
  | "other";

export interface Member {
  id: string;
  name: string;
}

export interface Transport {
  id: string;
  mode: TransportMode;
  from: string;
  to: string;
  /** Local date-time, "YYYY-MM-DDTHH:mm" */
  departAt: string;
  note?: string;
}

export interface PackingItem {
  id: string;
  text: string;
  category: PackingCategory;
  done: boolean;
}

export interface Task {
  id: string;
  text: string;
  /** Local date-time, "YYYY-MM-DDTHH:mm" */
  dueAt?: string;
  done: boolean;
  /** Bullet points shown under the task, e.g. what is not allowed in carry-on */
  details?: string[];
  /** Set when the task was generated from a transport leg */
  transportId?: string;
}

export interface ItineraryItem {
  id: string;
  title: string;
  place: string;
  /** Local date-time, "YYYY-MM-DDTHH:mm" */
  startAt: string;
  /** Local date-time, "YYYY-MM-DDTHH:mm" */
  endAt: string;
  /** Booked or cannot be moved (tour, show, table booking) */
  isFixed: boolean;
  note?: string;
}

/** "settle" is a repayment between members (from "Tất toán"); it is not spending. */
export type ExpenseCategory = "stay" | "food" | "transport" | "other" | "settle";

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  /** Whole đồng */
  amount: number;
  /** Member who paid; undefined if that member was removed */
  paidBy?: string;
  /** Members sharing the cost equally */
  splitAmong: string[];
  /** "YYYY-MM-DD"; the first day when the expense covers several days */
  spentOn: string;
  /** "YYYY-MM-DD", last day of a multi-day expense (homestay, car rental…); unset for a single day */
  spentUntil?: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  /** "YYYY-MM-DD" */
  startDate: string;
  /** "YYYY-MM-DD" */
  endDate: string;
  travelType: TravelType;
  tags: TripTag[];
  members: Member[];
  transports: Transport[];
  packing: PackingItem[];
  tasks: Task[];
  itinerary: ItineraryItem[];
  /** Spending limit in đồng; undefined until set on the Chi phí tab */
  budget?: number;
  expenses: Expense[];
  createdAt: string;
}

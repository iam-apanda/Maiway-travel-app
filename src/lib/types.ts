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
  /** Shown name: "Mình" for the signed-in user, otherwise the saved name */
  name: string;
  /** Name as everyone else sees it; still "Mình" for an owner who has not invited anyone */
  savedName: string;
  isMe?: boolean;
  isOwner?: boolean;
  /** Has joined with their own account (always true for the owner) */
  hasAccount?: boolean;
  /** Their account's id, to tell who sent a request */
  accountId?: string;
  canEdit?: boolean;
  /** Has asked the owner for edit rights */
  wantsEdit?: boolean;
}

/** What the signed-in user may do in a trip (supabase/007_sharing.sql enforces the same). */
export type TripRole = "owner" | "editor" | "member";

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
  /** On the group's list; otherwise only the signed-in user sees it */
  shared?: boolean;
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
  /** Member in charge; they can tick the task off even without edit rights */
  assigneeId?: string;
  /** ISO time someone last nudged the member in charge */
  nudgedAt?: string;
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
export type ExpenseCategory = BuiltInCategory | CustomCategory | "settle";
export type BuiltInCategory = "stay" | "food" | "transport" | "other";
/** Id of a category the owner added to the trip; its name is in the trip's categoryLabels. */
export type CustomCategory = `x${string}`;

/**
 * The spending categories of one trip, as changes to the built-in ones: a text renames a
 * category, null removes it, missing keeps it as it is. Added categories have their name here.
 */
export type CategoryLabels = Partial<Record<Exclude<ExpenseCategory, "settle">, string | null>>;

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
  role: TripRole;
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
  /** Undefined in a copy saved on the device before this existed, until the trips are read again */
  categoryLabels?: CategoryLabels;
  expenses: Expense[];
  createdAt: string;
}

export type TravelType = "solo" | "family" | "group";
export type TripTag = "beach" | "cold" | "mountain" | "abroad" | "kids";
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
  createdAt: string;
}

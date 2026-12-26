import type {
  PackingCategory,
  TransportMode,
  TravelType,
  TripTag,
} from "./types";

export const TRAVEL_TYPE_LABEL: Record<TravelType, string> = {
  solo: "Đi một mình",
  family: "Gia đình",
  group: "Nhóm bạn",
};

export const TAG_LABEL: Record<TripTag, string> = {
  beach: "Đi biển",
  island: "Đảo",
  mountain: "Leo núi / trekking",
  city: "Đô thị",
  cold: "Nơi lạnh",
  hot: "Nơi nóng",
  domestic: "Trong nước",
  abroad: "Nước ngoài",
  kids: "Có trẻ nhỏ",
  elderly: "Có người cao tuổi",
  disability: "Có người khuyết tật",
};

/** Kinds that cannot both be true; picking one drops the other. */
const EXCLUSIVE_TAGS: Partial<Record<TripTag, TripTag>> = {
  domestic: "abroad",
  abroad: "domestic",
  cold: "hot",
  hot: "cold",
};

/** A trip has at most this many kinds, so the packing list stays focused. */
export const MAX_TRIP_TAGS = 3;

/**
 * Adds or removes a kind. Up to MAX_TRIP_TAGS can be picked together; picking
 * the opposite of a chosen kind replaces it. Returns the list unchanged when full.
 */
export function toggleTripTag(tags: TripTag[], tag: TripTag): TripTag[] {
  if (tags.includes(tag)) return tags.filter((t) => t !== tag);
  const opposite = EXCLUSIVE_TAGS[tag];
  const rest = tags.filter((t) => t !== opposite);
  return rest.length >= MAX_TRIP_TAGS ? tags : [...rest, tag];
}

/** True when the kind cannot be added because the trip already has the maximum. */
export function tripTagBlocked(tags: TripTag[], tag: TripTag): boolean {
  if (tags.includes(tag)) return false;
  const opposite = EXCLUSIVE_TAGS[tag];
  return tags.filter((t) => t !== opposite).length >= MAX_TRIP_TAGS;
}

export const MODE_LABEL: Record<TransportMode, string> = {
  flight: "Máy bay",
  bus: "Xe khách",
  car: "Ô tô tự lái",
  train: "Tàu hoả",
};

export const CATEGORY_LABEL: Record<PackingCategory, string> = {
  docs: "Giấy tờ & tiền",
  electronics: "Đồ điện tử",
  toiletries: "Vệ sinh cá nhân",
  clothes: "Quần áo & giày dép",
  medicine: "Thuốc & y tế",
  other: "Khác",
};

export const CATEGORY_ORDER: PackingCategory[] = [
  "docs",
  "electronics",
  "clothes",
  "toiletries",
  "medicine",
  "other",
];

type PackingTemplate = Partial<Record<PackingCategory, string[]>>;

/** Items every trip needs. */
export const BASE_PACKING: PackingTemplate = {
  docs: [
    "CCCD / giấy tờ tuỳ thân",
    "Bằng lái xe",
    "Thẻ ngân hàng + ít tiền mặt",
    "Vé, booking (lưu bản offline trên điện thoại)",
    "Thẻ bảo hiểm y tế",
  ],
  electronics: ["Điện thoại + củ sạc, dây sạc", "Sạc dự phòng", "Tai nghe"],
  clothes: [
    "Quần áo đủ số ngày",
    "Đồ lót, tất",
    "Đồ ngủ",
    "Giày đi bộ thoải mái",
    "Dép đi trong phòng",
  ],
  toiletries: [
    "Bàn chải + kem đánh răng",
    "Sữa rửa mặt, dầu gội mini",
    "Khăn mặt",
    "Lăn khử mùi",
  ],
  medicine: [
    "Thuốc dùng hằng ngày (nếu có)",
    "Thuốc hạ sốt, giảm đau",
    "Thuốc tiêu hoá, say xe",
    "Băng cá nhân",
  ],
  other: ["Ô / áo mưa gọn nhẹ", "Túi đựng đồ bẩn", "Bình nước cá nhân"],
};

/** Extra items added when a trip has the tag. */
export const TAG_PACKING: Record<TripTag, PackingTemplate> = {
  beach: {
    clothes: ["Đồ bơi", "Mũ rộng vành", "Dép tông", "Kính râm"],
    toiletries: ["Kem chống nắng SPF50+", "Gel lô hội sau khi đi nắng"],
    electronics: ["Túi chống nước cho điện thoại"],
    other: ["Khăn tắm biển"],
  },
  cold: {
    clothes: [
      "Áo giữ nhiệt",
      "Áo khoác dày / áo phao",
      "Găng tay",
      "Mũ len",
      "Khăn quàng cổ",
      "Tất dày",
    ],
    toiletries: ["Son dưỡng môi", "Kem dưỡng ẩm"],
    other: ["Miếng dán giữ nhiệt"],
  },
  mountain: {
    clothes: ["Giày trekking", "Áo gió / áo mưa"],
    electronics: ["Đèn pin / đèn đội đầu"],
    medicine: ["Thuốc chống côn trùng"],
    other: ["Gậy leo núi (tuỳ chọn)", "Đồ ăn nhẹ năng lượng"],
  },
  abroad: {
    docs: [
      "Hộ chiếu (còn hạn trên 6 tháng)",
      "Visa / giấy tờ nhập cảnh",
      "Bảo hiểm du lịch quốc tế",
      "Ngoại tệ tiền mặt",
    ],
    electronics: ["Ổ cắm chuyển đổi", "SIM / eSIM du lịch"],
  },
  kids: {
    clothes: ["Quần áo dự phòng cho bé"],
    medicine: ["Thuốc hạ sốt trẻ em", "Nhiệt kế"],
    other: ["Tã / bỉm", "Sữa, bình sữa", "Đồ ăn vặt cho bé", "Đồ chơi nhỏ"],
  },
  island: {
    clothes: ["Đồ bơi", "Dép tông", "Kính râm"],
    toiletries: ["Kem chống nắng SPF50+"],
    electronics: ["Túi chống nước cho điện thoại", "Sạc dự phòng dung lượng lớn"],
    medicine: ["Thuốc say sóng"],
    other: ["Tiền mặt (đảo ít cây ATM)", "Áo phao / đồ lặn ngắm san hô (tuỳ chọn)"],
  },
  city: {
    clothes: ["Một bộ đồ lịch sự đi ăn tối", "Giày đi bộ êm"],
    electronics: ["Sạc dự phòng"],
    other: ["Túi đeo chéo chống trộm", "Ứng dụng gọi xe, bản đồ offline"],
  },
  hot: {
    clothes: ["Quần áo mỏng, thoáng", "Mũ rộng vành", "Kính râm"],
    toiletries: ["Kem chống nắng SPF50+", "Khăn ướt"],
    medicine: ["Oresol / nước bù điện giải"],
    other: ["Quạt cầm tay mini", "Bình giữ nhiệt nước mát"],
  },
  domestic: {
    docs: ["CCCD / căn cước", "Thẻ BHYT"],
  },
  elderly: {
    docs: ["Sổ khám bệnh, đơn thuốc gần nhất", "Số điện thoại bác sĩ quen"],
    clothes: ["Giày đế chống trượt", "Áo khoác mỏng dự phòng"],
    medicine: ["Thuốc huyết áp / tiểu đường đủ ngày (+2 ngày dự phòng)", "Máy đo huyết áp mini", "Dầu gió, cao xoa bóp"],
    other: ["Gậy chống / ghế gấp nhỏ", "Đặt phòng tầng thấp, gần thang máy"],
  },
  disability: {
    docs: ["Giấy xác nhận khuyết tật (để được hỗ trợ, ưu tiên)", "Báo trước hãng bay / nhà xe về hỗ trợ xe lăn"],
    medicine: ["Thuốc và dụng cụ y tế cá nhân đủ ngày"],
    electronics: ["Sạc / pin dự phòng cho thiết bị hỗ trợ"],
    other: ["Xe lăn gấp gọn / dụng cụ hỗ trợ đi lại", "Kiểm tra lối đi, phòng tắm tiếp cận được ở nơi ở"],
  },
};

export interface TaskTemplate {
  text: string;
  /** Hours before departure the reminder is due. */
  hoursBefore: number;
  /** Used instead of hoursBefore when the trip is tagged "abroad". */
  abroadHoursBefore?: number;
  details?: string[];
}

/** Tasks generated for each transport leg, by mode. */
export const TRANSPORT_TASKS: Record<TransportMode, TaskTemplate[]> = {
  flight: [
    {
      text: "Check-in online",
      hoursBefore: 24,
      details: [
        "Hầu hết hãng mở check-in online trước 24–48 tiếng",
        "Lưu thẻ lên máy bay vào điện thoại hoặc chụp màn hình",
      ],
    },
    {
      text: "Kiểm tra hành lý theo quy định hàng không",
      hoursBefore: 24,
      details: [
        "Sạc dự phòng, pin lithium: bắt buộc để hành lý xách tay, không ký gửi",
        "Không mang dao, kéo, vật sắc nhọn trong hành lý xách tay",
        "Chất lỏng xách tay mỗi chai tối đa 100ml, tổng không quá 1 lít",
        "Không mang bật lửa, bình xịt dễ cháy",
        "Cân hành lý theo hạn mức của hạng vé",
      ],
    },
    { text: "Đặt xe ra sân bay", hoursBefore: 24 },
    { text: "Đặt xe đón tại sân bay đến", hoursBefore: 24 },
    {
      text: "Có mặt tại sân bay",
      hoursBefore: 2,
      abroadHoursBefore: 3,
      details: [
        "Bay nội địa: trước 2 tiếng",
        "Bay quốc tế: trước 3 tiếng",
      ],
    },
  ],
  bus: [
    { text: "Kiểm tra lại vé và giờ xe chạy", hoursBefore: 24 },
    { text: "Lưu số điện thoại tài xế / nhà xe", hoursBefore: 24 },
    { text: "Xác nhận điểm đón và điểm trả", hoursBefore: 24 },
    { text: "Đặt xe ra bến / điểm đón", hoursBefore: 12 },
    { text: "Có mặt trước giờ xe chạy 30 phút", hoursBefore: 0.5 },
  ],
  car: [
    {
      text: "Kiểm tra xe",
      hoursBefore: 24,
      details: ["Lốp và áp suất lốp", "Dầu máy, nước làm mát", "Đèn, còi, gạt mưa"],
    },
    {
      text: "Lên tuyến đường và điểm dừng nghỉ",
      hoursBefore: 24,
      details: ["Trạm dừng nghỉ mỗi 2–3 tiếng", "Trạm thu phí, số dư ETC"],
    },
    {
      text: "Mang đủ giấy tờ xe",
      hoursBefore: 12,
      details: ["Đăng ký xe", "Giấy đăng kiểm", "Bảo hiểm bắt buộc", "Bằng lái"],
    },
    { text: "Đổ đầy xăng / sạc đầy pin", hoursBefore: 12 },
  ],
  train: [
    { text: "Kiểm tra vé, số toa và số ghế/giường", hoursBefore: 24 },
    { text: "Đặt xe ra ga", hoursBefore: 12 },
    { text: "Có mặt tại ga trước 30 phút", hoursBefore: 0.5 },
  ],
};

/** Tasks for every trip, counted back from the start date (at 09:00). */
export const GENERAL_TASKS: TaskTemplate[] = [
  { text: "Đặt chỗ ở", hoursBefore: 24 * 14 },
  { text: "Mua bảo hiểm du lịch", hoursBefore: 24 * 7 },
  { text: "Xem dự báo thời tiết điểm đến", hoursBefore: 24 * 2 },
  { text: "Soạn đồ theo danh sách", hoursBefore: 24 * 2 },
  { text: "Gửi lịch trình cho người nhà", hoursBefore: 24 },
];

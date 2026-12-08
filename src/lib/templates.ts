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
  cold: "Nơi lạnh",
  mountain: "Leo núi / trekking",
  abroad: "Nước ngoài",
  kids: "Có trẻ nhỏ",
};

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

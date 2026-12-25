import type { Metadata } from "next";
import { LegalPage, SupportContact } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng · Maiway",
  description: "Điều khoản sử dụng Maiway",
};

export default function TermsPage() {
  return (
    <LegalPage title="Điều khoản sử dụng" updated="Cập nhật 26/12/2026 · English below">
      <section>
        <h2>Dùng Maiway</h2>
        <p>
          Maiway giúp bạn lên kế hoạch, chia chi phí và ghi lại chuyến đi. Bạn giữ an toàn cho email và mã đăng nhập của
          mình, và chịu trách nhiệm về hoạt động trong tài khoản.
        </p>
      </section>
      <section>
        <h2>Nội dung của bạn</h2>
        <p>
          Chuyến đi và ảnh vẫn là của bạn. Maiway chỉ lưu và xử lý chúng để app hoạt động. Đừng tải lên nội dung vi phạm
          pháp luật hoặc quyền của người khác.
        </p>
      </section>
      <section>
        <h2>Giới hạn</h2>
        <p>
          Nhắc việc, gợi ý đồ mang theo và số tiền cần chia chỉ để tham khảo. Hãy kiểm tra lại giờ bay, giấy tờ và quy định
          với hãng hoặc cơ quan liên quan. Dịch vụ có thể gián đoạn hoặc thay đổi.
        </p>
      </section>
      <section>
        <h2>Ngừng sử dụng</h2>
        <p>
          Bạn có thể xoá tài khoản bất cứ lúc nào trong Cài đặt. Câu hỏi xin gửi tới <SupportContact />.
        </p>
      </section>

      <hr className="border-line" />
      <section lang="en">
        <h2>Terms of use (English)</h2>
        <p>
          Maiway helps you plan trips, split costs and keep a journal. Keep your email and sign-in codes safe. Your trips and
          photos remain yours; we store and process them only to run the app. Do not upload unlawful content or content that
          infringes others&apos; rights. Reminders, packing suggestions and split amounts are for reference only: check travel
          times and entry rules with the provider or authority. The service may change or be interrupted. You can delete your
          account at any time in Settings. Questions: <SupportContact english />.
        </p>
      </section>
    </LegalPage>
  );
}

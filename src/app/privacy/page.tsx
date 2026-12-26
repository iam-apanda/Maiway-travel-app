import type { Metadata } from "next";
import { LegalPage, SupportContact } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Quyền riêng tư · Maiway",
  description: "Maiway lưu dữ liệu gì, để làm gì và cách xoá",
};

/* Keep in step with DATA_INVENTORY.md. */
export default function PrivacyPage() {
  return (
    <LegalPage title="Quyền riêng tư" updated="Cập nhật 26/12/2026 · English below">
      <section>
        <h2>Maiway lưu gì</h2>
        <ul>
          <li>Email của bạn, để đăng nhập.</li>
          <li>Chuyến đi bạn nhập: điểm đến, ngày đi, chặng di chuyển, lịch trình, việc cần làm, đồ mang theo, ghi chú.</li>
          <li>Tên người đi cùng do bạn nhập, ngân sách và các khoản chi.</li>
          <li>Ảnh bạn thêm vào nhật ký và thời điểm chụp. Vị trí GPS trong ảnh bị xoá ngay trên máy, trước khi tải lên.</li>
        </ul>
        <p className="mt-2">
          Dữ liệu chỉ dùng để app hoạt động. Maiway không bán dữ liệu, không có quảng cáo và không dùng công cụ theo dõi
          hành vi.
        </p>
      </section>
      <section>
        <h2>Khi bạn dùng chung chuyến đi</h2>
        <ul>
          <li>Người mở link mời và đăng nhập sẽ thấy tên chuyến, điểm đến, ngày đi và tên các thành viên.</li>
          <li>Khi bạn xin gia nhập, chủ chuyến thấy tên và email của bạn để duyệt.</li>
          <li>Người đã được duyệt thấy lịch trình, chi phí, việc cần làm, đồ chung và ảnh của chuyến. Danh sách đồ riêng chỉ bạn thấy.</li>
          <li>Khi bạn rời chuyến hoặc bị xoá khỏi chuyến, khoản chi có tên bạn và ảnh bạn đã thêm vẫn ở lại. Ảnh bị xoá khi bạn xoá tài khoản.</li>
        </ul>
      </section>
      <section>
        <h2>Lưu ở đâu</h2>
        <ul>
          <li>Supabase lưu tài khoản, chuyến đi và ảnh. Ảnh chỉ mở được qua link tạm thời có thời hạn.</li>
          <li>Vercel chạy trang web và có thể ghi nhật ký kỹ thuật như địa chỉ IP.</li>
          <li>Trên máy bạn: một bản sao chuyến đi để xem khi mất mạng, phiên đăng nhập và email đăng nhập gần nhất. Đăng xuất sẽ xoá bản sao chuyến đi.</li>
        </ul>
        <p className="mt-2">
          Khi bạn bấm mở bản đồ hoặc chỉ đường, tên địa điểm được gửi tới Google Maps theo chính sách của Google.
        </p>
      </section>
      <section id="xoa-tai-khoan">
        <h2>Xoá tài khoản và dữ liệu</h2>
        <p>
          Trong app, mở <b>Cài đặt → Xoá tài khoản</b>. Tài khoản, mọi chuyến đi và ảnh bị xoá ngay khỏi hệ thống đang chạy
          và không khôi phục được. Bản sao lưu hạ tầng, nếu có, sẽ hết hạn theo chu kỳ của nhà cung cấp. Bạn cũng có thể xoá
          riêng từng chuyến đi hay từng ảnh. Nếu không vào được app, hãy liên hệ <SupportContact />.
        </p>
      </section>
      <section>
        <h2>Trẻ em và liên hệ</h2>
        <p>
          Maiway không dành cho trẻ dưới 13 tuổi. Câu hỏi về dữ liệu, xin gửi tới <SupportContact />.
        </p>
      </section>

      <hr className="border-line" />
      <div lang="en" className="space-y-6">
        <section>
          <h2>Privacy policy (English)</h2>
          <p>
            Maiway stores your email address (to sign you in) and what you enter: trips, itineraries, tasks, packing lists,
            notes, names of travel companions, budgets, expenses, and journal photos with the time they were taken. GPS
            location is removed from photos on your device before upload. This data is used only to run the app. We do not
            sell it, show ads or use behavioural tracking.
          </p>
        </section>
        <section>
          <h2>Shared trips</h2>
          <p>
            Anyone who opens an invite link and signs in sees the trip&apos;s name, destination, dates and member names. When
            you ask to join, the trip&apos;s owner sees your name and email. Approved members see the trip&apos;s itinerary,
            expenses, tasks, shared packing list and photos. Your personal packing list is visible only to you. When you
            leave a trip or are removed from it, expenses with your name and photos you added stay. Your photos are deleted
            when you delete your account.
          </p>
        </section>
        <section>
          <h2>Where it is stored</h2>
          <p>
            Supabase stores accounts, trips and photos. Vercel hosts the site and may log technical data such as IP
            addresses. Your device keeps a copy of your trips for offline use (removed when you sign out), your session and
            your last sign-in email. Opening a map link sends the place name to Google Maps.
          </p>
        </section>
        <section id="delete-account">
          <h2>Deleting your account</h2>
          <p>
            In the app, open <b>Cài đặt (Settings) → Xoá tài khoản (Delete account)</b>. Your account, trips and photos are
            deleted from the live system immediately and cannot be restored. Infrastructure backups, if any, expire on the
            provider&apos;s schedule. If you cannot open the app, contact <SupportContact english />.
          </p>
        </section>
        <section>
          <h2>Children</h2>
          <p>Maiway is not intended for children under 13.</p>
        </section>
      </div>
    </LegalPage>
  );
}

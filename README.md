# Friends With Badminton · 8/3

Trang một trang có link NFC riêng cho từng thành viên. Người xem đọc lời chúc, đoán người viết, thả tim, bình luận và xem album. Nhóm nam dùng mã chung để gửi lời chúc, ảnh, video, ghi âm, thêm thành viên và đăng kỷ niệm.

Khách truy cập có thể gửi comment kèm tối đa 5 ảnh/video cùng lúc; mỗi tệp tối đa 24 MB. Tệp được lưu trong kho Supabase chung.

Trang chủ có danh bạ thành viên dẫn đến từng trang NFC. Trang của mỗi thành viên chỉ hiển thị lời chúc gửi cho người đó; sau khi gửi, người viết nhận xác nhận tên người nhận cùng đường dẫn để kiểm tra lời chúc đã đến đúng trang.

## Bật upload ảnh/video trong comment

Sau khi cập nhật website, áp dụng `supabase/migrations/202611280001_comment_media.sql` trong **Supabase Dashboard → SQL Editor → New query → Run**. Sau đó deploy lại Edge Function `community-action` bằng nội dung trong `supabase/functions/community-action/index.ts`. Tính năng chỉ dùng được sau khi migration và function mới đã được áp dụng; bucket `fwb-media` giới hạn mỗi tệp 24 MB.

## Xem trang

- Mở `index.html` trong thư mục này để xem mã trang; có thể mở file trực tiếp hoặc dùng Live Server trong VS Code.
- Bản xem thử hiện tại đã nối Supabase. Khi có mạng, dữ liệu thành viên, lời chúc, bình luận, lượt tim và album được đọc/lưu trên kho chung.
- Project Supabase và cấu hình công khai đã được đặt trong `site-config.js`; mã nhóm được giữ ở Edge Function Secret, không nằm trong file trang.

## Đưa trang lên mạng để quét NFC

1. Repository GitHub Pages của dự án: `https://github.com/IanHoang-dot-com/fwb-8-3`. Đặt toàn bộ nội dung thư mục `fwb-8-3` ở thư mục gốc repository; giữ nguyên `images`, `music`, `supabase` và `site-config.js`.
2. Địa chỉ trang dự kiến: `https://ianhoang-dot-com.github.io/fwb-8-3/`. Mở URL trên điện thoại để kiểm tra thành viên và dữ liệu được tải từ Supabase.
3. Vào **Quản lý** → **Sao chép link NFC** để lấy link theo từng thành viên. Chỉ ghi URL đã xuất bản lên móc khóa; link `localhost`/xem thử chỉ mở trên máy đang chạy trang.

## Thành viên và lời chúc

Trong **Quản lý**, nhập tên, nhóm và ảnh để thêm thành viên; mỗi người nhận một `id` riêng để tạo link NFC. Thành viên thêm sau được lưu trên Supabase và hiện ở mọi thiết bị. Kho hiện có thể phục vụ khoảng 20 thành viên; thêm hoặc sửa thông tin bằng chức năng quản lý.

Ảnh cá nhân được dùng ở lời chào riêng, avatar lời chúc và dải ảnh “Những gương mặt thân quen”. Ảnh nhóm dùng trong khung tập thể cạnh phần nội dung. Mẫu folder ở `mau-thanh-vien/`; ảnh nhóm thật có thể đặt trong `images/anh-nhom.jpg` và cập nhật `teamPhoto` trong `site-config.js`.

Danh sách ảnh chân dung hiện có: Khánh Linh (Event), Ái Quỳnh (Event), Bảo Ngọc (Event) và Anh Thư (Media), lưu trong `images/members/`. Khi có thêm thành viên, bổ sung một mục vào `starterMembers` trong `app.js` với `id`, `name`, `team` và đường dẫn `photo`; danh sách này được ghép với thành viên Supabase theo tên để giữ nguyên ID đã gắn với lời chúc.

Mã nhóm là mã dùng chung: ai biết mã đều có thể gửi nội dung. Trang không xác minh giới tính hay danh tính người gửi, nên việc chỉ nam sử dụng mã được kiểm soát theo nhóm.

## Xóa comment thử

Trong Supabase Dashboard, mở **Table Editor** → bảng `comments`, tìm dòng theo nội dung hoặc tên người gửi, rồi chọn dòng và bấm **Delete row**. Cách này chỉ xóa comment. Nếu xóa lời chúc ở bảng `wishes`, các comment thuộc lời chúc đó cũng tự xóa theo.

## Những phần được giữ từ mẫu

- Font Pacifico, Quicksand và Lobster.
- Bảng màu `#e4374b`, `#b81d33`, `#ff8fb1`, `#ffd6e3`, `#fff0f5`, `#fff8f2`, `#7a1f33`.
- Bài “Pick Anh” — EMILY ft. Dangrangto (`music/song.mp3`). Trang tự thử phát nhạc khi mở. Nếu trình duyệt chặn autoplay, nhạc sẽ thử phát lại ở thao tác chạm/phím đầu tiên; người xem cũng có thể dùng nút nhạc.
- Ảnh mẫu Khánh Linh (`images/khanh-linh.jpg`).

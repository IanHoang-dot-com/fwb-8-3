# Mẫu folder ảnh thành viên

Trong bộ mẫu này, ảnh nhóm được đặt một lần ở thư mục cha; ảnh cá nhân đặt trong folder riêng của mỗi người để không phải nhân bản ảnh nhóm nhiều lần.

```text
mau-thanh-vien/
├── anh-nhom-placeholder.svg       ← thay bằng ảnh nhóm thật
└── thanh-vien/
    └── 01-Ten-Thanh-Vien/
        ├── ten.txt                ← ghi tên muốn hiển thị
        └── anh-ca-nhan-placeholder.svg  ← thay bằng ảnh cá nhân
```

## Cách chuẩn bị dữ liệu thật

1. Thay `anh-nhom-placeholder.svg` bằng ảnh nhóm, đặt tên `anh-nhom.jpg` (hoặc `.png`/`.webp`).
2. Sao chép folder `01-Ten-Thanh-Vien` cho từng thành viên; đổi tên folder và nội dung `ten.txt`.
3. Thay ảnh placeholder trong từng folder bằng ảnh thật, đặt tên `anh-ca-nhan.jpg` (hoặc `.png`/`.webp`).
4. Nén cả folder `mau-thanh-vien` thành ZIP rồi gửi. Mình có thể đọc danh sách và gắn ảnh vào các hồ sơ tương ứng.

Placeholder chỉ để nhận diện vị trí cần thay; không dùng ảnh SVG placeholder làm ảnh thành viên trên web.

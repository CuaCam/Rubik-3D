# Rubik 3D

Rubik 2x2, 3x3, 4x4 trên web và điện thoại (Vite + TypeScript + Three.js + Capacitor).

## Chạy thử

```bash
cd rubik-mobile
npm install
npm run dev -- --host   # mở địa chỉ "Network" trên điện thoại cùng Wi-Fi
npm test
npm run build
```

## Điều khiển

- Vuốt trên khối: xoay lớp. Kéo vùng trống: xoay cả khối.
- Chụm / mở hai ngón (hoặc lăn chuột): đổi kích thước, 60% – 150%.
- Hoàn tác / làm lại: nút trên thanh công cụ, Ctrl+Z / Ctrl+Y.
- Gợi ý lời giải và nhập màu: hiện chỉ cho 3x3.

## Đóng gói app

Cần Node 22+. Android cần Android Studio; iOS cần máy Mac và Xcode.

```bash
cd rubik-mobile
npm run build
npx cap add android      # chỉ chạy lần đầu (hoặc: npx cap add ios)
npm run mobile:sync      # chạy lại sau mỗi lần sửa code
npx cap open android
```

Đổi `appId` trong `capacitor.config.json` trước khi phát hành.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `src/core` | Lớp `Puzzle`, danh sách khối, lịch sử hoàn tác |
| `src/puzzles` | Logic từng loại khối |
| `src/view` | Hiển thị 3D và cử chỉ |
| `src/solver` | Bộ giải chạy trong Web Worker |
| `src/ui` | Hộp thoại nhập màu |

## Thêm loại khối

- Khối lập phương (tới 7x7): thêm kích thước vào danh sách cuối `src/core/PuzzleRegistry.ts`.
  Khối từ 6x6 chạm được tới lớp thứ 3; lớp giữa của khối lẻ chưa xoay được.
- Khối khác hình (Pyraminx, Skewb, Megaminx…): kế thừa `Puzzle` cho phần logic và viết
  thêm lớp hiển thị riêng. `CubeView` hiện chỉ vẽ khối lập phương, và `PuzzleDefinition.create`
  đang trả về `CubeNxN`, cần mở rộng kiểu này.

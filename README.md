# Rubik 3D

Rubik 2x2 đến 7x7 trên web và điện thoại (Vite + TypeScript + Three.js + Capacitor).

## Chạy thử

```bash
cd rubik-mobile
npm install
npm run dev -- --host   # mở địa chỉ "Network" trên điện thoại cùng Wi-Fi
npm test
npm run build
```

## Điều khiển

- Chọn loại khối: nút ở góc trên (2x2 đến 7x7).
- Vuốt trên khối: xoay lớp, kể cả lớp giữa 3x3 (M, E, S). Kéo vùng trống: xoay cả khối.
- Chụm / mở hai ngón (hoặc lăn chuột): đổi kích thước, 60% – 150%.
- Hoàn tác / làm lại: nút trên thanh công cụ, Ctrl+Z / Ctrl+Y.
- Nút Cài đặt ở góc trên: âm thanh, tiết kiệm pin (tối đa 30fps, giảm độ nét).
  Thêm tuỳ chọn mới trong `src/core/Settings.ts`.
- Gợi ý, tự giải và nhập màu: cả 2x2 đến 7x7.

- Nút Học: bài tập theo từng bước (`src/learn/lessons.ts`).
- Cài đặt thêm: ngôn ngữ Việt/Anh (`src/i18n`), bảng màu, mũi tên chỉ dẫn, rung.
  Rung không chạy trên iOS Safari; app Android cần quyền `android.permission.VIBRATE`
  trong `AndroidManifest.xml`.

- Khối đặc biệt: Floppy 1x3x3 (giải tối ưu, tối đa 8 nước) và Mirror cube
- Khối hộp: Tower 2x2x3 và Domino 3x3x2 (lớp chữ nhật chỉ xoay nửa vòng, giải bằng tìm kiếm hai chiều)
- Void cube: 3x3 rỗng ruột (không có mảnh tâm)
- Khối đa diện: Pyraminx (đỉnh u r l b, hai lớp U R L B), Skewb và Dino (R L U F, xoay quanh góc), dùng chung lớp `PolyPuzzle` dựng từ hình học; chưa có nhập màu tay và chế độ học
- Thêm Master Pyraminx (4 lớp) và Megaminx (12 mặt, 12 màu). Hai khối này chưa có bộ giải từ thế bất kỳ: gợi ý/tự giải đi ngược lịch sử xoay trong app.
- Khối đa diện có bàn nút nước đi, chấm và nhãn tại các tâm xoay; vuốt chỉ xoay khi nhận ra rõ nước đi, nếu không sẽ báo để dùng bàn nút.
  (logic và bộ giải 3x3; không nhập màu được).

## Bộ giải

- Ưu tiên lời giải ngắn: đi ngược lịch sử (kể cả xáo trộn), hoặc tìm tối đa 5 nước
  (3x3 trở lên). Chỉ khi không được mới dùng bộ giải theo quy trình.

- 2x2: tối ưu (tối đa 11 nước).
- 3x3: thuật toán hai pha (cubejs).
- 4x4 đến 7x7: góc (và cạnh giữa) → wing → ô giữa bằng chu trình 3 mảnh; lời giải dài vài trăm nước.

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
| `src/ui` | Màn chọn Rubik, hộp thoại nhập màu |

## Thêm loại khối

- Đăng ký trong `src/core/PuzzleRegistry.ts`; màn chọn Rubik tự nhóm theo `category`.
- Khối lập phương khác đã có đủ tới 7x7.
- Khối khác hình (Pyraminx, Skewb, Megaminx…): cần logic kế thừa `Puzzle`, lớp hiển thị
  và hộp nhập màu riêng. `CubeView` và `PuzzleDefinition.create` hiện chỉ dành cho khối lập phương.

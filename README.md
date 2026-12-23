# Orbita · Lyric Studio

**[Mở Orbita trên GitHub Pages](https://cinnamley.github.io/lyric-3d-style-cin/)**

Chọn **Mở nhạc** để dùng ngay trong trình duyệt.

## Chạy trên máy

Chạy npm ci rồi npm run dev và chọn **Mở nhạc** để dùng tệp của bạn. Repo không kèm nhạc hoặc video. Chạy npm run build để tạo Orbita.html dùng ngoại tuyến.

## Điều khiển

- **Flow** tự chuyển giữa chữ cong, đường đứt nét và chữ phóng gần. Khoảng một nửa số từ bay lẻ có khung hình phẳng xoay trong không gian 3D. Các khung gồm hình vuông, tam giác, hình thoi, vòng tròn và lục giác. Mỗi từ giữ nguyên khung khi tua hoặc xuất video.
- **Orbit** giữ chữ theo quỹ đạo. Với dòng chữ cong và quỹ đạo, từng từ hiện lần lượt rồi ở lại đến khi chuyển cảnh. **Glitch** thêm vệt nhiễu và chữ lặp.
- **Chuyển động** điều chỉnh độ nghiêng, lia và tiến lùi của máy quay. Để xem rõ chuyển động xoay, chọn Flow và tua đến giây 5–9 hoặc 10–15. Khung hình trên web cập nhật theo nhịp vẽ của trình duyệt. Tính năng xuất trực tiếp từ web nhắm tới 30 fps.
- Nhấn ← hoặc → để chuyển câu, F để xem toàn màn hình. Nhấp lên sóng âm để tua.
- **Spatial Audio** bật mô phỏng vị trí qua tai nghe bằng HRTF. Trình phân tích dùng chênh lệch năng lượng hai bên để điều khiển hướng hình và bộ trộn. Khi tắt, web phát tín hiệu gốc qua điều khiển âm lượng. Chế độ này không giải mã metadata Dolby Atmos.
- **Mở nhạc** đọc thẻ bài hát hoặc tên tệp dạng `Nghệ sĩ - Tên bài.mp3`. Web dùng tên bài và nghệ sĩ để tìm lời đồng bộ trên LRCLIB. Tệp âm thanh được xử lý tại máy. Chức năng tìm lời cần Internet.
- **Lời bài hát** cho phép tìm lại thủ công, dán hoặc mở LRC, sửa từng câu và dịch toàn bộ mốc thời gian. Ví dụ một dòng hợp lệ là `[00:02.50] Bầu trời đêm`. Phần chuyển động từng từ được ước lượng từ thời lượng câu. Thay đổi chỉ áp dụng cho phiên hiện tại.
- **Xuất video** ghi theo thời gian thực từ đầu bài với hiệu ứng đang chọn, ở tốc độ 1×. Chọn tỉ lệ ở góc trái khung xem trước. Trình duyệt chọn MP4 nếu hỗ trợ, nếu không sẽ thử WebM. Giữ tab ở phía trước và tránh chuyển cửa sổ khi ghi. Tốc độ khung hình thực tế tùy máy.

## Chạy từ mã nguồn

Dùng Node.js 22.12 trở lên và chạy `npm ci`, sau đó `npm run dev`. Chạy `npm run build` để kiểm tra TypeScript, tạo `dist` và đóng gói lại `Orbita.html`. Nếu muốn nhúng bài mẫu ALL THE TIME, trước khi build hãy đặt bản MP3 bạn có quyền sử dụng tại `public/sample.mp3`.

- `src/art.ts` vẽ nền sao và các hình thu nhỏ bằng Canvas.
- `src/camera.ts` tính đường đi và góc xoay camera theo thời gian của cả bài. Đổi câu giữ nguyên chuyển động của camera.
- `src/motion.ts` chiếu tọa độ 3D bằng toán học Three.js và dựng cảnh theo thời gian phát.
- `src/track.ts` phân tích âm thanh, đọc LRC và lưu các mốc đã căn cho bài mẫu.
- `src/main.ts` quản lý phát nhạc, không gian âm thanh, giao diện và ghi hình.

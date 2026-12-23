# Orbita · Lyric Studio

**[Mở Orbita trên GitHub Pages](https://cinnamley.github.io/lyric-3d-style-cin/)**

Chọn **Mở nhạc** để dùng ngay trong trình duyệt.

## Chạy trên máy

Chạy npm ci rồi npm run dev và chọn **Mở nhạc** để dùng tệp của bạn. Repo không kèm nhạc hoặc video. Chạy npm run build để tạo Orbita.html dùng ngoại tuyến.

## Cinema

**Cinema** mở mặc định với bốn kiểu sắp chữ trên đường cong, trong đường hầm, dọc xoắn kép và trên các lớp chiều sâu. Máy quay chuyển động liên tục theo bài. Vệt mờ dựa vào hành trình của từng từ trong 22 ms vừa qua. Các từ xa vùng lấy nét mờ dần. Ứng dụng ước lượng nhịp bass và đoạn bùng lên từ năng lượng âm thanh. Bass làm sáng đường dẫn, còn đoạn bùng lên đẩy máy quay về phía trước và ưu tiên đường hầm khi vào câu.

Trong **Xuất video**, chọn **60 FPS** để dựng từng khung vào WebM VP9 với âm thanh stereo Opus gốc. Cần trình duyệt hỗ trợ WebCodecs và các bộ mã hóa tương ứng. Mở nhạc rồi chờ phân tích xong. Quá trình này tốn thêm bộ nhớ cho âm thanh và video, có thể lâu hơn thời lượng bài. Nếu máy ít bộ nhớ hoặc cần Spatial Audio, chọn **30 FPS** để ghi trực tiếp.

## Điều khiển

- **Flow** tự chuyển giữa chữ cong, đường đứt nét và chữ phóng gần. Khoảng một nửa số từ bay lẻ có khung hình phẳng xoay trong không gian 3D. Các khung gồm hình vuông, tam giác, hình thoi, vòng tròn và lục giác. Mỗi từ giữ nguyên khung khi tua hoặc xuất video.
- **Orbit** giữ chữ theo quỹ đạo. Với dòng chữ cong và quỹ đạo, từng từ hiện lần lượt rồi ở lại đến khi chuyển cảnh. **Glitch** thêm vệt nhiễu và chữ lặp.
- **Chuyển động** điều chỉnh độ nghiêng, lia và tiến lùi của máy quay. Để xem rõ chuyển động xoay, chọn Flow và tua đến giây 5–9 hoặc 10–15. Khung hình trên web cập nhật theo nhịp vẽ của trình duyệt. Chế độ ghi trực tiếp nhắm tới 30 fps.
- **Độ mượt** mặc định 78%. Kéo sang phải để camera đổi tốc độ từ từ hơn và chữ trượt nhẹ khi xuất hiện. Mốc lời và tốc độ phát được giữ nguyên. Ở câu có nhiều từ ngắn liên tiếp, Flow và Glitch giữ chữ trên cùng hàng để giảm những cú lia nhanh.
- Khi khung hình liên tục chậm, Orbita tự giảm độ phân giải bản xem trước để ưu tiên chuyển động. Khi tạm dừng hoặc xuất video, khung hình trở về độ phân giải đầy đủ theo tỉ lệ đã chọn.
- Nhấn ← hoặc → để chuyển câu, F để xem toàn màn hình. Nhấp lên sóng âm để tua.
- **Spatial Audio** bật mô phỏng vị trí qua tai nghe bằng HRTF. Trình phân tích dùng chênh lệch năng lượng hai bên để điều khiển hướng hình và bộ trộn. Khi tắt, web phát tín hiệu gốc qua điều khiển âm lượng. Chế độ này không giải mã metadata Dolby Atmos.
- **Mở nhạc** đọc thẻ bài hát hoặc tên tệp dạng `Nghệ sĩ - Tên bài.mp3`. Web dùng tên bài và nghệ sĩ để tìm lời đồng bộ trên LRCLIB. Tệp âm thanh được xử lý tại máy. Chức năng tìm lời cần Internet.
- **Lời bài hát** cho phép tìm lại thủ công, dán hoặc mở LRC, sửa từng câu và dịch toàn bộ mốc thời gian. Ví dụ một dòng hợp lệ là `[00:02.50] Bầu trời đêm`. Bấm vào một từ để tua đến mốc của từ đó. Bấm vào thời gian ở đầu dòng để tua đến đầu câu.
- **Xuất video ở 30 FPS** ghi theo thời gian thực từ đầu bài với hiệu ứng đang chọn, ở tốc độ 1×. Chọn tỉ lệ ở góc trái khung xem trước. Trình duyệt chọn MP4 nếu hỗ trợ, nếu không sẽ thử WebM. Giữ tab ở phía trước và tránh chuyển cửa sổ khi ghi. Tốc độ khung hình thực tế tùy máy.

## Đồng bộ từng từ

Orbita ưu tiên các mốc có sẵn trong LRC nâng cao, chẳng hạn `[00:02.50] <00:02.60>Bầu <00:03.05>trời <00:03.40>đêm<00:04.10>`. Dấu thời gian cuối cùng ghi lúc hát xong. Khi LRCLIB trả về trường `lyricsfile` có mốc từng từ, ứng dụng ghép các mốc này với dòng lời tương ứng. Nếu chỉ một vài từ có mốc, Orbita căn các từ còn lại giữa các mốc đã biết.

Với lời chỉ có mốc theo dòng, Orbita áp dụng cách tính trọng số của [wallpaper-cin](https://github.com/Cinnamley/wallpaper-cin/blob/6d6ca6df35dc6708699e1f1d9894bdf726c515e6/lib/lyric_engine.mjs#L15-L82). Độ dài từ, dấu câu và loại chữ quyết định thời lượng. Phần lời dùng tối đa 84% khoảng cách tới dòng kế tiếp và tối đa 0,44 giây mỗi từ cộng 0,35 giây cho cả câu. Phần còn lại dành cho khoảng nghỉ.

Trong tab **Lời bài hát**, **Bám âm thanh** mặc định bật khi có từ cần ước lượng. Orbita đo mức tăng năng lượng dải trung trên máy, mỗi 10 ms. Chỉ mốc ước lượng ở bên trong câu mới có thể dịch, tối đa 120 ms. Nhạc cụ có thể làm lệch mốc vì ứng dụng phân tích cả bản phối. Tắt tùy chọn này để chỉ dùng trọng số. Di chuột lên một từ để xem thời gian và nguồn của mốc. Các hiệu ứng, bảng lời và bản ghi dùng chung các mốc.

Bấm nút tải xuống cạnh **Chỉnh lời** để lưu LRC từng từ, bao gồm cả các mốc ước lượng hiện tại. Khi mở lại tệp này, Orbita coi các mốc đã lưu là cố định. Hãy giữ lại LRC ban đầu nếu muốn căn lại từ đầu. Các thay đổi chưa tải xuống chỉ có trong phiên hiện tại.

## Chạy từ mã nguồn

Dùng Node.js 22.12 trở lên và chạy `npm ci`, sau đó `npm run dev`. Chạy `npm run build` để kiểm tra TypeScript, tạo `dist` và đóng gói lại `Orbita.html`. Nếu muốn nhúng bài mẫu ALL THE TIME, trước khi build hãy đặt bản MP3 bạn có quyền sử dụng tại `public/sample.mp3`.

- `src/art.ts` vẽ nền sao và các hình thu nhỏ bằng Canvas.
- `src/easing.ts` tính chuyển động theo thời gian bài hát, giới hạn tốc độ lúc chuyển cảnh và làm mượt đồng hồ phát.\n- `src/camera.ts` tính đường đi và góc xoay camera theo thời gian của cả bài. Đổi câu giữ nguyên chuyển động của camera.
- `src/motion.ts` chiếu tọa độ 3D bằng toán học Three.js và dựng cảnh theo thời gian phát.
- `src/lyrics.ts` đọc và ghi LRC, xác định mốc từng từ và căn theo âm thanh.
- `src/track.ts` phân tích âm thanh, tìm lời trên LRCLIB và lưu các mốc đã căn cho bài mẫu.
- `src/main.ts` quản lý phát nhạc, không gian âm thanh, giao diện và ghi hình.


## Kiểm thử

Chạy `npm test` để kiểm tra bộ căn lời, quỹ đạo chữ và đồng hồ phát. Sau `npm run build`, đặt biến môi trường `CHROMIUM_PATH` trỏ đến Chrome hoặc Chromium và chạy `node tests/player.mjs` để kiểm tra bản ngoại tuyến. Bài thử tự tạo WAV và mô phỏng phản hồi LRCLIB.

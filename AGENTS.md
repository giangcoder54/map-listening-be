# GuideLingo

## TẠM THỜI từ 23/12/2026: database local là bản đầu tiên

Người dùng đã chốt: database local hiện tại được coi là bản đầu tiên, sẽ được đẩy nguyên lên server. Mục này thắng mọi quy định khác về migration, deploy và sao lưu, cho đến khi người dùng báo đã đẩy xong.

- Đổi cấu trúc hay dữ liệu thì sửa thẳng trên database local. Không bắt buộc file migration, file lùi, dòng trong `migration-order.txt`, hay bản sao lưu. File đã viết rồi thì giữ, không cần xóa.
- Không chạy migration lên server, không chạy `rehearse.sh`, `ship.sh`, `content_sync.mjs`, không viết code tương thích chỉ để phục vụ database cũ trên server.
- Không tự đẩy lên server. Chỉ làm khi người dùng ra lệnh.
- Dữ liệu người dùng trên server không cần giữ: người dùng đã chốt 23/12/2026 là chỉ có vài người vào làm bài thử, chưa có gì quan trọng. Khi có lệnh đẩy thì thay hẳn database server, không cần gộp về local. Quyết định Q1 (gộp dữ liệu người dùng) không còn áp dụng.

Khi làm việc về thiết kế lại hoặc refactor hệ thống nội dung và học tập GuideLingo, đọc D:/MapListeningProject/REFACTOR.md và các tài liệu được dẫn ở đó trước khi sửa. Nếu đang ở checkout web khác, ưu tiên REFACTOR.md tại checkout đó. Phạm vi công việc theo yêu cầu hiện tại của người dùng.

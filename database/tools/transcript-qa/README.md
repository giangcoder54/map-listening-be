# Diễn tập Video và Transcript

Chạy từ thư mục gốc backend bằng PowerShell. Stack có tên `guidelingo-transcript-qa` và chỉ mở Directus trên `127.0.0.1:18055`. PostgreSQL và Redis nằm trong mạng Docker của stack. Compose không đọc cấu hình API đang dùng và sử dụng volume riêng. Fixture sinh dữ liệu gồm 250 video, 100.000 dòng và 182.000 phụ đề. Directus phục vụ kiểm tra kết nối, còn bộ kiểm thử gọi trực tiếp hai handler Admin bằng Knex trên PostgreSQL thật. Stack không gắn extension, dữ liệu, upload hoặc thông tin thanh toán từ môi trường đang chạy.

```powershell
$file = 'database/tools/transcript-qa/compose.yml'
docker compose -f $file config --quiet
docker compose -f $file up -d
Invoke-RestMethod http://127.0.0.1:18055/server/health

Get-Content -Raw database/tools/transcript-qa/baseline.sql |
  docker compose -f $file exec -T db psql -X -U transcript_qa -d transcript_qa

Get-Content -Raw database/tools/transcript-qa/regression-schema.sql |
  docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
& extensions/custom/node_modules/.bin/esbuild.cmd extensions/custom/test/transcript.test.ts --bundle --platform=node --format=esm --outfile=extensions/custom/test/.out/transcript.test.mjs
docker compose -f $file cp extensions/custom/test/.out/transcript.test.mjs api:/tmp/transcript.test.mjs
docker compose -f $file exec -T api node --test /tmp/transcript.test.mjs
```

Để kiểm tra proxy Nuxt, chạy từ thư mục web rồi mở `http://127.0.0.1:13000/api/server/health` bằng trình duyệt. URL đích của cấu hình này dùng Directus trực tiếp, nên không thêm hậu tố `/api`.

```powershell
$env:NUXT_DIRECTUS_URL = 'http://127.0.0.1:18055'
node node_modules/nuxt/bin/nuxt.mjs dev --host 127.0.0.1 --port 13000
```

`baseline.sql` đo thời gian thực thi SQL và buffers trong giao dịch chỉ đọc. Hai truy vấn là đọc cửa sổ transcript và tải phụ đề một ngôn ngữ theo lô. Bộ đo này không đại diện cho p95 API Admin, mạng, UI hoặc tải đồng thời. Dùng cùng fixture và tài nguyên khi đối chiếu.

`docker compose -f $file down` dừng stack và giữ dữ liệu fixture cho lần chạy kế tiếp. Đợt code này chưa có migration. Nếu cần diễn tập quay lại hành vi cũ, dùng bản build trước thay đổi cho cả web và API trên bản thử riêng.

## Đề thi tuần đã cấp

Sau khi chuẩn bị schema hồi quy transcript ở trên, chạy các lệnh sau trên cùng stack QA. Test tạo đề tổng hợp trong giao dịch và rollback dữ liệu sau khi chạy.

```powershell
Get-Content -Raw database/tools/transcript-qa/weekly-schema.sql |
  docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
Get-Content -Raw database/migrations/2027-03-10_test_attempt_papers.sql |
  docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
& extensions/custom/node_modules/.bin/esbuild.cmd extensions/custom/test/weeklyPaper.test.ts --bundle --platform=node --format=esm --outfile=extensions/custom/test/.out/weeklyPaper.test.mjs
docker compose -f $file cp extensions/custom/test/.out/weeklyPaper.test.mjs api:/tmp/weeklyPaper.test.mjs
docker compose -f $file exec -T api node --test /tmp/weeklyPaper.test.mjs
```

Rollback tương ứng chỉ xóa bảng khi chưa có đề đã cấp. Nếu đã cấp đề, giữ bảng và giữ đường đọc bản ghim để các lượt mở tiếp tục được chấm đúng.

## Bản ghim Intensive

Chuẩn bị các schema QA ở hai mục trên rồi áp fixture Intensive, migration và trigger thử. Fixture chỉ mô phỏng các bảng cần cho hợp đồng đã cấp và cho đọc kết quả. Bộ test không mô phỏng phần thưởng lúc hoàn thành.

```powershell
foreach ($sql in @('database/tools/transcript-qa/intensive-schema.sql', 'database/migrations/2027-03-11_il_attempt_versions.sql')) {
  Get-Content -Raw $sql | docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
  if ($LASTEXITCODE -ne 0) { throw "QA SQL failed: $sql" }
}
'DROP TRIGGER IF EXISTS il_results_answer_text ON il_results; CREATE TRIGGER il_results_answer_text BEFORE INSERT OR UPDATE ON il_results FOR EACH ROW EXECUTE FUNCTION il_result_answer_text();' |
  docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
& extensions/custom/node_modules/.bin/esbuild.cmd extensions/custom/test/intensiveVersion.test.ts --bundle --platform=node --format=esm --outfile=extensions/custom/test/.out/intensiveVersion.test.mjs
docker compose -f $file cp extensions/custom/test/.out/intensiveVersion.test.mjs api:/tmp/intensiveVersion.test.mjs
docker compose -f $file exec -T api node --test /tmp/intensiveVersion.test.mjs
```

## Bản ghim Extensive và Hằng ngày

Sau khi chuẩn bị các schema ở trên, áp hai fixture và migration mới trên stack QA. Test Extensive chạy bước hoàn tất của một lượt làm lại. Test Hằng ngày chạy đến lúc đóng chặng, với thưởng được bỏ qua trong fixture.

```powershell
foreach ($sql in @(
  'database/tools/transcript-qa/extensive-schema.sql',
  'database/migrations/2027-03-12_el_attempt_versions.sql',
  'database/tools/transcript-qa/daily-content-schema.sql',
    'database/migrations/2027-03-13_plan_session_content.sql',
    'database/migrations/2027-03-22_question_delivery_versions.sql',
    'database/migrations/2027-03-26_level_issue_delivery.sql'
)) {
  Get-Content -Raw $sql | docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
  if ($LASTEXITCODE -ne 0) { throw "QA SQL failed: $sql" }
}
foreach ($test in @('extensiveVersion', 'dailyContent')) {
  & extensions/custom/node_modules/.bin/esbuild.cmd "extensions/custom/test/$test.test.ts" --bundle --platform=node --format=esm "--outfile=extensions/custom/test/.out/$test.test.mjs"
  if ($LASTEXITCODE -ne 0) { throw "QA build failed: $test" }
  docker compose -f $file cp "extensions/custom/test/.out/$test.test.mjs" "api:/tmp/$test.test.mjs"
  if ($LASTEXITCODE -ne 0) { throw "QA copy failed: $test" }
  docker compose -f $file exec -T api node --test "/tmp/$test.test.mjs"
  if ($LASTEXITCODE -ne 0) { throw "QA test failed: $test" }
}
```

## Duyệt transcript và kiểm toán nguồn video

Áp fixture và các migration theo thứ tự dưới đây vào stack QA đã chuẩn bị. Cơ sở dữ liệu trên môi trường diễn tập đủ schema chỉ cần migration, vì trigger nhập transcript đã có từ `2027-01-09_shared_lines_el.sql`.

```powershell
foreach ($sql in @(
  'database/tools/transcript-qa/video-pool-schema.sql',
  'database/migrations/2027-03-14_video_content_pool.sql',
  'database/migrations/2027-03-15_transcript_line_reviews.sql',
  'database/tools/transcript-qa/transcript-review-trigger.sql',
  'database/tools/transcript-qa/video-pool-audit.sql'
)) {
  Get-Content -Raw $sql | docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
  if ($LASTEXITCODE -ne 0) { throw "QA SQL failed: $sql" }
}
```

Biên dịch và chạy `transcript.test.ts` và `videoPool.test.ts` theo mẫu ở trên. Rollback theo thứ tự 03-15 rồi 03-14. Bản 03-15 giữ bản chờ bằng cách từ chối rollback khi có bản chưa xử lý. Bản 03-14 giữ bảng claim để lần bật lại vẫn nhớ video đã được dùng ở đâu.

## Guard ghi trực tiếp và đo handler đọc Transcript

Áp migration `2027-03-16_transcript_write_guard.sql` sau schema kiểm thử duyệt transcript. Chạy lại `transcript.test.ts` cùng các bộ kiểm thử bản ghim. Test sửa trực tiếp phải bị chặn và đường duyệt phải tiếp tục ghi được. Các script chia/gộp dòng có thể cần chuẩn bị đề xuất trong Admin trước khi áp lên nội dung đã phát hành.

```powershell
Get-Content -Raw database/tools/transcript-qa/handler-bench-schema.sql |
  docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U transcript_qa -d transcript_qa
& extensions/custom/node_modules/.bin/esbuild.cmd database/tools/transcript-qa/handler-bench.ts --bundle --platform=node --format=esm --outfile=extensions/custom/test/.out/handler-bench.mjs
docker compose -f $file cp extensions/custom/test/.out/handler-bench.mjs api:/tmp/handler-bench.mjs
docker compose -f $file exec -T api node /tmp/handler-bench.mjs
```

Bộ đo dùng handler đọc thật với PostgreSQL QA và phản hồi giả lập trong tiến trình Node. p50 và p95 không gồm HTTP hoặc thời gian dựng giao diện.

## Diễn tập schema đầy đủ qua Directus và Nuxt

Compose `full-compose.yml` dùng project `guidelingo-full-qa`, database `guidelingo_full_qa` và Directus localhost 18056. Chỉ dùng một bản lưu cục bộ đã được phép truy cập. Trích schema với `pg_restore --schema-only --no-owner --no-privileges`. Trích riêng dữ liệu của `schema_migrations` và `directus_migrations` với `--data-only -t <bảng>`. Hai bảng đó chỉ chứa sổ migration. Giữ file trích trong thư mục QA bị Git bỏ qua. Không nạp dữ liệu ứng dụng từ bản lưu.

1. Từ backend chạy `docker compose -f database/tools/transcript-qa/full-compose.yml up -d --wait db`. Phục hồi schema và sổ migration bằng `psql -v ON_ERROR_STOP=1 -U full_qa -d guidelingo_full_qa` trong container dịch vụ `db`. Nạp fixture trong một kết nối riêng để mặc định `search_path` trở lại `public`.
2. Chạy `database/tools/transcript-qa/full-migrate.ps1`, sau đó nạp `full-fixture.sql` một lần. Build `full-routes.ts` bằng esbuild với `--bundle --platform=node --format=esm` thành `index.js`. Đặt cạnh bản sao `full-endpoint-package.json` tên `package.json` rồi copy cả thư mục vào `api:/directus/extensions/guidelingo-full-qa` sau khi `docker compose create api`. Chạy `up -d api` và kiểm tra `/server/health`. Bundle chỉ đăng ký handler liên quan.
3. Chạy `node database/tools/transcript-qa/full-http.mjs --exercise --bench` từ backend. Kiểm tra nhập liệu bằng `full-import-check.sql` và `video-pool-audit.sql` trong cùng database QA.
4. Từ web đặt `NUXT_DIRECTUS_URL=http://127.0.0.1:18056` và chạy `node node_modules/nuxt/bin/nuxt.mjs dev --host 127.0.0.1 --port 13004`. Khi Nuxt sẵn sàng, chạy `node D:/map-listening-backend/database/tools/transcript-qa/full-browser.mjs` từ thư mục web. Script Edge chặn yêu cầu ngoài địa chỉ QA và dùng token chỉ tồn tại trong fixture cục bộ.

Thử rollback bảo toàn dữ liệu bằng cách chạy down migration của guard trong giao dịch SQL, kiểm tra liên kết các lượt, rồi `ROLLBACK`. Down migration bỏ bảng phiên bản phải bị từ chối khi có lượt đã ghim. Khởi động lại ứng dụng phiên bản cũ trên bản sao riêng là một bài diễn tập bổ sung.

### Ba luồng học và thi bổ sung

Trên stack schema đầy đủ đã có fixture Intensive, nạp `full-learning-fixture.sql` một lần rồi chạy `node database/tools/transcript-qa/full-learning-http.mjs` từ backend. Script dùng account QA riêng cho từng luồng và sửa nguồn trong project `guidelingo-full-qa` sau khi đã cấp bài. Chạy lại từ fixture sạch nếu muốn tái hiện một lần nữa. Tuyến thi được mở qua thi vượt cấp nên không cần đổi đồng hồ máy chủ.

### Ôn nghe theo nghĩa

Trên stack schema đầy đủ, dùng `full-migrate.ps1`, nạp `full-sense-fixture.sql` và `full-sense-listening-fixture.sql` một lần, rồi build lại extension `full-routes.ts`. Chạy `node database/tools/transcript-qa/full-sense-listening-http.mjs` với fixture sạch. Script dùng Directus QA thật và thêm lịch sử tổng hợp để kiểm tra ngưỡng mặc định. Hai video QA là định danh giả lập, cần nguồn audio thử đã xác minh để kiểm tra phát thật trong trình duyệt. Giao diện ở `/my-words/listening-review` sau khi khởi động Nuxt QA. Không thay các bảng lịch ôn cũ. Down migration chặn xóa dữ liệu khi đã có lượt ôn nghe.

### Biết nghĩa và bài thử trình duyệt

Áp migration `2027-03-19_learner_known_senses.sql` sau các fixture từ vựng ở trên. Biên dịch `extensions/custom/test/knownSense.test.ts` vào thư mục test bỏ qua bởi Git, copy vào container Directus của full QA và chạy với `node --test`. Test giữ mọi chỉnh sửa trong giao dịch rollback và kiểm tra biết bank nghĩa ngân hàng vẫn chọn được nghĩa bờ sông.

Từ workspace web, chạy `node D:/map-listening-backend/database/tools/transcript-qa/full-sense-review-browser.mjs` với Nuxt QA cổng 13004. Thêm `--audio-error` để thử lỗi phát. Script chặn mạng ngoài localhost và mô phỏng player YouTube, nên kiểm tra giao diện, HTTP và lưu kết quả nhưng không xác minh âm thanh thật. Dùng hai tài khoản tổng hợp riêng cho hai trường hợp.

### Hạn mức Sổ từ và kiểm kê câu hỏi

Áp `2027-03-20_learner_sense_lessons.sql` và chạy lại `knownSense.test.ts`. Test dùng hai nghĩa của bank, số lượt học theo cơ chế cũ, giới hạn ngày, gửi lặp và ví dụ sai nghĩa. Down migration từ chối bỏ bảng khi đã có lượt học theo nghĩa.

Chạy kiểm kê chỉ đọc từ backend với file compose dành cho full QA.

```powershell
$file = 'database/tools/transcript-qa/full-compose.yml'
Get-Content -Raw database/tools/transcript-qa/question-distribution-audit.sql |
  docker compose -f $file exec -T db psql -X -v ON_ERROR_STOP=1 -U full_qa -d guidelingo_full_qa
```

### Hai quyền phân phối clip

Nạp `full-clip-distribution-fixture.sql` một lần sau fixture chuẩn và trước migration 03-21 để kiểm tra chuyển clip đã ẩn. Chạy lại `full-migrate.ps1`, biên dịch `clipDistribution.test.ts` vào .out, copy vào API QA và chạy `node --test`. Bộ test chạy thao tác trong giao dịch hoàn tác. Sau khi cập nhật bundle `full-routes.ts` và health API đã ok, chạy `node database/tools/transcript-qa/full-clip-distribution-http.mjs` để kiểm tra quyền Admin và trang Kho của học viên qua HTTP. Script khôi phục cấu hình clip từ lúc bắt đầu.

Khi quay về từ 03-21, down migration yêu cầu hai tập clip ẩn còn trùng nhau. Nếu hai quyền đã khác, rollback dừng để giữ các quyết định phân phối. Khi bằng nhau, down migration phục hồi chỉ mục theo quyền ẩn cũ. Trong diễn tập QA, chạy thân down migration trong giao dịch ngoài và kết thúc bằng `ROLLBACK` để giữ schema hiện hành.

### Phiên bản câu đã giao trong Hằng ngày

Sau khi áp 03-22 lên full QA và cập nhật `full-routes.ts`, chạy `node database/tools/transcript-qa/full-question-delivery-http.mjs` từ backend. Script cần fixture Hằng ngày/Extensive, tạo câu và tài khoản tổng hợp riêng rồi dọn chúng sau khi chạy. Hai yêu cầu mở buổi song song phải dùng một phiên bản, buổi tiếp theo phải nhận đáp án sửa, buổi cũ vẫn chấm theo đáp án ban đầu. Script diễn tập down migration trong giao dịch hoàn tác và kiểm tra đã đưa nội dung của cả ba buổi trở lại bản JSON.

Khi quay ứng dụng về bản trước 03-22, dừng các tiến trình phục vụ Hằng ngày trước khi chạy down migration. Migration điền lại nội dung đã giao vào `plan_session_content` trước khi bỏ các bảng phiên bản.

### Lịch sử câu nghe hiểu trong Kho

Sau fixture clip Kho và migration 03-23, cập nhật bundle full QA rồi chạy `node database/tools/transcript-qa/full-bank-question-revisions-http.mjs`. Script tạo clip riêng, giữ bản trước khi sửa và kiểm tra đáp án mới, bản dịch ngoài form, sửa từ dữ liệu cũ và sự từ chối rollback khi đã có lịch sử. Mỗi lần chạy dùng một clip tổng hợp rồi dọn fixture đó.

Cùng bài thử mở lượt Kho trước khi sửa đáp án và đoạn phát. Lượt đã mở tiếp tục hiển thị, chấm và trả kết quả theo bản đã giao. Lượt mới thấy bản sửa. Bài thử cũng kiểm tra bản ghi lượt cũ chưa có bản ghim và chặn người dùng khác mở lượt đang làm.

Với fixture Hằng ngày/Extensive đã nạp, bài thử cũng mở buổi Hằng ngày cho cùng câu. Kiểm tra số bản biên tập khớp giữa hai kênh ở cả hai lần phát hành và buổi đã cấp vẫn chấm theo lựa chọn cũ. Trường hợp sửa trực tiếp câu nguồn phải giữ đúng nội dung đã giao và để trống tham chiếu phiên bản biên tập khi không khớp.

Áp 03-24 để chạy phần lưu nháp trong cùng bài thử. Nội dung nháp thiếu đáp án lưu được và bị từ chối khi phát hành. Chỉ Admin đọc được bản nháp. Cả Kho và Hằng ngày tiếp tục cấp bản đang phát hành cho đến khi Admin phát hành bản nháp. Down migration từ chối bỏ bảng khi còn bản nháp.

Áp 03-25 để chạy phần phát hành theo kênh. Bài thử phát hành Chỉ Kho, Chỉ Hằng ngày, rồi phát hành chung. Kiểm tra nội dung và đáp án theo từng kênh, số bản hiện hành trong Admin và việc rollback dừng khi còn lựa chọn theo kênh. Phát hành chung bỏ lựa chọn riêng của câu đó.

Áp 03-26 để bài thử kiểm tra báo lỗi Hằng ngày sau khi đổi phiên bản câu. Chi tiết Admin phải trả bản đã giao, đáp án học viên đã chọn và bản hiện hành khi hai bản khác nhau. Xóa bản ghim của buổi QA sau khi gửi báo lỗi để xác nhận hồ sơ báo lỗi vẫn giữ dữ liệu. Khi báo lỗi đã có ngữ cảnh bản giao, down migration từ chối bỏ cột này.

Bài thử cũng gửi báo lỗi từ lượt Kho sau khi hai kênh đã tách bản, kiểm tra quyền sở hữu lượt và đối chiếu với đúng bản hiện hành của Kho. Báo cáo vẫn đọc được sau khi xóa lượt thử. API dùng lại cột ngữ cảnh từ 03-26.

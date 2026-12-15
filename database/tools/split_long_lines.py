"""One-off (2026-12-15): transcript lines too long to follow on the video (over 120 characters), cut at a sentence or
clause, their vi-VN translation cut the same way. Same method as fix_merged_lines.py: a cut time is estimated from
the length of the text. Safe to run again: a line already cut is skipped."""
import json, os, subprocess, sys

def psql(sql):
    r = subprocess.run(['docker', 'exec', '-i', 'map-listening-db', 'sh', '-c', 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -v ON_ERROR_STOP=1'],
                       input=sql.encode('utf-8'), capture_output=True)
    if r.returncode: raise SystemExit(r.stderr.decode('utf-8'))
    return r.stdout.decode('utf-8')
q = lambda s: "'" + s.replace("'", "''") + "'"

# id prefix: (words each new line starts at, vi-VN of each new line, punctuation to add [(old, new)])
C = {
'2776b852': (["by giving"], ["Pháp mở rộng luật chống khủng bố vốn đã rộng,", "trao cho lực lượng thực thi pháp luật thêm quyền khám nhà"]),
'6f6c4c5b': (["and the European"], []),
'386c549f': (["to the concepts"], []),
'07496297': (["is creating"], ["một **sự hợp tác** quốc tế gọi là {{Event Horizon Telescope}}", "đang tạo ra một kính thiên văn tính toán lớn bằng Trái Đất,"]),
'0b1b6342': (["in order to"], []),
'b0dce6c5': (["to piece together"], []),
'1556ac26': (["are successful"], []),
'195ff331': (["revolving around"], ["Plutarch nhắc con tàu của Theseus như một ví dụ cho **câu đố hóc búa** của triết học:", "cái gì làm một vật vẫn là chính nó."]),
'3d107cc7': (["two large cities"], [], [("in 1944 two", "in 1944, two")]),
'ea2e4afc': (["of spreading"], []),
'3fbc772e': (["whose ultimate"], ["Capone và đồng bọn đã giấu nó qua việc đầu tư vào nhiều doanh nghiệp", "mà không thể chứng minh ai là chủ cuối cùng,"]),
'06223779': (["compared with"], []),
'a13266b8': (["to begin"], []),
'903331b7': (["but then with"], ["", "rồi khi HDR ghép nhiều khung ra mắt ở S9,"], [("blown out but", "blown out, but")]),
'e607ba39': (["at the same time"], [], [("disrepair at", "disrepair. at"), (". at", ", at")]),
'67ec1097': (["in the time"], []),
'3cde47e8': (["by selling"], []),
'50c15def': (["they had more"], [], [("government they", "government, they")]),
'3f5afa14': (["would only be"], []),
'28c55319': (["isn’t the best"], []),
'fed15a9b': (["and recruitment"], ["Nên hệ quả là khuyến khích sản xuất nhiều ma tuý hơn", "và tuyển thêm kẻ buôn, khiến ma tuý sẵn có hơn."]),
'5438d3e5': (["by strictly"], ["Chính phủ Mỹ cố ngăn sản xuất", "bằng cách siết chặt việc bán các hoá chất dùng để chế ra loại ma tuý này."]),
'0a943627': (["with some saying"], ["Tuy nhiên, có rất nhiều nghiên cứu xem mạng xã hội ảnh hưởng đến sức khoẻ tinh thần thế nào,", "một số nói nó có thể **gây nghiện** như cờ bạc."]),
'e05d6f4f': (["about the negative"], ["Các chuyên gia sức khoẻ ngày càng đồng ý", "về những tác động xấu lâu dài của việc dùng mạng xã hội lên sức khoẻ thanh thiếu niên."]),
'5a0dfad6': (["on BBC World"], ["Giáo sư Sridhar nói về những thách thức khi có một đứa con nghiện mạng xã hội", "trên chương trình Inside Science của BBC World Service."]),
'5c4ed811': (["continued to show"], []),
'5e4cd466': (["because according"], ["Neil: Quan niệm này có lẽ người Anh nên **đón nhận** nhiều hơn,", "vì theo nghiên cứu của Helen Russell,"]),
'66bcc111': (["began a legacy"], ["những nông dân thời đồ đá mới đầu tiên sống ở {{Lưỡi liềm Màu mỡ}}", "bắt đầu một **di sản** làm pho mát gần như cổ xưa ngang văn minh."]),
'5a982169': (["to surf some"], []),
'cccb81ba': (["is one of"], []),
'eec6709c': (["has to be repeated"], ["chu trình tín hiệu từ não đến sự co cơ", "càng cần lặp lại ít lần hơn để nâng một mức tạ nhất định."]),
'f6052d60': (["at the research"], ["nhưng từ 1.000 đến 5.000 người sống suốt cả năm", "ở các trạm nghiên cứu rải khắp lục địa."]),
'c65af3e1': (["around one of"], []),
'707851e5': (["are actually", "called delayed"], ["Khoảng 8% bệnh nhân được chẩn đoán mất ngủ mạn tính", "thật ra mắc một vấn đề di truyền ít gặp hơn,", "gọi là rối loạn pha ngủ muộn, hay DSPD."]),
'13e1fab1': (["has helped"], ["Một công nghệ gọi là phân tích văn bản ngôn ngữ", "đã giúp nhận ra bốn kiểu phổ biến như vậy trong ngôn ngữ **tiềm thức** của sự lừa dối."]),
'f5908322': (["and how the legacy"], ["Điều gì xảy ra với những người châu Phi đến được Thế giới Mới,", "và di sản của chế độ nô lệ vẫn ảnh hưởng đến con cháu họ hôm nay,"]),
'3b0797b9': (["within a radius"], ["Điều này có lẽ cho thấy không có nền văn minh ngoài hành tinh nào ở giai đoạn phát triển như chúng ta", "trong bán kính vài trăm năm ánh sáng."]),
'd8256f5a': (["is far rarer"], ["hay có thể sự tiến hoá ra trí tuệ đủ tạo được công nghệ **tinh vi**", "hiếm hơn nhiều so với ta tưởng."]),
'6b7e8d96': (["71% of"], [], [("500 USD 71%", "500 USD. 71%")]),
'c896ee72': (["Africa falling"], []),
'3b434f36': (["like precious"], []),
'1fba0550': (["is the type"], []),
'b15cf295': (["would make you"], []),
'b616161f': (["conversely"], ["", "**Ngược lại**, đây là một mỏ kim cương ở Cộng hòa Dân chủ Congo."], [("like these conversely", "like these. conversely")]),
'05105e75': (["is just not"], ["rằng cạnh tranh với hàng không tốn đồng nào ở một nước nghèo như DRC", "là chuyện không thể, chính trị gia nào cũng sẽ nói vậy."], [("possible as", "possible, as")]),
'833d1ecb': (["this is a very"], [], [("restrictions this", "restrictions. this")]),
'5dba2399': (["to weigh"], []),
'39bef47a': (["would create"], []),
'0b1e6d09': (["about what all"], ["Có thật là không còn cách nào để phá huỷ thông tin", "về việc tất cả hạt hạ nguyên tử của mình đang làm lúc này không?”"]),
'f2e6f24f': (["is to really look"], []),
'7ed4b810': (["for his work"], ["người đoạt giải Nobel Vật lý năm 2020", "nhờ công trình kết nối lỗ đen với thuyết tương đối rộng của Einstein."]),
'6c985502': (["in perceiving"], ["Có thể là vì loại **con ngươi** này đặc biệt hữu ích", "để nhìn vật ở khoảng cách tương đối ngắn mà những loài này thường săn."]),
'2211d87e': (["rather than"], []),
'e16546fb': (["are three times"], []),
'559066c4': (["why people should"], ["Bản đăng ký công ty liệt kê hết lý do", "vì sao nên đầu tư vào Úc thông qua công ty này."]),
'6be9cac8': (["with the same"], ["Nhờ vậy, các tổ chức Mỹ có thể cho Úc vay", "với niềm tin như khi cho IBM,"]),
'fd53356e': (["you would otherwise"], []),
'9651d58b': (["can dramatically"], ["Tuy nhiên, nghiên cứu cho thấy thêm dù chỉ một lượng đi bộ **vừa phải** vào thói quen hằng ngày", "cũng cải thiện sức khoẻ đáng kể."]),
'01a83761': (["the largest Hakuto"], ["Và theo Sách Kỷ lục Guinness,", "quả Hakuto lớn nhất từng được trồng là quả này, được trồng ở Nhật Bản."]),
'9726eaa2': (["on the other hand"], [], [("bureaucracy on the other hand", "bureaucracy. on the other hand,")]),
'02b4af60': (["Making poor", "For some"], [], [("population Making", "population. Making"), ("tactic For", "tactic. For")]),
'96d55d3a': (["at a time"], ["làm sao thuyết phục người ta chạy 26,2 dặm", "vào lúc họ còn chưa quen với từ \"marathon\"?"]),
'c307e096': (["due to becoming"], []),
'ec340443': (["as the average", "of reshaping"], []),
'76fceb56': (["aggressively"], []),
'8ab2d860': (["in the eyes"], ["cải cách chính sách đột ngột khiến vị thế chiến lược của dân du mục số", "trong mắt chính phủ Bồ Đào Nha bớt rõ ràng."]),
'acb94b18': (["as eligible"], ["không còn nhận chuyển vốn và đầu tư bất động sản", "là cách đủ điều kiện để nhận visa và quốc tịch sau này."]),
'59031bf0': (["is warranting"], []),
'6ac7fffe': (["as the closest"], []),
'bfd59ed4': (["as multinational"], []),
'93daa099': (["to benefit"], []),
'1af87ec7': (["continue to grow"], []),
'71036e3f': (["as the productive"], [], []),
'9d0ecd7f': (["advises people"], ["Và câu “Don’t judge a book by its cover”", "khuyên đừng đánh giá người khác chỉ qua vẻ ngoài."]),
'fb69f615': (["literally everybody"], [], [("about literally", "about. literally"), ("life its", "life, it's")]),
'7be6835b': (["are you looking"], [], [("behaviour are", "behaviour: are"), ("others are", "others? are")]),
'8dbb6124': (["in efforts"], ["Tuy nhiên, các chuyên gia không ngừng xây dựng công cụ", "để tăng khả năng thành công trong hệ thống khó đoán này."]),
}

# `--words`: the second batch, lines still over the standard of 18 words (split_over_18_words.txt: id~cuts~vi)
OVER = 'length(l.text) > 120'
if '--words' in sys.argv:
    OVER, C = "array_length(regexp_split_to_array(trim(l.text), '\\s+'), 1) > 18", {}
    for line in open(os.path.join(os.path.dirname(__file__), 'split_over_18_words.txt'), encoding='utf-8').read().splitlines():
        key, cuts, vi = line.split('~')
        vi = [x.strip() for x in vi.split(' / ')] if vi else []
        if key in C: C[key] = (C[key][0] + cuts.split('/'), vi or C[key][1])
        else: C[key] = (cuts.split('/'), vi)

rows = json.loads(psql("""SELECT coalesce(json_agg(json_build_object('id', l.id, 'v', l.source_video_id, 's', l.start_ms, 'e', l.end_ms, 'text', l.text, 'speaker', l.speaker,
  'used', (SELECT count(*) FROM il_sentences x WHERE x.line_id = l.id) + (SELECT count(*) FROM listening_clip_lines c WHERE c.line_id = l.id))), '[]')
  FROM video_lines l WHERE l.kind = 'sentence' AND %s AND left(l.id::text, 8) IN (%s)""" % (OVER, ','.join(q(k) for k in C))))
sql, done_lines, skipped = ['BEGIN;'], 0, []
for r in rows:
    key = r['id'][:8]
    anchors, vi = C[key][0], C[key][1]
    text = r['text']
    for old, new in (C[key][2] if len(C[key]) > 2 else []):
        text = text.replace(old, new)
    cuts = [text.find(a) for a in anchors]
    if r['used'] or any(c <= 0 for c in cuts) or cuts != sorted(cuts) or (vi and len(vi) != len(cuts) + 1):
        skipped.append(key); continue
    edges = [0] + cuts + [len(text)]
    parts = [text[a:b].strip() for a, b in zip(edges, edges[1:])]
    had = int(psql(f"SELECT count(*) FROM video_line_translations WHERE line_id = {q(r['id'])} AND languages_code = 'vi-VN'").strip())
    at = r['s']
    for i, part in enumerate(parts):
        end = r['e'] if i == len(parts) - 1 else r['s'] + round((r['e'] - r['s']) * edges[i + 1] / len(text))
        if i == 0:
            sql.append(f"UPDATE video_lines SET text = {q(part)}, end_ms = {end}, date_updated = now() WHERE id = {q(r['id'])};")
            sql.append(f"DELETE FROM video_line_translations WHERE line_id = {q(r['id'])};")
        else:
            speaker = q(r['speaker']) if r['speaker'] else 'NULL'
            sql.append(f"INSERT INTO video_lines (source_video_id, start_ms, end_ms, speaker, text, origin, kind) VALUES ({q(r['v'])}, {at}, {end}, {speaker}, {q(part)}, 'edit', 'sentence');")
        if had and vi and vi[i]:
            sql.append(f"""INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
              SELECT id, 'vi-VN', {q(vi[i])}, md5(text), 'ai' FROM video_lines WHERE source_video_id = {q(r['v'])} AND kind = 'sentence' AND start_ms = {at} AND text = {q(part)};""")
        at = end
    if had and not vi:
        raise SystemExit(f'{key} has a translation and none was given')
    done_lines += 1
sql.append('COMMIT;')
psql('\n'.join(sql))
print(f'cut {done_lines} lines, skipped {skipped}')

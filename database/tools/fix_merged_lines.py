"""One-off (2026-12-15): transcript lines where two sentences were stored as one, or a sentence lacked its comma.
Splits or re-punctuates video_lines and their vi-VN translation in the local database. No word timings exist, so a
split time is estimated from the length of the text. Safe to run again: a line already changed is skipped."""
import json, subprocess

def psql(sql):
    r = subprocess.run(['docker', 'exec', '-i', 'map-listening-db', 'sh', '-c', 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -v ON_ERROR_STOP=1'],
                       input=sql.encode('utf-8'), capture_output=True)
    if r.returncode: raise SystemExit(r.stderr.decode('utf-8'))
    return r.stdout.decode('utf-8')
q = lambda s: "'" + s.replace("'", "''") + "'"

# id prefix: [new text, ...] ; more than one = split. VI: the translation of each part, only where the line had one
EDITS = {
 '3b120d55': ["Check out the link below.", "And further to what I said before…"],
 '3df4412d': ["Then it hit me that nice lawns are pretty when they wake up freshly cut at dawn."],
 '47c2be58': ["Maybe they want to keep growing, but man’s too ignorant to stop mowing,"],
 '78864b5a': ['or eyes can see, so long lives this, and this gives life to thee."'],
 '56d479a9': ["crucial time. So if you are put under quarantine,"],
 '0abefa81': ["What remains from our past.", "We can look at our present in crispy 4K,"],
 'fb45710b': ["Calm down. It's, it's just a scratch."],
 '63f66917': ["Wah wah wah. You know, The Cramps,"],
 '9beebed9': ["the number of deaths is highly disputed, but probably lies in the thousands"],
 'f4e9071a': ["Scenario 2: Humans will leave Earth.", "We went from humans worshipping the moon,"],
 '9bd900df': ["Captain, it's Sam."],
 '7f131639': ["Oh, look, it's the first time I've seen my book in a store."],
 'e1c181c5': ["need - cannot be used continuously.", "You cannot say 'I am needing...',"],
 '6cfa7c80': ["where you can play for an even bigger prize. And Jim?"],
 '73dcdb50': ["This is the Democratic Republic of the Congo.", "This central African nation is the poorest country in the world with a nominal"],
 'ad916660': ["and very scarce access to food.", "This is the highest rate of absolute poverty in the world."],
 '3d059b5b': ["oil and natural gas.", "So where did this all go so wrong?"],
 'f49e5dc8': ["We have met people who've quit their job and suddenly done something else.", "It hardly ever works."],
 '7b0250b8': ["How Dead Proteins Make Life.", "Now that we have some basic principles,"],
 '96fea755': ["How Dumb Things are Smart Together.", "We need another analogy,"],
 '46a8635f': ["1) And at number 1 is the Colosseum.", "This mighty structure is one of the most renowned"],
 '1452e504': ["Runaway inflation is never good, but in Australia this was a major problem."],
 '970b5a01': ["you know, Genmoji. And Genmoji, of course."],
 '4b74bae5': ["so you get your ticket, and then you give your ticket to them"],
 '012ec6d6': ["and we are now in the restaurant.", "This is kind of a dark dungeon cave feeling restaurant."],
 'a4db6bf8': ["but it's beautiful.", "They just have like giant chunks of chashu in there,"],
 'efeed7e3': ["I think you need to stir that around.", "There are bean sprouts in here as well."],
 '88ee6d8e': ["and there's corn as well.", "Oh, that's flaming hot."],
 'b4c45c04': ["but the sichuan pepper is incredibly strong.", "That just like tingles all the way down your throat."],
 '33b66194': ["I'm going in for that egg.", "Oh yeah"],
 'c82b999e': ["and numb right now.", "It is an amazing feeling,"],
 '1cbe1e7d': ["No, no, Ying. It's super, super hot."],
 'f703ecae': ["where you almost can't control your mouth. You know"],
 '5f12c619': ["that's for sure.", "Oh wow,"],
 'fe0fad74': ["though. It's hard to control my mouth right now.", "I'm getting some tears."],
 'bb916637': ["that you need a steak knife to chop it up.", "It's almost like daunting to look at it like this,"],
 'ab2918de': ["but then when you take a bite of it, it's just amazing how it just falls apart in your mouth"],
 'c536f5ac': ["It just falls apart.", "And even though I can't feel anything in my mouth,"],
 '1d45bda0': ["I can feel the tenderness at that pork.", "You gotta keep up your endurance,"],
 '5b4e7b3e': ["I don't think I'm gonna lick out this bowl, but I am at the bottom."],
 '22df979a': ["like ten times strength fizzy soda, and it just like tingles throughout your whole insides,"],
 '3e362934': ["and that's what it's like.", "But the flavor was amazing,"],
 '4c07c81a': ["the actual ramen itself is incredible.", "It's mind-blowing flavor,"],
 'a2b51c42': ["after you're done. And it has a little,"],
 '388e280c': ["and another costs like transportation.", "You might end up having less money than before"],
 '9e48dcec': ["which people can lift themselves up.", "But even if UBI is the better model,"],
 'b10b3005': ["While every extra dollar going to high-income Americans would add only 39 cents.", "There would still be very rich"],
 '64160a70': ["that we don't know yet.", "There needs to be a lot more research, more and bigger test runs"],
 '20a34e6a': ["And you enable us to spend more time on them.", "Kurzgesagt would truly not be what it is today without your help.", "You help us stay independent,"],
 'c952fc17': ["our bodies and minds are fundamentally the same they were 50,000 years ago.", "We are still biologically fine-tuned to being with each other."],
 '83e51a70': ["Thu-Huong Ha. You know,"],
 'ae0cefc6': ["with today's technology, there are a lot of things we can do extremely quickly."],
 'e26d78a5': ["or join us in our subreddit.", "This video is part of a series about climate change supported by Breakthrough Energy,"],
 '4f548cdc': ["The Damage that leads to Cancer.", "We are simplifying, but roughly,"],
}
VI = {
 'e1c181c5': ["need, không dùng ở dạng **tiếp diễn**.", "Không thể nói \"I am needing...\","],
 'f49e5dc8': ["Tụi mình từng gặp người nghỉ việc cái rụp đi làm chuyện khác.", "Hiếm khi nào êm."],
 '46a8635f': ["1) Và ở vị trí số 1 là Đấu trường Colosseum.", "Công trình hùng vĩ này là một trong những danh thắng nổi tiếng và biểu tượng nhất thế giới,"],
 'a4db6bf8': ["mà còn rất đẹp.", "Có những miếng {{chashu}} to đùng ở trong,"],
 'efeed7e3': ["Mình nghĩ phải khuấy lên.", "Trong này còn có giá đỗ."],
 '88ee6d8e': ["và còn có cả bắp nữa.", "Ôi, nóng như lửa."],
 'b4c45c04': ["nhưng tiêu Tứ Xuyên thì mạnh kinh khủng.", "Nó **tê rần** suốt từ cổ họng xuống."],
 '33b66194': ["mình sẽ ăn quả trứng.", "Ôi tuyệt."],
 'c82b999e': ["và **tê** luôn.", "Cảm giác rất tuyệt,"],
 '5f12c619': ["chắc chắn là vậy.", "Ôi chà,"],
 '388e280c': ["và một khoản khác như tiền đi lại.", "Bạn có thể cuối cùng có ít tiền hơn trước."],
 '9e48dcec': ["để người ta tự vươn lên.", "Nhưng dù UBI là mô hình tốt hơn, liệu nó có khả thi về kinh tế không?"],
 '4f548cdc': ["Tổn thương dẫn tới ung thư.", "Ta đang đơn giản hoá, nhưng đại khái,"],
}

rows = json.loads(psql("""SELECT coalesce(json_agg(json_build_object('id', l.id, 'v', l.source_video_id, 's', l.start_ms, 'e', l.end_ms, 'text', l.text, 'speaker', l.speaker, 'origin', l.origin,
  'il', (SELECT count(*) FROM il_sentences x WHERE x.line_id = l.id), 'clips', (SELECT count(*) FROM listening_clip_lines c WHERE c.line_id = l.id))), '[]')
  FROM video_lines l WHERE l.kind = 'sentence' AND left(l.id::text, 8) IN (%s)""" % ','.join(q(k) for k in EDITS)))
norm = lambda s: ''.join(c for c in s.lower() if c.isalnum())
sql, split, fixed, skipped = ['BEGIN;'], 0, 0, []
for r in rows:
    key = r['id'][:8]
    parts = EDITS[key]
    # only punctuation and capitals may differ: anything else means the line was already changed
    if norm(''.join(parts)) != norm(r['text']) or parts == [r['text']]:
        skipped.append(key); continue
    if len(parts) > 1 and (r['il'] or r['clips']):
        skipped.append(key + ' (used by a lesson)'); continue
    total, at, done = sum(len(p) for p in parts), r['s'], 0
    had = int(psql(f"SELECT count(*) FROM video_line_translations WHERE line_id = {q(r['id'])} AND languages_code = 'vi-VN'").strip())
    for i, text in enumerate(parts):
        done += len(text)
        end = r['e'] if i == len(parts) - 1 else r['s'] + round((r['e'] - r['s']) * done / total)
        if i == 0:
            sql.append(f"UPDATE video_lines SET text = {q(text)}, end_ms = {end}, date_updated = now() WHERE id = {q(r['id'])};")
            # one line, only punctuation changed: its translations still fit
            if len(parts) == 1:
                sql.append(f"UPDATE video_line_translations SET source_hash = md5({q(text)}), date_updated = now() WHERE line_id = {q(r['id'])} AND source_hash = md5({q(r['text'])});")
            else:
                sql.append(f"DELETE FROM video_line_translations WHERE line_id = {q(r['id'])} AND languages_code <> 'vi-VN';")
        else:
            speaker = q(r['speaker']) if r['speaker'] else 'NULL'
            sql.append(f"INSERT INTO video_lines (source_video_id, start_ms, end_ms, speaker, text, origin, kind) VALUES ({q(r['v'])}, {at}, {end}, {speaker}, {q(text)}, 'edit', 'sentence');")
        vi = VI.get(key) if len(parts) > 1 and had else None
        if vi:
            sql.append(f"""INSERT INTO video_line_translations (line_id, languages_code, text, source_hash, origin)
              SELECT id, 'vi-VN', {q(vi[i])}, md5(text), 'ai' FROM video_lines WHERE source_video_id = {q(r['v'])} AND kind = 'sentence' AND start_ms = {at} AND text = {q(text)}
              ON CONFLICT (line_id, languages_code) DO UPDATE SET text = EXCLUDED.text, source_hash = EXCLUDED.source_hash, date_updated = now();""")
        at = end
    split, fixed = split + (len(parts) > 1), fixed + (len(parts) == 1)
sql.append('COMMIT;')
psql('\n'.join(sql))
print(f'split {split}, re-punctuated {fixed}, skipped {skipped}, not found {sorted(set(EDITS) - {r["id"][:8] for r in rows})}')

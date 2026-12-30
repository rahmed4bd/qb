# topic_map.sql জেনারেটর — curriculum_map.py-এর MAP/TREE থেকে (v2)
# লিগ্যাসি-ইন্টিগ্রেশন: অরিজিনাল সিডের ৫-রুট (275/320/340/343/421) পুনঃব্যবহৃত হয়
#   — তাই প্যারেন্ট ও টপিক-রেফারেন্স সব (subject_id, name)-সাবকোয়েরি-ভিত্তিক
# পরীক্ষা-ভিত্তি পুরনো টপিক 528–552 বাদ-যাচাই c11-verify-তে।
import hashlib, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import curriculum_map as CM
from collections import Counter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "topic_sql")
os.makedirs(OUT, exist_ok=True)

def q(s):
    return "'" + s.replace("'", "''") + "'"

rows = CM.validate()  # (src, num, sid, root, leaf, md5stem)

dup = [k for k, c in Counter(r[5] for r in rows).items() if c > 1]
print("স্টেম-md5 ডুপ্লিকেট:", len(dup), "(মোকাবিলা: (md5,subject_id)-জোড়া-ডিসঅ্যাম্বিগুয়েশন)")

# লিগ্যাসি-রুট (DB-তে আগেই আছে; পুনঃব্যবহৃত) — DB-প্রাপ্ত id
LEGACY_ROOT_IDS = {
    (15, "ব্যাকরণ"): 320, (16, "Grammar"): 421, (16, "Vocabulary"): 340,
    (16, "Literature"): 275, (18, "ইতিহাস"): 343,
}
# লিগ্যাসি-চিলড্রেনের সাথে নাম-সংঘর্ষ (DB-প্রাপ্ত): এই লিফ-নামগুলোর ইনসার্ট স্কিপ হবে,
# আপডেট-সাবকোয়েরি লিগ্যাসি-id-তেই যাবে: বানান→370, সন্ধি→393, Preposition→422

# রুট-তালিকা (id পরিকল্পিত; লিগ্যাসি-রুটের পরিকল্পিত id অব্যবহৃত থাকবে)
root_ids, leaf_ids = {}, {}
nid = 600
for sid in sorted(CM.TREE):
    for root, leaves in CM.TREE[sid]:
        root_ids[(sid, root)] = nid; nid += 1
        for i, lf in enumerate(leaves, 1):
            leaf_ids[(sid, root, lf)] = nid; nid += 1
assert nid == 687, nid

def ins_root(tid, sid, name, so):
    return (f"INSERT INTO topics (id, subject_id, parent_id, name, sort_order) "
            f"SELECT {tid}, {sid}, NULL, {q(name)}, {so} "
            f"WHERE NOT EXISTS (SELECT 1 FROM topics WHERE subject_id = {sid} AND name = {q(name)});")

def ins_leaf(tid, sid, rootname, leafname, so):
    parent = f"(SELECT id FROM topics WHERE subject_id = {sid} AND name = {q(rootname)})"
    return (f"INSERT INTO topics (id, subject_id, parent_id, name, sort_order) "
            f"SELECT {tid}, {sid}, {parent}, {q(leafname)}, {so} "
            f"WHERE NOT EXISTS (SELECT 1 FROM topics c WHERE c.parent_id = {parent} AND c.name = {q(leafname)});")

# c01: রুট-ইনসার্ট (আইডেম্পোটেন্ট; লিগ্যাসি-রুট স্কিপ হবে) + লিগ্যাসি-রুট সর্ট-ফিক্স
root_stmts = []
for sid in sorted(CM.TREE):
    for i, (root, _) in enumerate(CM.TREE[sid], 1):
        root_stmts.append(ins_root(root_ids[(sid, root)], sid, root, i))
root_fixups = [
    f"UPDATE topics SET sort_order = 1 WHERE id = {LEGACY_ROOT_IDS[(15, 'ব্যাকরণ')]};   -- ব্যাকরণ/15",
    f"UPDATE topics SET sort_order = 1 WHERE id = {LEGACY_ROOT_IDS[(16, 'Grammar')]};  -- Grammar/16",
    f"UPDATE topics SET sort_order = 2 WHERE id = {LEGACY_ROOT_IDS[(16, 'Vocabulary')]}; -- Vocabulary/16",
    f"UPDATE topics SET sort_order = 3 WHERE id = {LEGACY_ROOT_IDS[(16, 'Literature')]}; -- Literature/16",
    f"UPDATE topics SET sort_order = 1 WHERE id = {LEGACY_ROOT_IDS[(18, 'ইতিহাস')]};   -- ইতিহাস/18",
]

leaf_stmts = []
for sid in sorted(CM.TREE):
    for root, leaves in CM.TREE[sid]:
        legacy = (sid, root) in LEGACY_ROOT_IDS
        for i, lf in enumerate(leaves, 1):
            so = 100 + i if legacy else i  # লিগ্যাসি-চিলড্রেনের পরে বসাও
            leaf_stmts.append(ins_leaf(leaf_ids[(sid, root, lf)], sid, root, lf, so))

setval = ("SELECT setval(pg_get_serial_sequence('topics','id'), "
          "(SELECT MAX(id) FROM topics));")

# c05 যাচাই: ৬৫-লিফ-নামের প্রতিটি আমার ২২-রুট-স্কোপে ঠিক ১-রো? (অ্যামবিগুইটি-গার্ড)
ROOT_PAIRS = ",".join(f"({sid},{q(root)})" for sid in sorted(CM.TREE) for root, _ in CM.TREE[sid])
LEAF_PAIRS = sorted({(r[2], r[4]) for r in rows})
leaf_vals = ",".join(f"({sid}::int,{q(lname)})" for sid, lname in LEAF_PAIRS)
precheck = (
    "SELECT v.sid, v.lname, count(*) AS n FROM (VALUES " + leaf_vals + ") AS v(sid, lname) "
    "JOIN topics t ON t.subject_id = v.sid AND t.name = v.lname "
    "JOIN topics r ON r.id = t.parent_id "
    "WHERE (r.subject_id, r.name) IN (" + ROOT_PAIRS + ") "
    "GROUP BY v.sid, v.lname HAVING count(*) <> 1;")
# প্রত্যাশা: 0 রো (প্রতিটি পেয়ার স্কোপে ঠিক ১-রো; লিগ্যাসি 370/393/422 ধরা পড়বে)

# আপডেট: (md5, subject_id, লিফ-নাম) → topic_id; সাবকোয়েরি ২২-রুট-স্কোপে সীমাবদ্ধ
# (লিগ্যাসি ফ্ল্যাট-রুটের একই-নামের টপিক 267/273/276/291/297/302 ইত্যাদি বাদ পড়বে)
# আপডেট-কী: (md5, subject_id, লিফ-নাম) — ৩০০-রো
pairs = Counter((r[5], r[2]) for r in rows)
assert all(v == 1 for v in pairs.values()), "অভিন্ন (md5,subject_id) জোড়া আছে"
vals = ",".join(f"({q(r[5])},{r[2]}::int,{q(r[4])})" for r in rows)

verify = (
    "SELECT (SELECT count(*) FROM questions) AS total_q, "
    "(SELECT count(*) FROM questions WHERE topic_id IS NULL) AS null_topic, "
    "(SELECT count(*) FROM questions q JOIN topics t ON t.id = q.topic_id "
    " JOIN topics r ON r.id = t.parent_id WHERE (r.subject_id, r.name) IN (" + ROOT_PAIRS + ")) AS on_tree_leaves, "
    "(SELECT count(*) FROM topics WHERE id BETWEEN 600 AND 686) AS new_topics_rows, "
    "(SELECT count(*) FROM questions WHERE topic_id BETWEEN 528 AND 552) AS still_on_old;")

# চূড়ান্ত গার্ডেড-আপডেট (_qmap-ভিত্তিক; রিপ্লে-সেফ):
#   শুধু পুরনো-পরীক্ষা-টপিকে থাকা/null আমার-প্রশ্নে (লিগ্যাসি পেপার-যুক্ত বাদ)
final_update = (
    "UPDATE questions q\n"
    "SET topic_id = (SELECT t.id FROM topics t JOIN topics r ON r.id = t.parent_id\n"
    "                WHERE t.subject_id = m.sid AND t.name = m.lname\n"
    "                  AND (r.subject_id, r.name) IN (" + ROOT_PAIRS + "))\n"
    "FROM _qmap m\n"
    "WHERE m.k = md5(q.text) AND m.sid = q.subject_id\n"
    "  AND (q.topic_id BETWEEN 528 AND 552 OR q.topic_id IS NULL)\n"
    "  AND (NOT EXISTS (SELECT 1 FROM paper_questions pq WHERE pq.question_id = q.id)\n"
    "       OR EXISTS (SELECT 1 FROM paper_questions pq WHERE pq.question_id = q.id AND pq.paper_id = 9));\n"
    "-- id 900 ('ফিকা কমলা রং… অর্থ কী?') DB-টেক্সট পার্সড-স্টেম থেকে সামান্য ভিন্ন (স্পেস),\n"
    "-- তাই md5-ম্যাচ হয় না — id-ধরে সরাসরি শব্দভাণ্ডারে:\n"
    "UPDATE questions SET topic_id = (SELECT id FROM topics WHERE subject_id = 15 AND parent_id = "
    "(SELECT id FROM topics WHERE subject_id = 15 AND name = 'ব্যাকরণ') AND name = 'শব্দভাণ্ডার') "
    "WHERE id = 900;")

qmap_sql = (
    "CREATE TABLE IF NOT EXISTS _qmap (k text, sid int, lname text);\n"
    "DELETE FROM _qmap;\n"
    "INSERT INTO _qmap (k, sid, lname) VALUES " + vals + ";")

chunks = [
    ("c01_roots.sql",   "\n".join(root_stmts + root_fixups) + "\n"),
    ("c02_leaves_a.sql", "\n".join(leaf_stmts[:24]) + "\n"),
    ("c03_leaves_b.sql", "\n".join(leaf_stmts[24:48]) + "\n"),
    ("c04_leaves_c.sql", "\n".join(leaf_stmts[48:]) + "\n"),
    ("c05_qmap.sql",     qmap_sql + "\n"),
    ("c06_final_update.sql", final_update + "\n"),
    ("c07_verify.sql", verify + "\n"),
    ("c08_setval.sql", setval + "\n"),
]
for fn, content in chunks:
    with open(os.path.join(OUT, fn), "w", encoding="utf-8") as f:
        f.write(content)

canon = ("-- কারিকুলাম-টপিক ম্যাপ: ৫০তম+৫১তম বিসিএস ৩০০ প্রশ্ন → চ্যাপ্টার/উপ-টপিক (রিপ্লে-সেফ)\n"
         "-- ২২-রুট + ৬৫-লিফ; নতুন id 600–686 (ইন্টারলিভড), লিগ্যাসি-রুট 275/320/340/343/421 পুনঃব্যবহৃত;\n"
         "-- নাম-সংঘর্ষ-লিফ (বানান→370, সন্ধি→393, Preposition→422) লিগ্যাসি-id-তে রি-পয়েন্ট;\n"
         "-- আপডেট গার্ড: শুধু 528–552/null আমার-প্রশ্ন (লিগ্যাসি পেপার-যুক্ত 571/573 অস্পৃশ্য);\n"
         "-- পরীক্ষা-ভিত্তি টপিক 528–552 ইউজার-অনুমোদিতভাবে বাদ (2026-12-29) — DELETE রিপ্লে-দরকার নেই,\n"
         "--   নতুন-DB-তে ওগুলো আসেই না; লিগ্যাসি ফ্ল্যাট-ট্যাক্সোনমি আপাতত রাখা হয়েছে (ইউজার-সিদ্ধান্ত)\n"
         + "\n".join(c for _, c in chunks))
with open(os.path.join(OUT, "topic_map.sql"), "w", encoding="utf-8") as f:
    f.write(canon)

print("রুট-স্টেটমেন্ট:", len(root_stmts), "+ ফিক্সআপ:", len(root_fixups),
      "| লিফ:", len(leaf_stmts), "| ফাইনাল-আপডেট + id900 + verify + setval")
for fn, _ in chunks:
    print(fn, os.path.getsize(os.path.join(OUT, fn)), "bytes")

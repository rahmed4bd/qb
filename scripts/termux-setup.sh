#!/data/data/com.termux/files/usr/bin/bash
# qb — বাংলা প্রশ্নব্যাংক: Termux থেকে GitHub-এ তোলার সেটআপ
#
# চালান:  bash scripts/termux-setup.sh
#
# কী করে:
#   ১. git, gh, unzip ইনস্টল করে (একবার)
#   ২. ফোনের ডাউনলোড ফোল্ডার থেকে qb-code.zip খুঁজে নিয়ে ~/qb-তে খোলে
#   ৩. git দিয়ে প্রথম ভার্সন জমা দেয়
#   ৪. GitHub-এ লগইন করে ‘qb-bangla-question-bank’ নামে পাবলিক রিপো খুলে কোড তোলে
#
# মনে রাখবেন: gh auth login করার সময় পাওয়া কোডটা ব্রাউজারে বসাতে হবে।
set -euo pipefail

REPO_NAME="qb-bangla-question-bank"
ZIP_URL="https://drive.google.com/file/d/1dIF3rzet9_YFq5w7NA8-wwGLZnm7hfW1/view"

echo "=== qb সেটআপ (Termux) ==="
echo

# ১. প্রয়োজনীয় প্যাকেজ
if ! command -v gh >/dev/null 2>&1; then
  echo "প্রয়োজনীয় প্যাকেজ ইনস্টল হচ্ছে (একটু সময় লাগবে)..."
  pkg update -y
  pkg install -y git gh unzip
else
  echo "git, gh, unzip — আগেই আছে।"
fi

# ২. ফোনের ফাইল অ্যাক্সেস
echo "ফোনের ফাইল অ্যাক্সেসের অনুমতি চাইছি..."
termux-setup-storage >/dev/null 2>&1 || true
sleep 2

# ৩. কোডের জিপ খুঁজুন
echo
echo "qb-code.zip খুঁজছি..."
ZIP=""
for p in /sdcard/Download/qb-code.zip "$HOME/qb-code.zip" /sdcard/Downloads/qb-code.zip; do
  if [ -f "$p" ]; then ZIP="$p"; break; fi
done

if [ -z "$ZIP" ]; then
  echo
  echo "জিপ পাওয়া যায়নি। ফোনের ব্রাউজারে এই লিঙ্কটা খুলে ডাউনলোড করুন:"
  echo "  $ZIP_URL"
  echo "তারপর এই স্ক্রিপ্টটা আবার চালান।"
  exit 1
fi
echo "পেয়েছি: $ZIP"

# ৪. ~/qb-তে খুলুন
mkdir -p "$HOME/qb"
cd "$HOME/qb"
if [ ! -f package.json ]; then
  echo "কোড খুলছি..."
  unzip -o "$ZIP" >/dev/null
fi
echo "কোড প্রস্তুত: $HOME/qb"

# ৫. git
git init -q
git config user.name "qb"
git config user.email "qb@users.noreply.github.com"
git add -A
if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  git commit -q -m "qb: বাংলা প্রশ্নব্যাংকের প্রথম ভার্সন"
  echo "প্রথম ভার্সন জমা হয়েছে (git)।"
fi

# ৬. GitHub-এ লগইন
echo
echo "GitHub-এ লগইন করুন (প্রথমবার)।"
echo "  ‘Login with a web browser’ বেছে নিন, পাওয়া কোডটা ব্রাউজারে বসান,"
echo "  তারপর এখানে ফিরে আসুন।"
gh auth login

# ৭. রিপো খুলে তুলুন
echo
echo "রিপো খুলে কোড তুলছি..."
gh repo create "$REPO_NAME" --public --source "$HOME/qb" --push

echo
echo "=== শেষ ==="
echo "রিপোর ঠিকানা:"
gh repo view --json url -q .url 2>/dev/null || true
echo
echo "এই ঠিকানাটা আমাকে জানান — আমি Vercel-এ ডেপ্লয় করে দেব।"

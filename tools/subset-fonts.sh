#!/bin/sh
# 介面文字改變後執行：重新從 Google Fonts 下載只含用到字元的字型子集。
set -e
cd "$(dirname "$0")/.."
CH=$(node -e '
const fs=require("fs");
const src=["index.html","app.js","engine.js"].map(f=>fs.readFileSync(f,"utf8")).join("");
const set=new Set([...src].filter(c=>/[　-鿿＀-￯]/.test(c)));
"０１２３４５６７８９0123456789/／・！，。：「」？".split("").forEach(c=>set.add(c));
process.stdout.write([...set].join(""));')
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"
fetch() {
  url=$(curl -s -A "$UA" -G "https://fonts.googleapis.com/css2" --data-urlencode "family=$1" --data-urlencode "text=$CH" | grep -o 'https://[^)]*' | head -1)
  curl -s -o "assets/fonts/$2" "$url" && echo "$2 updated"
}
fetch "LXGW WenKai TC:wght@700" kai.woff2
fetch "Huninn" round.woff2
fetch "Noto Sans TC:wght@500" sans-500.woff2
fetch "Noto Sans TC:wght@700" sans-700.woff2

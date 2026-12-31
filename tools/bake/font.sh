#!/bin/sh
# 從 Chiron GoRound TC（OFL）取出遊戲用到的字：tools/bake/font.sh 原始字型.ttf
cd "$(dirname "$0")/../.." || exit 1
cat game/scripts/*.gd game/assets/data.json tools/bake/data.js | python3 -c "import sys; print(''.join(sorted(set(sys.stdin.read()) | {chr(c) for c in range(32, 127)} | set('，。！？：、　'))))" > /tmp/chars.txt
for w in heavy:900 bold:700; do
  fonttools varLib.instancer "$1" wght=${w#*:} -o /tmp/inst.ttf -q && pyftsubset /tmp/inst.ttf --text-file=/tmp/chars.txt --output-file=game/assets/font/${w%:*}.ttf --layout-features='kern' --no-hinting
done

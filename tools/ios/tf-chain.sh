#!/bin/bash
# 用法：先 git tag testflight-<日期>-<n> && git push origin <那个标签>，再 bash tools/ios/tf-chain.sh <那个标签> <前缀，比如 b14>
# 等 TestFlight 上传（标签 $1）跑完 → 读出包号 → 交给 tf-await.sh 等苹果处理完再放进 Friends（标签前缀 $2）
R=dqq12125-glitch/private-note-
TAG="$1"; PRE="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE/../.." || exit 1
id=""
for i in $(seq 1 40); do
  id=$(gh run list --repo $R --workflow ios-testflight.yml --limit 10 --json databaseId,headBranch --jq ".[] | select(.headBranch==\"$TAG\") | .databaseId" | head -1)
  [ -n "$id" ] && break
  sleep 15
done
[ -z "$id" ] && { echo "没找到 $TAG 的上传"; exit 1; }
gh run watch "$id" --repo $R --exit-status --interval 60 > /dev/null 2>&1
echo "testflight: $(gh run view "$id" --repo $R --json conclusion --jq .conclusion)"
code=$(gh run view "$id" --repo $R --log 2>/dev/null | grep -o "ECHO_VERSION_CODE: [0-9]*" | head -1 | grep -o "[0-9]*")
echo "ECHO_VERSION_CODE: $code"
[ -z "$code" ] && exit 1
sleep 300
bash "$HERE/tf-await.sh" "$code" "$PRE"

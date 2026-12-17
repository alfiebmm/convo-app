#!/bin/zsh
# Copy marketing-v2/site into the Next app at public/home-v2/ with paths rewritten for convoapp.com.au.
set -e
WS="$HOME/.openclaw/workspace/convo-app"
SRC="$WS/marketing-v2/site"; DST="$WS/public/home-v2"
rsync -aL --delete --exclude raw "$SRC/" "$DST/"
sed -i '' \
  -e 's#href="styles.css"#href="/home-v2/styles.css"#' \
  -e 's#src="app.js"#src="/home-v2/app.js"#' \
  -e 's#"assets/#"/home-v2/assets/#g' \
  -e 's#https://glasshousehq.com.au/convo-v2/assets/#https://convoapp.com.au/home-v2/assets/#g' \
  -e 's#content="https://glasshousehq.com.au/convo-v2/"#content="https://convoapp.com.au/"#' \
  -e 's#<meta property="og:url"#<link rel="canonical" href="https://convoapp.com.au/">\n<meta property="og:url"#' \
  "$DST/index.html"
echo "synced → public/home-v2 ($(ls "$DST" | wc -l | tr -d ' ') entries)"

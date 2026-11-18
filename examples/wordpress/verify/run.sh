#!/bin/sh
# Checks that a scheduled post waits for a visit: WordPress 7.1.4 in WordPress Playground.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
port=9488
site="http://127.0.0.1:$port"

npx -y @wp-playground/cli@3.1.65 server --wp=7.1.4 --port "$port" \
  --mount="$here:/wordpress/wp-content/mu-plugins" >/dev/null 2>&1 &
server=$!
trap 'kill "$server"' EXIT
until curl -sf "$site/?observe=ping" >/dev/null; do sleep 2; done

post=$(curl -s "$site/?observe=schedule&in=60" | sed 's/.*"post":\([0-9]*\).*/\1/')
echo "Scheduled post $post, due in 60 seconds."
curl -s "$site/?observe=status&post=$post"; echo

sleep 150
echo "150 seconds later, with no visits:"
curl -s "$site/?observe=status&post=$post"; echo

curl -s -o /dev/null "$site/"
echo "One visit to the home page, then:"
sleep 8
curl -s "$site/?observe=status&post=$post"; echo

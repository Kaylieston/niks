
#!/usr/bin/env fish

set -l profile_dir (mktemp -d /tmp/lighthouse.XXXXXX)
set -l debug_port 9222

/usr/bin/chromium \
    --headless \
    --disable-gpu \
    --no-first-run \
    --no-default-browser-check \
    --remote-debugging-port=$debug_port \
    --remote-debugging-address=127.0.0.1 \
    --user-data-dir="$profile_dir" \
    about:blank > /tmp/lighthouse-chromium.log 2>&1 &

set -l chrome_pid $last_pid

for i in (seq 1 30)
    if curl -fsS http://127.0.0.1:$debug_port/json/version >/dev/null 2>&1
        break
    end

    sleep 1
end

mkdir -p lighthouse-results

npx lighthouse http://localhost:3000 \
    --port=$debug_port \
    --output=html \
    --output=json \
    --output-path=./lighthouse-results/report

set -l result $status

kill $chrome_pid 2>/dev/null
wait $chrome_pid 2>/dev/null

rm -rf -- "$profile_dir"

exit $result

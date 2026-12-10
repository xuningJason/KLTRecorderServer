#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
export PATH=/www/server/nvm/versions/node/v22.13.0/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
export PM2_HOME=/root/.pm2
mode=${1:?}
id=${2:?}
[[ "$id" =~ ^[0-9]{8}-[0-9]{6}-[a-f0-9]{8}$ ]]
[[ "$mode" == deploy || "$mode" == rollback ]]
base=/www/klt-deploy
release=$base/releases/$id
backend=/www/wwwroot/server/KLTRecorderServer
frontend=/www/wwwroot/www.currentbots.com/administration
exec 9>"$base/deploy.lock"
flock -n 9 || { echo 'Another deployment is running'; exit 1; }
[[ $(id -u) == 0 && -d "$backend" && -d "$frontend" ]]
[[ ! -L "$backend" && ! -L "$frontend" ]]
for tool in node pm2 tar curl; do command -v "$tool" >/dev/null; done
pm2 jlist | node -e 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{const p=JSON.parse(s).find(p=>p.name==="KLTRecorderServer");if(!p||p.pm2_env.pm_exec_path!=="/www/wwwroot/server/KLTRecorderServer/app.js")process.exit(1)})'
check() {
    local code
    for attempt in {1..15}; do
        code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:5000/api/getUserInfo) || code=000
        if [[ "$code" == 401 ]]; then
            sleep 3
            [[ $(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:5000/api/getUserInfo) == 401 ]] && return 0
        fi
        sleep 2
    done
    return 1
}
restore() {
    [[ -f "$release/backup.ready" ]]
    # Overlay restores exactly the managed backend paths; production config stays in place.
    for item in app.js package.json controllers models routes middlewares utils; do
        rm -rf -- "$backend/$item"
    done
    tar -xzf "$release/backend-before.tar.gz" -C "$backend"
    find "$frontend" -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
    tar -xzf "$release/frontend-before.tar.gz" -C "$frontend"
    pm2 restart KLTRecorderServer
    check
}
if [[ "$mode" == rollback ]]; then
    restore
    echo "Restored backup from $id"
    exit
fi
[[ ! -e "$release/backup.ready" ]]
mkdir "$release/stage-backend" "$release/stage-frontend"
tar -xzf "$release/backend.tar.gz" -C "$release/stage-backend"
tar -xzf "$release/frontend.tar.gz" -C "$release/stage-frontend"
[[ -f "$release/stage-frontend/index.html" && -d "$backend/node_modules" && -d "$backend/config" ]]
# Reuse existing Linux dependencies only when manifests match. No npm lifecycle scripts on production.
node - "$backend/package.json" "$release/stage-backend/package.json" <<'NODE'
const fs=require('fs');const [a,b]=process.argv.slice(2).map(p=>JSON.parse(fs.readFileSync(p)));
const normalize=x=>JSON.stringify(Object.entries(x||{}).sort());
for(const key of ['dependencies','optionalDependencies','peerDependencies'])if(normalize(a[key])!==normalize(b[key])){console.error('Dependency changes require a separate reviewed installation. Deployment stopped.');process.exit(1)}
NODE
tar -czf "$release/backend-before.tar.gz" -C "$backend" app.js package.json controllers models routes middlewares utils
tar -czf "$release/frontend-before.tar.gz" -C "$frontend" .
touch "$release/backup.ready"
failed() {
    trap - ERR
    echo 'Deployment failed; restoring previous files.'
    if (set -e; restore); then echo 'Rollback succeeded'; else echo "ROLLBACK FAILED. Backup: $release"; fi
    exit 1
}
trap failed ERR
for item in app.js package.json controllers models routes middlewares utils; do
    rm -rf -- "$backend/$item"
    cp -a "$release/stage-backend/$item" "$backend/$item"
    chown -R www:www "$backend/$item"
    chmod -R u=rwX,go=rX "$backend/$item"
done
# Keep old hashed assets so already-open browser sessions can finish loading them.
cp -a "$release/stage-frontend/." "$frontend/"
chown -R www:www "$frontend"
chmod -R u=rwX,go=rX "$frontend"
pm2 restart KLTRecorderServer
check
curl --fail --silent --show-error --max-time 15 --resolve www.currentbots.com:443:127.0.0.1 https://www.currentbots.com/administration/ -o "$release/served-index.html"
cmp "$release/stage-frontend/index.html" "$release/served-index.html"
[[ $(curl -s -o /dev/null -w '%{http_code}' --max-time 15 --resolve www.currentbots.com:443:127.0.0.1 https://www.currentbots.com/server/api/getUserInfo) == 401 ]]
trap - ERR
touch "$release/deployed.ok"
echo "Deployment succeeded: $id"

#!/bin/bash
# Run before every deploy commit: writes version.txt from the content of the app's files, so the
# loader in index.html fetches the new build the moment it is live.
cd "$(dirname "$0")/.." && cat content.js srs.js core.js app.js coach.js sounds.js index.html | shasum | cut -c1-10 > version.txt && cat version.txt

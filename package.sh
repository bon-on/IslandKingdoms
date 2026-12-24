#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p build/gamepix
cp i18n.js sim.js audio.js realms.js three.min.js THREE-LICENSE.txt models.js workers.js diorama.js art.js world.js campaign.js strategy.js game.js style.css build/gamepix/
sed 's|<!-- portal -->|<script>window.GamePixConfig = { lifecycle: "manual" };</script><script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>|' index.html > build/gamepix/index.html
cd build/gamepix
zip -q -FS ../island-kingdoms-gamepix.zip index.html i18n.js sim.js audio.js realms.js three.min.js THREE-LICENSE.txt models.js workers.js diorama.js art.js world.js campaign.js strategy.js game.js style.css
unzip -tq ../island-kingdoms-gamepix.zip

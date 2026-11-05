#!/bin/bash
# Generate cinematic story-section images for the motorcycle detail pages.
# Output: public/images/
set -u
cd /home/z/my-project

gen() {
  local file="$1"; shift
  local size="$1"; shift
  local prompt="$*"
  if [ -s "public/images/${file}" ]; then
    echo "SKIP ${file} (exists)"
    return 0
  fi
  echo "GEN  ${file} (${size})"
  z-ai image -p "${prompt}" -o "public/images/${file}" -s "${size}" \
    && echo "OK   ${file}" || echo "FAIL ${file}"
}

# ── 450SR S (red/black supersport) ─────────────────────────────────────
gen srs-engine.png 1344x768 "Close-up of a high-performance parallel-twin motorcycle engine with red and black fairing edges, dark studio background, dramatic rim lighting, professional automotive photography, high quality, detailed"

gen srs-design-1.png 1344x768 "Red and black supersport motorcycle front three-quarter studio shot on dark charcoal background, wind-tunnel fairing, sharp LED headlights, dramatic spotlight, professional automotive studio photography, high quality, detailed"

gen srs-design-2.png 1344x768 "Supersport motorcycle tail section and seat close-up, sharp LED tail light, red and black bodywork, dark studio background, moody dramatic lighting, professional automotive photography, high quality, detailed"

gen srs-design-3.png 1344x768 "Sport motorcycle fuel tank close-up with red bodywork and black accents, dark studio background, dramatic side lighting, professional automotive detail photography, high quality, detailed"

gen srs-feature-tft.png 1344x768 "Motorcycle cockpit close-up with curved TFT display glowing, handlebar switchgear controls, red sport bike, dark background, cinematic lighting, professional photography, high quality, detailed"

gen srs-feature-brakes.png 1344x768 "Close-up of sport motorcycle front wheel with gold radial brake caliper and ventilated disc, red sportbike, dark studio background, dramatic lighting, professional automotive photography, high quality, detailed"

gen srs-feature-tcs.png 1344x768 "Red and black sport motorcycle leaning deep into a mountain road corner at dusk, rider in full leathers, motion blur background, cinematic photography, high quality, detailed"

gen srs-life-1.png 1440x720 "Motorcyclist riding a red supersport on a winding Himalayan mountain highway at golden hour, snow peaks in the distance, cinematic wide shot, sense of speed, high quality, detailed"

gen srs-life-2.png 1344x768 "Red and black sport motorcycle parked beside a calm lakeside promenade at sunrise with snow mountains behind, Pokhara lake, cinematic photography, high quality, detailed"

gen srs-life-3.png 1344x768 "Group of friends with sport motorcycles at a mountain roadside tea house at dusk, warm lights, helmets on mirrors, cinematic lifestyle photography, high quality, detailed"

# ── 450MT (green adventure tourer) ─────────────────────────────────────
gen mt-engine.png 1344x768 "Close-up of an adventure motorcycle parallel-twin engine with tubular crash bars, dark moody studio background, dramatic lighting, professional automotive photography, high quality, detailed"

gen mt-design-1.png 1344x768 "Green adventure touring motorcycle side profile studio shot on dark background, spoked wheels, high front fender, LED fog lights, professional automotive photography, high quality, detailed"

gen mt-design-2.png 1344x768 "Adventure motorcycle front view with tall windscreen and LED headlight, green bodywork, dark studio background, dramatic spotlight, professional photography, high quality, detailed"

gen mt-life-1.png 1440x720 "Adventure motorcyclist riding a green dual-sport motorcycle on a gravel mountain pass above the clouds, Himalayas, golden light, cinematic wide shot, high quality, detailed"

gen mt-life-2.png 1344x768 "Adventure motorcycle parked at a mountain campsite at night with a glowing tent and starry sky, cinematic lifestyle photography, high quality, detailed"

echo "DONE"

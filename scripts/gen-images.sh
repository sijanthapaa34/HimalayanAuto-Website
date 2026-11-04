#!/bin/bash
# CF Moto Pokhara — brand imagery generation (background job)
cd /home/z/my-project
IMG=public/images
mkdir -p "$IMG"

gen() { # gen <file> <size> <prompt>
  local out="$IMG/$1.png"
  if [ -s "$out" ]; then echo "skip $1"; return; fi
  z-ai image -p "$3" -o "$out" -s "$2" >/dev/null 2>&1 \
    && echo "OK  $1" \
    || { sleep 2; z-ai image -p "$3" -o "$out" -s "$2" >/dev/null 2>&1 && echo "OK(retry) $1" || echo "FAIL $1"; }
}

# Batch 1 — hero & studio bikes
gen hero-450mt 1440x720 "cinematic wide photograph of a matte green adventure touring motorcycle parked on a winding mountain road above a Himalayan alpine lake at golden hour, misty snow peaks in the distance, Pokhara Nepal valley, warm dramatic light, professional automotive photography, high quality, detailed" &
gen mc-450mt 1344x768 "studio product photograph of a modern adventure touring motorcycle with tall windscreen, knobby tires and rear luggage rack, matte tundra green paint, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
gen mc-250nk 1344x768 "studio product photograph of a modern naked sport motorcycle, matte black with neon yellow wheel stripes and frame accents, aggressive stance, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
gen mc-300nk 1344x768 "studio product photograph of a modern naked sport motorcycle, steel blue gray paint with black engine, sharp LED headlight, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
wait

# Batch 2
gen mc-450nk 1344x768 "studio product photograph of a modern mid-size naked sport motorcycle, dark charcoal paint with red accents, muscular fuel tank, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
gen mc-450sr 1344x768 "studio product photograph of a fully faired supersport racing motorcycle, flame red and black livery, aggressive aerodynamic bodywork, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
gen mc-250dual 1344x768 "studio product photograph of a dual-sport enduro motorcycle with high fender, hand guards and knobby tires, white bodywork with orange accents, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
gen mc-cforce 1344x768 "studio product photograph of a modern utility ATV quad bike in dark green with black racks and aggressive tires, three-quarter front view, seamless light gray studio background, professional automotive photography, high quality, detailed" &
wait

# Batch 3
gen mc-zeeho 1344x768 "studio product photograph of a modern minimalist white electric scooter with clean lines and LED lighting, side profile facing right, seamless light gray studio background, professional automotive photography, high quality, detailed" &
gen showroom 1344x768 "modern motorcycle showroom interior, a row of sport motorcycles on display under bright ceiling spotlights, polished concrete floor, large glass storefront, professional dealership photography, high quality, detailed" &
gen helmet 1024x1024 "matte black full-face motorcycle helmet with steel blue graphic accents, studio product photo, seamless light gray background, soft shadow, high quality, detailed" &
gen gloves 1024x1024 "pair of black leather motorcycle riding gloves with hard knuckle guards, studio product photo, seamless light gray background, soft shadow, high quality, detailed" &
wait

# Batch 4
gen jacket 1024x1024 "black textile motorcycle riding jacket with body armor panels and steel blue accents, studio product photo, seamless light gray background, soft shadow, high quality, detailed" &
gen tankbag 1024x1024 "black magnetic motorcycle tank bag with clear map pocket and straps, studio product photo, seamless light gray background, soft shadow, high quality, detailed" &
gen mount 1024x1024 "aluminum motorcycle handlebar smartphone mount with rubber grips, studio product photo, seamless light gray background, soft shadow, high quality, detailed" &
gen brakepad 1024x1024 "set of new motorcycle front brake pads, copper colored friction material and steel backing plates, macro studio product photo, white background, high quality, detailed" &
wait

# Batch 5
gen oilfilter 1024x1024 "cylindrical black motorcycle spin-on oil filter with blue band, studio product photo, white background, soft shadow, high quality, detailed" &
gen chainkit 1024x1024 "gold motorcycle drive chain coiled with front and rear steel sprockets, studio product photo, white background, high quality, detailed" &
gen airfilter 1024x1024 "motorcycle air filter cartridge with red pleated element and rubber frame, studio product photo, white background, high quality, detailed" &
wait

echo "ALL DONE"

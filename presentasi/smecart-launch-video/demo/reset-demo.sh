#!/usr/bin/env bash
# Rebuild the isolated demo database for recording the launch video.
# Needs the demo environment (DB_DATABASE=smecart_demo, Telegram/R2 off) already exported.
set -euo pipefail

if [[ "${DB_DATABASE:-}" != "smecart_demo" ]]; then
  echo "Refusing: export DB_DATABASE=smecart_demo (and the rest of the demo env) first." >&2
  exit 1
fi

cd "$(dirname "$0")/../../.."
php artisan migrate:fresh --force >/dev/null
php artisan db:seed --class=SchoolReferenceSeeder --force >/dev/null
php artisan db:seed --class=TestingUserSeeder --force >/dev/null
php artisan tinker --execute="require 'presentasi/smecart-launch-video/demo/seed-demo.php';"

# Start the recorded order with two items from other outlets already in the cart,
# so checkout shows one order split across Kantin Bu Sri and Koperasi Sekolah.
php artisan tinker --execute="
\$buyer = App\Models\User::where('email', 'buyer@educart.test')->firstOrFail();
foreach (['risol-mayo', 'pulpen-gel-hitam'] as \$slug) {
    App\Models\CartItem::create(['user_id' => \$buyer->id, 'product_id' => App\Models\Product::where('slug', \$slug)->value('id'), 'quantity' => 1]);
}
echo 'Cart primed: '.App\Models\CartItem::count().\" items\n\";
"

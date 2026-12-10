<?php

namespace App\Http\Controllers;

use App\Support\DeliveryZones;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-import-type Zone from DeliveryZones
 */
class AdminDeliveryZoneController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validated($request);
        $zones = DeliveryZones::all();

        if (count($zones) >= DeliveryZones::MAX) {
            throw ValidationException::withMessages(['name' => 'Maksimal '.DeliveryZones::MAX.' zona.']);
        }

        $this->assertNameFree($zones, $validated['name']);
        DeliveryZones::save([...$zones, ['id' => (string) Str::ulid(), ...$validated, 'active' => true]]);

        return back()->with('success', "Zona {$validated['name']} ditambahkan.");
    }

    public function update(Request $request, string $zone): RedirectResponse
    {
        $validated = $this->validated($request);
        $zones = DeliveryZones::all();
        $this->assertNameFree($zones, $validated['name'], $zone);
        $this->change($zones, $zone, $validated);

        return back()->with('success', "Zona {$validated['name']} diperbarui.");
    }

    public function toggle(Request $request, string $zone): RedirectResponse
    {
        $validated = $request->validate(['active' => ['required', 'boolean']]);
        $this->change(DeliveryZones::all(), $zone, ['active' => (bool) $validated['active']]);

        return back();
    }

    public function destroy(string $zone): RedirectResponse
    {
        $zones = DeliveryZones::all();
        DeliveryZones::save(array_values(array_filter($zones, fn (array $row): bool => $row['id'] !== $zone)));

        return back()->with('success', 'Zona dihapus. Pesanan yang sudah dibuat tidak berubah.');
    }

    /**
     * @return array{name: string, covers: string|null, fee: int, eta: string|null, breaks_only: bool, tiered: bool}
     */
    private function validated(Request $request): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'covers' => ['nullable', 'string', 'max:160'],
            'fee' => ['required', 'integer', 'min:0', 'max:1000000'],
            'eta' => ['nullable', 'string', 'max:30'],
            'breaks_only' => ['required', 'boolean'],
            'tiered' => ['required', 'boolean'],
        ], ['name.required' => 'Isi nama zona.', 'fee.required' => 'Isi biaya antar.']);

        return [
            'name' => trim($validated['name']),
            'covers' => $validated['covers'] ?? null,
            'fee' => (int) $validated['fee'],
            'eta' => $validated['eta'] ?? null,
            'breaks_only' => (bool) $validated['breaks_only'],
            'tiered' => (bool) $validated['tiered'],
        ];
    }

    /**
     * @param  list<Zone>  $zones
     */
    private function assertNameFree(array $zones, string $name, ?string $except = null): void
    {
        foreach ($zones as $zone) {
            if ($zone['id'] !== $except && Str::lower($zone['name']) === Str::lower($name)) {
                throw ValidationException::withMessages(['name' => 'Nama zona ini sudah dipakai.']);
            }
        }
    }

    /**
     * @param  list<Zone>  $zones
     * @param  array{active: bool}|array{name: string, covers: string|null, fee: int, eta: string|null, breaks_only: bool, tiered: bool}  $changes
     */
    private function change(array $zones, string $id, array $changes): void
    {
        abort_unless(in_array($id, array_column($zones, 'id'), true), 404);

        /** @var list<Zone> $saved */
        $saved = array_map(
            fn (array $zone): array => $zone['id'] === $id ? [...$zone, ...$changes] : $zone,
            $zones,
        );
        DeliveryZones::save($saved);
    }
}

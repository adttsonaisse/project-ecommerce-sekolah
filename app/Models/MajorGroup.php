<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $code
 * @property string $name
 */
#[Fillable(['code', 'name'])]
class MajorGroup extends Model
{
    /** What the school calls each department: abbreviation and full name. */
    private const array DEPARTMENTS = [
        'accounting' => ['AKL', 'Akuntansi dan Keuangan Lembaga'],
        'office-management' => ['MPLB', 'Manajemen Perkantoran dan Layanan Bisnis'],
        'business-marketing' => ['PM/BD/BR', 'Pemasaran, Bisnis Digital, dan Ritel'],
        'visual-design' => ['DKV', 'Desain Komunikasi Visual'],
        'software-engineering' => ['PPLG', 'Pengembangan Perangkat Lunak dan Gim'],
        'network-engineering' => ['TJKT', 'Teknik Jaringan Komputer dan Telekomunikasi'],
    ];

    public function shortName(): string
    {
        return self::DEPARTMENTS[$this->code][0] ?? $this->name;
    }

    public function fullName(): string
    {
        return self::DEPARTMENTS[$this->code][1] ?? $this->name;
    }

    /**
     * @return list<array{id: int, name: string}>
     */
    public static function options(): array
    {
        return array_values(self::query()->get()
            ->sortBy(fn (self $group): string => $group->shortName())
            ->map(fn (self $group): array => [
                'id' => $group->id,
                'name' => $group->shortName() === $group->fullName() ? $group->fullName() : "{$group->shortName()} · {$group->fullName()}",
            ])->all());
    }

    /**
     * @return HasMany<Major, $this>
     */
    public function majors(): HasMany
    {
        return $this->hasMany(Major::class);
    }
}

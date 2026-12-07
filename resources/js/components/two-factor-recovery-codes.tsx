import { Form } from '@inertiajs/react';
import { Eye, EyeOff, LockKeyhole, RefreshCw } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { regenerateRecoveryCodes } from '@/routes/two-factor';

type Props = {
    recoveryCodesList: string[];
    fetchRecoveryCodes: () => Promise<void>;
    errors: string[];
};

export default function TwoFactorRecoveryCodes({
    recoveryCodesList,
    fetchRecoveryCodes,
    errors,
}: Props) {
    const [codesAreVisible, setCodesAreVisible] = useState<boolean>(false);
    const codesSectionRef = useRef<HTMLDivElement | null>(null);
    const canRegenerateCodes = recoveryCodesList.length > 0 && codesAreVisible;

    const toggleCodesVisibility = useCallback(async () => {
        if (!codesAreVisible && !recoveryCodesList.length) {
            await fetchRecoveryCodes();
        }

        setCodesAreVisible(!codesAreVisible);

        if (!codesAreVisible) {
            setTimeout(() => {
                codesSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                });
            });
        }
    }, [codesAreVisible, recoveryCodesList.length, fetchRecoveryCodes]);

    const RecoveryCodeIconComponent = codesAreVisible ? EyeOff : Eye;

    return (
        <Card className="bg-white">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#1d1d1f]">
                    <LockKeyhole
                        className="size-4 text-[#6e6e73]"
                        aria-hidden="true"
                    />
                    Kode pemulihan 2FA
                </CardTitle>
                <CardDescription className="text-sm leading-5 text-[#6e6e73]">
                    Simpan kode ini di pengelola password yang aman. Kode
                    dipakai sekali jika kamu kehilangan perangkat 2FA.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                <div className="flex flex-col gap-3 select-none sm:flex-row sm:items-center sm:justify-between">
                    <Button
                        onClick={toggleCodesVisibility}
                        className="h-11 w-fit rounded-[8px] px-5 font-semibold"
                        aria-expanded={codesAreVisible}
                        aria-controls="recovery-codes-section"
                    >
                        <RecoveryCodeIconComponent
                            className="size-4"
                            aria-hidden="true"
                        />
                        {codesAreVisible ? 'Sembunyikan' : 'Lihat'} kode
                        pemulihan
                    </Button>

                    {canRegenerateCodes && (
                        <Form
                            {...regenerateRecoveryCodes.form()}
                            options={{ preserveScroll: true }}
                            onSuccess={fetchRecoveryCodes}
                        >
                            {({ processing }) => (
                                <Button
                                    variant="secondary"
                                    type="submit"
                                    disabled={processing}
                                    aria-describedby="regenerate-warning"
                                    className="h-11 rounded-[8px]"
                                >
                                    <RefreshCw className="size-4" /> Buat ulang
                                    kode
                                </Button>
                            )}
                        </Form>
                    )}
                </div>
                {codesAreVisible && (
                    <div
                        id="recovery-codes-section"
                        className="relative overflow-hidden transition-all duration-300"
                    >
                        <div className="mt-3 space-y-3">
                            {errors?.length ? (
                                <AlertError errors={errors} />
                            ) : (
                                <>
                                    <div
                                        ref={codesSectionRef}
                                        className="grid gap-1 rounded-[8px] bg-[#f5f5f7] p-4 font-mono text-sm text-[#1d1d1f]"
                                        role="list"
                                        aria-label="Kode pemulihan"
                                    >
                                        {recoveryCodesList.length ? (
                                            recoveryCodesList.map(
                                                (code, index) => (
                                                    <div
                                                        key={index}
                                                        role="listitem"
                                                        className="select-text"
                                                    >
                                                        {code}
                                                    </div>
                                                ),
                                            )
                                        ) : (
                                            <div
                                                className="space-y-2"
                                                aria-label="Memuat kode pemulihan"
                                            >
                                                {Array.from(
                                                    { length: 8 },
                                                    (_, index) => (
                                                        <div
                                                            key={index}
                                                            className="h-4 animate-pulse rounded bg-[#d2d2d7]"
                                                            aria-hidden="true"
                                                        />
                                                    ),
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="text-xs leading-4 text-[#6e6e73] select-none">
                                        <p id="regenerate-warning">
                                            Tiap kode hanya bisa dipakai sekali
                                            dan akan terhapus setelah dipakai.
                                            Butuh kode baru? Klik{' '}
                                            <span className="font-semibold text-[#1d1d1f]">
                                                Buat ulang kode
                                            </span>{' '}
                                            di atas.
                                        </p>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

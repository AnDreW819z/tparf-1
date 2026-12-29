import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BrandName, brandWebsite } from './BrandName';
import type { BrandItem } from '@/shared/api/services/brands';

export function BrandGrid({ brands }: { brands: Pick<BrandItem, 'id' | 'name' | 'logoUrl'>[] }) {
    return (
        <ul className="grid list-none grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {brands.map((brand) => {
                const hasWebsite = Boolean(brandWebsite(brand.id));

                return (
                    <li
                        key={brand.id}
                        className="relative isolate flex min-h-14 min-w-0 items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-3 py-2.5 text-[var(--ink)] transition-colors hover:border-[var(--primary-blue)] hover:bg-[var(--surface)] sm:gap-3 sm:px-4"
                    >
                        {brand.logoUrl && (
                            <span className="relative hidden h-8 w-10 shrink-0 sm:block">
                                <Image src={brand.logoUrl} alt="" fill className="object-contain" sizes="40px" />
                            </span>
                        )}
                        <div className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">
                            {hasWebsite && <BrandName brandId={brand.id} name={brand.name} />}
                            <Link
                                href={{ pathname: '/search', query: { BrandIds: brand.id } }}
                                aria-label={`Товары производителя ${brand.name}`}
                                className="flex items-center justify-between gap-2 text-inherit after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-[var(--primary-blue)]"
                            >
                                {hasWebsite ? <span className="text-sm font-medium">Товары</span> : brand.name}
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--blue-accent)] sm:h-4 sm:w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

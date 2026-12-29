import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { BrandItem } from '@/shared/api/services/brands';

export function BrandGrid({ brands }: { brands: Pick<BrandItem, 'id' | 'name' | 'logoUrl'>[] }) {
    return (
        <ul className="grid list-none grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {brands.map((brand) => (
                <li key={brand.id} className="min-w-0">
                    <Link
                        href={{ pathname: '/search', query: { BrandIds: brand.id } }}
                        className="flex h-full min-h-14 items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-3 py-2.5 text-[var(--ink)] transition-colors hover:border-[var(--primary-blue)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-blue)] sm:gap-3 sm:px-4"
                    >
                        {brand.logoUrl && (
                            <span className="relative hidden h-8 w-10 shrink-0 sm:block">
                                <Image src={brand.logoUrl} alt="" fill className="object-contain" sizes="40px" />
                            </span>
                        )}
                        <span className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">{brand.name}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--blue-accent)] sm:h-4 sm:w-4" aria-hidden="true" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}

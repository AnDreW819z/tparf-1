import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ExternalLink, LayoutGrid } from 'lucide-react';

type CategoryOverviewItem = {
    id: string;
    name: string;
    logoUrl: string | null;
    externalUrl?: string | null;
    productCount?: number;
};

const productPlural = new Intl.PluralRules('ru-RU');
const productLabels: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'товар', few: 'товара' };
const tileClass =
    'group flex h-full min-w-0 flex-col gap-2.5 rounded-xl border border-[var(--line)] bg-white p-2.5 transition-colors hover:border-[var(--primary-blue)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-blue)] sm:gap-3 sm:p-3';

export function CategoryOverviewGrid({ items }: { items: CategoryOverviewItem[] }) {
    return (
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:gap-5 lg:grid-cols-3 2xl:grid-cols-4">
            {items.map((category) => {
                const DirectionIcon = category.externalUrl ? ExternalLink : ArrowRight;
                const productCount = category.productCount ?? 0;
                const subtitle = category.externalUrl
                    ? 'Сайт партнёра'
                    : productCount > 0
                        ? `${productCount.toLocaleString('ru-RU')} ${productLabels[productPlural.select(productCount)] ?? 'товаров'}`
                        : null;
                const tile = (
                    <>
                        <div className="placeholder-media relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg">
                            {category.logoUrl ? (
                                <Image
                                    src={category.logoUrl}
                                    alt=""
                                    fill
                                    className="photo-blend object-contain p-3 sm:p-5"
                                    sizes="(min-width: 1536px) 325px, (min-width: 1024px) 30vw, 44vw"
                                />
                            ) : (
                                <LayoutGrid className="h-7 w-7 text-[var(--muted)] sm:h-8 sm:w-8" strokeWidth={1.5} aria-hidden="true" />
                            )}
                        </div>
                        <div className="flex flex-1 items-start justify-between gap-1.5 px-0.5 pb-1 sm:gap-3 sm:px-1">
                            <div className="min-w-0">
                                <span className="block text-sm font-semibold leading-snug text-[var(--ink)] [overflow-wrap:anywhere] group-hover:text-[var(--primary-blue)] sm:text-lg">
                                    {category.name}
                                </span>
                                {subtitle && <span className="mt-1 block text-xs text-[var(--muted)] sm:text-sm">{subtitle}</span>}
                            </div>
                            <DirectionIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-[var(--primary-blue)] sm:h-4 sm:w-4" aria-hidden="true" />
                        </div>
                    </>
                );

                return (
                    <li key={category.id} className="min-w-0">
                        {category.externalUrl ? (
                            <a href={category.externalUrl} target="_blank" rel="noopener noreferrer" className={tileClass}>
                                {tile}
                                <span className="sr-only">Откроется в новой вкладке</span>
                            </a>
                        ) : (
                            <Link href={`/catalog/${category.id}`} className={tileClass}>{tile}</Link>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

// src/entities/product/ui/ProductCard.tsx
'use client';
import Link from 'next/link';
import { BrandName } from '@/entities/brand/ui/BrandName';
import clsx from 'clsx';
import { formatProductPrice } from '@/shared/lib/price';
import { ImageWithFallback } from '@/shared/ui/image/ImageWithFallback';

export type ProductCardProps = {
    id: string;
    name: string;
    price: number;
    salesUnit?: string | null;
    currencyCode: string;
    imageUrl?: string;
    brandId?: string;
    brandName?: string;
    className?: string;
    hrefName?: string;
    /** false — поставщик отметил «нет в наличии»: карточка приглушена и с пометкой. */
    isAvailable?: boolean;
};

export function ProductCard({
                                id,
                                name,
                                price,
                                salesUnit,
                                currencyCode,
                                imageUrl,
                                brandId,
                                brandName,
                                className,
                                hrefName,
                                isAvailable = true,
                            }: ProductCardProps) {
    const to = hrefName ?? `/product/${id}`;

    return (
        <article className={clsx('flex flex-col gap-2', className)}>
            <Link href={to} aria-label={name} className="relative mb-1 block aspect-square overflow-hidden rounded bg-[var(--surface)]">
                <ImageWithFallback
                    src={imageUrl}
                    alt={name}
                    fill
                    className={clsx('photo-blend object-contain p-3', !isAvailable && 'opacity-60')}
                    sizes="(min-width:1280px) 25vw, (min-width:1024px) 33vw, 50vw"
                />
                {!isAvailable && (
                    <span className="absolute left-2 top-2 rounded-[3px] bg-white/95 px-2 py-0.5 text-xs font-medium text-[var(--muted)] shadow-sm">
                        Под заказ
                    </span>
                )}
            </Link>

            <h3 className="m-0 line-clamp-2 text-[15px] font-medium leading-snug text-[var(--ink)]">
                <Link href={to} className="text-inherit hover:text-[var(--primary-blue)]">{name}</Link>
            </h3>

            {brandName && <div className="text-[13px] text-[var(--muted)]"><BrandName brandId={brandId} name={brandName} /></div>}

            <div className="mt-auto text-lg font-semibold text-[var(--ink)]">
                {formatProductPrice(price, currencyCode)}{price > 0 && salesUnit && ' / ' + salesUnit}
            </div>
        </article>
    );
}

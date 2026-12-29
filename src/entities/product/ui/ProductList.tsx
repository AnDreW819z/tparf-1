import Link from 'next/link';
import { formatProductPrice } from '@/shared/lib/price';
import { ImageWithFallback } from '@/shared/ui/image/ImageWithFallback';
import type { ProductGridItem } from './ProductGrid';

type ProductListItem = Pick<ProductGridItem, 'id' | 'name' | 'imageUrl' | 'brandName' | 'price' | 'currencyCode' | 'isAvailable' | 'salesUnit'> & {
    sku?: string | null;
};

export function ProductList({ items }: { items: ProductListItem[] }) {
    return (
        <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
            {items.map((item) => (
                <li key={item.id}>
                    <Link
                        href={`/product/${item.id}`}
                        className="group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-3 text-[var(--ink)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--primary-blue)] sm:flex-nowrap sm:px-4"
                    >
                        {item.imageUrl?.trim() && item.imageUrl !== '/placeholder.png' && (
                            <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-[var(--surface)] sm:h-14 sm:w-14">
                                <ImageWithFallback src={item.imageUrl} alt="" fill sizes="56px" className="photo-blend object-contain p-1" />
                            </span>
                        )}
                        <div className="min-w-0 flex-[1_1_12rem]">
                            <h3 className="text-[15px] font-semibold leading-snug [overflow-wrap:anywhere] group-hover:underline">{item.name}</h3>
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--muted)]">
                                {item.sku && <span className="[overflow-wrap:anywhere]">Арт. {item.sku}</span>}
                                {item.brandName && <span>{item.brandName}</span>}
                                {item.isAvailable === false && <span>Под заказ</span>}
                            </div>
                        </div>
                        <span className="shrink-0 text-base font-semibold sm:text-right">{formatProductPrice(item.price, item.currencyCode)}{item.price > 0 && item.salesUnit && ' / ' + item.salesUnit}</span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}

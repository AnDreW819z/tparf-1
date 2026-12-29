import { ProductGrid } from '@/entities/product/ui/ProductGrid';
import { fetchAllBrands } from '@/shared/api/services/brands';
import { fetchProducts, type ProductItem } from '@/shared/api/services/products';
import { Pagination } from '@/widgets/pagination/ui/Pagination';

export const revalidate = 300;

export const metadata = { title: 'Поиск товаров' };

type SearchPageProps = {
    searchParams: Promise<{
        SearchQuery?: string | string[];
        BrandIds?: string | string[];
        Page?: string;
        PageSize?: string;
    }>;
};

const brandIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export default async function SearchPage({ searchParams }: SearchPageProps) {
    const { SearchQuery, BrandIds, Page, PageSize } = await searchParams;
    const searchQuery = [SearchQuery ?? ''].flat()[0]?.trim() ?? '';
    const brandIds = [BrandIds ?? ''].flat()
        .flatMap((value) => value.split(','))
        .map((value) => value.trim().toLowerCase())
        .filter((value) => brandIdPattern.test(value));
    const hasBrandFilter = brandIds.length > 0;
    const hasCriteria = Boolean(searchQuery) || hasBrandFilter;
    const page = Number(Page ?? 1);
    const pageSize = Number(PageSize ?? 20);

    const [productsData, brands] = await Promise.all([
        hasCriteria ? fetchProducts({ searchQuery, brandIds, page, pageSize }) : null,
        hasBrandFilter ? fetchAllBrands().catch(() => []) : [],
    ]);
    const brandNames = brands
        .filter((brand) => brandIds.includes(brand.id.toLowerCase()))
        .map((brand) => brand.name)
        .join(', ');

    const productItems =
        productsData?.items.map((product: ProductItem) => ({
            id: product.id,
            name: product.name,
            price: product.price,
            currencyCode: product.currencyCode,
            imageUrl: product.images?.find((image) => image.isMain)?.imageUrl ?? product.images?.[0]?.imageUrl,
            brandId: product.brand?.id,
            brandName: product.brandName,
            isAvailable: product.isAvailable,
            salesUnit: product.salesUnit,
        })) ?? [];

    return (
        <section className="px-7 pb-20 pt-10">
            <h1 className="heading-1 mb-2.5 text-[28px]">{hasBrandFilter ? 'Товары производителя' : 'Результаты поиска'}</h1>

            <p className="mb-8 text-[14.5px] text-[var(--muted)]">
                {brandNames && <span className="mb-1 block">{brandNames}</span>}
                {searchQuery && `По запросу «${searchQuery}» найдено товаров: ${productsData?.totalCount ?? 0}`}
                {!searchQuery && (hasBrandFilter
                    ? `Найдено товаров: ${productsData?.totalCount ?? 0}`
                    : 'Введите название товара в строку поиска.')}
            </p>

            {hasCriteria && productItems.length > 0 && (
                <>
                    <ProductGrid items={productItems} />
                    <Pagination
                        basePath="/search"
                        page={page}
                        pageSize={pageSize}
                        totalCount={productsData?.totalCount ?? 0}
                        preserve={{ SearchQuery: searchQuery, BrandIds: brandIds.join(',') }}
                    />
                </>
            )}

            {hasCriteria && productItems.length === 0 && (
                <div
                    className="rounded-md border border-dashed border-[#cfcfcf] px-6 py-16 text-center text-[15px] text-[#777]"
                    style={{ background: 'var(--gray-bg)' }}
                >
                    {searchQuery ? 'Ничего не найдено. Попробуйте изменить запрос.' : 'Товары этого производителя пока не найдены.'}
                </div>
            )}
        </section>
    );
}

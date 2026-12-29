// app/catalog/[id]/page.tsx

import { notFound, redirect } from 'next/navigation';
import { fetchCategoryById } from '@/shared/api/services/categories';
import { fetchProductsByCategoryId } from '@/shared/api/services/products';
import { Breadcrumbs } from '@/widgets/breadcrumbs/ui/Breadcrumbs';
import Link from 'next/link';
import { LayoutGrid, List, Search } from 'lucide-react';
import { CategoryOverviewGrid } from '@/entities/category/ui/CategoryOverviewGrid';
import { ProductGrid } from '@/entities/product/ui/ProductGrid';
import { ProductList } from '@/entities/product/ui/ProductList';
import { Pagination } from '@/widgets/pagination/ui/Pagination';

export const revalidate = 300;

type CatalogPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function isResponseError(error: unknown): error is { response?: { status?: number } } {
  return typeof error === 'object' && error !== null && 'response' in error;
}

function readParam(value: string | string[] | undefined) {
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function readPositiveInteger(value: string, fallback: number, max: number) {
    const number = Number(value);
    return Number.isInteger(number) && number > 0 && number <= max ? number : fallback;
}

function readPrice(value: string) {
    if (!value) return undefined;
    const normalized = value.replace(',', '.');
    return /^\d{1,12}(?:\.\d{1,2})?$/.test(normalized) ? Number(normalized) : NaN;
}

const inputClass = 'min-h-11 min-w-0 rounded-md border border-[var(--line)] bg-white px-3 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary-blue)]';
const filterFormId = 'category-product-filters';

export default async function CategoryByIdPage({ params, searchParams }: CatalogPageProps) {
    const { id } = await params;
    const resolvedSearchParams = await searchParams;

    let node;
    try {
        node = await fetchCategoryById(id);
    } catch (e: unknown) {
        if (isResponseError(e) && e.response?.status === 404) notFound();
        throw e;
    }

    // Категория-витрина другого сайта: своей страницы у неё нет — ведём на сайт.
    if (node.externalUrl) redirect(node.externalUrl);

    const crumbs = node.pathItems.map((p) => ({ id: p.id, title: p.name }));
    const categoryItems = node.children;
    const basePath = `/catalog/${node.id}`;
    const page = readPositiveInteger(readParam(resolvedSearchParams.Page), 1, 2_147_483_647);
    const pageSize = readPositiveInteger(readParam(resolvedSearchParams.PageSize), 20, 500);
    const searchQuery = readParam(resolvedSearchParams.SearchQuery).slice(0, 200);
    const brandParam = readParam(resolvedSearchParams.BrandIds);
    const brandId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(brandParam) ? brandParam.toLowerCase() : '';
    const minPriceValue = readParam(resolvedSearchParams.MinPrice);
    const maxPriceValue = readParam(resolvedSearchParams.MaxPrice);
    const minPrice = readPrice(minPriceValue);
    const maxPrice = readPrice(maxPriceValue);
    const hasPriceFilter = Boolean(minPriceValue || maxPriceValue);
    const priceError = Number.isNaN(minPrice) || Number.isNaN(maxPrice)
        ? 'Укажите неотрицательную цену с точностью до двух знаков после запятой.'
        : minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice
            ? 'Цена «от» должна быть меньше или равна цене «до».'
            : '';
    const listView = readParam(resolvedSearchParams.View) === 'list';
    const filters = {
        ...(searchQuery && { SearchQuery: searchQuery }),
        ...(minPriceValue && { MinPrice: minPriceValue }),
        ...(maxPriceValue && { MaxPrice: maxPriceValue }),
        ...(brandId && { BrandIds: brandId }),
    };
    const viewParam = listView ? { View: 'list' } : {};
    const sizeParam = pageSize === 20 ? {} : { PageSize: String(pageSize) };
    const preserve = { ...filters, ...viewParam };

    // Товары показываем для вложенных категорий и для корневых,
    // у которых нет подкатегорий (например, «Электротранспорт и аккумуляторы»).
    const hasProducts = node.level >= 1 || node.children.length === 0;
    const productsData = hasProducts && !priceError
        ? await fetchProductsByCategoryId(node.id, {
            page,
            pageSize,
            searchQuery,
            brandIds: brandId ? [brandId] : undefined,
            minPrice: hasPriceFilter ? Math.max(minPrice ?? 0, 0.01) : undefined,
            maxPrice,
        })
        : null;
    const productItems =
        productsData?.items.map((p) => ({
            id: p.id,
            name: p.name,
            sku: p.sku,
            price: p.price,
            currencyCode: p.currencyCode,
            imageUrl: p.images?.find((i) => i.isMain)?.imageUrl ?? p.images?.[0]?.imageUrl,
            brandName: p.brandName,
            isAvailable: p.isAvailable,
            salesUnit: p.salesUnit,
        })) ?? [];

    const totalCount = productsData?.totalCount ?? 0;
    const availableBrands = productsData?.brands ?? [];

    return (
        <section className="px-4 pb-16 pt-7 sm:px-7">
            <Breadcrumbs crumbs={crumbs} />

            <div className="mb-7 mt-2.5 flex flex-wrap items-baseline gap-3">
                <h1 className="m-0 text-[32px] font-semibold">{node.name}</h1>
            </div>

            {!hasProducts ? (
                categoryItems.length > 0 ? (
                    <CategoryOverviewGrid items={categoryItems} />
                ) : (
                    <p className="text-[var(--muted)]">В этом разделе пока нет категорий.</p>
                )
            ) : (
                <div className="grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-7">
                    <form id={filterFormId} action={basePath} method="get" className="flex flex-wrap items-end gap-2 lg:col-start-2 lg:row-start-1">
                        <label className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1.5 text-sm font-medium">
                            Поиск в разделе
                            <input
                                name="SearchQuery"
                                type="search"
                                maxLength={200}
                                defaultValue={searchQuery}
                                placeholder="Название или артикул"
                                className={inputClass}
                            />
                        </label>
                        {listView && <input type="hidden" name="View" value="list" />}
                        {sizeParam.PageSize && <input type="hidden" name="PageSize" value={sizeParam.PageSize} />}
                        {brandId && availableBrands.length < 2 && <input type="hidden" name="BrandIds" value={brandId} />}
                        <button type="submit" className="button-brand-primary inline-flex items-center gap-2 px-4">
                            <Search className="h-4 w-4" aria-hidden="true" />
                            Найти
                        </button>
                    </form>

                    <aside className="space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                        {categoryItems.length > 0 && (
                            <nav aria-label="Подразделы" className="flex max-h-56 flex-col gap-2.5 overflow-y-auto text-sm lg:max-h-[55vh]">
                                <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">Подразделы</span>
                                {categoryItems.map((item) => (
                                    <Link key={item.id} href={`/catalog/${item.id}`} className="text-[var(--muted)] hover:text-[var(--ink)]">
                                        {item.name}
                                    </Link>
                                ))}
                            </nav>
                        )}
                        {availableBrands.length > 1 && (
                            <label className="flex flex-col gap-1.5 text-sm font-medium">
                                Производитель
                                <select form={filterFormId} name="BrandIds" defaultValue={brandId} className={inputClass}>
                                    <option value="">Все производители</option>
                                    {availableBrands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                                </select>
                            </label>
                        )}
                        <fieldset className="min-w-0 rounded-lg border border-[var(--line)] p-3">
                            <legend className="px-1 text-sm font-semibold">Цена</legend>
                            <div className="grid grid-cols-2 gap-2">
                                <label className="flex min-w-0 flex-col gap-1 text-xs text-[var(--muted)]">
                                    От
                                    <input form={filterFormId} name="MinPrice" type="number" min="0" max="999999999999.99" step="0.01" defaultValue={minPriceValue.replace(',', '.')} className={inputClass} />
                                </label>
                                <label className="flex min-w-0 flex-col gap-1 text-xs text-[var(--muted)]">
                                    До
                                    <input form={filterFormId} name="MaxPrice" type="number" min="0" max="999999999999.99" step="0.01" defaultValue={maxPriceValue.replace(',', '.')} className={inputClass} />
                                </label>
                            </div>
                            {priceError && <p role="alert" className="mt-2 text-xs text-red-700">{priceError}</p>}
                            <button type="submit" form={filterFormId} className="button-brand-outline mt-2.5 w-full px-3">Применить</button>
                        </fieldset>
                    </aside>

                    <div className="min-w-0 lg:col-start-2 lg:row-start-2">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                {productsData && <p className="text-[var(--muted)]">Товаров: {totalCount.toLocaleString('ru-RU')}</p>}
                                {(searchQuery || hasPriceFilter || brandId) && (
                                    <Link href={{ pathname: basePath, query: { ...viewParam, ...sizeParam } }} className="hover:underline">
                                        Сбросить фильтры
                                    </Link>
                                )}
                            </div>
                            <nav aria-label="Вид товаров" className="inline-flex gap-0.5 rounded-lg border border-[var(--line)] p-0.5">
                                {[
                                    { label: 'Плитка', value: undefined, icon: LayoutGrid },
                                    { label: 'Список', value: 'list', icon: List },
                                ].map(({ label, value, icon: Icon }) => {
                                    const selected = viewParam.View === value;
                                    return (
                                        <Link
                                            key={label}
                                            href={{ pathname: basePath, query: { ...filters, ...sizeParam, ...(value && { View: value }), ...(page > 1 && { Page: page }) } }}
                                            aria-current={selected ? 'true' : undefined}
                                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium ${selected ? 'bg-[var(--surface)] text-[var(--primary-blue)]' : 'text-[var(--muted)] hover:bg-[var(--surface)]'}`}
                                        >
                                            <Icon className="h-4 w-4" aria-hidden="true" />
                                            {label}
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>
                        {productItems.length > 0
                            ? (listView ? <ProductList items={productItems} /> : <ProductGrid items={productItems} />)
                            : !priceError && <p className="text-[var(--muted)]">Товары не найдены.</p>}
                        <Pagination basePath={basePath} page={page} pageSize={pageSize} totalCount={totalCount} preserve={preserve} />
                        {productItems.length > 0 && <p className="mt-6 text-[13px] text-[#8A95A5]">Цены с НДС 22%</p>}
                    </div>
                </div>
            )}
        </section>
    );
}

'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { ProductFilters } from '@/features/admin/api';
import { formatProductPrice } from '@/shared/lib/price';
import { ImageWithFallback } from '@/shared/ui/image/ImageWithFallback';
import { ProductCategoryPicker } from '../ProductCategoryPicker';
import { useAdminPanel } from '../useAdminPanelState';
import { ActivePill, Btn, BulkBar, Empty, Panel, btnClass, fieldClass } from '../kit';
import { ProductEditor } from './ProductEditor';

function ProductPages({ onChange }: { onChange: (page: number) => void }) {
	const { productsPage } = useAdminPanel();
	if (!productsPage) return null;
	const { page, pageSize, totalCount } = productsPage;
	const pages = Math.ceil(totalCount / pageSize);
	if (page <= 1 && pages <= 1) return null;

	return (
		<nav aria-label="Страницы товаров" className="flex flex-wrap items-center justify-center gap-2 border-t border-[var(--line)] p-3">
			<Btn aria-label="Предыдущая страница" disabled={page === 1} onClick={() => onChange(page - 1)} className="!px-2.5">
				<ChevronLeft size={17} aria-hidden />
			</Btn>
			{page <= pages ? (
				<form
					key={page}
					className="flex flex-wrap items-center justify-center gap-2 text-sm text-[var(--muted)]"
					onSubmit={(event) => {
						event.preventDefault();
						const value = Number(new FormData(event.currentTarget).get('page'));
						if (value !== page) onChange(value);
					}}
				>
					<input type="number" step={1} min={1} max={pages} required name="page" aria-label="Номер страницы"
						defaultValue={page} className={`${fieldClass} !w-20 !px-2 text-center`} />
					<span>из {pages.toLocaleString('ru-RU')}</span>
					<Btn type="submit" className="!hidden sm:!inline-flex">Перейти</Btn>
				</form>
			) : (
				<Btn onClick={() => onChange(1)}>В начало</Btn>
			)}
			<Btn aria-label="Следующая страница" disabled={page >= pages} onClick={() => onChange(page + 1)} className="!px-2.5">
				<ChevronRight size={17} aria-hidden />
			</Btn>
		</nav>
	);
}

export function ProductsTab() {
	const {
		user, admin, busyAction, notice, productsPage, productFilters, selectedProduct, selectedProductIds, availableBrands,
		categories, setProductFilters, setSelectedProductIds, toggleSelected, runAction, loadProducts, loadProductDetails, handleBulkProducts,
	} = useAdminPanel();
	const [query, setQuery] = useState(productFilters.searchQuery ?? '');
	const heading = useRef<HTMLHeadingElement>(null);
	const lastProduct = useRef<string | null>(null);
	const items = productsPage?.items ?? [];
	const allChecked = items.length > 0 && items.every((item) => selectedProductIds.includes(item.id));
	const brandId = !admin && user.brandIds.length === 1 ? user.brandIds[0] : productFilters.brandIds?.[0] ?? '';
	const categoryId = productFilters.categoryIds?.[0];
	const filtered = Boolean(productFilters.searchQuery || categoryId || (brandId && (admin || user.brandIds.length > 1)));
	const busy = Boolean(busyAction);

	// После редактирования возвращаемся к той же строке, даже если изменился порядок товаров.
	useEffect(() => {
		if (selectedProduct) {
			lastProduct.current = selectedProduct.id;
		} else if (lastProduct.current) {
			const target = document.getElementById(`edit-product-${lastProduct.current}`) ?? heading.current;
			lastProduct.current = null;
			target?.focus({ preventScroll: true });
			target?.scrollIntoView({ block: 'center' });
		}
	}, [selectedProduct]);

	useEffect(() => {
		if (notice && !selectedProduct) heading.current?.scrollIntoView({ block: 'start' });
	}, [notice, selectedProduct]);

	function search(patch: ProductFilters = {}) {
		const next = { ...productFilters, searchQuery: query.trim(), page: 1, ...patch };
		void runAction('search-products', async () => {
			await loadProducts(next);
			setProductFilters(next);
			setQuery(next.searchQuery ?? '');
			setSelectedProductIds([]);
			if (patch.page) heading.current?.scrollIntoView({ block: 'start' });
		});
	}

	function clearFilters() {
		search({ searchQuery: '', categoryIds: [], brandIds: [] });
	}

	if (!admin && !user.brandIds.length) {
		return <Panel><Empty>Нет назначенных брендов. Попросите администратора предоставить доступ к бренду.</Empty></Panel>;
	}

	if (selectedProduct) return <ProductEditor product={selectedProduct} />;

	const createParams: Record<string, string> = {};
	if (brandId) createParams.brandId = brandId;
	if (categoryId) createParams.categoryId = categoryId;

	return (
		<Panel className="min-w-0">
			<div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
				<h2 ref={heading} tabIndex={-1} className="m-0 scroll-mt-32 text-xl font-semibold outline-none">
					Товары
					{productsPage && (
						<span className="ml-2 text-sm font-normal text-[var(--muted)]" aria-live="polite">
							{filtered && 'Найдено '}{productsPage.totalCount.toLocaleString('ru-RU')}
						</span>
					)}
				</h2>
				<Link href={{ pathname: '/admin/products/new', query: createParams }}
					className={btnClass('primary', '!h-11 w-full !text-sm hover:text-white sm:w-auto')}>
					<Plus size={18} aria-hidden />
					Добавить товар
				</Link>
			</div>
			<fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0" aria-busy={busy}>
				<div className="grid min-w-0 items-start gap-3 border-y border-[var(--line)] bg-[var(--surface)] p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
					<form role="search" className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-1"
						onSubmit={(event) => { event.preventDefault(); search(); }}>
						<input type="search" aria-label="Название, артикул или бренд" placeholder="Название, артикул"
							maxLength={200} value={query} className={`${fieldClass} !h-[42px] min-w-0`}
							onChange={(event) => setQuery(event.target.value)} />
						<Btn type="submit" aria-label="Найти товары" className="!h-[42px] !px-3" loading={busyAction === 'search-products'}>
							{busyAction !== 'search-products' && <Search size={17} aria-hidden />}
							<span className="hidden sm:inline">Найти</span>
						</Btn>
					</form>
					<select aria-label="Бренд" className={`${fieldClass} !h-[42px] min-w-0`} value={brandId}
						disabled={!admin && user.brandIds.length === 1}
						onChange={(event) => search({ brandIds: event.target.value ? [event.target.value] : [] })}>
						{(admin || user.brandIds.length > 1) && <option value="">{admin ? 'Все бренды' : 'Все мои бренды'}</option>}
						{availableBrands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
					</select>
					<ProductCategoryPicker categories={categories} selectedIds={productFilters.categoryIds ?? []}
						onChange={(categoryIds) => search({ categoryIds })} single label="Фильтр по категории" />
					{(filtered || query) && (
						<div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--muted)] sm:col-span-2 lg:col-span-3">
							<span>{categoryId && 'Только товары выбранной категории, без подкатегорий'}</span>
							<Btn variant="ghost" onClick={clearFilters} className="!text-[var(--primary-blue)]">Сбросить фильтры</Btn>
						</div>
					)}
				</div>

				{!productsPage ? (
					<Empty>
						<p className="mb-3">Не удалось загрузить список товаров.</p>
						<Btn onClick={() => search()}>Повторить</Btn>
					</Empty>
				) : items.length === 0 ? (
					<Empty>
						{productsPage.page > 1 ? 'На этой странице больше нет товаров.' : filtered ? 'По этим условиям товаров не найдено.' : 'Товаров пока нет.'}
					</Empty>
				) : (
					<>
						<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2 text-[13px] text-[var(--muted)]">
							{admin && (
								<label className="inline-flex min-h-9 cursor-pointer items-center gap-3">
									<input type="checkbox" className="size-4 accent-[var(--primary-blue)]" checked={allChecked}
										onChange={() => setSelectedProductIds(allChecked ? [] : items.map((item) => item.id))} />
									Выбрать всю страницу
								</label>
							)}
							<label className="ml-auto flex items-center gap-2">
								На странице
								<select className={`${fieldClass} !w-auto !px-2`} value={productsPage.pageSize}
									onChange={(event) => search({ pageSize: Number(event.target.value) })}>
									{[20, 50, 100].map((size) => <option key={size}>{size}</option>)}
								</select>
							</label>
						</div>
						{admin && (
							<BulkBar count={selectedProductIds.length} onClear={() => setSelectedProductIds([])}>
								<Btn onClick={() => void handleBulkProducts('activate')} loading={busyAction === 'bulk-products-activate'}>
									<Eye size={15} aria-hidden /> Показать на сайте
								</Btn>
								<Btn onClick={() => void handleBulkProducts('deactivate')} loading={busyAction === 'bulk-products-deactivate'}>
									<EyeOff size={15} aria-hidden /> Скрыть с сайта
								</Btn>
							</BulkBar>
						)}
						<ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
							{items.map((item) => {
								const selected = selectedProductIds.includes(item.id);
								const image = item.images?.find((image) => image.isMain) ?? item.images?.[0];
								return (
									<li key={item.id} className={`flex min-w-0 items-stretch px-3 sm:px-4 ${selected ? 'bg-[#EEF3FA]' : 'hover:bg-[#F7F9FB]'}`}>
										{admin && (
											<label className="flex cursor-pointer items-center pr-3">
												<input type="checkbox" checked={selected} aria-label={`Выбрать ${item.name}`}
													className="size-4 accent-[var(--primary-blue)]"
													onChange={() => toggleSelected(selectedProductIds, item.id, setSelectedProductIds)} />
											</label>
										)}
										<button type="button" id={`edit-product-${item.id}`} onClick={() => {
											void runAction(`open-${item.id}`, () => loadProductDetails(item.id));
										}} className="group flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 py-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-[var(--primary-blue)] md:flex-nowrap">
											<span className="flex w-full min-w-0 items-center gap-3 md:flex-1">
												<span className="relative hidden size-12 shrink-0 overflow-hidden rounded border border-[var(--line)] bg-white sm:block">
													<ImageWithFallback src={image?.imageUrl} alt="" fill sizes="48px" className="object-contain p-1" />
												</span>
												<span className="min-w-0 [overflow-wrap:anywhere]">
													<span className="line-clamp-2 font-semibold leading-snug text-[var(--ink)] group-hover:text-[var(--primary-blue)] group-hover:underline">
														{item.name}
													</span>
													<span className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-[var(--muted)]">
														<span>{item.brandName}</span>
														<span>{item.sku ? `Арт. ${item.sku}` : 'Без артикула'}</span>
													</span>
												</span>
											</span>
											<span className="font-semibold tabular-nums [overflow-wrap:anywhere] md:w-36 md:text-right">
												{formatProductPrice(item.price, item.currencyCode)}
												{item.salesUnit && item.price > 0 && <span className="text-[13px] font-normal"> / {item.salesUnit}</span>}
												{(item.orderStep ?? 1) > 1 && <span className="block text-xs font-normal text-[var(--muted)]">Шаг {item.orderStep} {item.salesUnit || 'шт.'}</span>}
											</span>
											<span className="md:w-24"><ActivePill active={item.isActive} on="На сайте" /></span>
											<span className="ml-auto inline-flex items-center gap-1.5 font-medium text-[var(--primary-blue)]">
												{busyAction === `open-${item.id}` ? <Loader2 className="animate-spin" size={16} aria-hidden /> : <Pencil size={15} aria-hidden />}
												<span className="sr-only sm:not-sr-only">Изменить</span>
											</span>
										</button>
									</li>
								);
							})}
						</ul>
					</>
				)}
				<ProductPages onChange={(page) => search({ page, searchQuery: productFilters.searchQuery })} />
				{admin && (
					<details className="border-t border-[var(--line)] px-4 py-3 text-[13px] text-[var(--muted)]">
						<summary className="cursor-pointer">Удаление всего каталога товаров</summary>
						<p className="my-2">Удалятся все товары всех брендов. Фильтры и выбор на странице не ограничивают удаление.</p>
						<Btn variant="danger" onClick={() => void handleBulkProducts('delete-all')} loading={busyAction === 'bulk-products-delete-all'}>
							<Trash2 size={15} aria-hidden /> Удалить все товары
						</Btn>
					</details>
				)}
			</fieldset>
		</Panel>
	);
}

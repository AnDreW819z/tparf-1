import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Copy, ExternalLink, FileText, Images, ListChecks, Package, Trash2 } from 'lucide-react';
import { categoriesForBrand } from '@/features/admin/api';
import type { Product, SaveProductPayload } from '@/features/admin/api';
import { ProductCategoryPicker } from '../ProductCategoryPicker';
import { parsePrice, salesUnits } from '../newProduct';
import { ActivePill, Btn, Check, Field, Panel, btnClass, fieldClass } from '../kit';
import { useAdminPanel } from '../useAdminPanelState';
import { ProductContentEditor, useContentDraft, type ContentKind } from './ProductContentEditor';

type EditorSection = 'main' | ContentKind;

const input = `${fieldClass} !h-11`;

function productFields(product: Product): SaveProductPayload {
	return {
		name: product.name,
		sku: product.sku ?? '',
		brandId: product.brand.id,
		price: product.price,
		currencyId: product.currency.id,
		stockQuantity: product.stockQuantity,
		salesUnit: product.salesUnit ?? null,
		orderStep: product.orderStep ?? 1,
		isActive: product.isActive,
		categoryIds: product.categories.map((category) => category.id),
	};
}

function hasChanges(form: SaveProductPayload, product: Product) {
	const original = productFields(product);
	return (Object.keys(original) as (keyof SaveProductPayload)[]).some((key) => {
		if (key === 'categoryIds') {
			return original.categoryIds.length !== form.categoryIds.length ||
				original.categoryIds.some((id) => !form.categoryIds.includes(id));
		}
		if (key === 'orderStep') return (form.orderStep ?? 1) !== original.orderStep;
		if (key === 'salesUnit') return (form.salesUnit || null) !== original.salesUnit;
		return original[key] !== form[key];
	});
}

function ProductFields({ product, changed, cancel }: { product: Product; changed: boolean; cancel: () => void }) {
	const {
		productForm: form, setProductForm, busyAction, categories, rootsByBrand, availableBrands, currenciesPage,
		handleSaveProduct, handleDeleteProduct,
	} = useAdminPanel();
	const [submitted, setSubmitted] = useState(false);
	const [price, setPrice] = useState(() => Number.isFinite(form.price) ? String(form.price).replace('.', ',') : '');
	const currencies = currenciesPage?.items ?? [];
	const step = form.orderStep ?? 1;
	const invalidName = !form.name.trim();
	const invalidCategory = !form.categoryIds.length;
	const invalidPrice = !Number.isFinite(form.price) || form.price < 0;
	const unit = form.salesUnit;

	function update(patch: Partial<SaveProductPayload>) {
		setProductForm((current) => ({ ...current, ...patch }));
	}

	function updatePrice(value: string) {
		setPrice(value);
		update({ price: /^0+([,.]0+)?$/.test(value.trim()) ? 0 : parsePrice(value) ?? Number.NaN });
	}

	return (
		<form onSubmit={(event) => {
			event.preventDefault();
			setSubmitted(true);
			if (invalidName || invalidCategory || invalidPrice) {
				const target = invalidName ? '#edit-name' : invalidCategory ? '#edit-categories' : '#edit-price';
				event.currentTarget.querySelector<HTMLInputElement>(target)?.focus();
				return;
			}
			void handleSaveProduct();
		}}>
			<div className="grid min-w-0 items-start gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
				<div className="grid min-w-0 gap-4 sm:grid-cols-2">
					<h3 className="m-0 text-base font-semibold sm:col-span-2">Карточка товара</h3>
					<Field label="Название" className="sm:col-span-2">
						<input id="edit-name" required maxLength={300} className={input} value={form.name}
							aria-invalid={submitted && invalidName} onChange={(event) => update({ name: event.target.value })} />
						{submitted && invalidName && <span role="alert" className="text-sm text-red-800">Укажите название товара.</span>}
					</Field>
					<Field label="Бренд">
						<select required className={input} value={form.brandId} onChange={(event) => update({ brandId: event.target.value, ...(Object.keys(rootsByBrand).length && { categoryIds: [] }) })}>
							{!availableBrands.some((brand) => brand.id === product.brand.id) &&
								<option value={product.brand.id}>{product.brand.name}</option>}
							{availableBrands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
						</select>
					</Field>
					<Field label="Артикул">
						<input maxLength={100} className={input} value={form.sku ?? ''} placeholder="Необязательно"
							onChange={(event) => update({ sku: event.target.value })} />
					</Field>
					<div className="min-w-0 sm:col-span-2">
						<ProductCategoryPicker inputId="edit-categories" categories={categoriesForBrand(categories, rootsByBrand, form.brandId)}
							selectedIds={form.categoryIds} onChange={(categoryIds) => update({ categoryIds })}
							error={submitted && invalidCategory ? 'Выберите хотя бы одну категорию.' : undefined} />
					</div>
				</div>
				<div className="grid min-w-0 gap-4 sm:grid-cols-2">
					<h3 className="m-0 text-base font-semibold sm:col-span-2">Цена и условия заказа</h3>
					<Field label={`Цена за ${unit === 'м' ? 'метр' : unit === 'катушка' ? 'катушку' : unit || 'штуку'}`}
						hint="Укажите 0 для цены по запросу">
						<input id="edit-price" inputMode="decimal" required className={input} value={price}
							aria-invalid={submitted && invalidPrice} onChange={(event) => updatePrice(event.target.value)} />
						{submitted && invalidPrice && <span role="alert" className="text-sm text-red-800">Укажите цену от 0, например 125,50.</span>}
					</Field>
					<Field label="Валюта">
						<select required className={input} value={form.currencyId} onChange={(event) => update({ currencyId: event.target.value })}>
							{!currencies.some((currency) => currency.id === product.currency.id) &&
								<option value={product.currency.id}>{product.currency.code}</option>}
							{currencies.map((currency) => <option key={currency.id} value={currency.id}>{currency.code} · {currency.name}</option>)}
						</select>
					</Field>
					<Field label="Единица продажи">
						<select className={input} value={unit ?? ''} onChange={(event) => update({ salesUnit: event.target.value || null })}>
							{salesUnits.map((value) => <option key={value} value={value}>{value || 'шт.'}</option>)}
						</select>
					</Field>
					<Field label="Шаг заказа" hint="Например, 10 для заказа по 10, 20, 30">
						<input type="number" min={1} max={2147483647} step={1} required className={input}
							value={Number.isFinite(step) ? step : ''} onChange={(event) => update({ orderStep: event.target.valueAsNumber })} />
					</Field>
					<Field label={`Остаток, ${unit || 'шт.'}`}>
						<input type="number" min={0} max={2147483647} step={1} required className={input}
							value={Number.isFinite(form.stockQuantity) ? form.stockQuantity : ''}
							onChange={(event) => update({ stockQuantity: event.target.valueAsNumber })} />
					</Field>
					<div className="flex items-center py-2 sm:min-h-11 sm:self-end">
						<Check label="Показывать на сайте" checked={form.isActive} onChange={(isActive) => update({ isActive })} />
					</div>
				</div>
			</div>
			<div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] p-4 sm:px-5">
				<Btn type="submit" variant="primary" className="!h-11 w-full sm:w-auto" disabled={!changed} loading={busyAction === 'save-product'}>
					Сохранить изменения
				</Btn>
				<Btn variant="ghost" onClick={cancel}>Отмена</Btn>
				<Btn variant="danger" className="sm:ml-auto" onClick={() => void handleDeleteProduct(product.id)} loading={busyAction === 'delete-product'}>
					<Trash2 size={15} aria-hidden /> Удалить товар
				</Btn>
			</div>
		</form>
	);
}

export function ProductEditor({ product }: { product: Product }) {
	const {
		admin, user, busyAction, notice, setNotice, productForm, setProductForm, resetProductEditor,
	} = useAdminPanel();
	const draft = useContentDraft();
	const [section, setSection] = useState<EditorSection>(draft.active ?? 'main');
	const heading = useRef<HTMLHeadingElement>(null);
	const changed = hasChanges(productForm, product);
	const dirty = changed || draft.dirty || draft.uploading;

	useEffect(() => {
		heading.current?.focus({ preventScroll: true });
		heading.current?.scrollIntoView({ block: 'start' });
	}, [product.id]);

	useEffect(() => {
		if (notice) heading.current?.scrollIntoView({ block: 'start' });
	}, [notice]);

	useEffect(() => {
		if (!dirty) return;
		function warn(event: BeforeUnloadEvent) {
			event.preventDefault();
			event.returnValue = true;
		}
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [dirty]);

	function canLeave() {
		return !dirty || window.confirm('Есть несохранённые изменения. Отменить их и продолжить?');
	}

	function close() {
		if (!canLeave()) return;
		setNotice(null);
		resetProductEditor();
	}

	function changeSection(next: EditorSection) {
		if (next === section || !canLeave()) return;
		if (changed) setProductForm(productFields(product));
		draft.reset();
		setNotice(null);
		setSection(next);
	}

	const sections = [
		{ key: 'main', label: 'Основное', Icon: Package, count: null },
		{ key: 'image', label: 'Фото', Icon: Images, count: product.images.length },
		{ key: 'description', label: 'Описания', Icon: FileText, count: product.descriptions.length },
		{ key: 'characteristic', label: 'Характеристики', Icon: ListChecks, count: product.characteristicItems.length },
	] as const;

	if (!admin && !user.brandIds.includes(product.brand.id)) {
		return <Panel className="space-y-3 p-4"><p role="alert">Этот товар относится к другому бренду.</p>
			<Btn onClick={resetProductEditor}>К списку товаров</Btn></Panel>;
	}

	return (
		<Panel className="min-w-0">
			<fieldset disabled={Boolean(busyAction) || draft.uploading} aria-busy={Boolean(busyAction) || draft.uploading} className="m-0 min-w-0 border-0 p-0">
				<div className="space-y-3 p-4 sm:px-5">
					<div className="flex flex-wrap items-center gap-2">
						<Btn variant="ghost" onClick={close} className="mr-auto !px-1 !text-[var(--primary-blue)]">
							<ArrowLeft size={17} aria-hidden /> К списку товаров
						</Btn>
						{product.isActive && (
							<Link className={btnClass('ghost', '!px-2')} href={`/product/${product.id}`} target="_blank" rel="noopener noreferrer">
								<ExternalLink size={15} aria-hidden /> <span className="sr-only sm:not-sr-only">Открыть на сайте</span>
							</Link>
						)}
						<Link href={{ pathname: '/admin/products/new', query: { templateId: product.id } }}
							className={btnClass()} onNavigate={(event) => {
								if (busyAction || draft.uploading || !canLeave()) event.preventDefault();
							}}>
							<Copy size={15} aria-hidden /> Создать похожий
						</Link>
					</div>
					<h2 ref={heading} tabIndex={-1} className="m-0 scroll-mt-44 text-lg font-semibold outline-none [overflow-wrap:anywhere]">
						{product.name}
					</h2>
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--muted)] [overflow-wrap:anywhere]">
						<ActivePill active={product.isActive} on="На сайте" />
						<span>{product.brand.name}</span>
						{product.sku && <span>Арт. {product.sku}</span>}
						{dirty && <span className="font-medium text-[#994400]">Есть несохранённые изменения</span>}
					</div>
				</div>
				<div role="group" aria-label="Разделы товара" className="flex flex-wrap gap-1 border-y border-[var(--line)] bg-[var(--surface)] p-2 sm:px-4">
					{sections.map(({ key, Icon, count, label }) => (
						<button key={key} type="button" aria-pressed={section === key} onClick={() => changeSection(key)}
							className={`inline-flex min-h-10 items-center gap-1.5 rounded px-2.5 text-[13px] font-medium transition sm:text-sm ${section === key
								? 'bg-[var(--primary-blue)] text-white' : 'text-[#3D4757] hover:bg-[#E2EAF5]'}`}>
							<Icon aria-hidden size={16} /> {label}
							{count !== null && <span className="text-xs tabular-nums">{count}</span>}
						</button>
					))}
				</div>
				{section === 'main'
					? <ProductFields product={product} changed={changed} cancel={close} />
					: <ProductContentEditor kind={section} key={section} draft={draft} />}
			</fieldset>
		</Panel>
	);
}

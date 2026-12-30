'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ChevronRight, Circle, ImageIcon, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
    createProduct, getBrands, getCategoryManagement, categoriesForBrand, getCurrencies, getProduct, updateProduct,
    saveProductCharacteristic, saveProductDescription, saveProductImage,
    type PagedResult, type Product, type SaveProductPayload,
} from '@/features/admin/api';
import { formatProductPrice } from '@/shared/lib/price';
import { Btn, fieldClass } from './kit';
import { getErrorMessage } from './shared';
import { NewProductDetails, ProductPhoto } from './NewProductDetails';
import { NewProductTemplate } from './NewProductTemplate';
import { ProductCategoryPicker } from './ProductCategoryPicker';
import { checkDraft, filled, prepareDraft, salesUnits, type Draft, type Catalog } from './newProduct';

type Props = {
    allowedBrandIds: string[] | null;
    initialCategoryId?: string;
    initialBrandId?: string;
    templateId?: string;
};
type Validation = ReturnType<typeof checkDraft>['errors'];
type ErrorKey = keyof Validation;

const listUrl = '/admin?tab=products';
const editorUrl = (productId: string) => `${listUrl}&productId=${encodeURIComponent(productId)}`;
const control = `${fieldClass} !h-11 min-w-0 !text-base sm:!text-[15px] aria-invalid:!border-red-700 scroll-mt-6`;

function focusField(id: string) {
    const field = document.getElementById(id);
    if (!field) return;
    const details = field.closest('details');
    if (details) details.open = true;
    field.scrollIntoView({ block: 'center' });
    field.focus({ preventScroll: true });
}

function InputGroup({ id, label, error, children }: { id: string; label: string; error: string; children: ReactNode }) {
    return (
        <div className="min-w-0 space-y-1.5">
            <label htmlFor={id} className="block text-sm font-medium">{label}</label>
            {children}
            {error && <p id={id + '-error'} className="text-sm text-red-800">{error}</p>}
        </div>
    );
}

async function allPages<T>(load: (params: { page: number; pageSize: number }) => Promise<PagedResult<T>>) {
    const rows: T[] = [];
    for (let page = 1; ; page++) {
        const { items, totalCount } = await load({ page, pageSize: 500 });
        rows.push(...items);
        if (!items.length || rows.length >= totalCount) return rows;
    }
}

export function NewProductForm({ allowedBrandIds, initialCategoryId, initialBrandId, templateId }: Props) {
    const [data, setData] = useState<{ catalog: Catalog; draft: Draft; notice: string }>();
    const [loadError, setLoadError] = useState('');
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let cancelled = false;
        async function start() {
            try {
                const [allBrands, { categories, rootsByBrand }, currencies] = await Promise.all([
                    allPages(getBrands), getCategoryManagement(), allPages(getCurrencies),
                ]);
                if (cancelled) return;
                const brands = allBrands.filter((brand) => !allowedBrandIds || allowedBrandIds.includes(brand.id))
                    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
                if (!brands.length || !currencies.length || !categories.length) {
                    setLoadError(!brands.length ? 'Нет доступных брендов. Попросите администратора назначить бренд.'
                        : 'Для создания товара нужны категории и валюта. Проверьте справочники.');
                    return;
                }
                const catalog = { brands, categories, rootsByBrand, currencies };
                let source: Product | undefined;
                if (templateId) {
                    try {
                        const item = await getProduct(templateId);
                        if (brands.some((brand) => brand.id === item.brand?.id)) source = item;
                    } catch {
                        // Недоступный образец не мешает создать товар вручную.
                    }
                }
                if (cancelled) return;
                const draft = prepareDraft(catalog, initialBrandId, initialCategoryId, source);
                const notice = templateId
                    ? source ? 'Образец загружен. Проверьте название, цену и укажите новый артикул.' : 'Образец недоступен. Выберите другой или заполните карточку вручную.'
                    : initialCategoryId && !draft.categoryIds.length ? 'Категория недоступна. Выберите другую.' : '';
                setData({ catalog, draft, notice });
            } catch (error) {
                if (!cancelled) setLoadError(`Не удалось загрузить справочники. ${getErrorMessage(error)}`);
            }
        }
        void start();
        return () => { cancelled = true; };
    }, [allowedBrandIds, initialBrandId, initialCategoryId, templateId, retry]);

    return (
        <section className="px-3 pb-6 pt-5 sm:px-7 [&_button:enabled]:cursor-pointer">
            <Link href={listUrl} className="mb-3 inline-flex min-h-8 items-center gap-2 text-sm hover:underline">
                <ArrowLeft size={16} aria-hidden />К списку товаров
            </Link>
            {loadError ? (
                <div role="alert" className="space-y-3 rounded-lg border border-red-200 p-4 text-sm">
                    <p className="text-red-800">{loadError}</p>
                    <Btn onClick={() => { setLoadError(''); setRetry(retry + 1); }}>Загрузить ещё раз</Btn>
                </div>
            ) : data ? (
                <Editor key={[initialBrandId, initialCategoryId, templateId].join('/')} allowedBrandIds={allowedBrandIds} catalog={data.catalog} initial={data.draft} notice={data.notice} />
            ) : (
                <p role="status" className="flex items-center gap-2 py-6 text-sm text-[var(--muted)]"><Loader2 size={16} className="animate-spin" aria-hidden />Загружаем форму товара…</p>
            )}
        </section>
    );
}

function Editor({ catalog, initial, allowedBrandIds, notice }: { catalog: Catalog; initial: Draft; allowedBrandIds: string[] | null; notice: string }) {
    const router = useRouter();
    const [draft, setDraft] = useState(initial);
    const [uploading, setUploading] = useState(false);
    const [copying, setCopying] = useState(false);
    const [attempted, setAttempted] = useState(false);
    const [saving, setSaving] = useState('');
    const [failure, setFailure] = useState('');
    const [createdId, setCreatedId] = useState('');
    const [hint, setHint] = useState(notice);
    const { brands, currencies, rootsByBrand } = catalog;
    const { name, sku, brandId, currencyId, categoryIds, byRequest, price, stock, salesUnit, orderStep, photos, photoUrl, descriptions, specs } = draft;
    const categories = categoriesForBrand(catalog.categories, rootsByBrand, brandId);
    const currency = currencies.find((item) => item.id === currencyId);
    const brand = brands.find((item) => item.id === brandId);
    const { errors, amount, specIndex } = checkDraft(draft, catalog);
    const firstError = (Object.keys(errors) as ErrorKey[]).find((key) => errors[key]);
    const busy = Boolean(saving || createdId || copying);
    const unit = salesUnit || 'шт.';
    const checks: { key: ErrorKey; label: string; done: boolean }[] = [
        { key: 'name', label: 'Название', done: !errors.name },
        { key: 'brand', label: 'Бренд', done: !errors.brand },
        { key: 'category', label: 'Категория', done: !errors.category },
        { key: errors.currency ? 'currency' : 'price', label: 'Цена', done: !errors.price && !errors.currency },
    ];

    function change(patch: Partial<Draft>) {
        setDraft((current) => ({ ...current, ...patch }));
        setFailure('');
    }

    function visible(key: ErrorKey) {
        const touched = (key === 'name' && name.trim()) || (key === 'price' && price.trim()) ||
            key === 'step' || key === 'stock' || key === 'sku';
        return attempted || touched ? errors[key] : '';
    }

    function attrs(key: ErrorKey) {
        const invalid = !!visible(key);
        return { id: key, 'aria-invalid': invalid, 'aria-describedby': invalid ? key + '-error' : undefined, className: control };
    }

    function applyTemplate(item: Product) {
        setDraft(prepareDraft(catalog, undefined, undefined, item));
        setHint('Образец загружен. Проверьте название, цену и укажите новый артикул.');
        setAttempted(false);
        setFailure('');
        requestAnimationFrame(() => focusField('name'));
    }

    async function save(publish: boolean) {
        if (busy || uploading) return;
        setAttempted(true);
        if (firstError || amount === null) {
            focusField(firstError === 'spec' ? `spec-${specIndex}` : firstError ?? 'price');
            return;
        }
        const payload: SaveProductPayload = {
            name: name.trim(), sku: sku.trim() || null, brandId, currencyId, categoryIds,
            price: amount, stockQuantity: Number(stock), orderStep: Number(orderStep), salesUnit: salesUnit || null,
            isActive: false,
        };
        let productId = '';
        let stage = 'карточку';
        setSaving('Сохраняем карточку…');
        setFailure('');
        try {
            // Вложенные данные требуют ID. Сначала сохраняем черновик, чтобы неполная карточка не попала в каталог.
            const item = await createProduct(payload);
            productId = item.id;
            setCreatedId(item.id);
            const images = photoUrl.trim() ? [...photos, photoUrl.trim()] : photos;
            for (const [index, imageUrl] of images.entries()) {
                stage = `фото № ${index + 1}`;
                setSaving(`Сохраняем ${stage}…`);
                await saveProductImage(productId, { imageUrl, isMain: index === 0, sortOrder: index });
            }
            for (const [index, row] of descriptions.filter((entry) => entry.content.trim()).entries()) {
                stage = `описание № ${index + 1}`;
                setSaving(`Сохраняем ${stage}…`);
                await saveProductDescription(productId, { type: row.type, content: row.content.trim(), sortOrder: index });
            }
            for (const [index, row] of specs.filter(filled).entries()) {
                stage = `характеристику «${row.name.trim()}»`;
                setSaving(`Сохраняем характеристику ${index + 1}…`);
                await saveProductCharacteristic(productId, {
                    name: row.name.trim(),
                    value: row.type === 2 ? row.value.trim().replace(/^([-+]?\d+),(\d+)$/, '$1.$2') : row.value.trim(),
                    unit: row.unit?.trim() || null, type: row.type, sortOrder: index,
                });
            }
            if (publish) {
                stage = 'статус публикации';
                setSaving('Публикуем…');
                await updateProduct(productId, { ...payload, isActive: true });
            }
            toast.success(publish ? 'Товар опубликован' : 'Черновик сохранён');
            router.replace(editorUrl(productId));
        } catch (error) {
            const message = getErrorMessage(error);
            setFailure(productId
                ? `Товар создан. Не удалось подтвердить ${stage}. ${message} Откройте карточку, чтобы проверить данные и завершить сохранение.`
                : `Не удалось создать товар. ${message}`);
            setSaving('');
        }
    }

    return (
        <>
            <NewProductTemplate allowedBrandIds={allowedBrandIds} onApply={applyTemplate} disabled={Boolean(saving || createdId || uploading)}
                onCopying={setCopying} dirty={draft !== initial} />
            {hint && <p role="status" className="mb-4 rounded-md bg-[#EAF0F8] px-4 py-3 text-sm text-[var(--primary-blue)]">{hint}</p>}
            <form noValidate onSubmit={(event) => event.preventDefault()} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_335px] xl:gap-7">
                <fieldset className="min-w-0 space-y-5" disabled={busy}>
                    <section className="min-w-0 space-y-4 rounded-lg border border-[var(--line)] p-3 sm:p-5">
                        <div className="flex flex-wrap items-baseline gap-x-3">
                            <h2 className="text-lg font-semibold">Основные данные</h2>
                            <span className="text-[13px] text-[var(--muted)]">* Обязательные поля</span>
                        </div>
                        <InputGroup id="name" label="Название товара *" error={visible('name')}>
                            <input {...attrs('name')} required value={name} onChange={(e) => change({ name: e.target.value })} placeholder="Например, труба ПНД 32 мм" />
                        </InputGroup>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <InputGroup id="brand" label="Бренд *" error={visible('brand')}>
                                <select {...attrs('brand')} required value={brandId} onChange={(e) => change({ brandId: e.target.value, ...(Object.keys(rootsByBrand).length && { categoryIds: [] }) })}>
                                    {brands.length !== 1 && <option value="">Выберите бренд</option>}
                                    {brands.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isActive === false ? ' (скрыт)' : ''}</option>)}
                                </select>
                            </InputGroup>
                            <InputGroup id="sku" label="Артикул" error={visible('sku')}>
                                <input {...attrs('sku')} value={sku} onChange={(e) => change({ sku: e.target.value })} placeholder="Код из прайс-листа" />
                            </InputGroup>
                        </div>
                        <ProductCategoryPicker inputId="category" label="Категории *" categories={categories} selectedIds={categoryIds}
                            onChange={(ids) => change({ categoryIds: ids })} error={visible('category')} />
                    </section>
                    <section className="min-w-0 space-y-4 rounded-lg border border-[var(--line)] p-3 sm:p-5">
                        <h2 className="text-lg font-semibold">Цена и условия заказа</h2>
                        <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
                            <InputGroup id="price" label={`Цена за ${unit === 'м' ? 'метр' : unit === 'катушка' ? 'катушку' : 'штуку'} *`} error={visible('price')}>
                                <input {...attrs('price')} required={!byRequest} readOnly={byRequest} inputMode="decimal" value={byRequest ? '' : price}
                                    placeholder={byRequest ? 'По запросу' : '0,00'} onChange={(e) => change({ price: e.target.value })} />
                            </InputGroup>
                            <InputGroup id="currency" label="Валюта *" error={visible('currency')}>
                                <select {...attrs('currency')} required value={currencyId} onChange={(e) => change({ currencyId: e.target.value })}>
                                    {!currencyId && <option value="">Выберите</option>}
                                    {currencies.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}
                                </select>
                            </InputGroup>
                            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm sm:mt-[26px]">
                                <input type="checkbox" checked={byRequest} onChange={(e) => change({ byRequest: e.target.checked })} className="size-4 accent-[var(--primary-blue)]" />
                                По запросу
                            </label>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <InputGroup id="salesUnit" label="Единица продажи" error="">
                                <select id="salesUnit" className={control} value={salesUnit} onChange={(e) => change({ salesUnit: e.target.value })}>
                                    {!salesUnits.includes(salesUnit) && <option value={salesUnit}>{salesUnit}</option>}
                                    {salesUnits.map((value) => <option key={value} value={value}>{value || 'шт.'}</option>)}
                                </select>
                            </InputGroup>
                            <InputGroup id="step" label={`Шаг заказа, ${unit}`} error={visible('step')}>
                                <input {...attrs('step')} inputMode="numeric" value={orderStep} onChange={(e) => change({ orderStep: e.target.value })} />
                            </InputGroup>
                            <InputGroup id="stock" label={`Остаток, ${unit}`} error={visible('stock')}>
                                <input {...attrs('stock')} inputMode="numeric" value={stock} placeholder="0" onChange={(e) => change({ stock: e.target.value })} />
                            </InputGroup>
                        </div>
                        <p className="text-[13px] text-[var(--muted)]">
                            {!errors.step && Number(orderStep) > 1
                                ? `Количество кратно ${Number(orderStep)}\u00a0${unit}`
                                : 'Например, при шаге 10 можно заказать 10, 20 или 30 единиц.'}
                        </p>
                    </section>
                    <NewProductDetails draft={draft} change={change} uploading={uploading} onUploading={setUploading} />
                </fieldset>

                <aside aria-label="Проверка и публикация" className="min-w-0 rounded-lg border border-[var(--line)] bg-white lg:sticky lg:top-4">
                    <div className="rounded-t-lg bg-[var(--surface)] p-4 sm:p-5">
                        <h2 className="mb-3 text-sm font-semibold">Предпросмотр товара</h2>
                        <div className="flex items-start gap-3">
                            <div className="grid size-[68px] shrink-0 place-items-center rounded border border-[var(--line)] bg-white p-1">
                                {photos[0] ? (
                                    <ProductPhoto url={photos[0]} alt="Главное фото" compact />
                                ) : <ImageIcon size={24} className="text-[#788698]" aria-hidden />}
                            </div>
                            <div className="min-w-0 [overflow-wrap:anywhere]">
                                <div className="text-xs text-[var(--muted)]">{[brand?.name || 'Бренд', sku].filter(Boolean).join(' · ')}</div>
                                <div className="my-1 line-clamp-3 text-[15px] font-medium leading-snug">{name.trim() || 'Название товара'}</div>
                                <div className="text-lg font-semibold text-[var(--primary-blue)]">
                                    {amount === null ? '—' : formatProductPrice(amount, currency?.code)}
                                    {amount !== null && amount > 0 && <span className="text-sm font-normal"> / {unit}</span>}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-3 p-4 sm:p-5">
                        <div className="flex items-baseline justify-between gap-2">
                            <h2 className="font-semibold">Обязательные поля</h2>
                            <span aria-live="polite" className="text-sm text-[var(--muted)]">{checks.filter((item) => item.done).length} из {checks.length}</span>
                        </div>
                        <ul>
                            {checks.map((item) => (
                                <li key={item.label}>
                                    <button type="button" disabled={busy} onClick={() => focusField(item.key)}
                                        className="flex min-h-9 w-full items-center gap-2 rounded text-left text-sm hover:bg-[var(--surface)]">
                                        {item.done ? <Check size={18} aria-hidden className="rounded-full bg-[#137549] p-0.5 text-white" strokeWidth={3} />
                                            : <Circle size={18} aria-hidden className="text-[#8494A7]" />}
                                        <span className="sr-only">{item.done ? 'Заполнено' : 'Заполните'}</span>
                                        {item.label}<ChevronRight size={14} className="ml-auto text-[var(--muted)]" aria-hidden />
                                    </button>
                                </li>
                            ))}
                        </ul>
                        {firstError && (attempted || visible(firstError)) && (
                            <button type="button" className="block w-full rounded-md bg-red-50 p-3 text-left text-sm text-red-800"
                                onClick={() => focusField(firstError === 'spec' ? `spec-${specIndex}` : firstError)}>{errors[firstError]} <ArrowUpRight size={15} aria-hidden className="inline" /></button>
                        )}
                        {failure && <p role="alert" className="text-sm text-red-800 [overflow-wrap:anywhere]">{failure}</p>}
                        {createdId && failure ? (
                            <Link href={editorUrl(createdId)} className="inline-flex min-h-11 items-center gap-1 font-medium">Открыть товар<ArrowUpRight size={16} aria-hidden /></Link>
                        ) : saving ? (
                            <p role="status" className="flex min-h-11 items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" aria-hidden />{saving}</p>
                        ) : (
                            <>
                                <Btn variant="primary" className="!h-11 w-full !text-[15px]" disabled={busy || uploading} onClick={() => void save(true)}>Опубликовать товар</Btn>
                                <Btn className="!h-11 w-full !text-sm" disabled={busy || uploading} onClick={() => void save(false)}>Сохранить черновик</Btn>
                                <p className="text-[13px] text-[var(--muted)]">Черновик скрыт от покупателей. Оба варианта сохраняют все заполненные разделы.</p>
                            </>
                        )}
                    </div>
                </aside>
            </form>
        </>
    );
}

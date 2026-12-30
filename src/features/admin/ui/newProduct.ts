import { categoriesForBrand } from '@/features/admin/api';
import type { Brand, Category, Currency, Product, SaveCharacteristicPayload, SaveDescriptionPayload } from '@/features/admin/api';

export type Spec = Omit<SaveCharacteristicPayload, 'sortOrder'>;
export type Description = Omit<SaveDescriptionPayload, 'sortOrder'>;
export type Catalog = { brands: Brand[]; categories: Category[]; rootsByBrand: Record<string, string>; currencies: Currency[] };
export type Draft = {
    name: string;
    sku: string;
    brandId: string;
    categoryIds: string[];
    currencyId: string;
    price: string;
    byRequest: boolean;
    stock: string;
    salesUnit: string;
    orderStep: string;
    photos: string[];
    photoUrl: string;
    descriptions: Description[];
    specs: Spec[];
    paste: string;
};

export const emptySpec: Spec = { name: '', value: '', unit: '', type: 1 };
export const emptyDescription: Description = { type: 2, content: '' };
export const salesUnits = ['', 'м', 'катушка'];

function hasCategory(tree: Category[], id: string): boolean {
    return tree.some((node) => node.id === id || (node.children?.length && hasCategory(node.children, id)));
}

export function prepareDraft(catalog: Catalog, brand?: string, category?: string, source?: Product): Draft {
    const { currencies, brands } = catalog;
    const base = currencies.find((c) => c.code === 'RUB') ?? currencies.find((c) => c.isBase) ?? currencies[0];
    const brandId = brands.find((b) => b.id === (source?.brand?.id ?? brand))?.id ?? (brands.length === 1 ? brands[0].id : '');
    const categories = categoriesForBrand(catalog.categories, catalog.rootsByBrand, brandId);
    const descriptions = source?.descriptions?.slice().sort((a, b) => a.sortOrder - b.sortOrder);
    const specs = source?.characteristicItems?.slice().sort((a, b) => a.sortOrder - b.sortOrder);
    return {
        name: source?.name ?? '',
        sku: '',
        brandId,
        categoryIds: source
            ? (source.categories ?? []).map((item) => item.id).filter((id) => hasCategory(categories, id))
            : category && hasCategory(categories, category) ? [category] : [],
        currencyId: source ? currencies.find((c) => c.id === source.currency?.id)?.id ?? '' : base?.id ?? '',
        price: source && source.price > 0 ? String(source.price) : '',
        byRequest: source?.price === 0,
        stock: '',
        salesUnit: source?.salesUnit ?? '',
        orderStep: String(source?.orderStep ?? 1),
        photos: [],
        photoUrl: '',
        descriptions: descriptions?.length ? descriptions.map(({ type, content }) => ({ type, content })) : [emptyDescription],
        specs: specs?.length ? specs.map(({ type, name, value, unit }) => ({ type, name, value, unit })) : [emptySpec],
        paste: '',
    };
}

export function parsePrice(text: string) {
    const price = text.trim();
    if (!/^(?:\d+|\d{1,3}(?:\s\d{3})+)(?:[,.]\d+)?$/.test(price)) return null;
    const value = Number(price.replace(/\s/g, '').replace(',', '.'));
    return value > 0 && value <= Number.MAX_SAFE_INTEGER ? value : null;
}

function integer(text: string, minimum: number) {
    const value = Number(text);
    return /^\d+$/.test(text.trim()) && value >= minimum && value <= 2147483647;
}

export function parseSpecs(text: string): Spec[] {
    return text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
        const tabular = line.includes('\t');
        const parts = tabular ? line.split('\t') : line.split(':');
        const name = parts.shift()?.trim() ?? '';
        const unit = tabular && parts.length === 2 ? parts.pop()?.trim() : '';
        return { ...emptySpec, name, value: parts.join(tabular ? ' ' : ':').trim(), unit };
    });
}

export function filled(spec: Spec) {
    return Boolean(spec.name.trim() || spec.value.trim() || spec.unit?.trim());
}

export function specError(spec: Spec) {
    if (!filled(spec)) return '';
    const name = spec.name.trim();
    if (!name || !spec.value.trim()) return 'Заполните параметр и значение или удалите строку.';
    if (name.length > 100) return 'Сократите название параметра до 100 символов.';
    return '';
}

export function photoError(url: string, photos: string[]) {
    const value = url.trim();
    if (!value) return '';
    if (photos.includes(value)) return 'Это фото уже добавлено.';
    if (/^\/uploads\/[\w./-]+$/i.test(value) && !value.includes('..')) return '';
    try {
        const parsed = new URL(value);
        if (/^https?:\/\//i.test(value) && !parsed.username && !parsed.password) return '';
    } catch { /* Показываем общую подсказку ниже. */ }
    return 'Укажите ссылку на фото, начинающуюся с https:// или http://.';
}

export function checkDraft(draft: Draft, catalog: Catalog) {
    const { name, sku, brandId, currencyId, categoryIds, byRequest, price, stock, orderStep, photos, photoUrl, paste, specs } = draft;
    const amount = byRequest ? 0 : parsePrice(price);
    const specIndex = specs.findIndex(specError);
    const errors = {
        name: name.trim().length < 3 || name.trim().length > 300 ? 'Введите название от 3 до 300 символов.' : '',
        brand: catalog.brands.some((item) => item.id === brandId) ? '' : 'Выберите бренд из списка.',
        sku: sku.trim().length > 100 ? 'Сократите артикул до 100 символов.' : '',
        category: categoryIds.length ? '' : 'Выберите хотя бы одну категорию.',
        price: amount === null ? 'Укажите цену больше нуля или выберите «По запросу».' : '',
        currency: catalog.currencies.some((item) => item.id === currencyId) ? '' : 'Выберите валюту.',
        stock: stock.trim() && !integer(stock, 0) ? 'Укажите целый остаток от 0 до 2 147 483 647.' : '',
        step: integer(orderStep, 1) ? '' : 'Укажите целое число от 1 до 2 147 483 647.',
        photo: photoError(photoUrl, photos),
        paste: paste.trim() ? 'Добавьте строки из буфера в таблицу или очистите поле.' : '',
        spec: specIndex < 0 ? '' : `Проверьте характеристику № ${specIndex + 1}.`,
    };
    return { errors, amount, specIndex };
}

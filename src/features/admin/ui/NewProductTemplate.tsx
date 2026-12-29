import { useState } from 'react';
import { Copy, Search } from 'lucide-react';
import { getProduct, getProducts, type Product } from '@/features/admin/api';
import { Btn, fieldClass } from './kit';

type Props = {
    allowedBrandIds: string[] | null;
    onApply: (product: Product) => void;
    onCopying: (copying: boolean) => void;
    disabled: boolean;
    dirty: boolean;
};

export function NewProductTemplate({ allowedBrandIds, onApply, onCopying, disabled, dirty }: Props) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [items, setItems] = useState<Product[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    async function search() {
        if (busy || disabled || !query.trim()) return;
        setBusy(true);
        setItems([]);
        setMessage('');
        try {
            const page = await getProducts({ searchQuery: query.trim(), page: 1, pageSize: 8, brandIds: allowedBrandIds ?? undefined });
            setItems(page.items);
            if (!page.items.length) setMessage('Товары не найдены. Проверьте название или артикул.');
        } catch {
            setMessage('Не удалось выполнить поиск. Попробуйте ещё раз.');
        } finally {
            setBusy(false);
        }
    }

    async function copy(productId: string) {
        if (busy || disabled || (dirty && !window.confirm('Заменить введённые данные образцом? Введённые поля и добавленные фото будут сброшены.'))) return;
        setBusy(true);
        try {
            onCopying(true);
            const product = await getProduct(productId);
            if (allowedBrandIds && !allowedBrandIds.includes(product.brand?.id)) {
                setMessage('Нет доступа к бренду этого товара.');
                return;
            }
            onApply(product);
            setItems([]);
            setQuery('');
            setMessage('');
            setOpen(false);
        } catch {
            setMessage('Не удалось загрузить образец. Выберите другой товар или повторите попытку.');
        } finally {
            setBusy(false);
            onCopying(false);
        }
    }

    return (
        <div className="mb-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-[26px] font-semibold leading-tight">Новый товар</h1>
                <Btn aria-expanded={open} aria-controls="sample" onClick={() => setOpen(!open)} disabled={disabled || busy}>
                    <Copy size={16} aria-hidden />{open ? 'Закрыть образцы' : 'Заполнить по образцу'}
                </Btn>
            </div>
            <form hidden={!open} id="sample" role="search" className="mt-4 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
                onSubmit={(event) => { event.preventDefault(); void search(); }}>
                <label htmlFor="sample-search" className="block text-sm font-medium">Найдите похожий товар</label>
                <p className="mt-1 text-[13px] text-[var(--muted)]">Перенесём основные данные, описания и характеристики. Артикул, остаток и фото нужно добавить отдельно.</p>
                <fieldset disabled={disabled || busy} className="mt-3 flex min-w-0 flex-wrap gap-2">
                    <input type="search" id="sample-search" className={`${fieldClass} min-w-0 flex-[1_1_170px]`} placeholder="Название или артикул" maxLength={200}
                        value={query} onChange={(event) => { setQuery(event.target.value); setItems([]); setMessage(''); }} />
                    <Btn type="submit" disabled={!query.trim()} loading={busy}>{!busy && <Search size={16} aria-hidden />}Найти</Btn>
                </fieldset>
                {message && <p role="status" className="mt-2 text-sm">{message}</p>}
                {!!items.length && (
                    <ul className="mt-3 divide-y divide-[var(--line)] rounded border border-[var(--line)] bg-white">
                        {items.map((item) => (
                            <li key={item.id}>
                                <button type="button" className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm hover:bg-[#EAF0F8] disabled:opacity-60"
                                    onClick={() => void copy(item.id)} disabled={disabled || busy}>
                                    <span className="min-w-0 flex-[1_1_220px] [overflow-wrap:anywhere]">{item.name}
                                        <span className="block text-xs text-[var(--muted)]">{[item.brandName, item.sku].filter(Boolean).join(' · ')}</span>
                                    </span>
                                    <span className="font-medium text-[var(--blue-accent)]">Выбрать</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </form>
        </div>
    );
}

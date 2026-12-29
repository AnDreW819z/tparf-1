import { useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import type { Category } from '@/features/admin/api';

type Props = {
    categories: Category[];
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    single?: boolean;
    label?: string;
    inputId?: string;
    error?: string;
};

const PAGE_SIZE = 35;

function normalize(value: string) {
    return value.trim().toLowerCase().replaceAll('ё', 'е');
}

function indexTree(tree: Category[]) {
    const index = new Map<string, { node: Category; parents: Category[]; path: string; search: string }>();
    function visit(nodes: Category[], parents: Category[]) {
        for (const node of nodes) {
            if (index.has(node.id)) continue;
            const path = parents.map((item) => item.name).join(' › ');
            index.set(node.id, { node, parents, path, search: normalize(path + ' ' + node.name) });
            if (node.children?.length) visit(node.children, [...parents, node]);
        }
    }
    visit(tree, []);
    return index;
}

function categoryNote(category: Category) {
    if (category.externalUrl) return 'внешняя ссылка';
    if (category.isActive === false) return 'скрыта';
    return '';
}

export function ProductCategoryPicker({ categories, selectedIds, onChange, single = false, label = 'Категории', inputId, error }: Props) {
    const uid = useId();
    const id = inputId ?? uid;
    const input = useRef<HTMLInputElement>(null);
    const results = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [parent, setParent] = useState('');
    const [limit, setLimit] = useState(PAGE_SIZE);
    const index = useMemo(() => indexTree(categories), [categories]);
    const current = index.get(parent);
    const branch = current ? [...current.parents, current.node] : [];
    const search = normalize(query);
    const options = useMemo(() => {
        if (!search) return current?.node.children ?? categories;
        const words = search.split(/[\s›/]+/).filter(Boolean);
        const exact: Category[] = [];
        const partial: Category[] = [];
        const nested: Category[] = [];
        for (const entry of index.values()) {
            const name = normalize(entry.node.name);
            if (name === search) exact.push(entry.node);
            else if (words.every((word) => name.includes(word))) partial.push(entry.node);
            else if (words.every((word) => entry.search.includes(word.length > 4 ? word.slice(0, -1) : word))) nested.push(entry.node);
        }
        return [...exact, ...partial, ...nested];
    }, [index, categories, current, search]);

    function resetResults() {
        setLimit(PAGE_SIZE);
        if (results.current) results.current.scrollTop = 0;
    }

    function browse(parentId = '') {
        setParent(parentId);
        setQuery('');
        resetResults();
        input.current?.focus();
    }

    function close() {
        setOpen(false);
        setQuery('');
        setParent('');
        resetResults();
    }

    function toggle(categoryId: string) {
        const remove = selectedIds.includes(categoryId);
        onChange(remove ? selectedIds.filter((key) => key !== categoryId) : single ? [categoryId] : [...selectedIds, categoryId]);
        input.current?.focus();
        close();
    }

    const selected = index.get(selectedIds[0]);
    const showSingle = single && selectedIds.length > 0 && !open;
    const placeholder = single ? 'Все категории' : selectedIds.length ? 'Добавить ещё' : 'Найти категорию';

    return (
        <div
            className="min-w-0 text-sm"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) close();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                    event.preventDefault();
                    event.stopPropagation();
                    input.current?.focus();
                    close();
                }
            }}
        >
            <label htmlFor={id} className={single ? 'sr-only' : 'mb-1.5 block font-medium'}>{label}</label>
            {!single && selectedIds.map((categoryId) => {
                const entry = index.get(categoryId);
                const note = entry && categoryNote(entry.node);
                return (
                    <div key={categoryId} className="mb-2 flex items-center justify-between gap-2 rounded bg-[#EAF0F8] py-1 pl-3 pr-1 text-[var(--primary-blue)]">
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                            {entry?.path && <span className="block text-xs text-[#455C77]">{entry.path}</span>}
                            <strong className="font-medium">{entry?.node.name ?? 'Недоступная категория'}</strong>
                            {note && <span className="text-xs"> · {note}</span>}
                        </span>
                        <button type="button" className="grid size-9 shrink-0 place-items-center rounded hover:bg-white"
                            aria-label={`Убрать категорию ${entry?.node.name ?? ''}`} onClick={() => toggle(categoryId)}>
                            <X size={16} aria-hidden />
                        </button>
                    </div>
                );
            })}
            <div className={`flex min-w-0 items-center rounded border bg-white focus-within:ring-2 focus-within:ring-[var(--blue-accent)] ${error ? 'border-red-700' : 'border-[#C9D0D8]'}`}>
                <Search size={16} aria-hidden className="pointer-events-none ml-3 shrink-0 text-[var(--muted)]" />
                <input
                    ref={input}
                    id={id}
                    type={showSingle ? 'text' : 'search'}
                    autoComplete="off"
                    value={showSingle ? selected?.node.name ?? 'Недоступная категория' : query}
                    title={showSingle ? [selected?.path, selected?.node.name].filter(Boolean).join(' › ') : undefined}
                    placeholder={placeholder}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? uid + '-error' : undefined}
                    className={`min-w-0 flex-1 truncate px-2 outline-none ${single ? 'h-[40px]' : 'h-[42px] text-base sm:text-[15px]'}`}
                    onFocus={(event) => { if (showSingle) event.target.select(); }}
                    onClick={() => setOpen(true)}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        resetResults();
                        setOpen(true);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowDown' || event.key === 'Enter') {
                            event.preventDefault();
                            if (!open) setOpen(true);
                            else if (event.key === 'Enter' && search && options.length) toggle(options[0].id);
                            else results.current?.querySelector('button')?.focus();
                        }
                    }}
                />
                {showSingle ? (
                    <button type="button" aria-label="Сбросить категорию" className="grid size-[34px] shrink-0 place-items-center" onClick={() => toggle(selectedIds[0])}>
                        <X size={16} aria-hidden />
                    </button>
                ) : (
                    <button type="button" aria-expanded={open} aria-label={open ? 'Закрыть список категорий' : 'Открыть список категорий'}
                        className="grid size-[34px] shrink-0 place-items-center" onClick={() => {
                            input.current?.focus();
                            if (open) close();
                            else setOpen(true);
                        }}>
                        <ChevronDown size={16} className={open ? 'rotate-180' : ''} aria-hidden />
                    </button>
                )}
            </div>
            {error && <p id={uid + '-error'} className="mt-1 text-sm text-red-800">{error}</p>}
            {open && (
                <div className="mt-1 rounded border border-[var(--line)] bg-white">
                    <div className="flex flex-wrap items-center gap-1 bg-[var(--surface)] px-3 py-1 text-[13px] text-[var(--primary-blue)]">
                        <button type="button" className="min-h-8 font-medium hover:underline" onClick={() => browse()}>Весь каталог</button>
                        {search ? <span role="status" className="text-[var(--muted)]">· Найдено {options.length}</span> : branch.map((item) => (
                            <button key={item.id} type="button" className="flex min-h-8 min-w-0 items-center gap-1 text-left hover:underline [overflow-wrap:anywhere]" onClick={() => browse(item.id)}>
                                <ChevronRight className="shrink-0" size={13} aria-hidden />{item.name}
                            </button>
                        ))}
                        <button type="button" className="ml-auto min-h-8 hover:underline" onClick={() => { input.current?.focus(); close(); }}>Готово</button>
                    </div>
                    <div ref={results} className="max-h-64 divide-y divide-[var(--line)] overflow-y-auto overscroll-contain">
                        {options.slice(0, limit).map((node) => {
                            const selected = selectedIds.includes(node.id);
                            const path = index.get(node.id)?.path;
                            const note = categoryNote(node);
                            return (
                                <div key={node.id} className="flex items-stretch">
                                    <button type="button" aria-pressed={selected} onClick={() => toggle(node.id)}
                                        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left hover:bg-[#F3F7FC] focus-visible:-outline-offset-2">
                                        <span className={`grid size-4 shrink-0 place-items-center border ${single ? 'rounded-full' : 'rounded'} ${selected ? 'border-[var(--primary-blue)] bg-[var(--primary-blue)] text-white' : 'border-[#788698]'}`}>
                                            {selected && <Check size={12} aria-hidden />}
                                        </span>
                                        <span className="min-w-0 [overflow-wrap:anywhere]">
                                            {node.name}{note && <span className="text-xs text-[var(--muted)]"> · {note}</span>}
                                            {search && path && <span className="block text-xs text-[var(--muted)]">{path}</span>}
                                        </span>
                                    </button>
                                    {!!node.children?.length && (
                                        <button type="button" aria-label={`Подкатегории ${node.name}`} onClick={() => browse(node.id)}
                                            className="flex min-w-11 items-center justify-center gap-1 border-l border-[var(--line)] px-2 text-xs text-[var(--blue-accent)] hover:bg-[#EAF0F8] focus-visible:-outline-offset-2">
                                            {node.children.length}<ChevronRight size={16} aria-hidden />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                        {!options.length && <p className="p-3 text-[var(--muted)]">Категории не найдены. Попробуйте другое название.</p>}
                        {options.length > limit && <button type="button" className="min-h-10 w-full text-[var(--primary-blue)]" onClick={() => setLimit(limit + PAGE_SIZE)}>Показать ещё</button>}
                    </div>
                </div>
            )}
        </div>
    );
}

'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { FolderTree, PackagePlus } from 'lucide-react';
import { createCategory, type Category } from '../../api';
import { Btn, Field, Panel, PanelHeader, fieldClass } from '../kit';
import { useAdminPanel } from '../useAdminPanelState';
import { CategoryBrowser, type CategoryRow } from './CategoryBrowser';

function branchRows(nodes: Category[], parents: Category[] = []): CategoryRow[] {
    return nodes.flatMap((node) => [
        { ...node, parents, parentPath: parents.map((item) => item.name).join(' › ') },
        ...branchRows(node.children ?? [], [...parents, node]),
    ]);
}

export function BrandCategoriesTab() {
    const { categories, rootsByBrand, runAction, busyAction, loadCategoriesData, setNotice } = useAdminPanel();
    const roots = categories.filter((item) => Object.values(rootsByBrand).includes(item.id));
    const rows = branchRows(roots);
    const [expanded, setExpanded] = useState(() => new Set(roots.map((root) => root.id)));
    const [parentId, setParentId] = useState(roots.length === 1 ? roots[0].id : '');
    const [name, setName] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const parent = rows.find((row) => row.id === parentId);
    const rootId = parent?.parents[0]?.id ?? parent?.id;
    const brandId = Object.keys(rootsByBrand).find((key) => rootsByBrand[key] === rootId);
    const title = name.trim();
    const duplicate = parent?.children?.some((child) => child.name.trim().toLowerCase() === title.toLowerCase());

    function selectParent(row?: CategoryRow) {
        if (!row) return;
        setNotice(null);
        setParentId(row.id);
        input.current?.focus();
    }

    function submit(event: React.FormEvent) {
        event.preventDefault();
        if (busyAction || !parent || !brandId || !title || duplicate) return;
        void runAction('save-category', async () => {
            const created = await createCategory({ name: title, parentId: parent.id, sortOrder: 0, isActive: true });
            setName('');
            setExpanded(new Set([...expanded, ...parent.parents.map((item) => item.id), parent.id]));
            setParentId(created.id);
            await loadCategoriesData();
        }, `Категория «${title}» создана. Теперь в неё можно добавить товар или подкатегорию.`);
    }

    return (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(370px,38%)]">
            <fieldset disabled={Boolean(busyAction)} className="min-w-0" aria-label="Категории бренда">
                <CategoryBrowser rows={rows} expanded={expanded} onExpand={setExpanded} onCreate={selectParent} parentId={parentId} />
            </fieldset>
            <Panel className="min-w-0">
                <PanelHeader title={parent?.parents.length ? 'Новая подкатегория' : 'Новая категория'} />
                <form onSubmit={submit} className="space-y-4 p-4 sm:p-5">
                    <div className="text-sm">
                        <p className="mb-2 font-medium">Место в каталоге</p>
                        <div className="flex items-start gap-2 rounded-md bg-[#EFF4FA] p-3 text-[var(--primary-blue)]">
                            <FolderTree size={18} className="mt-0.5 shrink-0" aria-hidden />
                            <div className="min-w-0 [overflow-wrap:anywhere]">
                                {parent ? (
                                    <>
                                        {[...parent.parents, parent].map((item) => item.name).join(' › ')}
                                        {title && <> › <strong>{title}</strong></>}
                                    </>
                                ) : 'Выберите родительский раздел в дереве категорий.'}
                            </div>
                        </div>
                    </div>
                    <Field label="Название категории *">
                        <input ref={input} name="name" required maxLength={200} value={name} disabled={Boolean(busyAction)}
                            placeholder="Например, Трубки для маркировки" className={fieldClass}
                            onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(duplicate)} />
                    </Field>
                    {duplicate && <p role="alert" className="text-sm text-red-800">В этом разделе уже есть такая категория.</p>}
                    <p className="text-[13px] text-[var(--muted)]">Категория сразу появится на сайте. Для переименования, переноса или удаления обратитесь к администратору.</p>
                    <Btn type="submit" className="!h-11 w-full" variant="primary" loading={busyAction === 'save-category'}
                        disabled={!parent || !brandId || !title || duplicate || Boolean(busyAction)}>Создать категорию</Btn>
                    {parent && brandId && !busyAction && (
                        <Link className="flex min-h-10 items-center justify-center gap-2 border-t border-[var(--line)] pt-3 text-sm hover:underline"
                            href={{ pathname: '/admin/products/new', query: { categoryId: parent.id, brandId } }}>
                            <PackagePlus size={16} aria-hidden />Добавить товар в «{parent.name}»
                        </Link>
                    )}
                </form>
            </Panel>
        </div>
    );
}

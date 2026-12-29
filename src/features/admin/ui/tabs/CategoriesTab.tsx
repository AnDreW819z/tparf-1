'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { ChevronDown, FolderTree, PackagePlus } from 'lucide-react';
import type { Category, SaveCategoryPayload } from '../../api';
import { emptyCategoryForm } from '../shared';
import { ImageUploadField } from '../ImageUploadField';
import { useAdminPanel } from '../useAdminPanelState';
import { Btn, Check, EditorActions, Field, Panel, PanelHeader, fieldClass } from '../kit';
import { CategoryBrowser, type CategoryRow } from './CategoryBrowser';

function categoryValues(row: CategoryRow): SaveCategoryPayload {
	return {
		name: row.name,
		parentId: row.parents.at(-1)?.id ?? '',
		logoUrl: row.logoUrl ?? '',
		externalUrl: row.externalUrl ?? '',
		sortOrder: row.sortOrder,
		isActive: row.isActive,
	};
}

function ParentPicker({ rows }: { rows: CategoryRow[] }) {
	const { categoryParentChain, setCategoryParentChain, blockedParentIds, categoryForm } = useAdminPanel();
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState('');
	const [limit, setLimit] = useState(30);
	const trigger = useRef<HTMLButtonElement>(null);
	const current = rows.find((row) => row.id === categoryParentChain.at(-1));
	const needle = query.trim().toLowerCase();
	const matches = open ? rows.filter((row) =>
		!blockedParentIds.has(row.id) && row.name.toLowerCase().includes(needle),
	) : [];

	function close() {
		setOpen(false);
		setQuery('');
		setLimit(30);
		trigger.current?.focus();
	}

	function select(row?: CategoryRow) {
		setCategoryParentChain(row ? [...row.parents, row].map((item) => item.id) : []);
		close();
	}

	return (
		<div>
			<div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
				<span className="text-[13px] font-medium text-[#3D4757]">Место в каталоге</span>
				<button
					type="button" ref={trigger} aria-expanded={open} aria-controls={open ? 'category-parents' : undefined}
					className="inline-flex min-h-7 items-center gap-1 text-[13px] font-medium text-[var(--blue-accent)] hover:underline"
					onClick={() => open ? close() : setOpen(true)}
				>
					{open ? 'Закрыть' : current ? 'Сменить раздел' : 'Выбрать раздел'}
					<ChevronDown size={15} aria-hidden className={open ? 'rotate-180' : ''} />
				</button>
			</div>
			<div className="flex items-start gap-2 rounded-md bg-[#EFF4FA] p-3 text-sm text-[var(--primary-blue)]">
				<FolderTree size={18} className="mt-0.5 shrink-0" aria-hidden />
				<div className="min-w-0 [overflow-wrap:anywhere]">
					Каталог › {current && <>{current.parentPath && current.parentPath + ' › '}{current.name} › </>}
					<strong className="font-semibold">{categoryForm.name.trim() || 'Новая категория'}</strong>
				</div>
			</div>
			{current && [...current.parents, current].some((item) => !item.isActive) && (
				<p className="mt-2 text-xs text-[#944104]">Родительский раздел скрыт. Чтобы категория появилась в каталоге, включите показ родительского раздела.</p>
			)}
			{current && [...current.parents, current].some((item) => item.externalUrl) && (
				<p className="mt-2 text-xs text-[#944104]">Ссылка родительского раздела ведёт на другой сайт. Из этого раздела покупатели не попадут в подкатегорию.</p>
			)}
			{open && (
				<div
					id="category-parents" className="mt-2 rounded-md border border-[var(--line)] p-2"
					onKeyDown={(event) => {
						if (event.key === 'Escape') { event.preventDefault(); close(); }
					}}
				>
					<input
						autoFocus type="search" className={fieldClass} value={query} aria-label="Найти родительский раздел" placeholder="Поиск по названию раздела"
						onChange={(event) => { setQuery(event.target.value); setLimit(30); }}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								if (matches.length === 1) select(matches[0]);
							}
						}}
					/>
					<button type="button" className="mt-1 min-h-9 w-full rounded px-2 text-left text-sm font-medium text-[var(--blue-accent)] hover:bg-[#EFF4FA]" onClick={() => select()}>
						В корень каталога
					</button>
					<div className="max-h-52 overflow-y-auto">
						{!matches.length && <p role="status" className="p-2 text-xs text-[var(--muted)]">Нет подходящих разделов.</p>}
						{matches.slice(0, limit).map((row) => (
							<button
								type="button" key={row.id} aria-current={current?.id === row.id}
								className="block min-h-10 w-full border-t border-[var(--line)] p-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-[#EFF4FA] aria-current:bg-[#EFF4FA]"
								onClick={() => select(row)}
							>
								{row.parentPath && <span className="block text-xs text-[var(--muted)]">{row.parentPath}</span>}
								{row.name} {!row.isActive && <span className="text-xs text-[#944104]">(скрыт)</span>}
							</button>
						))}
						{limit < matches.length && <Btn className="w-full" onClick={() => setLimit(limit + 30)}>Показать ещё ({matches.length - limit})</Btn>}
					</div>
				</div>
			)}
		</div>
	);
}

export function CategoriesTab() {
	const {
		busyAction, flattenedCategories, categoryForm, setCategoryForm, categoryParentChain, setCategoryParentChain,
		editingCategoryId, setEditingCategoryId, resetCategoryEditor, handleSaveCategory, handleDeleteCategory,
		notice, setNotice,
	} = useAdminPanel();
	const [expanded, setExpanded] = useState<Set<string>>(new Set());
	const [uploading, setUploading] = useState(false);
	const [showErrors, setShowErrors] = useState(false);
	const [editorVersion, setEditorVersion] = useState(0);
	const nameRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLFieldSetElement>(null);
	const editorRef = useRef<HTMLFormElement>(null);
	const busy = Boolean(busyAction) || uploading;

	// В плоском списке родители идут перед детьми. Строим пути за один проход по дереву.
	const rows = useMemo(() => {
		const parents: Category[] = [];
		return flattenedCategories.map((row) => {
			parents.length = row.depth;
			const result = { ...row, parents: [...parents], parentPath: parents.map((item) => item.name).join(' › ') };
			parents.push(row);
			return result;
		});
	}, [flattenedCategories]);
	const editing = rows.find((row) => row.id === editingCategoryId);
	const original = editing ? categoryValues(editing) : emptyCategoryForm;
	const changed = (Object.keys(original) as (keyof SaveCategoryPayload)[]).some((key) => original[key] !== categoryForm[key]);
	const missingData = editingCategoryId && (!editing || typeof editing.isActive !== 'boolean' || !Number.isInteger(editing.sortOrder));
	const missingParent = categoryParentChain.length > 0 && !rows.some((row) => row.id === categoryParentChain.at(-1));
	const name = categoryForm.name.trim();
	const duplicate = name && rows.some((row) => row.id !== editingCategoryId &&
		(row.parents.at(-1)?.id ?? '') === categoryForm.parentId && row.name.trim().toLowerCase() === name.toLowerCase());
	const url = categoryForm.externalUrl ?? '';
	const invalidUrl = Boolean(url) && (!/^https?:\/\/\S+$/.test(url) || !URL.canParse(url) || url.length > 500);
	const invalidOrder = !Number.isInteger(categoryForm.sortOrder) || categoryForm.sortOrder < -2147483648 || categoryForm.sortOrder > 2147483647;

	function openEditor(row?: CategoryRow, parent?: CategoryRow) {
		if (row && editingCategoryId === row.id) {
			nameRef.current?.focus();
			return;
		}
		if (changed && !window.confirm('Есть несохранённые изменения. Продолжить без сохранения?')) return;
		setNotice(null);
		setShowErrors(false);
		setEditorVersion((current) => current + 1);
		setEditingCategoryId(row?.id ?? null);
		setCategoryParentChain((row?.parents ?? (parent ? [...parent.parents, parent] : [])).map((item) => item.id));
		setCategoryForm(row ? categoryValues(row) : { ...emptyCategoryForm, parentId: parent?.id ?? '' });
		requestAnimationFrame(() => {
			editorRef.current?.parentElement?.scrollIntoView({ block: 'nearest' });
			nameRef.current?.focus();
		});
	}

	function reset() {
		setNotice(null);
		setShowErrors(false);
		setEditorVersion((current) => current + 1);
		resetCategoryEditor();
		listRef.current?.focus();
	}

	function submit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy || missingData || missingParent) return;
		if (!name || invalidUrl || invalidOrder) {
			setShowErrors(true);
			const fieldName = !name ? 'name' : invalidOrder ? 'sortOrder' : 'externalUrl';
			const field = event.currentTarget.querySelector<HTMLInputElement>(`[name="${fieldName}"]`);
			field?.closest('details')?.setAttribute('open', '');
			field?.focus();
			return;
		}
		setShowErrors(false);
		setExpanded(new Set([...expanded, ...categoryParentChain]));
		void handleSaveCategory();
	}

	return (
		<div className="-mx-4 grid grid-cols-[minmax(0,1fr)] items-start gap-5 sm:mx-0 lg:grid-cols-[minmax(0,1fr)_minmax(370px,36%)]">
			<fieldset disabled={busy} className="min-w-0" ref={listRef} tabIndex={-1} aria-label="Дерево категорий">
				<CategoryBrowser rows={rows} expanded={expanded} onExpand={setExpanded} onCreate={(parent) => openEditor(undefined, parent)} onEdit={openEditor} />
			</fieldset>
			<Panel className="min-w-0">
				<PanelHeader
					title={editingCategoryId ? 'Изменить категорию' : categoryParentChain.length ? 'Новая подкатегория' : 'Новая категория'}
					actions={<Btn className="lg:hidden" variant="ghost" onClick={() => listRef.current?.focus()}>К списку</Btn>}
				/>
				<form ref={editorRef} key={`${editorVersion}-${editingCategoryId ?? 'new'}`} noValidate onSubmit={submit}>
					<fieldset disabled={Boolean(busyAction)} className="min-w-0 space-y-4 px-3 py-4 sm:px-5">
						<Field label="Название категории *">
							<input
								ref={nameRef} name="name" className={fieldClass} required maxLength={200} value={categoryForm.name}
								placeholder="Например, Сварочные аппараты" aria-invalid={showErrors && !name}
								onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))}
							/>
							{showErrors && !name && <span role="alert" className="text-xs text-[#B42318]">Введите название категории.</span>}
							{duplicate && <span role="status" className="text-xs text-[#944104]">В этом разделе уже есть категория с таким названием.</span>}
						</Field>

						<ParentPicker rows={rows} />

						<Check label="Показывать на сайте" checked={categoryForm.isActive ?? false} onChange={(checked) => setCategoryForm((current) => ({ ...current, isActive: checked }))} />

						<details className="border-t border-[var(--line)] pt-3" open={Boolean(editing?.externalUrl || editing?.logoUrl || editing?.sortOrder)}>
							<summary className="cursor-pointer text-sm font-medium text-[var(--blue-accent)]">Логотип, порядок и внешняя ссылка</summary>
							<div className="mt-4 space-y-4">
								<ImageUploadField
									label="Логотип" value={categoryForm.logoUrl ?? ''} onUploadingChange={setUploading}
									onChange={(value) => {
										// Загрузка может завершиться после ухода с вкладки.
										if (editorRef.current) setCategoryForm((current) => ({ ...current, logoUrl: value }));
									}}
								/>
								<Field label="Порядок в разделе" hint="Меньшее число поднимает категорию выше. При равных значениях действует алфавитный порядок.">
									<input
										type="number" step={1} name="sortOrder" className={fieldClass}
										value={Number.isFinite(categoryForm.sortOrder) ? categoryForm.sortOrder : ''}
										aria-invalid={showErrors && invalidOrder}
										onChange={(event) => {
											const sortOrder = event.currentTarget.valueAsNumber;
											setCategoryForm((current) => ({ ...current, sortOrder }));
										}}
									/>
									{showErrors && invalidOrder && <span role="alert" className="text-xs text-[#B42318]">Укажите целое число от −2147483648 до 2147483647.</span>}
								</Field>
								<Field label="Внешняя ссылка" hint="Если заполнить, вместо страницы категории откроется другой сайт в новой вкладке.">
									<input
										type="url" name="externalUrl" className={fieldClass} maxLength={500}
										value={url} placeholder="https://…" aria-invalid={invalidUrl}
										onChange={(event) => setCategoryForm((current) => ({ ...current, externalUrl: event.target.value }))}
									/>
									{invalidUrl && <span className="text-xs text-[#B42318]">Укажите полный адрес сайта с https:// или http:// без пробелов.</span>}
								</Field>
							</div>
						</details>

						{(missingData || missingParent) && <p role="alert" className="text-sm text-[#B42318]">Не хватает данных о категории. Обновите список перед сохранением.</p>}
						{notice?.type === 'error' && <p className="text-sm text-[#B42318]">{notice.text}</p>}
						{notice?.type === 'success' && !changed && <p className="text-sm text-[#067647] lg:hidden">{notice.text}</p>}
						{editing && !editing.externalUrl && (
							<Link
								href={`/admin/products/new?categoryId=${encodeURIComponent(editing.id)}`}
								className="inline-flex min-h-8 items-center gap-2 text-sm text-[var(--blue-accent)] hover:underline"
								onClick={(event) => {
									if (busy || (changed && !window.confirm('Изменения категории не сохранены. Перейти к созданию товара?'))) event.preventDefault();
								}}
							>
								<PackagePlus size={16} aria-hidden />Добавить товар в эту категорию
							</Link>
						)}
					</fieldset>
					<EditorActions>
						<Btn type="submit" variant="primary" loading={busyAction === 'save-category'} disabled={busy || Boolean(missingData) || missingParent}>
							{editingCategoryId ? 'Сохранить' : 'Создать категорию'}
						</Btn>
						{(editingCategoryId || changed) && <Btn variant="ghost" disabled={busy} onClick={reset}>Отмена</Btn>}
						{editing && (
							<>
								<Btn
									variant="danger" className="ml-auto" disabled={busy || Boolean(editing.children?.length)}
									onClick={() => void handleDeleteCategory(editing.id)} loading={busyAction === 'delete-category'}
								>
									Удалить
								</Btn>
								{Boolean(editing.children?.length) && <p className="w-full text-xs text-[var(--muted)]">Чтобы удалить категорию, сначала перенесите или удалите все её подкатегории.</p>}
							</>
						)}
					</EditorActions>
				</form>
			</Panel>
		</div>
	);
}

import { useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ImageWithFallback } from '@/shared/ui/image/ImageWithFallback';
import { ImageUploadField } from '../ImageUploadField';
import { useAdminPanel } from '../useAdminPanelState';
import { Btn, Check, Field, Pill, areaClass, fieldClass } from '../kit';
import { photoError } from '../newProduct';
import {
	characteristicTypeOptions, descriptionTypeOptions, emptyCharacteristicForm, emptyDescriptionForm, emptyImageForm,
} from '../shared';

export type ContentKind = 'image' | 'description' | 'characteristic';

function differs<T extends object>(fields: T, original: T) {
	return (Object.keys(fields) as (keyof T)[]).some((key) => (fields[key] ?? '') !== (original[key] ?? ''));
}

// Каждое изменение вложенного элемента перечитывает карточку. Не теряем черновик при смене раздела.
export function useContentDraft() {
	const {
		imageForm, descriptionForm, characteristicForm, setImageForm, setDescriptionForm, setCharacteristicForm,
		editingImageId, editingDescriptionId, editingCharacteristicId, setEditingImageId, setEditingDescriptionId, setEditingCharacteristicId,
		productImages, productDescriptions, productCharacteristics,
	} = useAdminPanel();
	const [uploading, setUploading] = useState(false);
	const imageChanged = differs(imageForm, productImages.find((item) => item.id === editingImageId) ?? emptyImageForm);
	const descriptionChanged = differs(descriptionForm, productDescriptions.find((item) => item.id === editingDescriptionId) ?? emptyDescriptionForm);
	const characteristicChanged = differs(characteristicForm, productCharacteristics.find((item) => item.id === editingCharacteristicId) ?? emptyCharacteristicForm);
	const active: ContentKind | null = imageChanged || editingImageId ? 'image'
		: descriptionChanged || editingDescriptionId ? 'description'
		: characteristicChanged || editingCharacteristicId ? 'characteristic' : null;

	function reset() {
		setEditingImageId(null);
		setImageForm(emptyImageForm);
		setEditingDescriptionId(null);
		setDescriptionForm(emptyDescriptionForm);
		setEditingCharacteristicId(null);
		setCharacteristicForm(emptyCharacteristicForm);
	}

	return { active, reset, dirty: imageChanged || descriptionChanged || characteristicChanged, uploading, setUploading };
}

type Draft = ReturnType<typeof useContentDraft>;

type Row = {
	id: string;
	label: string;
	order: number;
	body: React.ReactNode;
	edit: () => void;
};

function useRows(kind: ContentKind): Row[] {
	const {
		productImages, productDescriptions, productCharacteristics, setImageForm, setDescriptionForm, setCharacteristicForm,
		setEditingImageId, setEditingDescriptionId, setEditingCharacteristicId,
	} = useAdminPanel();

	if (kind === 'image') {
		return productImages.map(({ id, imageUrl, isMain, sortOrder }) => ({
			id,
			label: `фото ${imageUrl.split('/').pop()?.split('?')[0] || sortOrder}`,
			order: sortOrder,
			body: (
				<span className="flex min-w-0 items-center gap-3">
					<span className="relative block size-16 shrink-0 rounded border border-[var(--line)] bg-white">
						<ImageWithFallback src={imageUrl} alt="" fill sizes="64px" className="object-contain p-1" />
					</span>
					<span className="min-w-0">
						{isMain && <Pill tone="blue">Главное фото</Pill>}
						<span className="block truncate text-[13px]" title={imageUrl}>{imageUrl}</span>
					</span>
				</span>
			),
			edit: () => {
				setEditingImageId(id);
				setImageForm({ imageUrl, isMain, sortOrder });
			},
		}));
	}

	if (kind === 'description') {
		return productDescriptions.map(({ id, type, content, sortOrder }) => {
			const label = descriptionTypeOptions.find((item) => item.value === type)?.label ?? String(type);
			return {
				id,
				label: `описание «${label}»`,
				order: sortOrder,
				body: (
					<>
						<Pill>{label}</Pill>
						<span className="mt-1 line-clamp-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{content}</span>
					</>
				),
				edit: () => {
					setEditingDescriptionId(id);
					setDescriptionForm({ type, content, sortOrder });
				},
			};
		});
	}

	return productCharacteristics.map(({ id, name, value, unit, type, sortOrder }) => ({
		id,
		label: `характеристику «${name}»`,
		order: sortOrder,
		body: (
			<span className="grid gap-1 [overflow-wrap:anywhere] sm:grid-cols-2 sm:gap-3">
				<span className="text-[var(--muted)]">{name}</span>
				<span className="font-medium">{value} {unit}</span>
			</span>
		),
		edit: () => {
			setEditingCharacteristicId(id);
			setCharacteristicForm({ name, value, unit: unit ?? '', type, sortOrder });
		},
	}));
}

const labels = {
	image: { add: 'Добавить фото', edit: 'Изменить фото', empty: 'Фотографий пока нет' },
	description: { add: 'Добавить описание', edit: 'Изменить описание', empty: 'Описаний пока нет' },
	characteristic: { add: 'Добавить характеристику', edit: 'Изменить характеристику', empty: 'Характеристик пока нет' },
};

export function ProductContentEditor({ kind, draft }: { kind: ContentKind; draft: Draft }) {
	const {
		busyAction, setNotice, productImages, editingImageId, editingDescriptionId, editingCharacteristicId,
		imageForm, setImageForm, descriptionForm, setDescriptionForm, characteristicForm, setCharacteristicForm,
		handleSaveDescription, handleSaveCharacteristic, handleSaveImage, handleDeleteNested,
	} = useAdminPanel();
	const rows = useRows(kind).sort((a, b) => a.order - b.order);
	const form = useRef<HTMLFormElement>(null);
	const { edit, add, empty } = labels[kind];
	const editingId = { image: editingImageId, description: editingDescriptionId, characteristic: editingCharacteristicId }[kind];
	const save = { image: handleSaveImage, description: handleSaveDescription, characteristic: handleSaveCharacteristic }[kind];
	const order = { image: imageForm, description: descriptionForm, characteristic: characteristicForm }[kind].sortOrder;
	const urlError = kind === 'image' && photoError(imageForm.imageUrl, productImages.filter((image) => image.id !== editingId).map((image) => image.imageUrl));
	const invalid = kind === 'image' ? !imageForm.imageUrl.trim() || Boolean(urlError)
		: kind === 'description' ? !descriptionForm.content.trim()
			: !characteristicForm.name.trim() || !characteristicForm.value.trim();

	function changeOrder(sortOrder: number) {
		if (kind === 'image') setImageForm({ ...imageForm, sortOrder });
		if (kind === 'description') setDescriptionForm({ ...descriptionForm, sortOrder });
		if (kind === 'characteristic') setCharacteristicForm({ ...characteristicForm, sortOrder });
	}

	function select(row?: Row) {
		if (draft.dirty && !window.confirm('Отменить несохранённые изменения?')) return;
		setNotice(null);
		draft.reset();
		row?.edit();
		form.current?.scrollIntoView({ block: 'nearest' });
		form.current?.querySelector<HTMLElement>('input, select, textarea')?.focus({ preventScroll: true });
	}

	return (
		<div className="grid min-w-0 items-start lg:grid-cols-[minmax(0,1.3fr)_minmax(380px,1fr)]">
			<form ref={form} onSubmit={(event) => {
				event.preventDefault();
				if (!invalid && draft.dirty && !draft.uploading) void save();
			}} className="min-w-0 space-y-4 border-b border-[var(--line)] bg-[#FAFBFC] p-4 sm:p-5 lg:col-start-2 lg:row-start-1 lg:border-b-0 lg:border-l">
				<h3 className="m-0 text-base font-semibold">{editingId ? edit : add}</h3>
				{kind === 'image' && (
					<>
						<div className="[&_input]:min-w-0">
							<ImageUploadField label="Ссылка на фото" value={imageForm.imageUrl}
								onUploadingChange={draft.setUploading}
								onChange={(imageUrl) => setImageForm((current) => ({ ...current, imageUrl }))} />
						</div>
						{urlError && <p role="alert" className="text-sm text-red-800">{urlError}</p>}
						<Check label="Главное фото" checked={imageForm.isMain} onChange={(isMain) => setImageForm({ ...imageForm, isMain })} />
						{imageForm.isMain && productImages.some((image) => image.isMain && image.id !== editingId) &&
							<p className="text-sm text-[#994400]">У товара уже есть главное фото. Снимите отметку с прежнего фото, чтобы в списке показывалось новое.</p>}
					</>
				)}
				{kind === 'description' && (
					<>
						<Field label="Раздел описания">
							<select className={fieldClass} value={descriptionForm.type}
								onChange={(event) => setDescriptionForm({ ...descriptionForm, type: Number(event.target.value) })}>
								{descriptionTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
							</select>
						</Field>
						<Field label="Текст">
							<textarea className={`${areaClass} min-h-40`} required value={descriptionForm.content}
								onChange={(event) => setDescriptionForm({ ...descriptionForm, content: event.target.value })} />
						</Field>
					</>
				)}
				{kind === 'characteristic' && (
					<>
						<Field label="Название">
							<input className={fieldClass} placeholder="Мощность" maxLength={100} required value={characteristicForm.name}
								onChange={(event) => setCharacteristicForm({ ...characteristicForm, name: event.target.value })} />
						</Field>
						<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_112px]">
							<Field label="Значение">
								<input className={fieldClass} placeholder="1200" required value={characteristicForm.value}
									onChange={(event) => setCharacteristicForm({ ...characteristicForm, value: event.target.value })} />
							</Field>
							<Field label="Единица">
								<input className={fieldClass} placeholder="Вт" value={characteristicForm.unit ?? ''}
									onChange={(event) => setCharacteristicForm({ ...characteristicForm, unit: event.target.value })} />
							</Field>
						</div>
						<Field label="Тип значения">
							<select className={fieldClass} value={characteristicForm.type}
								onChange={(event) => setCharacteristicForm({ ...characteristicForm, type: Number(event.target.value) })}>
								{characteristicTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
							</select>
						</Field>
					</>
				)}
				<Field label="Порядок показа" hint="Меньшее число поднимает элемент выше в списке">
					<input type="number" step={1} min={-2147483648} max={2147483647} required className={`${fieldClass} max-w-32`}
						value={Number.isFinite(order) ? order : ''} onChange={(event) => changeOrder(event.target.valueAsNumber)} />
				</Field>
				<div className="flex flex-wrap gap-2">
					<Btn type="submit" variant="primary" className="!h-10" loading={busyAction === `save-${kind}`} disabled={invalid || !draft.dirty}>
						{!editingId && <Plus size={16} aria-hidden />}{editingId ? 'Сохранить' : 'Добавить'}
					</Btn>
					{(editingId || draft.dirty) && <Btn variant="ghost" onClick={() => select()}>Отмена</Btn>}
				</div>
			</form>

			{rows.length === 0 ? (
				<p className="m-0 p-5 text-sm text-[var(--muted)]">{empty}.</p>
			) : (
				<ul className="m-0 min-w-0 list-none divide-y divide-[var(--line)] p-0">
					{rows.map((row) => (
						<li key={row.id} className={`flex flex-wrap items-center gap-2 p-3 sm:flex-nowrap sm:px-5 ${editingId === row.id ? 'bg-[#EEF3FA]' : ''}`}>
							<button type="button" aria-label={`Изменить ${row.label}`} onClick={() => select(row)}
								className="group flex min-w-0 flex-[1_1_10rem] items-center gap-2 text-left text-sm hover:text-[var(--primary-blue)]">
								<span className="min-w-0 flex-1">
									{row.body}
									<span className="mt-1 block text-xs text-[var(--muted)]">Порядок {row.order}</span>
								</span>
								<Pencil size={15} aria-hidden className="shrink-0 text-[var(--blue-accent)]" />
							</button>
							<Btn aria-label={`Удалить ${row.label}`} variant="ghost" className="ml-auto !w-9 !px-0 hover:!text-red-700"
								onClick={() => {
									if (!draft.dirty || window.confirm('Удаление отменит несохранённые изменения. Продолжить?')) {
										void handleDeleteNested(kind, row.id);
									}
								}}>
								<Trash2 size={16} aria-hidden />
							</Btn>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

import { Palette, pickNextCategoryColor, type Category } from '@budget/shared';
import { useMemo, useState } from 'react';
import { IoTrashOutline } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useDialog } from '../ui/confirm-dialog';
import { CategoryEditorModal } from '../ui/category-editor-modal';
import { Modal } from '../ui/modal';
import { AppearanceButton } from './appearance-button';

export function sortByName<T extends { name: string }>(items: T[]): T[] {
  return items.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

type AppearanceTarget = { kind: 'edit'; id: string } | { kind: 'new' } | null;

/**
 * Edit categories: rename (the underlined names are editable), change icon/colour through the
 * shared picker, delete with the trash icon, and add new ones. Alphabetical; goals and funds are
 * managed on their own screens so they are not listed.
 */
export function EditCategoriesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { scheme } = useAppTheme();
  const { confirm } = useDialog();
  const { categories, addCategory, renameCategory, setCategoryColor, setCategoryIcon, deleteCategory } = useCategories();
  const sorted = useMemo(() => sortByName(categories.filter((c) => !c.isGoal && !c.isFund)), [categories]);

  const [target, setTarget] = useState<AppearanceTarget>(null);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('tag');
  const [newColor, setNewColor] = useState<string>(() => pickNextCategoryColor(categories.map((c) => c.color)));
  const [error, setError] = useState<string | null>(null);

  const editing = target?.kind === 'edit' ? categories.find((c) => c.id === target.id) ?? null : null;

  const submit = () => {
    const name = newName.trim();
    if (!name) return;
    const created = addCategory(name, newColor, false, newIcon);
    if (!created) {
      setError('A budget, goal or fund with that name already exists.');
      return;
    }
    setError(null);
    setNewName('');
    setNewIcon('tag');
    setNewColor(pickNextCategoryColor([...categories.map((c) => c.color), newColor]));
  };

  const remove = async (cat: Category) => {
    const choice = await confirm({
      title: `Delete "${cat.name}"?`,
      message: 'Any transactions currently in this category will become uncategorized. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') deleteCategory(cat.id);
  };

  return (
    <Modal visible={open} onClose={onClose} maxWidth={520} title="Edit categories">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: '60vh', overflowY: 'auto', paddingRight: 2 }}>
        {sorted.map((cat) => (
          <CategoryRow
            key={cat.id}
            cat={cat}
            onPickAppearance={() => setTarget({ kind: 'edit', id: cat.id })}
            onRename={renameCategory}
            onDelete={() => remove(cat)}
          />
        ))}
      </div>

      <div
        style={{
          marginTop: 14,
          padding: 14,
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${scheme.border}`,
          backgroundColor: scheme.surface,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AppearanceButton icon={newIcon} color={newColor} onClick={() => setTarget({ kind: 'new' })} />
          <span style={{ fontWeight: 700, color: scheme.text, fontSize: 14 }}>Add a category</span>
        </div>
        <input
          value={newName}
          onChange={(e) => {
            setNewName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
          placeholder="Category name"
          style={{
            padding: '10px 12px',
            fontSize: 14,
            borderRadius: 'var(--radius-md)',
            border: `1px solid ${scheme.border}`,
            backgroundColor: scheme.background,
            color: scheme.text,
          }}
        />
        {error && <div style={{ color: Palette.spent, fontSize: 12 }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={submit}
            disabled={!newName.trim()}
            className="app-pressable"
            style={{
              padding: '9px 22px',
              borderRadius: 'var(--radius-pill)',
              border: 'none',
              backgroundColor: newName.trim() ? scheme.lineChart : Palette.submitDisabled,
              color: '#fff',
              fontWeight: 600,
              cursor: newName.trim() ? 'pointer' : 'default',
            }}
          >
            Add
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
        <button
          onClick={onClose}
          className="app-pressable"
          style={{ background: 'none', border: 'none', color: scheme.lineChart, fontWeight: 600, fontSize: 15, cursor: 'pointer', padding: '4px 6px' }}
        >
          Done
        </button>
      </div>

      {target && (
        <CategoryEditorModal
          open
          mode="appearance"
          initial={
            target.kind === 'new'
              ? { color: newColor, icon: newIcon }
              : { color: editing?.color ?? newColor, icon: editing?.icon ?? 'tag' }
          }
          onClose={() => setTarget(null)}
          onSave={(color, icon) => {
            if (target.kind === 'new') {
              setNewColor(color);
              setNewIcon(icon);
            } else if (editing) {
              if (icon !== editing.icon) setCategoryIcon(editing.id, icon);
              if (color !== editing.color) setCategoryColor(editing.id, color);
            }
          }}
        />
      )}
    </Modal>
  );
}

function CategoryRow({
  cat,
  onPickAppearance,
  onRename,
  onDelete,
}: {
  cat: Category;
  onPickAppearance: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: () => void;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState(cat.name);
  const [syncedName, setSyncedName] = useState(cat.name);
  // Keep the field in step with renames that arrive from elsewhere (e.g. the other person's edit).
  if (syncedName !== cat.name) {
    setSyncedName(cat.name);
    setName(cat.name);
  }

  const commit = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== cat.name) onRename(cat.id, trimmed);
    else setName(cat.name);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 'var(--radius-md)', backgroundColor: scheme.surface }}>
      <AppearanceButton icon={cat.icon} color={cat.color} onClick={onPickAppearance} />
      {/* Underlined to show the name is editable. */}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        aria-label={`Rename ${cat.name}`}
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: 15,
          fontWeight: 600,
          color: scheme.text,
          background: 'none',
          border: 'none',
          padding: '6px 0',
          textDecoration: 'underline',
          textDecorationColor: scheme.textMuted,
          textUnderlineOffset: 4,
        }}
      />
      <button
        onClick={onDelete}
        aria-label={`Delete ${cat.name}`}
        className="app-pressable"
        style={{ background: 'none', border: 'none', color: Palette.spent, cursor: 'pointer', display: 'flex', padding: 6 }}
      >
        <IoTrashOutline size={18} />
      </button>
    </div>
  );
}

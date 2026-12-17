import { CATEGORY_ICONS, CategoryColorPalette, Palette, type CategoryIconName } from '@budget/shared';
import { useState } from 'react';
import { CategoryIcon } from '../category-icon';
import { useAppTheme } from '../../contexts/theme-context';
import { Modal } from './modal';

/** All curated icons are offered here (not a hand-picked subset) — the grid below scrolls
 * its own region so the full set stays reachable without growing the whole modal. */
export const CATEGORY_ICON_CHOICES: CategoryIconName[] = [...CATEGORY_ICONS];

type CategoryEditorModalProps =
  | {
      open: boolean;
      onClose: () => void;
      mode: 'create';
      existingColors: string[];
      onCreate: (name: string, color: string, icon: CategoryIconName) => void;
    }
  | {
      open: boolean;
      onClose: () => void;
      mode: 'edit';
      initial: { name: string; color: string; icon: string };
      onSave: (name: string, color: string, icon: CategoryIconName) => void;
      onDelete: () => void;
    }
  | {
      /** The shared icon + colour picker (no name, no delete) used wherever only the look changes. */
      open: boolean;
      onClose: () => void;
      mode: 'appearance';
      initial: { color: string; icon: string };
      onSave: (color: string, icon: CategoryIconName) => void;
    };

export function CategoryEditorModal(props: CategoryEditorModalProps) {
  return (
    <Modal visible={props.open} onClose={props.onClose} maxWidth={480} title={props.mode === 'create' ? 'New category' : props.mode === 'edit' ? 'Edit category' : 'Icon & color'}>
      {props.open && (
        <CategoryEditorModalInner
          key={props.mode === 'create' ? 'new' : `${props.mode}-${props.initial.color}-${props.initial.icon}`}
          {...props}
        />
      )}
    </Modal>
  );
}

function CategoryEditorModalInner(props: CategoryEditorModalProps) {
  const { scheme } = useAppTheme();
  const initialColor = props.mode === 'create' ? pickInitialColor(props.existingColors) : props.initial.color;
  const initialIcon = props.mode === 'create' ? CATEGORY_ICON_CHOICES[0] : (props.initial.icon as CategoryIconName);
  const [name, setName] = useState(props.mode === 'edit' ? props.initial.name : '');
  const [color, setColor] = useState<string>(initialColor);
  const [icon, setIcon] = useState<CategoryIconName>(initialIcon);

  const showName = props.mode !== 'appearance';
  const canSave = !showName || name.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    if (props.mode === 'create') props.onCreate(name.trim(), color, icon);
    else if (props.mode === 'edit') props.onSave(name.trim(), color, icon);
    else props.onSave(color, icon);
    props.onClose();
  };

  return (
    <CategoryEditorModalBody
      name={name}
      setName={setName}
      color={color}
      setColor={setColor}
      icon={icon}
      setIcon={setIcon}
      onSave={handleSave}
      onCancel={props.onClose}
      onDelete={props.mode === 'edit' ? props.onDelete : undefined}
      showName={showName}
      canSave={canSave}
      scheme={scheme}
    />
  );
}

function CategoryEditorModalBody({
  name,
  setName,
  color,
  setColor,
  icon,
  setIcon,
  onSave,
  onCancel,
  onDelete,
  showName,
  canSave,
  scheme,
}: {
  name: string;
  setName: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
  icon: CategoryIconName;
  setIcon: (v: CategoryIconName) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  showName: boolean;
  canSave: boolean;
  scheme: { border: string; surface: string; text: string; textMuted: string };
}) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 'var(--radius-md)',
            backgroundColor: color + '22',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <CategoryIcon name={icon} size={20} color={color} />
        </div>
        {showName ? (
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSave();
          }}
          placeholder="Category name"
          style={{
            flex: 1,
            padding: '10px 12px',
            fontSize: 15,
            borderRadius: 'var(--radius-md)',
            border: `1px solid ${scheme.border}`,
            backgroundColor: scheme.surface,
            color: scheme.text,
          }}
        />
        ) : (
          <div style={{ fontSize: 14, color: scheme.textMuted }}>Pick an icon and a color.</div>
        )}
      </div>

      <div style={{ fontSize: 13, color: scheme.textMuted, marginBottom: 8 }}>Color</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {CategoryColorPalette.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className="app-pressable"
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: c,
              border: c === color ? `2px solid ${scheme.text}` : 'none',
              cursor: 'pointer',
            }}
            aria-label={`Color ${c}`}
          />
        ))}
      </div>

      <div style={{ fontSize: 13, color: scheme.textMuted, marginBottom: 8 }}>Icon</div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gap: 6,
          marginBottom: 18,
          maxHeight: 180,
          overflowY: 'auto',
          paddingRight: 2,
        }}
      >
        {CATEGORY_ICON_CHOICES.map((i) => {
          const active = i === icon;
          return (
            <button
              key={i}
              onClick={() => setIcon(i)}
              className="app-pressable"
              style={{
                width: 36,
                height: 36,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 'var(--radius-sm)',
                border: `1px solid ${active ? color : scheme.border}`,
                backgroundColor: active ? color + '22' : scheme.surface,
                cursor: 'pointer',
              }}
              aria-label={`Icon ${i}`}
            >
              <CategoryIcon name={i} size={15} color={active ? color : scheme.textMuted} />
            </button>
          );
        })}
      </div>

      {onDelete && (
        <button
          onClick={onDelete}
          className="app-pressable"
          style={{
            width: '100%',
            padding: '10px 0',
            borderRadius: 'var(--radius-pill)',
            border: `1px solid ${Palette.spent}`,
            backgroundColor: 'transparent',
            color: Palette.spent,
            fontWeight: 600,
            cursor: 'pointer',
            marginBottom: 10,
          }}
        >
          Delete category
        </button>
      )}

      <div style={{ display: 'flex', gap: 10 }}>
        <button
          onClick={onCancel}
          className="app-pressable"
          style={{
            flex: 1,
            padding: '11px 0',
            borderRadius: 'var(--radius-pill)',
            border: `1px solid ${scheme.border}`,
            backgroundColor: 'transparent',
            color: scheme.text,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          onClick={onSave}
          disabled={!canSave}
          className="app-pressable"
          style={{
            flex: 1,
            padding: '11px 0',
            borderRadius: 'var(--radius-pill)',
            border: 'none',
            backgroundColor: canSave ? color : Palette.submitDisabled,
            color: '#fff',
            fontWeight: 600,
            cursor: canSave ? 'pointer' : 'default',
          }}
        >
          Save
        </button>
      </div>
    </>
  );
}

function pickInitialColor(existingColors: string[]): string {
  const unused = CategoryColorPalette.find((c) => !existingColors.includes(c));
  return unused ?? CategoryColorPalette[0];
}

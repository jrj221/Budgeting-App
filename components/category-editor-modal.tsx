import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { CATEGORY_ICONS } from '@/constants/category-icons';
import { CategoryColorPalette, Palette } from '@/constants/colors';
import { useAppTheme } from '@/contexts/theme-context';

type CategoryEditorModalProps = {
  visible: boolean;
  name: string;
  color: string;
  icon: string;
  title?: string;
  /** Hides the name field — use when the caller already has its own name input. */
  showName?: boolean;
  onClose: () => void;
  onSave: (fields: { name: string; color: string; icon: string }) => void;
  onDelete?: () => void;
};

const ICON_COLUMNS = 8;
const COLOR_COLUMNS = 6;

export function CategoryEditorModal({
  visible,
  name: initialName,
  color: initialColor,
  icon: initialIcon,
  title = 'Edit category',
  showName = true,
  onClose,
  onSave,
  onDelete,
}: CategoryEditorModalProps) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);
  const [icon, setIcon] = useState(initialIcon);

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setColor(initialColor);
      setIcon(initialIcon);
    }
  }, [visible, initialName, initialColor, initialIcon]);

  const canSave = !showName || name.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    onSave({ name: name.trim(), color, icon });
    onClose();
  };

  const handleDelete = () => {
    onDelete?.();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.card, { backgroundColor: scheme.surface }]} onPress={() => {}}>
          <Text style={[styles.title, { color: scheme.text }]}>{title}</Text>

          <View style={styles.nameRow}>
            <View style={[styles.preview, { backgroundColor: color + '22' }]}>
              <FontAwesome5 name={icon as any} size={20} color={color} solid />
            </View>
            {showName && (
              <TextInput
                style={[styles.nameInput, { backgroundColor: scheme.background, color: scheme.text, borderColor: scheme.border }]}
                placeholder="Category name"
                placeholderTextColor={scheme.textMuted}
                value={name}
                onChangeText={setName}
                returnKeyType="done"
              />
            )}
          </View>

          <Text style={[styles.sectionLabel, { color: scheme.textMuted }]}>Color</Text>
          <View style={styles.colorRow}>
            {CategoryColorPalette.map((c) => {
              const active = c === color;
              return (
                <View key={c} style={styles.swatchCell}>
                  <Pressable
                    onPress={() => setColor(c)}
                    style={[
                      styles.swatch,
                      { backgroundColor: c },
                      active && { borderWidth: 2, borderColor: scheme.text },
                    ]}
                  />
                </View>
              );
            })}
          </View>

          <Text style={[styles.sectionLabel, { color: scheme.textMuted }]}>Icon</Text>
          <ScrollView style={styles.iconList} contentContainerStyle={styles.iconListContent}>
            <View style={styles.iconGrid}>
              {(CATEGORY_ICONS as unknown as string[]).map((item) => {
                const active = item === icon;
                return (
                  <View key={item} style={styles.iconCellWrap}>
                    <Pressable
                      onPress={() => setIcon(item)}
                      style={[
                        styles.iconCell,
                        { backgroundColor: scheme.surface, borderColor: scheme.border },
                        active && { backgroundColor: color + '22', borderColor: color },
                      ]}
                    >
                      <FontAwesome5 name={item as any} size={15} color={active ? color : scheme.text} solid />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          {onDelete && (
            <Pressable style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={16} color={Palette.spent} />
              <Text style={styles.deleteText}>Delete category</Text>
            </Pressable>
          )}

          <View style={styles.actions}>
            <Pressable style={[styles.btn, styles.secondary, { backgroundColor: scheme.background, borderColor: scheme.border }]} onPress={onClose}>
              <Text style={[styles.secondaryText, { color: scheme.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.primary, { backgroundColor: color }, !canSave && styles.primaryDisabled]}
              disabled={!canSave}
              onPress={handleSave}
            >
              <Text style={styles.primaryText}>Save</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 20,
    width: '100%',
    maxWidth: 420,
    padding: 18,
    gap: 12,
    shadowColor: Palette.shadow,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  preview: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameInput: {
    flex: 1,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  swatchCell: {
    width: `${100 / COLOR_COLUMNS}%`,
    alignItems: 'center',
    paddingVertical: 4,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  iconList: {
    maxHeight: 180,
  },
  iconListContent: {
    paddingVertical: 2,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  iconCellWrap: {
    width: `${100 / ICON_COLUMNS}%`,
    alignItems: 'center',
    paddingVertical: 3,
  },
  iconCell: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  deleteText: {
    color: Palette.spent,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: 'center',
  },
  secondary: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: '700',
  },
  primary: {},
  primaryDisabled: {
    opacity: 0.5,
  },
  primaryText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});

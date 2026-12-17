import { StyleSheet } from 'react-native';

import { Palette } from '@/constants/colors';

export const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Palette.pageBackground,
  },
  scroll: {
    padding: 20,
    paddingBottom: 12,
    gap: 16,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Palette.text,
  },
  subtitle: {
    fontSize: 15,
    color: Palette.textMuted,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Palette.toggleTrack,
    borderRadius: 999,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 999,
  },
  tabBtnActive: {
    backgroundColor: Palette.cardBackground,
    shadowColor: Palette.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.textSubtle,
  },
  tabTextActive: {
    color: Palette.text,
  },
  list: {
    backgroundColor: Palette.cardBackground,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: Palette.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 2,
  },
  // Rows run edge to edge; only the group headers (and the empty state) are inset.
  sectionListContent: {
    paddingBottom: 40,
  },
  rowFirstInSection: {
    marginTop: 8,
  },
  rowLastInSection: {
    marginBottom: 8,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
  },
  groupHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    gap: 12,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowMain: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.text,
  },
  rowDay: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.textMuted,
  },
  rowMeta: {
    fontSize: 13,
    color: Palette.textMuted,
  },
  rowAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  amountSpent: {
    color: Palette.spent,
  },
  amountEarned: {
    color: Palette.earned,
  },
  empty: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.text,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Palette.textMuted,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  seriesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  seriesBadgeText: {
    fontSize: 12,
    color: Palette.textMuted,
  },
  toolbarRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toolbarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.cardBackground,
    opacity: 1,
    shadowColor: Palette.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  toolbarBtnActive: {
    borderColor: Palette.brand,
    backgroundColor: Palette.brand,
  },
  toolbarBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.text,
  },
  toolbarBtnTextActive: {
    color: '#fff',
  },
  toolbarBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.brand,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetOverlayTap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheetCard: {
    backgroundColor: Palette.cardBackground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.sheetHandle,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.text,
  },
  sheetClose: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.brand,
  },
  sheetScroll: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 18,
  },
  sheetSectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.text,
    marginBottom: 10,
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.border,
  },
  sortOptionText: {
    fontSize: 15,
    color: Palette.text,
  },
  sortOptionTextActive: {
    fontWeight: '700',
    color: Palette.brand,
  },
  searchInput: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    color: Palette.text,
    fontSize: 15,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  filterChipActive: {
    borderColor: Palette.brand,
    backgroundColor: Palette.brand,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.text,
  },
  filterChipTextActive: {
    color: '#fff',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateField: {
    flex: 1,
    gap: 6,
  },
  dateFieldLabel: {
    fontSize: 12,
    color: Palette.textMuted,
  },
  dateFieldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  dateFieldBtnText: {
    fontSize: 14,
    color: Palette.text,
  },
  clearFiltersBtn: {
    alignSelf: 'flex-start',
  },
  clearFiltersText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textMuted,
  },
  calendarWrap: {
    marginTop: 8,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  applyBtn: {
    marginTop: 4,
    padding: 14,
    borderRadius: 14,
    backgroundColor: Palette.brand,
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  sortLoading: {
    paddingVertical: 40,
    alignItems: 'center',
  },
});

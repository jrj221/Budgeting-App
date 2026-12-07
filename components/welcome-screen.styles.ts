import { StyleSheet } from 'react-native';

import { Palette } from '@/constants/colors';

export const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Palette.pageBackground,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 20,
    flexGrow: 1,
  },
  logoBubble: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Palette.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: Palette.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 17,
    color: Palette.textMuted,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  featureList: {
    gap: 14,
    paddingHorizontal: 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  featureIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: Palette.text,
  },
  card: {
    backgroundColor: Palette.cardBackground,
    borderRadius: 18,
    padding: 16,
    gap: 10,
    shadowColor: Palette.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 2,
  },
  cardLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.text,
    textAlign: 'center',
  },
  cardHint: {
    fontSize: 13,
    color: Palette.textMuted,
    textAlign: 'center',
  },
  balanceAmountWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  balanceAmount: {
    fontSize: 44,
    fontWeight: '700',
    color: Palette.text,
    letterSpacing: -1,
  },
  balanceAmountMuted: {
    color: Palette.amountPlaceholder,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    height: 1,
    width: 1,
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  themeCard: {
    width: '47%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    gap: 8,
  },
  themeCardActive: {
    borderColor: Palette.brand,
    borderWidth: 2.5,
  },
  themePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  themePreviewSwatch: {
    flex: 1,
    height: 28,
    borderRadius: 8,
  },
  themePreviewDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  themeName: {
    fontSize: 15,
    fontWeight: '700',
  },
  ctaWrap: {
    gap: 8,
  },
  startBtn: {
    backgroundColor: Palette.brand,
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
  },
  startBtnDisabled: {
    backgroundColor: Palette.border,
  },
  startText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  startBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.brand,
    marginTop: 4,
  },
  startTextSecondary: {
    color: Palette.brand,
    fontSize: 14,
    fontWeight: '700',
  },
  skipBtn: {
    paddingVertical: 6,
    alignItems: 'center',
  },
  skipText: {
    color: Palette.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  kbAccessory: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    backgroundColor: Palette.toggleTrack,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  kbAccessoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  kbAccessoryText: {
    fontSize: 16,
    color: Palette.brand,
    fontWeight: '600',
  },
});

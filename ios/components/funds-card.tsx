import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatCentsDisplay } from '@/components/add-transaction-card.presenter';
import { AmountInput } from '@/components/amount-input';
import { AnimatedCollapse } from '@/components/animated-collapse';
import { budgetCardStyles as styles } from '@/components/budget-card.styles';
import { Palette } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useAppTheme } from '@/contexts/theme-context';
import { useTransactions } from '@/contexts/transactions-context';
import { computeFundBalanceCents } from '@/utils/budget-calc';

/**
 * Funds: money already in your account that you've set aside — that you want to keep separate. They
 * don't reset. Spend from one by picking it as a transaction's category; manage them on /funds.
 */
export function FundsCard() {
  const { scheme } = useAppTheme();
  const router = useRouter();
  const { categories, updateCategory } = useCategories();
  const { transactions } = useTransactions();

  const [addingId, setAddingId] = useState<string | null>(null);
  const [addDigits, setAddDigits] = useState('');

  const confirmDeposit = (id: string, current: number) => {
    const cents = parseInt(addDigits || '0', 10);
    if (cents > 0) updateCategory(id, { fundDepositedCents: current + cents });
    setAddDigits('');
    setAddingId(null);
  };

  const funds = useMemo(
    () =>
      categories
        .filter((c) => c.isFund)
        .map((cat) => ({ cat, balance: computeFundBalanceCents(transactions, cat) })),
    [categories, transactions],
  );

  return (
    <View style={[styles.container, { backgroundColor: scheme.cardBackground }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: scheme.text }]}>Funds</Text>
        </View>
        <Pressable onPress={() => router.push('/funds' as never)} hitSlop={8}>
          <Text style={{ color: scheme.lineChart, fontSize: 15, fontWeight: '600' }}>Edit</Text>
        </Pressable>
      </View>

      {funds.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="gift-outline" size={26} color={scheme.textMuted} />
          <Text style={[styles.emptyText, { color: scheme.textMuted }]}>
            Tap Edit to set money aside for specific use
          </Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {funds.map(({ cat, balance }) => (
            <View key={cat.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: cat.color + '22',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <FontAwesome5 name={cat.icon as never} size={13} color={cat.color} solid />
                </View>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: scheme.text }} numberOfLines={1}>
                  {cat.name}
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: balance < 0 ? Palette.spent : scheme.text }}>
                  {balance < 0 ? `-${formatCentsDisplay(-balance)}` : formatCentsDisplay(balance)}
                </Text>
                <Pressable
                  onPress={() => {
                    setAddDigits('');
                    setAddingId(addingId === cat.id ? null : cat.id);
                  }}
                  hitSlop={6}>
                  <Ionicons name={addingId === cat.id ? 'close-circle-outline' : 'add-circle-outline'} size={24} color={scheme.lineChart} />
                </Pressable>
              </View>
              <AnimatedCollapse expanded={addingId === cat.id}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <AmountInput
                      digits={addDigits}
                      onChangeDigits={setAddDigits}
                      accessoryViewId="funds-card-done"
                      wrapStyle={{ backgroundColor: scheme.toggleTrack, borderRadius: 12, paddingVertical: 8, alignItems: 'center' }}
                      textStyle={{ fontSize: 22, fontWeight: '700', color: scheme.text }}
                      placeholderStyle={{ color: scheme.textMuted }}
                    />
                  </View>
                  <Pressable
                    onPress={() => confirmDeposit(cat.id, cat.fundDepositedCents ?? 0)}
                    style={{ backgroundColor: scheme.lineChart, borderRadius: 999, paddingVertical: 11, paddingHorizontal: 18 }}>
                    <Text style={{ color: '#fff', fontWeight: '700' }}>Add funds</Text>
                  </Pressable>
                </View>
              </AnimatedCollapse>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export type StoredCategory = {
  id: string;
  name: string;
  color: string;
  icon: string;
  weeklyBudgetCents: number | null;
  monthlyOverrideCents: number | null;
  isGoal: boolean;
};

export type StoredTransaction = {
  id: string;
  seriesId: string | null;
  mode: 'spent' | 'earned';
  amountCents: number;
  title: string;
  date: string;
  categoryId: string | null;
};

export type StoredGoal = {
  id: string;
  name: string;
  targetCents: number;
  weeklyContributionCents: number;
  weeksTarget: number;
  categoryId: string;
  createdAt: string;
  creationMode: 'fromWeekly' | 'fromWeeks';
};

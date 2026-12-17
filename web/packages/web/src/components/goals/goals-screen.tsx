import { useState } from 'react';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { Card } from '../ui/card';
import { GoalCard } from './goal-card';
import { GoalEditorSheet } from './goal-editor-sheet';

export function GoalsScreen() {
  const { scheme } = useAppTheme();
  const { goals } = useGoals();
  const { getCategory } = useCategories();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);

  const editingGoal = editingGoalId ? goals.find((g) => g.id === editingGoalId) ?? null : null;

  const openEditor = (goalId?: string) => {
    setEditingGoalId(goalId ?? null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingGoalId(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: '0 0 6px' }}>Goals</h1>
          <p style={{ color: scheme.textMuted, margin: 0, fontSize: 14 }}>Save toward something specific.</p>
        </div>
        {goals.length > 0 && (
          <button
            onClick={() => openEditor()}
            className="app-pressable"
            style={{
              padding: '10px 20px',
              borderRadius: 'var(--radius-pill)',
              border: 'none',
              backgroundColor: scheme.lineChart,
              color: '#fff',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)',
              flexShrink: 0,
            }}
          >
            + Create a goal
          </button>
        )}
      </div>

      {goals.length === 0 ? (
        <Card padding="lg" style={{ textAlign: 'center', padding: 40 }} className="app-slide-up">
          <div style={{ fontWeight: 700, color: scheme.text, marginBottom: 8, fontSize: 16 }}>No goals yet</div>
          <p style={{ color: scheme.textMuted, fontSize: 13, margin: '0 auto 18px', maxWidth: 420 }}>
            Set a target amount and either a deadline or a weekly contribution. Each goal creates its own category
            so any transaction you log against it counts.
          </p>
          <button
            onClick={() => openEditor()}
            className="app-pressable"
            style={{ padding: '10px 22px', borderRadius: 'var(--radius-pill)', border: 'none', backgroundColor: scheme.lineChart, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Create a goal
          </button>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ color: scheme.textMuted, fontSize: 12, margin: 0 }}>
            Each goal shows how many days or weeks ahead or behind schedule you are, based on your weekly
            contribution rate.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 20, alignItems: 'stretch' }}>
            {goals.map((goal) => {
              const cat = getCategory(goal.categoryId);
              return (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  color={cat?.color ?? scheme.lineChart}
                  icon={cat?.icon ?? 'flag'}
                  onEdit={() => openEditor(goal.id)}
                />
              );
            })}
          </div>
        </div>
      )}

      <GoalEditorSheet visible={editorOpen} goal={editingGoal} onClose={closeEditor} />
    </div>
  );
}

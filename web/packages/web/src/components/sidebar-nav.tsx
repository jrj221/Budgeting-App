import { NavLink } from 'react-router-dom';
import {
  IoAddCircle,
  IoAddCircleOutline,
  IoHome,
  IoHomeOutline,
  IoSettings,
  IoSettingsOutline,
  IoTime,
  IoTimeOutline,
} from 'react-icons/io5';
import { BsPiggyBank, BsPiggyBankFill } from 'react-icons/bs';
import { useAppTheme } from '../contexts/theme-context';

export const SIDEBAR_WIDTH = 264;

const NAV_ITEMS = [
  { to: '/', end: true, label: 'Home', icon: IoHomeOutline, activeIcon: IoHome },
  { to: '/goals', label: 'Goals', icon: BsPiggyBank, activeIcon: BsPiggyBankFill },
  { to: '/add', label: 'Add Transaction', icon: IoAddCircleOutline, activeIcon: IoAddCircle },
  { to: '/history', label: 'History', icon: IoTimeOutline, activeIcon: IoTime },
  { to: '/settings', label: 'Settings', icon: IoSettingsOutline, activeIcon: IoSettings },
];

export function SidebarNav() {
  const { scheme } = useAppTheme();

  return (
    <nav
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        width: SIDEBAR_WIDTH,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: scheme.toggleTrack,
        borderRight: `2px solid ${scheme.border}`,
        zIndex: 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '22px 20px',
          borderBottom: `1px solid ${scheme.border}`,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: scheme.text }}>Money &amp; Me</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '16px 14px' }}>
        {NAV_ITEMS.map((item) => (
          <NavItem key={item.to} {...item} scheme={{ active: scheme.lineChart, activeBg: scheme.cardBackground, text: scheme.text, muted: scheme.textMuted }} />
        ))}
      </div>
    </nav>
  );
}

function NavItem({
  to,
  end,
  label,
  icon: Icon,
  activeIcon: ActiveIcon,
  scheme,
}: {
  to: string;
  end?: boolean;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  activeIcon: React.ComponentType<{ size?: number; color?: string }>;
  scheme: { active: string; activeBg: string; text: string; muted: string };
}) {
  return (
    <NavLink
      to={to}
      end={end}
      style={{ textDecoration: 'none' }}
    >
      {({ isActive }) => (
        <div
          className="app-pressable"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 13,
            padding: '11px 14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: isActive ? scheme.activeBg : 'transparent',
            color: isActive ? scheme.active : scheme.text,
            fontWeight: isActive ? 700 : 500,
            fontSize: 14.5,
            boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
          }}
        >
          {isActive ? <ActiveIcon size={20} color={scheme.active} /> : <Icon size={20} color={scheme.muted} />}
          {label}
        </div>
      )}
    </NavLink>
  );
}

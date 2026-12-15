import Header from './components/Header';
import MasterAI from './components/MasterAI';
import AlarmModal from './components/AlarmModal';
import IncomeWidget from './features/income/IncomeWidget';
import BinanceWidget from './features/binance/BinanceWidget';
import FinanceWidget from './features/finance/FinanceWidget';
import HabitsWidget from './features/habits/HabitsWidget';
import HealthWidget from './features/health/HealthWidget';
import FocusWidget from './features/focus/FocusWidget';
import ScheduleWidget from './features/schedule/ScheduleWidget';
import NotesWidget from './features/notes/NotesWidget';
import AlarmsWidget from './features/alarms/AlarmsWidget';
import { useLife } from './context/LifeContext';

export default function App() {
  const { fondo } = useLife();

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed text-white font-sans p-4 md:p-6 overflow-y-auto"
      style={{ backgroundImage: `url('${fondo}')` }}
    >
      <div className="fixed inset-0 bg-gradient-to-br from-black/65 via-slate-950/45 to-black/65 pointer-events-none z-0" />

      <div className="relative z-10 max-w-7xl mx-auto">
        <Header />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <IncomeWidget />
          <BinanceWidget />
          <FinanceWidget />
          <HabitsWidget />
          <FocusWidget />
          <HealthWidget />
          <AlarmsWidget />
          <NotesWidget />
          <ScheduleWidget />
        </div>
      </div>

      <MasterAI />
      <AlarmModal />
    </div>
  );
}
import Header from './components/Header';
import FinanceWidget from './features/finance/FinanceWidget';
import HabitsWidget from './features/habits/HabitsWidget';
import HealthWidget from './features/health/HealthWidget';
import FocusWidget from './features/focus/FocusWidget';

export default function App() {
  return (
    <div 
      className="min-h-screen bg-cover bg-center bg-fixed text-white font-sans p-4 md:p-8 overflow-y-auto"
      style={{ backgroundImage: "url('/fondo.jpg')" }}
    >
      <div className="fixed inset-0 bg-black/40 pointer-events-none z-0"></div>

      <div className="relative z-10 max-w-7xl mx-auto">
        <Header />
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <FinanceWidget />
          <HabitsWidget />
          <FocusWidget />
          <HealthWidget />
          
          <div className="bg-black/30 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col items-center justify-center text-gray-500 hover:text-blue-400 transition-colors cursor-pointer">
            <span className="text-4xl mb-2 font-light">+</span>
            <p className="text-xs uppercase tracking-widest">Nueva Nota</p>
          </div>
        </div>
      </div>
    </div>
  );
}
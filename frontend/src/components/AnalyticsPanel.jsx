import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Line, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { TrendingUp, TrendingDown, Minus, PiggyBank } from 'lucide-react';
import { fetchDashboard, fetchBudgetRecommendations } from '../redux/slices/analyticsSlice';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Legend);

// Ledger design system palette, reused here for chart series so analytics
// visually matches the rest of the app rather than using Chart.js defaults.
const CHART_COLORS = ['#1F7A5C', '#C9971C', '#C1502E', '#3C4F49', '#7A9E8F', '#D9B25C', '#A66A4F', '#5C6B66'];

const TREND_ICON = { increasing: TrendingUp, decreasing: TrendingDown, stable: Minus };
const TREND_COLOR = { increasing: 'text-owe', decreasing: 'text-settle', stable: 'text-ink-soft' };
const TREND_LABEL = { increasing: 'Trending up', decreasing: 'Trending down', stable: 'Stable' };

export default function AnalyticsPanel({ groupId, currency }) {
  const dispatch = useDispatch();
  const { dashboard, status, recommendations } = useSelector((state) => state.analytics);

  useEffect(() => {
    dispatch(fetchDashboard(groupId));
    dispatch(fetchBudgetRecommendations(groupId));
  }, [dispatch, groupId]);

  if (status === 'loading' && !dashboard) {
    return <p className="text-ink-soft text-sm py-8">Loading analytics...</p>;
  }

  if (!dashboard || dashboard.totalExpenseCount === 0) {
    return (
      <div className="text-center py-16">
        <PiggyBank size={28} className="mx-auto text-ink-soft mb-3" />
        <p className="text-ink-soft text-sm">Add a few expenses to see spending trends and insights here.</p>
      </div>
    );
  }

  const { monthly, categories, highest, lowest, prediction } = dashboard;

  const lineData = {
    labels: monthly.map((m) => m.period),
    datasets: [
      {
        label: 'Spend',
        data: monthly.map((m) => m.total),
        borderColor: '#1F7A5C',
        backgroundColor: 'rgba(31, 122, 92, 0.08)',
        pointBackgroundColor: '#1F7A5C',
        tension: 0.3,
        fill: true,
      },
    ],
  };

  const doughnutData = {
    labels: categories.map((c) => c.category),
    datasets: [
      {
        data: categories.map((c) => c.total),
        backgroundColor: CHART_COLORS,
        borderColor: '#EEF1EC',
        borderWidth: 2,
      },
    ],
  };

  const TrendIcon = TREND_ICON[prediction.trend] || Minus;

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="bg-paper-raised rounded-xl border border-hairline p-4">
          <p className="text-xs text-ink-soft uppercase tracking-wide mb-1">Total spent</p>
          <p className="font-display text-2xl text-ink">
            {currency} {dashboard.totalSpend.toFixed(2)}
          </p>
        </div>
        <div className="bg-paper-raised rounded-xl border border-hairline p-4">
          <p className="text-xs text-ink-soft uppercase tracking-wide mb-1">Highest category</p>
          <p className="font-display text-lg text-ink">{highest?.category || '—'}</p>
          {highest && <p className="text-xs font-mono-tab text-owe">{currency} {highest.total.toFixed(2)}</p>}
        </div>
        <div className="bg-paper-raised rounded-xl border border-hairline p-4">
          <p className="text-xs text-ink-soft uppercase tracking-wide mb-1 flex items-center gap-1">
            Next month estimate
          </p>
          <p className="font-display text-lg text-ink">
            {currency} {prediction.predictedAmount.toFixed(2)}
          </p>
          <p className={`text-xs flex items-center gap-1 ${TREND_COLOR[prediction.trend]}`}>
            <TrendIcon size={12} />
            {TREND_LABEL[prediction.trend]}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 mb-6">
        <div className="lg:col-span-3 bg-paper-raised rounded-xl border border-hairline p-5">
          <h3 className="font-display text-base text-ink mb-4">Spending over time</h3>
          <div className="h-56">
            <Line
              data={lineData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { ticks: { callback: (v) => `${currency} ${v}` }, grid: { color: '#D7DCD5' } },
                  x: { grid: { display: false } },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-2 bg-paper-raised rounded-xl border border-hairline p-5">
          <h3 className="font-display text-base text-ink mb-4">By category</h3>
          <div className="h-56 flex items-center justify-center">
            <Doughnut
              data={doughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, color: '#3C4F49' } },
                },
              }}
            />
          </div>
        </div>
      </div>

      {recommendations.length > 0 && (
        <div>
          <h3 className="font-display text-base text-ink mb-3">Suggested monthly budgets</h3>
          <p className="text-xs text-ink-soft mb-4">
            Based on your historical average per category, plus a 10% buffer.
          </p>
          <div className="space-y-2">
            {recommendations.map((r) => (
              <div
                key={r.category}
                className="flex items-center justify-between bg-paper-raised rounded-xl border border-hairline px-4 py-3"
              >
                <span className="text-sm text-ink font-medium">{r.category}</span>
                <div className="text-right">
                  <p className="font-mono-tab text-sm text-ink">
                    {currency} {r.recommendedBudget.toFixed(2)}
                  </p>
                  <p className="text-[10px] text-ink-soft uppercase tracking-wide">
                    avg {currency} {r.averageMonthlySpend.toFixed(2)}/mo
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

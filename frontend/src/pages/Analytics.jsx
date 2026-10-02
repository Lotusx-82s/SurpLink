import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import Card from '../components/Card';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';

// Register Chart.js modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Consistent Brand Color Palette
const COLORS = {
  emerald: '#047857',
  emeraldLight: 'rgba(4, 120, 87, 0.12)',
  emeraldBorder: '#059669',
  sky: '#0284C7',
  skyLight: 'rgba(2, 132, 199, 0.12)',
  skyBorder: '#0369A1',
  amber: '#D97706',
  amberLight: 'rgba(217, 119, 6, 0.12)',
  teal: '#0D9488',
  slate: '#64748B',
  indigo: '#4F46E5',
  palette: [
    '#047857',
    '#0284C7',
    '#D97706',
    '#0D9488',
    '#4F46E5',
    '#E11D48',
    '#7C3AED',
    '#059669',
    '#2563EB',
    '#CA8A04',
  ],
};

// Reusable Chart Empty State
function ChartEmptyState({ message = 'Not enough data to display this chart yet.', subtitle = 'Visualizations are rendered exclusively from real database records.' }) {
  return (
    <div className="h-64 flex flex-col items-center justify-center p-6 text-center bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      </div>
      <p className="text-sm font-semibold text-slate-700">{message}</p>
      <p className="text-xs text-slate-500 mt-1 max-w-xs">{subtitle}</p>
    </div>
  );
}

export default function Analytics() {
  const [analytics, setAnalytics] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ANALYTICS'); // 'ANALYTICS' | 'LEADERBOARD'

  // Date filter state
  const [dateRange, setDateRange] = useState('30d'); // '7d' | '30d' | 'thisMonth' | '6m' | 'all' | 'custom'
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Fetch analytics with current filter
  const fetchAnalyticsData = (rangeKey, start = '', end = '') => {
    setLoading(true);
    let url = `/api/analytics/dashboard?range=${rangeKey}`;
    if (rangeKey === 'custom' && start) {
      url += `&startDate=${encodeURIComponent(start)}`;
      if (end) url += `&endDate=${encodeURIComponent(end)}`;
    }

    Promise.all([
      axios.get(url).catch(() => ({ data: { hasData: false } })),
      axios.get('/api/analytics/leaderboard').catch(() => ({ data: { hasData: false, topDonors: [], topRecipients: [] } })),
    ])
      .then(([analyticsRes, leaderboardRes]) => {
        setAnalytics(analyticsRes.data);
        setLeaderboard(leaderboardRes.data);
      })
      .catch((err) => {
        console.error('Failed to load analytics:', err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAnalyticsData(dateRange, customStart, customEnd);
  }, []);

  const handleRangeChange = (newRange) => {
    setDateRange(newRange);
    if (newRange !== 'custom') {
      fetchAnalyticsData(newRange);
    }
  };

  const handleApplyCustomFilter = (e) => {
    e.preventDefault();
    if (!customStart) return;
    fetchAnalyticsData('custom', customStart, customEnd);
  };

  // Helper date format for header badge
  const activeDateLabel = useMemo(() => {
    if (!analytics?.dateFilter) return '';
    const { range, startDate, endDate } = analytics.dateFilter;
    if (range === '7d') return 'Last 7 Days';
    if (range === '30d') return 'Last 30 Days';
    if (range === 'thisMonth') return 'This Month';
    if (range === '6m') return 'Last 6 Months';
    if (range === 'all') return 'All Time';
    if (range === 'custom' && startDate) {
      const s = new Date(startDate).toLocaleDateString();
      const e = endDate ? new Date(endDate).toLocaleDateString() : 'Now';
      return `${s} – ${e}`;
    }
    return '';
  }, [analytics]);

  // Chart 1: Donations Over Time
  const donationsOverTimeData = useMemo(() => {
    if (!analytics?.donationsOverTime || analytics.donationsOverTime.length === 0) return null;
    return {
      labels: analytics.donationsOverTime.map((d) => d.date),
      datasets: [
        {
          label: 'Donations Posted',
          data: analytics.donationsOverTime.map((d) => d.count),
          borderColor: COLORS.emerald,
          backgroundColor: COLORS.emeraldLight,
          borderWidth: 2,
          pointBackgroundColor: COLORS.emerald,
          pointRadius: 3,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.35,
        },
      ],
    };
  }, [analytics]);

  // Chart 2: Completed Collections Over Time
  const collectionsOverTimeData = useMemo(() => {
    if (!analytics?.collectionsOverTime || analytics.collectionsOverTime.length === 0) return null;
    return {
      labels: analytics.collectionsOverTime.map((c) => c.date),
      datasets: [
        {
          label: 'Completed Collections',
          data: analytics.collectionsOverTime.map((c) => c.count),
          borderColor: COLORS.sky,
          backgroundColor: COLORS.skyLight,
          borderWidth: 2,
          pointBackgroundColor: COLORS.sky,
          pointRadius: 3,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.35,
        },
      ],
    };
  }, [analytics]);

  // Chart 3: Donor Type Distribution
  const donorTypeData = useMemo(() => {
    const rawCategories = analytics?.donorTypeDistribution?.byCategory;
    if (!rawCategories || rawCategories.length === 0) return null;
    const totalCount = rawCategories.reduce((acc, curr) => acc + curr.count, 0);
    if (totalCount === 0) return null;

    return {
      labels: rawCategories.map((c) => c.type),
      datasets: [
        {
          data: rawCategories.map((c) => c.count),
          backgroundColor: [COLORS.emerald, COLORS.sky, COLORS.amber, COLORS.teal],
          borderWidth: 2,
          borderColor: '#ffffff',
        },
      ],
    };
  }, [analytics]);

  // Chart 4: Recipient Type Distribution
  const recipientTypeData = useMemo(() => {
    const rawRecipients = analytics?.recipientTypeDistribution;
    if (!rawRecipients || rawRecipients.length === 0) return null;
    const totalCount = rawRecipients.reduce((acc, curr) => acc + curr.count, 0);
    if (totalCount === 0) return null;

    return {
      labels: rawRecipients.map((r) => r.type),
      datasets: [
        {
          label: 'Organizations Registered',
          data: rawRecipients.map((r) => r.count),
          backgroundColor: COLORS.palette.slice(0, rawRecipients.length),
          borderWidth: 1,
          borderColor: '#ffffff',
        },
      ],
    };
  }, [analytics]);

  // Chart 5: Food Category Distribution
  const foodCategoryData = useMemo(() => {
    const rawCategories = analytics?.foodCategoryDistribution;
    if (!rawCategories || rawCategories.length === 0) return null;
    const totalCount = rawCategories.reduce((acc, curr) => acc + curr.count, 0);
    if (totalCount === 0) return null;

    return {
      labels: rawCategories.map((f) => f.category),
      datasets: [
        {
          label: 'Listings Count',
          data: rawCategories.map((f) => f.count),
          backgroundColor: COLORS.emerald,
          borderRadius: 6,
        },
      ],
    };
  }, [analytics]);

  // Chart 6: Activity by Month
  const monthlyActivityData = useMemo(() => {
    if (!analytics?.monthlyActivity || analytics.monthlyActivity.length === 0) return null;
    const hasAnyCount = analytics.monthlyActivity.some(
      (m) => m.donationsCount > 0 || m.collectionsCount > 0
    );
    if (!hasAnyCount) return null;

    return {
      labels: analytics.monthlyActivity.map((m) => m.label),
      datasets: [
        {
          label: 'Donations Posted',
          data: analytics.monthlyActivity.map((m) => m.donationsCount),
          backgroundColor: COLORS.emerald,
          borderRadius: 4,
        },
        {
          label: 'Collections Completed',
          data: analytics.monthlyActivity.map((m) => m.collectionsCount),
          backgroundColor: COLORS.sky,
          borderRadius: 4,
        },
      ],
    };
  }, [analytics]);

  const defaultChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: {
          boxWidth: 12,
          font: { size: 12, weight: '500' },
          color: '#475569',
        },
      },
      tooltip: {
        backgroundColor: '#0F172A',
        titleFont: { size: 12, weight: 'bold' },
        bodyFont: { size: 12 },
        padding: 10,
        cornerRadius: 6,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#64748B', font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#F1F5F9' },
        ticks: { precision: 0, color: '#64748B', font: { size: 11 } },
      },
    },
  };

  const doughnutChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 12,
          font: { size: 12, weight: '500' },
          color: '#475569',
          padding: 14,
        },
      },
      tooltip: {
        backgroundColor: '#0F172A',
        padding: 10,
        cornerRadius: 6,
      },
    },
    cutout: '65%',
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Header & Context */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Platform Analytics & Verified Impact
            </h1>
            <Badge variant="primary">Real Database Metrics</Badge>
          </div>
          <p className="text-sm text-slate-500">
            Computed strictly via live MongoDB aggregations from verified donation handovers and statutory profiles.
          </p>
        </div>

        {/* View Switcher: Analytics vs Leaderboard */}
        <div className="flex bg-slate-100 p-1 rounded-xl self-start md:self-auto">
          <button
            onClick={() => setActiveTab('ANALYTICS')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'ANALYTICS'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Activity & Impact Charts
          </button>
          <button
            onClick={() => setActiveTab('LEADERBOARD')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'LEADERBOARD'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Verified Leaderboard
          </button>
        </div>
      </div>

      {activeTab === 'ANALYTICS' ? (
        <div className="space-y-8">
          {/* Date Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
                Time Window:
              </span>
              {[
                { key: '7d', label: 'Last 7 Days' },
                { key: '30d', label: 'Last 30 Days' },
                { key: 'thisMonth', label: 'This Month' },
                { key: '6m', label: 'Last 6 Months' },
                { key: 'all', label: 'All Time' },
                { key: 'custom', label: 'Custom Range' },
              ].map((pill) => (
                <button
                  key={pill.key}
                  onClick={() => handleRangeChange(pill.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    dateRange === pill.key
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Custom Range Picker Form */}
            {dateRange === 'custom' && (
              <form onSubmit={handleApplyCustomFilter} className="flex items-center gap-2 flex-wrap text-xs">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="border border-slate-300 rounded-md px-2.5 py-1 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="border border-slate-300 rounded-md px-2.5 py-1 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 rounded-md font-semibold transition"
                >
                  Apply
                </button>
              </form>
            )}

            {/* Current Active Window Badge */}
            {activeDateLabel && (
              <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5 self-end lg:self-center">
                <span>Filter Active:</span>
                <span className="font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                  {activeDateLabel}
                </span>
              </div>
            )}
          </div>

          {loading ? (
            <LoadingState message="Aggregating verified transactions in MongoDB..." />
          ) : !analytics || !analytics.hasData ? (
            <EmptyState
              title="Not enough data yet."
              description="Platform analytics and impact charts populate exclusively from real database records. As food is listed and collected, metrics will automatically render here."
            />
          ) : (
            <>
              {/* Core Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Total Registered Donors
                  </p>
                  <p className="text-3xl font-extrabold text-[#0F172A] mt-2">
                    {analytics.totalDonors}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 font-medium">
                    Verified Food Organizations & Individuals
                  </p>
                </Card>

                <Card>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Total Recipients
                  </p>
                  <p className="text-3xl font-extrabold text-[#0F172A] mt-2">
                    {analytics.totalRecipients}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 font-medium">
                    Registered NGOs, Shelters, and Institutions
                  </p>
                </Card>

                <Card>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Active Listings
                  </p>
                  <p className="text-3xl font-extrabold text-emerald-700 mt-2">
                    {analytics.activeDonations}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 font-medium">
                    Currently available for pickup coordination
                  </p>
                </Card>

                <Card>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Completed Collections
                  </p>
                  <p className="text-3xl font-extrabold text-[#0284C7] mt-2">
                    {analytics.completedCollections}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 font-medium">
                    {analytics.allTimeCollections} all-time handovers
                  </p>
                </Card>

                <Card>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Food Units Connected
                  </p>
                  <p className="text-3xl font-extrabold text-emerald-700 mt-2">
                    {analytics.totalQuantityConnected}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {analytics.quantityByUnit && analytics.quantityByUnit.length > 0 ? (
                      analytics.quantityByUnit.map((u) => (
                        <span
                          key={u.unit}
                          className="inline-block bg-emerald-50 text-emerald-800 text-[10px] px-1.5 py-0.5 rounded font-medium"
                        >
                          {u.total} {u.unit}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-500">Physical units coordinated</span>
                    )}
                  </div>
                </Card>

                <Card>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Completion Rate
                  </p>
                  <p className="text-3xl font-extrabold text-[#0F172A] mt-2">
                    {analytics.completionRate}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 font-medium">
                    Successful collections / concluded donations
                  </p>
                </Card>

                {/* Beneficiary Card - Strictly Factual */}
                <Card className="col-span-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Documented Beneficiary Intake
                      </p>
                      {analytics.beneficiaryMetrics?.supported ? (
                        <div className="mt-2">
                          <span className="text-3xl font-extrabold text-emerald-700">
                            {analytics.beneficiaryMetrics.totalReported}
                          </span>
                          <span className="text-xs text-slate-500 ml-2 font-medium">
                            individuals served across {analytics.beneficiaryMetrics.verifiedReportsCount} logged collection receipts
                          </span>
                        </div>
                      ) : (
                        <div className="mt-2 text-sm text-slate-700 font-medium">
                          No beneficiary count claims recorded yet.
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                        {analytics.beneficiaryMetrics?.note}
                      </p>
                    </div>
                    <Badge variant={analytics.beneficiaryMetrics?.supported ? 'success' : 'neutral'}>
                      {analytics.beneficiaryMetrics?.supported ? 'Logged Receipts' : 'Zero Speculation'}
                    </Badge>
                  </div>
                </Card>
              </div>

              {/* Charts Row 1: Over Time Trends */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Donations Over Time */}
                <Card
                  title="Donations Posted Over Time"
                  subtitle="Daily volume of surplus food listings created in MongoDB"
                >
                  <div className="h-64 mt-2">
                    {donationsOverTimeData ? (
                      <Line data={donationsOverTimeData} options={defaultChartOptions} />
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Donation postings in this time window will appear on this timeline."
                      />
                    )}
                  </div>
                </Card>

                {/* Completed Collections Over Time */}
                <Card
                  title="Completed Collections Over Time"
                  subtitle="Daily physical handovers confirmed via QR verification"
                >
                  <div className="h-64 mt-2">
                    {collectionsOverTimeData ? (
                      <Line data={collectionsOverTimeData} options={defaultChartOptions} />
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Completed collections in this time window will appear on this timeline."
                      />
                    )}
                  </div>
                </Card>
              </div>

              {/* Charts Row 2: Distributions */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Donor Type Distribution */}
                <Card
                  title="Donor Type Distribution"
                  subtitle="Breakdown of registered surplus food donors"
                >
                  <div className="h-64 mt-2">
                    {donorTypeData ? (
                      <Doughnut data={donorTypeData} options={doughnutChartOptions} />
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Categorized donors will appear as profiles are created."
                      />
                    )}
                  </div>
                </Card>

                {/* Recipient Type Distribution */}
                <Card
                  title="Recipient Organization Types"
                  subtitle="Breakdown by institutional service classification"
                >
                  <div className="h-64 mt-2">
                    {recipientTypeData ? (
                      <Doughnut data={recipientTypeData} options={doughnutChartOptions} />
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Recipient organization types will appear as NGOs register."
                      />
                    )}
                  </div>
                </Card>

                {/* Food Category Distribution */}
                <Card
                  title="Food Category Distribution"
                  subtitle="Surplus food items classified by category"
                >
                  <div className="h-64 mt-2">
                    {foodCategoryData ? (
                      <Bar data={foodCategoryData} options={defaultChartOptions} />
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Food categories will display as donations are posted."
                      />
                    )}
                  </div>
                </Card>
              </div>

              {/* Charts Row 3: Monthly & Weekly Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Monthly Activity Comparison */}
                <Card
                  title="Activity by Month"
                  subtitle="Monthly comparison of donations posted versus collections completed"
                >
                  <div className="h-64 mt-2">
                    {monthlyActivityData ? (
                      <Bar data={monthlyActivityData} options={defaultChartOptions} />
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Monthly comparative bars will generate as transactions span calendar months."
                      />
                    )}
                  </div>
                </Card>

                {/* Weekly Coordination Activity */}
                <Card
                  title="Weekly Coordination Velocity"
                  subtitle="Aggregated multi-week velocity across donors and recipients"
                >
                  <div className="mt-2">
                    {analytics.weeklyActivity && analytics.weeklyActivity.length > 0 ? (
                      <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                        {analytics.weeklyActivity.slice(-8).map((week) => (
                          <div key={week.key} className="py-2.5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">{week.label}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-medium">
                                {week.donationsCount} {week.donationsCount === 1 ? 'donation' : 'donations'}
                              </span>
                              <span className="text-sky-700 bg-sky-50 px-2 py-0.5 rounded font-medium">
                                {week.collectionsCount} {week.collectionsCount === 1 ? 'collection' : 'collections'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <ChartEmptyState
                        message="Not enough data to display this chart yet."
                        subtitle="Weekly activity reports will appear as collection activity occurs."
                      />
                    )}
                  </div>
                </Card>
              </div>

              {/* Documented Impact Methodology Banner */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-slate-700">
                <div className="flex items-center gap-2 mb-2">
                  <svg className="w-5 h-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Factual Impact & Accounting Standards
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs mt-3 text-slate-600">
                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                    <span className="font-bold text-slate-800 block mb-1">Zero Speculative Claims</span>
                    FoodLink does not claim artificial metrics such as extrapolated meals saved. Food quantities reflect physical items confirmed upon handover.
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                    <span className="font-bold text-slate-800 block mb-1">QR Code Verification</span>
                    Collections count only after a recipient representative or volunteer confirms physical custody with secure one-time cryptographic tokens.
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                    <span className="font-bold text-slate-800 block mb-1">MongoDB Aggregation</span>
                    All numbers and time-series are aggregated server-side via MongoDB pipelines, ensuring strict synchronization and zero fabricated client charts.
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* LEADERBOARD TAB */
        <div>
          {!leaderboard ||
          !leaderboard.hasData ||
          (leaderboard.topDonors.length === 0 && leaderboard.topRecipients.length === 0) ? (
            <EmptyState
              title="Not enough data yet."
              description="Leaderboard rankings are calculated strictly from completed collection records in MongoDB. No completed collections have been recorded yet."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Top Donors */}
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] mb-1">Top Surplus Food Donors</h2>
                <p className="text-xs text-slate-500 mb-4">
                  Ranked strictly by verified physical handovers and total quantity shared
                </p>
                {leaderboard.topDonors.length === 0 ? (
                  <EmptyState title="Not enough data yet." description="No donor has completed a collection yet." />
                ) : (
                  <div className="space-y-3">
                    {leaderboard.topDonors.map((donor, idx) => (
                      <Card key={donor._id} className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 font-extrabold text-xs flex items-center justify-center border border-emerald-200">
                              #{idx + 1}
                            </span>
                            <div>
                              <h3 className="font-bold text-sm text-[#0F172A]">{donor.displayName}</h3>
                              <p className="text-[11px] text-slate-500">
                                {donor.category} {donor.city ? `• ${donor.city}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-extrabold text-emerald-700 block">
                              {donor.completedCollections} {donor.completedCollections === 1 ? 'collection' : 'collections'}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {donor.totalQuantity} units coordinated
                            </span>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Recipients */}
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] mb-1">Top Collecting Organizations</h2>
                <p className="text-xs text-slate-500 mb-4">
                  Ranked by verified collections put to purposeful social use
                </p>
                {leaderboard.topRecipients.length === 0 ? (
                  <EmptyState
                    title="Not enough data yet."
                    description="No recipient organization has completed a collection yet."
                  />
                ) : (
                  <div className="space-y-3">
                    {leaderboard.topRecipients.map((rec, idx) => (
                      <Card key={rec._id} className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-sky-50 text-sky-700 font-extrabold text-xs flex items-center justify-center border border-sky-200">
                              #{idx + 1}
                            </span>
                            <div>
                              <h3 className="font-bold text-sm text-[#0F172A]">{rec.displayName}</h3>
                              <p className="text-[11px] text-slate-500">
                                {rec.recipientType} {rec.city ? `• ${rec.city}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-extrabold text-[#0284C7] block">
                              {rec.completedCollections} {rec.completedCollections === 1 ? 'collection' : 'collections'}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {rec.beneficiariesServed
                                ? `${rec.beneficiariesServed} documented intake`
                                : `${rec.totalQuantity} units received`}
                            </span>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

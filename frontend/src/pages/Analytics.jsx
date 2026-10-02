import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';

export default function Analytics() {
  const [summary, setSummary] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('METRICS'); // 'METRICS' | 'LEADERBOARD'

  useEffect(() => {
    Promise.all([
      axios.get('/api/analytics/summary').catch(() => ({ data: { hasData: false } })),
      axios.get('/api/analytics/leaderboard').catch(() => ({ data: { hasData: false, topDonors: [], topRecipients: [] } })),
    ])
      .then(([summaryRes, leaderboardRes]) => {
        setSummary(summaryRes.data);
        setLeaderboard(leaderboardRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">Platform Analytics & Leaderboard</h1>
          <p className="text-sm text-[#68736D] mt-1">
            Aggregated directly from verified transactions and completed collections
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-[#EAF2EC] p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('METRICS')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'METRICS'
                ? 'bg-white text-[#2F6B4F] shadow-sm'
                : 'text-[#68736D] hover:text-[#1F2924]'
            }`}
          >
            Activity Metrics
          </button>
          <button
            onClick={() => setActiveTab('LEADERBOARD')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'LEADERBOARD'
                ? 'bg-white text-[#2F6B4F] shadow-sm'
                : 'text-[#68736D] hover:text-[#1F2924]'
            }`}
          >
            Verified Leaderboard
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Aggregating verified platform analytics..." />
      ) : activeTab === 'METRICS' ? (
        /* METRICS TAB */
        !summary || !summary.hasData ? (
          <EmptyState
            title="Not enough data yet."
            description="Live metrics and charts are derived exclusively from completed collections in MongoDB. Once real transactions take place, analytics will automatically populate."
          />
        ) : (
          <div className="space-y-8">
            {/* Top KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <div className="text-xs font-semibold text-[#68736D] uppercase">Registered Donors</div>
                <div className="text-3xl font-extrabold text-[#047857] mt-1">{summary.totalDonors}</div>
              </Card>
              <Card>
                <div className="text-xs font-semibold text-[#68736D] uppercase">Recipient Organizations</div>
                <div className="text-3xl font-extrabold text-[#047857] mt-1">{summary.totalRecipients}</div>
              </Card>
              <Card>
                <div className="text-xs font-semibold text-[#68736D] uppercase">Completed Collections</div>
                <div className="text-3xl font-extrabold text-[#047857] mt-1">{summary.completedCollections}</div>
              </Card>
              <Card>
                <div className="text-xs font-semibold text-[#68736D] uppercase">Food Units Coordinated</div>
                <div className="text-3xl font-extrabold text-[#047857] mt-1">{summary.totalQuantityConnected}</div>
              </Card>
            </div>

            {/* Breakdown Grids */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Recipient Type Distribution */}
              <Card title="Recipient Organization Types" subtitle="Statutory institution distribution">
                {summary.recipientTypeDistribution && summary.recipientTypeDistribution.length > 0 ? (
                  <div className="space-y-3 mt-4">
                    {summary.recipientTypeDistribution.map((item) => {
                      const total = summary.totalRecipients || 1;
                      const pct = Math.round((item.count / total) * 100);
                      return (
                        <div key={item.type}>
                          <div className="flex justify-between text-xs font-medium text-[#1F2924] mb-1">
                            <span>{item.type}</span>
                            <span className="text-[#68736D]">{item.count} ({pct}%)</span>
                          </div>
                          <div className="w-full bg-[#EBEFEB] rounded-full h-2">
                            <div
                              className="bg-[#2F6B4F] h-2 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#68736D] mt-2">Not enough data yet.</p>
                )}
              </Card>

              {/* Food Category Distribution */}
              <Card title="Surplus Food Categories" subtitle="Classified surplus items listed">
                {summary.foodCategoryDistribution && summary.foodCategoryDistribution.length > 0 ? (
                  <div className="space-y-3 mt-4">
                    {summary.foodCategoryDistribution.map((item) => {
                      const total = summary.totalDonationsCount || 1;
                      const pct = Math.round((item.count / total) * 100);
                      return (
                        <div key={item.category}>
                          <div className="flex justify-between text-xs font-medium text-[#1F2924] mb-1">
                            <span>{item.category}</span>
                            <span className="text-[#68736D]">{item.count} ({pct}%)</span>
                          </div>
                          <div className="w-full bg-[#EBEFEB] rounded-full h-2">
                            <div
                              className="bg-[#3E8E5B] h-2 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#68736D] mt-2">Not enough data yet.</p>
                )}
              </Card>
            </div>
          </div>
        )
      ) : (
        /* LEADERBOARD TAB */
        !leaderboard || !leaderboard.hasData || (leaderboard.topDonors.length === 0 && leaderboard.topRecipients.length === 0) ? (
          <EmptyState
            title="Not enough data yet."
            description="Leaderboard rankings are calculated strictly from completed collection records in MongoDB. No completed collections have been recorded yet."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Top Donors */}
            <div>
              <h2 className="text-lg font-bold text-[#1F2924] mb-3">Top Surplus Food Donors</h2>
              <p className="text-xs text-[#68736D] mb-4">
                Ranked by verified handovers and quantity shared
              </p>
              {leaderboard.topDonors.length === 0 ? (
                <EmptyState title="Not enough data yet." description="No donor has completed a collection yet." />
              ) : (
                <div className="space-y-3">
                  {leaderboard.topDonors.map((donor, idx) => (
                    <Card key={donor._id} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-full bg-[#EAF2EC] text-[#2F6B4F] font-bold text-xs flex items-center justify-center">
                            #{idx + 1}
                          </span>
                          <div>
                            <h3 className="font-bold text-sm text-[#1F2924]">{donor.displayName}</h3>
                            <p className="text-[11px] text-[#68736D]">{donor.category} {donor.city ? `• ${donor.city}` : ''}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-extrabold text-[#2F6B4F] block">
                            {donor.completedCollections} {donor.completedCollections === 1 ? 'collection' : 'collections'}
                          </span>
                          <span className="text-[11px] text-[#68736D]">{donor.totalQuantity} units total</span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Top Recipients */}
            <div>
              <h2 className="text-lg font-bold text-[#1F2924] mb-3">Top Collecting Institutions</h2>
              <p className="text-xs text-[#68736D] mb-4">
                Ranked by verified collections put to purposeful use
              </p>
              {leaderboard.topRecipients.length === 0 ? (
                <EmptyState title="Not enough data yet." description="No recipient organization has completed a collection yet." />
              ) : (
                <div className="space-y-3">
                  {leaderboard.topRecipients.map((rec, idx) => (
                    <Card key={rec._id} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-full bg-[#EAF2EC] text-[#2F6B4F] font-bold text-xs flex items-center justify-center">
                            #{idx + 1}
                          </span>
                          <div>
                            <h3 className="font-bold text-sm text-[#1F2924]">{rec.displayName}</h3>
                            <p className="text-[11px] text-[#68736D]">{rec.recipientType} {rec.city ? `• ${rec.city}` : ''}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-extrabold text-[#2F6B4F] block">
                            {rec.completedCollections} {rec.completedCollections === 1 ? 'collection' : 'collections'}
                          </span>
                          <span className="text-[11px] text-[#68736D]">
                            {rec.beneficiariesServed ? `${rec.beneficiariesServed} served` : `${rec.totalQuantity} units`}
                          </span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}

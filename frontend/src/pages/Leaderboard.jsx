import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Card from '../components/Card';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';

export default function Leaderboard() {
  // Leaderboard Type: 'donors' | 'recipients' | 'cities'
  const [boardType, setBoardType] = useState('donors');

  // Time Period: 'lifetime' | 'monthly' | 'weekly'
  const [period, setPeriod] = useState('lifetime');

  // Donor-specific category: 'all' | 'individual' | 'certified'
  const [category, setCategory] = useState('all');

  // Geographic Scope: 'national' | 'state' | 'city'
  const [scope, setScope] = useState('national');
  const [selectedState, setSelectedState] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  // Recipient-specific type: 'all' | 'NGO' | 'Orphanage' | 'Old Age Home' | 'School' | 'Hospital' | 'Shelter' | 'Community Kitchen'
  const [recipientType, setRecipientType] = useState('all');

  // Data & State
  const [data, setData] = useState(null);
  const [locations, setLocations] = useState({ cities: [], states: [] });
  const [loading, setLoading] = useState(true);

  // Fetch available real locations for filter dropdowns
  useEffect(() => {
    axios
      .get('/api/leaderboard/locations')
      .then((res) => {
        if (res.data) {
          setLocations({
            cities: res.data.cities || [],
            states: res.data.states || [],
          });
        }
      })
      .catch(() => {});
  }, []);

  // Fetch leaderboard data strictly from MongoDB
  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const params = {
        type: boardType,
        period,
        category,
        scope,
        city: scope === 'city' ? selectedCity : '',
        state: scope === 'state' || scope === 'city' ? selectedState : '',
        recipientType,
      };

      const res = await axios.get('/api/leaderboard', { params });
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch leaderboard:', err);
      setData({ hasData: false, topDonors: [], topRecipients: [], topCities: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [boardType, period, category, scope, selectedState, selectedCity, recipientType]);

  const activeDonors = data?.topDonors || [];
  const activeRecipients = data?.topRecipients || [];
  const activeCities = data?.topCities || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-[#DDE3DD]">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">Surplus Food Leaderboard</h1>
          <p className="text-xs sm:text-sm text-[#68736D] mt-1">
            Real rankings calculated strictly from verified collections and completed food handovers
          </p>
        </div>

        {/* Time Period Selector */}
        <div className="flex bg-[#EAF2EC] p-1 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPeriod('weekly')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              period === 'weekly'
                ? 'bg-white text-[#2F6B4F] shadow-sm'
                : 'text-[#68736D] hover:text-[#1F2924]'
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => setPeriod('monthly')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              period === 'monthly'
                ? 'bg-white text-[#2F6B4F] shadow-sm'
                : 'text-[#68736D] hover:text-[#1F2924]'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setPeriod('lifetime')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              period === 'lifetime'
                ? 'bg-white text-[#2F6B4F] shadow-sm'
                : 'text-[#68736D] hover:text-[#1F2924]'
            }`}
          >
            Lifetime
          </button>
        </div>
      </div>

      {/* Main Leaderboard Type Tabs */}
      <div className="flex border-b border-gray-200 mb-6 gap-2 sm:gap-4 overflow-x-auto text-xs sm:text-sm font-semibold">
        <button
          type="button"
          onClick={() => setBoardType('donors')}
          className={`pb-3 px-3 border-b-2 whitespace-nowrap transition-colors ${
            boardType === 'donors'
              ? 'border-[#2F6B4F] text-[#2F6B4F]'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          🥇 Top 10 Donors
        </button>
        <button
          type="button"
          onClick={() => setBoardType('recipients')}
          className={`pb-3 px-3 border-b-2 whitespace-nowrap transition-colors ${
            boardType === 'recipients'
              ? 'border-[#2F6B4F] text-[#2F6B4F]'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          🏢 Top 10 Recipients
        </button>
        <button
          type="button"
          onClick={() => setBoardType('cities')}
          className={`pb-3 px-3 border-b-2 whitespace-nowrap transition-colors ${
            boardType === 'cities'
              ? 'border-[#2F6B4F] text-[#2F6B4F]'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          🌆 Top 10 Cities
        </button>
      </div>

      {/* Dynamic Filters Bar */}
      <div className="bg-[#FAFBF9] border border-[#DDE3DD] rounded-lg p-4 mb-6 space-y-3">
        {/* DONOR SPECIFIC FILTERS */}
        {boardType === 'donors' && (
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="font-semibold text-[#1F2924] mr-2">Category:</span>
              <div className="inline-flex bg-white border border-[#DDE3DD] rounded-md p-0.5">
                {[
                  { key: 'all', label: 'All Donors' },
                  { key: 'individual', label: 'Individual Donors' },
                  { key: 'certified', label: 'Certified / Verified' },
                ].map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setCategory(c.key)}
                    className={`px-2.5 py-1 rounded text-xs transition-colors ${
                      category === c.key
                        ? 'bg-[#2F6B4F] text-white font-semibold shadow-xs'
                        : 'text-[#68736D] hover:text-[#1F2924]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="font-semibold text-[#1F2924] mr-2">Scope:</span>
              <div className="inline-flex bg-white border border-[#DDE3DD] rounded-md p-0.5">
                {[
                  { key: 'national', label: 'National Level' },
                  { key: 'state', label: 'State Level' },
                  { key: 'city', label: 'City Level' },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setScope(s.key)}
                    className={`px-2.5 py-1 rounded text-xs transition-colors ${
                      scope === s.key
                        ? 'bg-[#2F6B4F] text-white font-semibold shadow-xs'
                        : 'text-[#68736D] hover:text-[#1F2924]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* State filter if state or city scope */}
            {(scope === 'state' || scope === 'city') && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">State:</span>
                <select
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-800"
                >
                  <option value="">All Registered States</option>
                  {locations.states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* City filter if city scope */}
            {scope === 'city' && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">City:</span>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-800"
                >
                  <option value="">All Registered Cities</option>
                  {locations.cities.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* RECIPIENT SPECIFIC FILTERS */}
        {boardType === 'recipients' && (
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="font-semibold text-[#1F2924] mr-2">Organization Type:</span>
              <select
                value={recipientType}
                onChange={(e) => setRecipientType(e.target.value)}
                className="bg-white border border-gray-300 rounded px-2.5 py-1 text-xs text-gray-800 font-medium"
              >
                <option value="all">All Organization Types</option>
                <option value="NGO">NGO / Non-Profit</option>
                <option value="Shelter">Shelter Home</option>
                <option value="Community Kitchen">Community Kitchen</option>
                <option value="Orphanage">Orphanage</option>
                <option value="Old Age Home">Old Age Home</option>
                <option value="School">School / Educational</option>
                <option value="Hospital">Hospital / Healthcare</option>
              </select>
            </div>

            <div>
              <span className="font-semibold text-[#1F2924] mr-2">Scope:</span>
              <div className="inline-flex bg-white border border-[#DDE3DD] rounded-md p-0.5">
                {[
                  { key: 'national', label: 'National Level' },
                  { key: 'state', label: 'State Level' },
                  { key: 'city', label: 'City Level' },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setScope(s.key)}
                    className={`px-2.5 py-1 rounded text-xs transition-colors ${
                      scope === s.key
                        ? 'bg-[#2F6B4F] text-white font-semibold shadow-xs'
                        : 'text-[#68736D] hover:text-[#1F2924]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {(scope === 'state' || scope === 'city') && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">State:</span>
                <select
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-800"
                >
                  <option value="">All Registered States</option>
                  {locations.states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'city' && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">City:</span>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-800"
                >
                  <option value="">All Registered Cities</option>
                  {locations.cities.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* CITY SPECIFIC FILTERS */}
        {boardType === 'cities' && (
          <div className="text-xs text-[#68736D] flex items-center justify-between">
            <span>
              Ranked by verified completed food collections and surplus portions rescued from waste.
            </span>
            <span className="font-semibold text-[#2F6B4F]">National Metropolitan & Municipal Scope</span>
          </div>
        )}
      </div>

      {/* Main Leaderboard Content */}
      {loading ? (
        <LoadingState message="Aggregating verified collections from MongoDB..." />
      ) : boardType === 'donors' ? (
        /* DONORS LEADERBOARD */
        activeDonors.length === 0 ? (
          <EmptyState
            title="No leaderboard data yet."
            description="Leaderboard rankings are calculated strictly from completed collection records in MongoDB. No completed donations match your selected filters."
          />
        ) : (
          <div className="space-y-3">
            {activeDonors.map((donor, idx) => (
              <Card key={donor._id} className="p-4 hover:border-[#2F6B4F] transition-colors">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center flex-shrink-0 ${
                        idx === 0
                          ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-400'
                          : idx === 1
                          ? 'bg-slate-200 text-slate-800 ring-1 ring-slate-400'
                          : idx === 2
                          ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-400'
                          : 'bg-[#EAF2EC] text-[#2F6B4F]'
                      }`}
                    >
                      #{idx + 1}
                    </span>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-[#1F2924]">{donor.displayName}</h3>
                        {donor.isCertified && (
                          <span
                            className="inline-flex items-center text-[10px] font-bold text-[#047857] bg-[#ECFDF5] px-1.5 py-0.5 rounded border border-[#A7F3D0]"
                            title="Identity & Certification Verified"
                          >
                            ✓ Certified
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                          {donor.donorCategory}
                        </span>
                      </div>

                      <p className="text-xs text-[#68736D] mt-0.5">
                        {[donor.city, donor.state].filter(Boolean).join(', ') || 'Local Community'}
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                    <span className="text-base font-extrabold text-[#2F6B4F]">
                      {donor.completedCollections} {donor.completedCollections === 1 ? 'collection' : 'collections'}
                    </span>
                    <span className="text-xs text-[#68736D] font-medium">
                      {donor.totalQuantity} units connected
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : boardType === 'recipients' ? (
        /* RECIPIENTS LEADERBOARD */
        activeRecipients.length === 0 ? (
          <EmptyState
            title="No leaderboard data yet."
            description="Leaderboard rankings are calculated strictly from completed collection records in MongoDB. No completed collections match your selected filters."
          />
        ) : (
          <div className="space-y-3">
            {activeRecipients.map((rec, idx) => (
              <Card key={rec._id} className="p-4 hover:border-[#2F6B4F] transition-colors">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center flex-shrink-0 ${
                        idx === 0
                          ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-400'
                          : idx === 1
                          ? 'bg-slate-200 text-slate-800 ring-1 ring-slate-400'
                          : idx === 2
                          ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-400'
                          : 'bg-[#EAF2EC] text-[#2F6B4F]'
                      }`}
                    >
                      #{idx + 1}
                    </span>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-[#1F2924]">{rec.displayName}</h3>
                        {rec.isVerified && (
                          <span
                            className="inline-flex items-center text-[10px] font-bold text-[#047857] bg-[#ECFDF5] px-1.5 py-0.5 rounded border border-[#A7F3D0]"
                            title="Organization Verified"
                          >
                            ✓ Verified
                          </span>
                        )}
                        <Badge variant="primary">{rec.recipientType}</Badge>
                      </div>

                      <p className="text-xs text-[#68736D] mt-0.5">
                        {[rec.city, rec.state].filter(Boolean).join(', ') || 'Institution Facility'}
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                    <span className="text-base font-extrabold text-[#2F6B4F]">
                      {rec.completedCollections} {rec.completedCollections === 1 ? 'collection' : 'collections'}
                    </span>
                    <span className="text-xs text-[#68736D] font-medium">
                      {rec.beneficiariesServed > 0
                        ? `${rec.beneficiariesServed} beneficiaries served`
                        : `${rec.totalQuantity} units collected`}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        /* CITIES LEADERBOARD */
        activeCities.length === 0 ? (
          <EmptyState
            title="No leaderboard data yet."
            description="City rankings are calculated strictly from verified completed collections linked to geographic locations in MongoDB."
          />
        ) : (
          <div className="space-y-3">
            {activeCities.map((cityObj, idx) => (
              <Card key={`${cityObj.city}-${cityObj.state}`} className="p-4 hover:border-[#2F6B4F] transition-colors">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center flex-shrink-0 ${
                        idx === 0
                          ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-400'
                          : idx === 1
                          ? 'bg-slate-200 text-slate-800 ring-1 ring-slate-400'
                          : idx === 2
                          ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-400'
                          : 'bg-[#EAF2EC] text-[#2F6B4F]'
                      }`}
                    >
                      #{idx + 1}
                    </span>

                    <div>
                      <h3 className="font-bold text-sm text-[#1F2924]">
                        📍 {cityObj.city}{cityObj.state ? `, ${cityObj.state}` : ''}
                      </h3>
                      <p className="text-xs text-[#68736D] mt-0.5">
                        {cityObj.activeDonors} active donors &bull; {cityObj.activeRecipients} active recipient institutions
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                    <span className="text-base font-extrabold text-[#2F6B4F]">
                      {cityObj.completedCollections} {cityObj.completedCollections === 1 ? 'collection' : 'collections'}
                    </span>
                    <span className="text-xs text-[#68736D] font-medium">
                      {cityObj.totalQuantity} units diverted from waste
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {/* Transparent Calculation Policy Note */}
      <div className="mt-8 p-4 bg-[#F8FAF9] border border-[#DDE3DD] rounded-lg text-xs text-[#68736D] space-y-1">
        <p className="font-semibold text-[#1F2924]">Transparent Real-Data Scoring Architecture:</p>
        <p>
          Rankings are calculated dynamically from authentic MongoDB transaction records in the CollectionRecord collection.
          FOODLINK never uses mock data, placeholder profiles, or arbitrary ranking scores.
          Primary ranking is determined by completed verified collections; secondary ranking is based on total surplus food units connected.
        </p>
      </div>
    </div>
  );
}

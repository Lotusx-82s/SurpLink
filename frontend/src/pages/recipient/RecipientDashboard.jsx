import React, { useEffect, useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';

export default function RecipientDashboard() {
  const { user } = useContext(AuthContext);
  const [claims, setClaims] = useState([]);
  const [availableCount, setAvailableCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/claims/my').catch(() => ({ data: { claims: [] } })),
      axios.get('/api/donations/available').catch(() => ({ data: { donations: [] } })),
    ])
      .then(([claimsRes, availableRes]) => {
        setClaims(claimsRes.data.claims || []);
        setAvailableCount(availableRes.data.donations?.length || 0);
      })
      .finally(() => setLoading(false));
  }, []);

  const pendingPickups = claims.filter((c) => ['CLAIMED', 'PICKUP_PENDING'].includes(c.status));
  const collectedClaims = claims.filter((c) => c.status === 'COLLECTED');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-4 border-b border-[#DDE3DD]">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">Recipient Organization Dashboard</h1>
          <p className="text-sm text-[#68736D] mt-1">
            {user?.profile?.organizationName || 'Organization'} &bull; {user?.profile?.recipientType || 'Institution'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/recipient/discover">
            <Button variant="primary">Discover Available Food</Button>
          </Link>
          <Link to="/recipient/claims">
            <Button variant="secondary">My Organization Claims</Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading dashboard..." />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Available Surplus Food</div>
              <div className="text-2xl font-bold text-[#2F6B4F] mt-1">{availableCount}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Pending Pickups</div>
              <div className="text-2xl font-bold text-[#D99A2B] mt-1">{pendingPickups.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Completed Collections</div>
              <div className="text-2xl font-bold text-[#3E8E5B] mt-1">{collectedClaims.length}</div>
            </Card>
          </div>

          {/* Pending Pickups / Claims */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-4">Pending Collections</h2>
            {pendingPickups.length === 0 ? (
              <EmptyState
                title="No claims pending pickup."
                description="Browse available surplus food listings from local donors to coordinate a collection."
                action={
                  <Link to="/recipient/discover">
                    <Button variant="primary">Browse Available Food</Button>
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {pendingPickups.map((c) => (
                  <Card key={c._id}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#1F2924]">{c.donationId?.foodName || 'Food Item'}</h3>
                      <Badge variant="warning">{c.status}</Badge>
                    </div>
                    <p className="text-sm text-[#1F2924] mb-1">
                      Representative: <span className="font-semibold">{c.representative?.fullName}</span>
                    </p>
                    <p className="text-xs text-[#68736D] mb-3">
                      Contact: {c.representative?.contactNumber}
                    </p>
                    <div className="pt-3 border-t border-[#EBEFEB] flex justify-between items-center text-xs">
                      <span className="text-[#68736D]">Pickup window:</span>
                      <span className="font-medium text-[#1F2924]">
                        {new Date(c.expectedPickupTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

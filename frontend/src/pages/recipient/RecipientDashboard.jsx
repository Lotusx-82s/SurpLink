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

          {/* Type-Specific Organization Profile Details */}
          {user?.profile && (
            <div className="mb-8 bg-white border border-[#DDE3DD] rounded-lg p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4 pb-3 border-b border-[#EBEFEB]">
                <div>
                  <span className="text-xs font-semibold text-[#2F6B4F] uppercase tracking-wider">
                    {user?.profile?.recipientType} Profile Details
                  </span>
                  <h2 className="text-lg font-bold text-[#1F2924] mt-0.5">
                    {user?.profile?.organizationName}
                  </h2>
                </div>
                <Badge variant="primary">{user?.profile?.recipientType}</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {user?.profile?.authorizedPersonName && (
                  <div>
                    <span className="text-[#68736D] block">Authorized Person / Officer:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.authorizedPersonName}
                    </span>
                  </div>
                )}

                {user?.profile?.registrationNumber && (
                  <div>
                    <span className="text-[#68736D] block">Registration / ID:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.registrationNumber}
                    </span>
                  </div>
                )}

                {/* Type-Specific Beneficiary Metrics */}
                {user?.profile?.beneficiaryCount && (
                  <div>
                    <span className="text-[#68736D] block">Beneficiaries Count:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.beneficiaryCount}
                    </span>
                  </div>
                )}

                {user?.profile?.childrenCount && (
                  <div>
                    <span className="text-[#68736D] block">Children Count & Age:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.childrenCount} {user?.profile?.ageGroups && `(${user?.profile?.ageGroups})`}
                    </span>
                  </div>
                )}

                {user?.profile?.residentCount && (
                  <div>
                    <span className="text-[#68736D] block">Resident Count:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.residentCount}
                    </span>
                  </div>
                )}

                {user?.profile?.studentCount && (
                  <div>
                    <span className="text-[#68736D] block">Student Count & Grade:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.studentCount} {user?.profile?.gradeAgeRange && `(${user?.profile?.gradeAgeRange})`}
                    </span>
                  </div>
                )}

                {user?.profile?.capacityOccupancy && (
                  <div>
                    <span className="text-[#68736D] block">Shelter Capacity / Occupancy:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.capacityOccupancy}
                    </span>
                  </div>
                )}

                {user?.profile?.typicalPeopleServed && (
                  <div>
                    <span className="text-[#68736D] block">Typical People Served:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.typicalPeopleServed}
                    </span>
                  </div>
                )}

                {/* Logistics */}
                {user?.profile?.receivingTime && (
                  <div>
                    <span className="text-[#68736D] block">Receiving Time:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.receivingTime}
                    </span>
                  </div>
                )}

                {user?.profile?.mealTimings && (
                  <div>
                    <span className="text-[#68736D] block">Meal Timings:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.mealTimings}
                    </span>
                  </div>
                )}

                {user?.profile?.receivingArea && (
                  <div>
                    <span className="text-[#68736D] block">Receiving Area:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.receivingArea}
                    </span>
                  </div>
                )}

                {user?.profile?.receivingCapacity && (
                  <div>
                    <span className="text-[#68736D] block">Receiving Capacity:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.receivingCapacity}
                    </span>
                  </div>
                )}

                {user?.profile?.serviceArea && (
                  <div>
                    <span className="text-[#68736D] block">Service Areas:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.serviceArea}
                    </span>
                  </div>
                )}

                {user?.profile?.dietaryRestrictions && (
                  <div className="sm:col-span-2">
                    <span className="text-[#68736D] block">Dietary Restrictions:</span>
                    <span className="font-medium text-[#C94C4C] mt-0.5 block">
                      {user?.profile?.dietaryRestrictions}
                    </span>
                  </div>
                )}

                {user?.profile?.foodRequirements && (
                  <div className="sm:col-span-2 lg:col-span-4 mt-1 pt-2 border-t border-[#F0F4F1]">
                    <span className="text-[#68736D] block">Food Requirements:</span>
                    <span className="text-[#1F2924] mt-0.5 block leading-relaxed">
                      {user?.profile?.foodRequirements}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pending Pickups / Claims */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-4">Pending Collections</h2>
            {claims.length === 0 ? (
              <EmptyState
                title="No claims yet."
                description="Browse available surplus food listings from local donors to coordinate a collection."
                action={
                  <Link to="/recipient/discover">
                    <Button variant="primary">Browse Available Food</Button>
                  </Link>
                }
              />
            ) : pendingPickups.length === 0 ? (
              <EmptyState
                title="No pending pickups."
                description="All your claims have been collected or completed."
                action={
                  <Link to="/recipient/discover">
                    <Button variant="primary">Discover More Food</Button>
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

          {/* Completed Collections Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-4">Completed Collections</h2>
            {collectedClaims.length === 0 ? (
              <EmptyState
                title="No completed collections yet."
                description="When your designated representative verifies checklist items and confirms collection via QR code, records will be archived here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {collectedClaims.map((c) => (
                  <Card key={c._id}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#1F2924]">{c.donationId?.foodName || 'Food Item'}</h3>
                      <Badge variant="success">Collected</Badge>
                    </div>
                    <p className="text-sm text-[#1F2924] mb-1">
                      Representative: <span className="font-semibold">{c.representative?.fullName}</span>
                    </p>
                    <p className="text-xs text-[#3E8E5B] font-semibold mt-2">
                      ✓ Handover Completed & Verified
                    </p>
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

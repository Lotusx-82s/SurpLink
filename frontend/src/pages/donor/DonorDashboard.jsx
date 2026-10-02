import React, { useEffect, useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import IdentityVerificationModal from '../../components/IdentityVerificationModal';

export default function DonorDashboard() {
  const { user } = useContext(AuthContext);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const isIndividualDonor =
    user?.role === 'DONOR' &&
    (user?.donorType === 'INDIVIDUAL' || user?.profile?.donorCategory === 'INDIVIDUAL');
  const isAadhaarVerified =
    !isIndividualDonor ||
    user?.profile?.verificationStatus === 'VERIFIED' ||
    user?.aadhaarVerified === true;

  useEffect(() => {
    axios
      .get('/api/donations/my')
      .then((res) => setDonations(res.data.donations || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const activeDonations = donations.filter((d) =>
    ['AVAILABLE', 'CLAIMED', 'PICKUP_PENDING'].includes(d.status)
  );
  const completedDonations = donations.filter((d) =>
    ['COLLECTED', 'COMPLETED'].includes(d.status)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-4 border-b border-[#DDE3DD]">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-[#1F2924]">Donor Dashboard</h1>
            {isIndividualDonor && (
              isAadhaarVerified ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78]">
                  <span>✓</span> Verified Individual Donor
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                  <span>⚠</span> Verification Pending
                </span>
              )
            )}
            {!isIndividualDonor && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-300">
                Certified Establishment
              </span>
            )}
          </div>
          <p className="text-sm text-[#68736D] mt-1">
            Logged in as {user?.email} ({user?.profile?.organizationName || user?.profile?.fullName || 'Donor'})
          </p>
        </div>
        <div className="flex gap-2">
          {isIndividualDonor && !isAadhaarVerified ? (
            <Button variant="primary" onClick={() => setShowVerifyModal(true)}>
              + List Surplus Food
            </Button>
          ) : (
            <Link to="/donor/add-food">
              <Button variant="primary">+ List Surplus Food</Button>
            </Link>
          )}
          <Link to="/donor/donations">
            <Button variant="secondary">View All Listings</Button>
          </Link>
        </div>
      </div>

      {/* Identity Verification Warning Banner for Unverified Individual Donors */}
      {isIndividualDonor && !isAadhaarVerified && (
        <div className="mb-8 p-4 bg-amber-50 border border-amber-300 rounded-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl leading-none">🛡️</span>
            <div>
              <h2 className="text-sm font-bold text-amber-900">
                Complete identity verification before posting surplus food.
              </h2>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Under FoodLink's verification policy, individual donors must verify their identity using Aadhaar e-KYC before listing surplus food. This ensures recipient safety, hygiene compliance, and mutual trust.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            onClick={() => setShowVerifyModal(true)}
            className="whitespace-nowrap self-start md:self-auto text-xs"
          >
            Verify Identity Now
          </Button>
        </div>
      )}

      {/* Verification Modal */}
      <IdentityVerificationModal
        isOpen={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
      />

      {loading ? (
        <LoadingState message="Loading your donations..." />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Active Listings</div>
              <div className="text-2xl font-bold text-[#2F6B4F] mt-1">{activeDonations.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Completed Collections</div>
              <div className="text-2xl font-bold text-[#3E8E5B] mt-1">{completedDonations.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Total Listings Created</div>
              <div className="text-2xl font-bold text-[#1F2924] mt-1">{donations.length}</div>
            </Card>
          </div>

          {/* Recent Listings */}
          <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-[#1F2924]">Recent Food Listings</h2>
              {donations.length > 0 && (
                <Link to="/donor/donations" className="text-sm text-[#2F6B4F] font-medium hover:underline">
                  View all
                </Link>
              )}
            </div>

            {donations.length === 0 ? (
              <EmptyState
                title="You have not posted any donations yet."
                description="Share surplus food from your establishment or event to connect with local care institutions."
                action={
                  <Link to="/donor/add-food">
                    <Button variant="primary">List Surplus Food</Button>
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {donations.slice(0, 6).map((item) => (
                  <Card key={item._id}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#1F2924]">{item.foodName}</h3>
                      <Badge
                        variant={
                          item.status === 'AVAILABLE'
                            ? 'success'
                            : item.status === 'CLAIMED'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#68736D] mb-2">{item.category}</p>
                    <p className="text-sm text-[#1F2924] mb-3">
                      <strong>Quantity:</strong> {item.quantity} {item.unit}
                    </p>
                    <div className="text-xs text-[#68736D] space-y-1">
                      <p>Best Before: {new Date(item.bestBeforeDateTime).toLocaleString()}</p>
                      <p>Pickup: {new Date(item.pickupDateTime).toLocaleString()}</p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Completed Collections Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-4">Completed Collections</h2>
            {completedDonations.length === 0 ? (
              <EmptyState
                title="No completed collections yet."
                description="When a recipient representative inspects and confirms collection via QR code, completed handovers will be recorded here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {completedDonations.map((item) => (
                  <Card key={item._id}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#1F2924]">{item.foodName}</h3>
                      <Badge variant="neutral">Completed</Badge>
                    </div>
                    <p className="text-xs text-[#68736D] mb-2">{item.category}</p>
                    <p className="text-sm text-[#1F2924] mb-2">
                      <strong>Quantity:</strong> {item.quantity} {item.unit}
                    </p>
                    <p className="text-xs text-[#3E8E5B] font-semibold">
                      ✓ Successfully Collected & Verified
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

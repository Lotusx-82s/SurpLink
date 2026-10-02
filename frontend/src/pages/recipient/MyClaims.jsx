import React, { useEffect, useState, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import PickupRouteModal from '../../components/PickupRouteModal';

export default function MyClaims() {
  const { user } = useContext(AuthContext);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  // Verification & Checklist Modal State
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [isChecklistModalOpen, setIsChecklistModalOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [isError, setIsError] = useState(false);

  // Route & Map Modal State
  const [routeModalDonation, setRouteModalDonation] = useState(null);

  // Cancel claim state
  const [cancelClaimId, setCancelClaimId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchClaims = () => {
    setLoading(true);
    axios
      .get('/api/claims/my')
      .then((res) => setClaims(res.data.claims || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchClaims();
  }, []);

  const handleOpenChecklist = async (claim) => {
    setSelectedClaim(claim);
    setModalMessage('');
    setIsError(false);
    try {
      const res = await axios.get(`/api/claims/${claim._id}`);
      setChecklist(res.data.checklist?.items || []);
      setIsChecklistModalOpen(true);
    } catch (err) {
      console.error('Failed to load checklist:', err);
    }
  };

  const handleToggleCheck = (index) => {
    const updated = [...checklist];
    updated[index].verifiedByRepresentative = !updated[index].verifiedByRepresentative;
    setChecklist(updated);
  };

  const handleConfirmCollection = async () => {
    if (!selectedClaim) return;
    setConfirming(true);
    setModalMessage('');
    setIsError(false);

    try {
      // 1. Record on-site checklist verification
      await axios.post('/api/collections/verify-checklist', {
        claimId: selectedClaim._id,
        items: checklist,
        representativeName: selectedClaim.representative?.fullName,
        representativeContact: selectedClaim.representative?.contactNumber,
      });

      // 2. Submit QR confirmation with duplicate protection
      const qrRes = await axios.post('/api/collections/confirm-qr', {
        qrSecurityToken: selectedClaim.qrSecurityToken,
        beneficiariesServedEstimate: selectedClaim.donationId?.quantity || 10,
        finalizeComplete: true,
      });

      setModalMessage(qrRes.data.message || 'Collection verified and completed successfully.');
      setTimeout(() => {
        setIsChecklistModalOpen(false);
        fetchClaims();
      }, 2000);
    } catch (err) {
      setIsError(true);
      if (err.response?.data?.message?.includes('already been confirmed')) {
        setModalMessage('This collection has already been confirmed.');
      } else {
        setModalMessage(err.response?.data?.message || 'Collection confirmation failed.');
      }
    } finally {
      setConfirming(false);
    }
  };

  const handleCancelClaim = async (claimId) => {
    setCancelling(true);
    try {
      await axios.patch(`/api/claims/${claimId}/cancel`);
      setCancelClaimId(null);
      fetchClaims();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel claim.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1F2924]">Organization Claims & Pickups</h1>
        <p className="text-sm text-[#68736D] mt-1">
          Review pickup schedules, inspect checklists on-site, and present secure QR codes for handover confirmation
        </p>
      </div>

      {/* Operational Reminder Notice */}
      <div className="mb-6 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed flex items-start gap-2.5">
        <span className="text-base leading-none">⚠️</span>
        <div>
          <strong className="block font-semibold">Important Operational Reminder:</strong>
          FOODLINK does not provide a delivery volunteer. The recipient organization sends its own representative. The representative must review the donor's checklist on-site, verify food condition, and present the collection QR code to the donor.
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading your organization claims..." />
      ) : claims.length === 0 ? (
        <EmptyState
          title="No claims yet."
          description="Your organization has not claimed any surplus food. Browse available listings to initiate a claim."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {claims.map((c) => (
            <Card key={c._id} className="flex flex-col justify-between overflow-hidden shadow-sm">
              <div>
                {/* Header */}
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-bold text-base text-[#1F2924]">
                      {c.donationId?.foodName || 'Surplus Food Listing'}
                    </h3>
                    <p className="text-xs text-[#68736D]">
                      {c.donationId?.category} &bull; {c.donationId?.foodType || 'Veg'}
                    </p>
                  </div>
                  <Badge
                    variant={
                      c.status === 'COLLECTED'
                        ? 'success'
                        : c.status === 'CLAIMED'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {c.status}
                  </Badge>
                </div>

                {/* Key Details */}
                <div className="text-xs text-[#1F2924] space-y-1.5 my-3 bg-[#F8FAF9] p-3 rounded-lg border border-[#EBEFEB]">
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Quantity:</span>
                    <strong>{c.donationId?.quantity} {c.donationId?.unit}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Scheduled Pickup:</span>
                    <span className="font-medium">
                      {new Date(c.scheduledPickupTime || c.expectedPickupTime).toLocaleString([], {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Pickup Location:</span>
                    <span className="truncate max-w-[170px] text-right">
                      {c.donationId?.pickupAddress?.street ? `${c.donationId.pickupAddress.street}, ` : ''}
                      {c.donationId?.pickupAddress?.city || 'Local Pickup'}
                    </span>
                  </p>
                  <p className="flex justify-between border-t border-[#EBEFEB] pt-1">
                    <span className="text-[#68736D]">Assigned Representative:</span>
                    <strong className="text-gray-900">{c.representative?.fullName || c.representativeName}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Representative Contact:</span>
                    <span>{c.representative?.contactNumber || c.representativeContact}</span>
                  </p>
                </div>

                {/* Visual QR Code Display for Active Claims */}
                {c.status !== 'CANCELLED' && (
                  <div className="bg-white p-3 rounded-lg border border-[#CBD5E1] text-center my-3">
                    <span className="text-[11px] font-bold text-gray-700 block mb-1">
                      {c.status === 'COLLECTED' ? 'Verified Handover Token' : 'Collection Handover QR'}
                    </span>

                    {c.qrCodeDataUrl ? (
                      <div className="flex justify-center my-2">
                        <img
                          src={c.qrCodeDataUrl}
                          alt="Handover QR Code"
                          className="w-36 h-36 border border-gray-200 rounded p-1 bg-white"
                        />
                      </div>
                    ) : (
                      <div className="py-2 font-mono text-xs font-bold text-[#047857] break-all">
                        {c.qrSecurityToken}
                      </div>
                    )}

                    <div className="mt-1">
                      <span className="text-[10px] text-gray-500 block">Security Verification Token:</span>
                      <code className="text-[11px] font-mono font-bold text-gray-800 break-all select-all">
                        {c.qrSecurityToken}
                      </code>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="pt-3 border-t border-[#EBEFEB]">
                {c.status === 'COLLECTED' ? (
                  <div className="text-xs text-[#047857] font-semibold bg-[#ECFDF5] border border-[#A7F3D0] p-2.5 rounded text-center">
                    ✓ Handover completed and verified via QR
                  </div>
                ) : c.status === 'CANCELLED' ? (
                  <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded text-center">
                    Claim Cancelled
                  </div>
                ) : (
                  <div className="space-y-2">
                    {c.donationId && (
                      <button
                        type="button"
                        onClick={() => setRouteModalDonation(c.donationId)}
                        className="w-full text-center text-xs font-semibold text-[#047857] hover:underline py-1.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-md cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <span>📍</span> View Pickup Map & Route
                      </button>
                    )}

                    <Button
                      variant="primary"
                      onClick={() => handleOpenChecklist(c)}
                      className="w-full justify-center text-xs"
                    >
                      Review Donor Checklist & Confirm
                    </Button>

                    <button
                      type="button"
                      onClick={() => setCancelClaimId(c._id)}
                      className="w-full text-center text-xs text-[#C94C4C] hover:underline py-1 cursor-pointer"
                    >
                      Cancel Claim
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* CHECKLIST & COLLECTION CONFIRMATION MODAL */}
      <Modal
        isOpen={isChecklistModalOpen}
        onClose={() => setIsChecklistModalOpen(false)}
        title="Checklist & Handover Confirmation"
      >
        {modalMessage ? (
          <div
            className={`p-4 rounded-lg text-sm text-center font-semibold ${
              isError
                ? 'bg-[#FDF0F0] border border-[#F5C2C2] text-[#C94C4C]'
                : 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]'
            }`}
          >
            {modalMessage}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-gray-600">
              Representative <strong>{selectedClaim?.representative?.fullName}</strong> must inspect the food on-site against the donor's checklist:
            </p>

            {/* Statutory Disclaimer */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded text-[11px] text-gray-600 leading-relaxed">
              <strong>Notice:</strong> FOODLINK does not perform official food safety certification. This checklist records on-site visual and hygiene verification performed by the recipient organization's authorized representative.
            </div>

            {/* Checklist Items */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {checklist.length === 0 ? (
                <p className="text-xs text-gray-500 italic p-2">Standard food handling affirmations apply.</p>
              ) : (
                checklist.map((item, idx) => (
                  <label
                    key={idx}
                    className="flex items-start gap-3 p-2.5 bg-white border border-gray-200 rounded-lg cursor-pointer text-xs hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={item.verifiedByRepresentative}
                      onChange={() => handleToggleCheck(idx)}
                      className="mt-0.5 h-4 w-4 text-[#047857] rounded border-gray-300 focus:ring-[#047857]"
                    />
                    <div className="flex-1">
                      <span className="text-gray-900 font-medium">{item.item}</span>
                      {item.isMandatory && (
                        <span className="text-[10px] text-[#C94C4C] font-semibold ml-2">(Mandatory)</span>
                      )}
                    </div>
                  </label>
                ))
              )}
            </div>

            {/* QR Presenter */}
            <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-lg text-center">
              <span className="text-xs font-bold text-gray-900 block mb-1">
                Present This QR Code to the Donor at Pickup
              </span>
              {selectedClaim?.qrCodeDataUrl && (
                <div className="flex justify-center my-2">
                  <img
                    src={selectedClaim.qrCodeDataUrl}
                    alt="Handover QR Code"
                    className="w-32 h-32 border border-emerald-300 rounded p-1 bg-white"
                  />
                </div>
              )}
              <code className="text-xs font-mono font-bold text-[#047857] block select-all">
                {selectedClaim?.qrSecurityToken}
              </code>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
              <Button type="button" variant="secondary" onClick={() => setIsChecklistModalOpen(false)}>
                Back
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleConfirmCollection}
                disabled={confirming}
              >
                {confirming ? 'Confirming...' : 'Verify Checklist & Confirm Handover'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* CANCEL CONFIRMATION MODAL */}
      {cancelClaimId && (
        <Modal
          isOpen={Boolean(cancelClaimId)}
          onClose={() => setCancelClaimId(null)}
          title="Cancel Food Claim?"
        >
          <div className="space-y-3 text-xs text-gray-700">
            <p>
              Are you sure you want to cancel this claim? The surplus food listing will be returned to the pool of available food for other institutions.
            </p>
            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="secondary" onClick={() => setCancelClaimId(null)}>
                Keep Claim
              </Button>
              <button
                type="button"
                onClick={() => handleCancelClaim(cancelClaimId)}
                disabled={cancelling}
                className="px-4 py-2 bg-[#C94C4C] hover:bg-[#A83838] text-white text-xs font-semibold rounded-md shadow-sm transition-colors cursor-pointer"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel Claim'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* PICKUP ROUTE & MAP MODAL */}
      <PickupRouteModal
        isOpen={Boolean(routeModalDonation)}
        onClose={() => setRouteModalDonation(null)}
        donation={routeModalDonation}
        recipientLocation={
          user?.profile?.location?.coordinates && user.profile.location.coordinates.length === 2
            ? {
                lng: user.profile.location.coordinates[0],
                lat: user.profile.location.coordinates[1],
              }
            : null
        }
        organizationName={user?.profile?.organizationName || 'Your Organization'}
      />
    </div>
  );
}

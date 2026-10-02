import React, { useEffect, useState, useContext } from 'react';
import { Link } from 'react-router-dom';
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

  // Volunteer Assistance Request State
  const [isVolunteerModalOpen, setIsVolunteerModalOpen] = useState(false);
  const [volunteerClaim, setVolunteerClaim] = useState(null);
  const [volunteerReason, setVolunteerReason] = useState('NO_REPRESENTATIVE_AVAILABLE');
  const [volunteerCustomReason, setVolunteerCustomReason] = useState('');
  const [volunteerStartTime, setVolunteerStartTime] = useState('');
  const [volunteerEndTime, setVolunteerEndTime] = useState('');
  const [volunteerInstructions, setVolunteerInstructions] = useState('');
  const [volunteerContactPerson, setVolunteerContactPerson] = useState('');
  const [volunteerContactNumber, setVolunteerContactNumber] = useState('');
  const [submittingVolReq, setSubmittingVolReq] = useState(false);
  const [volReqError, setVolReqError] = useState('');
  const [volReqSuccess, setVolReqSuccess] = useState('');

  const fetchClaims = () => {
    setLoading(true);
    axios
      .get('/api/claims/my')
      .then((res) => setClaims(res.data.claims || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  const handleOpenVolunteerModal = (claim) => {
    setVolunteerClaim(claim);
    setVolunteerReason('NO_REPRESENTATIVE_AVAILABLE');
    setVolunteerCustomReason('');
    setVolunteerStartTime('');
    setVolunteerEndTime('');
    setVolunteerInstructions('');
    setVolunteerContactPerson(claim.representative?.fullName || user?.name || '');
    setVolunteerContactNumber(claim.representative?.contactNumber || user?.phone || '');
    setVolReqError('');
    setVolReqSuccess('');
    setIsVolunteerModalOpen(true);
  };

  const handleRequestVolunteer = async (e) => {
    e.preventDefault();
    if (!volunteerClaim) return;
    setSubmittingVolReq(true);
    setVolReqError('');
    setVolReqSuccess('');

    try {
      const res = await axios.post('/api/volunteer-requests', {
        claimId: volunteerClaim._id,
        reason: volunteerReason,
        customReason: volunteerCustomReason,
        pickupStartTime: volunteerStartTime,
        pickupEndTime: volunteerEndTime,
        additionalInstructions: volunteerInstructions,
        contactPerson: volunteerContactPerson,
        contactNumber: volunteerContactNumber,
      });

      setVolReqSuccess(res.data.message || 'Volunteer assistance requested successfully.');
      setTimeout(() => {
        setIsVolunteerModalOpen(false);
        fetchClaims();
      }, 1800);
    } catch (err) {
      setVolReqError(err.response?.data?.message || 'Failed to request volunteer assistance.');
    } finally {
      setSubmittingVolReq(false);
    }
  };

  const handleCancelVolunteerRequest = async (requestId) => {
    if (!window.confirm('Cancel this volunteer assistance request and revert to sending your own representative?')) {
      return;
    }
    try {
      await axios.post(`/api/volunteer-requests/${requestId}/cancel`);
      fetchClaims();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel volunteer request.');
    }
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
      <div className="mb-6 p-3.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-950 leading-relaxed flex items-start gap-2.5">
        <span className="text-base leading-none">ℹ️</span>
        <div>
          <strong className="block font-semibold mb-0.5">Collection Assistance & Modes:</strong>
          FOODLINK defaults to <strong>Mode A (Recipient's Own Representative)</strong> where your organization sends its designated representative. If your organization lacks an available representative, you can optionally request <strong>Mode B (FoodLink Volunteer Assistance)</strong> for any active claim.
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
                <div className="flex justify-between items-start mb-1">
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

                {/* Collection Mode Indicator */}
                <div className="flex items-center gap-1.5 my-2">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                      c.collectionMode === 'FOODLINK_VOLUNTEER'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {c.collectionMode === 'FOODLINK_VOLUNTEER'
                      ? 'Mode B: FoodLink Volunteer'
                      : 'Mode A: Own Representative'}
                  </span>
                  {c.volunteerRequestId?.status && (
                    <span className="text-[10px] font-semibold text-gray-500">
                      [{c.volunteerRequestId.status}]
                    </span>
                  )}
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

                  {/* Representative / Volunteer Line */}
                  {c.collectionMode === 'FOODLINK_VOLUNTEER' ? (
                    <>
                      <p className="flex justify-between border-t border-[#EBEFEB] pt-1">
                        <span className="text-[#68736D]">Assigned Volunteer:</span>
                        <strong className="text-purple-800">
                          {c.volunteerId?.name || (c.volunteerRequestId?.assignedVolunteerId ? 'Volunteer Assigned' : 'Searching for Volunteer...')}
                        </strong>
                      </p>
                      {c.volunteerId?.phone && (
                        <p className="flex justify-between">
                          <span className="text-[#68736D]">Volunteer Contact:</span>
                          <span>{c.volunteerId.phone}</span>
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="flex justify-between border-t border-[#EBEFEB] pt-1">
                        <span className="text-[#68736D]">Assigned Representative:</span>
                        <strong className="text-gray-900">{c.representative?.fullName || c.representativeName}</strong>
                      </p>
                      <p className="flex justify-between">
                        <span className="text-[#68736D]">Representative Contact:</span>
                        <span>{c.representative?.contactNumber || c.representativeContact}</span>
                      </p>
                    </>
                  )}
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

                    <div className="mt-2.5">
                      <Link
                        to={`/qr/verify?token=${encodeURIComponent(c.qrSecurityToken)}`}
                        className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 bg-[#047857] hover:bg-[#065f46] text-white text-xs font-bold rounded-lg shadow-sm transition"
                      >
                        <span>🔍</span> Open QR Verification Screen
                      </Link>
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

                    {/* Mode Assistance Switcher Option */}
                    {c.collectionMode !== 'FOODLINK_VOLUNTEER' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenVolunteerModal(c)}
                        className="w-full text-center text-xs font-semibold text-purple-700 hover:bg-purple-100 py-1.5 bg-purple-50 border border-purple-200 rounded-md cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>🤝</span> Need a FoodLink Volunteer?
                      </button>
                    ) : (
                      c.volunteerRequestId && c.volunteerRequestId.status !== 'COLLECTED' && (
                        <button
                          type="button"
                          onClick={() => handleCancelVolunteerRequest(c.volunteerRequestId._id || c.volunteerRequestId)}
                          className="w-full text-center text-xs text-amber-700 hover:underline py-1 cursor-pointer"
                        >
                          Cancel Volunteer Request (Revert to Mode A)
                        </button>
                      )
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

      {/* VOLUNTEER ASSISTANCE REQUEST MODAL */}
      <Modal
        isOpen={isVolunteerModalOpen}
        onClose={() => setIsVolunteerModalOpen(false)}
        title="Request FoodLink Volunteer Assistance"
      >
        {volReqSuccess ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-lg text-center">
            {volReqSuccess}
          </div>
        ) : (
          <form onSubmit={handleRequestVolunteer} className="space-y-4">
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-xs text-purple-900 leading-relaxed">
              <strong>Optional Volunteer Assistance:</strong> FoodLink connects your organization with available verified community volunteers when you cannot arrange your own representative.
            </div>

            {volReqError && (
              <div className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-md">
                {volReqError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Reason for Request <span className="text-red-500">*</span>
              </label>
              <select
                value={volunteerReason}
                onChange={(e) => setVolunteerReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                required
              >
                <option value="NO_REPRESENTATIVE_AVAILABLE">No organization representative available</option>
                <option value="EXISTING_VOLUNTEERS_UNAVAILABLE">Existing organization volunteers unavailable</option>
                <option value="EMERGENCY_REQUIREMENT">Emergency requirement / urgent pickup</option>
                <option value="DISTANCE_PICKUP_ASSISTANCE">Distance / pickup assistance required</option>
                <option value="OTHER">Other reason (please specify)</option>
              </select>
            </div>

            {volunteerReason === 'OTHER' && (
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Specify Reason <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={volunteerCustomReason}
                  onChange={(e) => setVolunteerCustomReason(e.target.value)}
                  placeholder="Explain why volunteer assistance is required"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-purple-500"
                  required
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Preferred Pickup Start Time
                </label>
                <input
                  type="time"
                  value={volunteerStartTime}
                  onChange={(e) => setVolunteerStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Preferred Pickup End Time
                </label>
                <input
                  type="time"
                  value={volunteerEndTime}
                  onChange={(e) => setVolunteerEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Recipient Contact Person
                </label>
                <input
                  type="text"
                  value={volunteerContactPerson}
                  onChange={(e) => setVolunteerContactPerson(e.target.value)}
                  placeholder="Coordinator name"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Coordinator Phone Number
                </label>
                <input
                  type="text"
                  value={volunteerContactNumber}
                  onChange={(e) => setVolunteerContactNumber(e.target.value)}
                  placeholder="Contact phone"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Additional Instructions for Volunteer
              </label>
              <textarea
                value={volunteerInstructions}
                onChange={(e) => setVolunteerInstructions(e.target.value)}
                placeholder="e.g. Please bring clean thermal containers, gate #2 entrance"
                rows={2}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsVolunteerModalOpen(false)}
                disabled={submittingVolReq}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submittingVolReq}
              >
                {submittingVolReq ? 'Searching Volunteers...' : 'Request Volunteer'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

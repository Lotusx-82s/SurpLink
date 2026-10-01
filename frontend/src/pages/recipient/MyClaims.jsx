import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';

export default function MyClaims() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  // Verification Modal State
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [isChecklistModalOpen, setIsChecklistModalOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [modalMessage, setModalMessage] = useState('');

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
    try {
      const res = await axios.get(`/api/claims/${claim._id}`);
      setChecklist(res.data.checklist?.items || []);
      setIsChecklistModalOpen(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleCheck = (index) => {
    const updated = [...checklist];
    updated[index].verifiedByRepresentative = !updated[index].verifiedByRepresentative;
    setChecklist(updated);
  };

  const handleConfirmCollection = async () => {
    setConfirming(true);
    setModalMessage('');
    try {
      // 1. Save Checklist
      await axios.post('/api/collections/verify-checklist', {
        claimId: selectedClaim._id,
        items: checklist,
      });

      // 2. Confirm QR token
      await axios.post('/api/collections/confirm-qr', {
        qrSecurityToken: selectedClaim.qrSecurityToken,
        beneficiariesServedEstimate: selectedClaim.donationId?.quantity || 10,
      });

      setModalMessage('Collection confirmed successfully! Completed transaction recorded.');
      setTimeout(() => {
        setIsChecklistModalOpen(false);
        fetchClaims();
      }, 1500);
    } catch (err) {
      setModalMessage(err.response?.data?.message || 'Collection confirmation failed.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1F2924]">Organization Claims & Pickups</h1>
        <p className="text-sm text-[#68736D] mt-1">
          Review pickup schedules, inspect checklists, and confirm handovers
        </p>
      </div>

      {loading ? (
        <LoadingState message="Loading your claims..." />
      ) : claims.length === 0 ? (
        <EmptyState
          title="No claims yet."
          description="Your organization has not claimed any surplus food. Browse available listings to initiate a claim."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {claims.map((c) => (
            <Card key={c._id} className="flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold text-[#1F2924]">{c.donationId?.foodName || 'Surplus Food'}</h3>
                  <Badge variant={c.status === 'COLLECTED' ? 'success' : 'warning'}>
                    {c.status}
                  </Badge>
                </div>

                <div className="text-sm text-[#1F2924] space-y-1 mb-4">
                  <p>
                    <span className="font-medium text-[#68736D]">Quantity:</span> {c.donationId?.quantity} {c.donationId?.unit}
                  </p>
                  <p>
                    <span className="font-medium text-[#68736D]">Representative:</span> {c.representative?.fullName}
                  </p>
                  <p>
                    <span className="font-medium text-[#68736D]">Phone:</span> {c.representative?.contactNumber}
                  </p>
                  <p>
                    <span className="font-medium text-[#68736D]">Pickup window:</span>{' '}
                    {new Date(c.expectedPickupTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>

                {/* QR Code / Security Token Box */}
                <div className="bg-[#F7F5EF] p-3 rounded border border-[#DDE3DD] text-center mb-4">
                  <span className="text-xs text-[#68736D] block mb-1">Collection Security Token / QR</span>
                  <span className="font-mono text-xs font-bold text-[#2F6B4F] tracking-wider break-all">
                    {c.qrSecurityToken}
                  </span>
                </div>
              </div>

              {c.status !== 'COLLECTED' ? (
                <div className="pt-3 border-t border-[#EBEFEB]">
                  <Button variant="primary" onClick={() => handleOpenChecklist(c)} className="w-full">
                    Verify Checklist & Confirm
                  </Button>
                </div>
              ) : (
                <div className="pt-3 border-t border-[#EBEFEB] text-xs text-[#3E8E5B] font-semibold">
                  ✓ Food collected and transaction completed
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Checklist & Collection Confirmation Modal */}
      <Modal
        isOpen={isChecklistModalOpen}
        onClose={() => setIsChecklistModalOpen(false)}
        title="Checklist & Handover Confirmation"
      >
        {modalMessage ? (
          <div className="p-4 bg-[#EBF5EE] border border-[#C6E4CF] text-sm text-[#2A6740] rounded-md text-center">
            {modalMessage}
          </div>
        ) : (
          <div>
            <p className="text-xs text-[#68736D] mb-4">
              Representative <strong>{selectedClaim?.representative?.fullName}</strong> must verify the donor's checklist items before confirming the collection:
            </p>

            <div className="space-y-3 mb-6">
              {checklist.map((item, idx) => (
                <label
                  key={idx}
                  className="flex items-start gap-3 p-3 bg-[#F7F5EF] border border-[#DDE3DD] rounded-md cursor-pointer text-sm"
                >
                  <input
                    type="checkbox"
                    checked={item.verifiedByRepresentative}
                    onChange={() => handleToggleCheck(idx)}
                    className="mt-0.5 h-4 w-4 text-[#2F6B4F] rounded border-[#DDE3DD] focus:ring-[#2F6B4F]"
                  />
                  <div>
                    <span className="text-[#1F2924]">{item.item}</span>
                    {item.isMandatory && (
                      <span className="text-xs text-[#C94C4C] font-semibold ml-2">(Mandatory)</span>
                    )}
                  </div>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setIsChecklistModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleConfirmCollection}
                disabled={confirming}
              >
                {confirming ? 'Confirming...' : 'Confirm Handover via QR'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

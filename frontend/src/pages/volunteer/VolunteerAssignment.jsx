import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';

export default function VolunteerAssignment() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState(null);
  const [checklist, setChecklist] = useState(null);
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [beneficiariesEstimate, setBeneficiariesEstimate] = useState('');
  const [verificationNotes, setVerificationNotes] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [checklistSaving, setChecklistSaving] = useState(false);
  const [collectionRecord, setCollectionRecord] = useState(null);

  const fetchAssignmentData = async () => {
    try {
      setLoading(true);
      setActionError('');
      const res = await axios.get(`/api/volunteer-requests/${id}`);
      const reqData = res.data.request;
      setRequest(reqData);

      if (reqData.claimId?._id) {
        // Fetch checklist for this claim
        try {
          const claimRes = await axios.get(`/api/claims/${reqData.claimId._id}`);
          setChecklist(claimRes.data.checklist);
          if (claimRes.data.claim?.qrSecurityToken) {
            setQrTokenInput(claimRes.data.claim.qrSecurityToken);
          }
        } catch (e) {
          console.warn('Could not fetch claim checklist:', e.message);
        }
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to load assignment details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignmentData();
  }, [id]);

  const handleToggleChecklistItem = (index) => {
    if (!checklist || !checklist.items) return;
    const updated = [...checklist.items];
    updated[index].verifiedByRepresentative = !updated[index].verifiedByRepresentative;
    setChecklist({ ...checklist, items: updated });
  };

  const handleSaveChecklist = async () => {
    if (!request?.claimId?._id || !checklist?.items) return;
    setChecklistSaving(true);
    setActionError('');
    setActionSuccess('');

    try {
      const res = await axios.post('/api/collections/verify-checklist', {
        claimId: request.claimId._id,
        items: checklist.items,
        representativeName: request.assignedVolunteerId?.name || 'FoodLink Volunteer',
        representativeContact: request.assignedVolunteerId?.phone || '',
        notes: verificationNotes,
      });
      setChecklist(res.data.checklist);
      setActionSuccess('On-site checklist verification recorded.');
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to record checklist verification.');
    } finally {
      setChecklistSaving(false);
    }
  };

  const handleConfirmCollection = async (e) => {
    e.preventDefault();
    if (!qrTokenInput.trim()) {
      setActionError('QR security token is required.');
      return;
    }

    setVerifying(true);
    setActionError('');
    setActionSuccess('');

    try {
      const res = await axios.post('/api/collections/confirm-qr', {
        qrSecurityToken: qrTokenInput.trim(),
        beneficiariesServedEstimate: beneficiariesEstimate || undefined,
        notes: verificationNotes,
        finalizeComplete: true,
      });

      setCollectionRecord(res.data.collectionRecord);
      setActionSuccess('Collection verified and completed successfully! Collection record saved.');
      // Refresh request
      const updatedReq = await axios.get(`/api/volunteer-requests/${id}`);
      setRequest(updatedReq.data.request);
    } catch (err) {
      if (err.response?.data?.alreadyCollected) {
        setActionError('This collection has already been confirmed.');
        setCollectionRecord(err.response.data.collectionRecord);
      } else {
        setActionError(err.response?.data?.message || 'Collection confirmation failed.');
      }
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading assignment..." />;
  }

  if (!request) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <h2 className="text-xl font-bold text-gray-900 mb-2">Assignment Not Found</h2>
        <p className="text-sm text-gray-600 mb-4">The requested volunteer assignment could not be loaded.</p>
        <Link to="/volunteer/dashboard">
          <Button variant="primary">&larr; Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  const donation = request.donationId;
  const isCompleted = ['COLLECTED', 'COMPLETED'].includes(request.status) || Boolean(collectionRecord);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/volunteer/dashboard" className="text-xs text-[#2F6B4F] hover:underline font-semibold flex items-center gap-1 mb-1">
            &larr; Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-[#1F2924]">
            Collection Mission #{request._id.slice(-6).toUpperCase()}
          </h1>
        </div>
        <Badge variant={isCompleted ? 'success' : 'warning'}>
          {request.status}
        </Badge>
      </div>

      {actionError && (
        <div className="p-4 bg-red-50 border border-red-200 text-sm font-medium text-red-700 rounded-lg">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-800 rounded-lg">
          {actionSuccess}
        </div>
      )}

      {/* Completion Banner */}
      {isCompleted && (
        <div className="p-5 bg-emerald-100 border border-emerald-300 rounded-xl text-emerald-950">
          <div className="flex items-center gap-2 font-bold text-base mb-1">
            <span>✓</span> Collection Completed & Recorded
          </div>
          <p className="text-xs text-emerald-800">
            This food surplus has been safely collected and verified on-site. Thank you for your community service!
          </p>
          {collectionRecord?.verificationReference && (
            <p className="text-xs font-mono mt-2 text-emerald-900">
              Verification Ref: {collectionRecord.verificationReference}
            </p>
          )}
        </div>
      )}

      {/* Mission Workflow Steps */}
      <div className="bg-white border border-[#DDE3DD] rounded-xl p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#68736D] mb-4">
          Collection Steps for Volunteer
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-gray-50 rounded border border-gray-200">
            <div className="font-bold text-[#2F6B4F] mb-1">Step 1: Travel</div>
            <p className="text-gray-600">Reach pickup address during designated window.</p>
          </div>
          <div className="p-3 bg-gray-50 rounded border border-gray-200">
            <div className="font-bold text-[#2F6B4F] mb-1">Step 2: Inspect Checklist</div>
            <p className="text-gray-600">Review donor hygiene & safety affirmations.</p>
          </div>
          <div className="p-3 bg-gray-50 rounded border border-gray-200">
            <div className="font-bold text-[#2F6B4F] mb-1">Step 3: Acknowledge</div>
            <p className="text-gray-600">Confirm food temperature, packaging & condition.</p>
          </div>
          <div className="p-3 bg-gray-50 rounded border border-gray-200">
            <div className="font-bold text-[#2F6B4F] mb-1">Step 4: Verify QR</div>
            <p className="text-gray-600">Confirm QR token to complete handoff.</p>
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Surplus Food Details */}
        <Card className="p-5 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                Donation Details
              </span>
              <h3 className="text-lg font-bold text-[#1F2924] mt-1">{donation?.foodName}</h3>
            </div>
            <Badge variant="neutral">
              {donation?.quantity} {donation?.unit}
            </Badge>
          </div>

          <div className="text-xs text-[#475569] space-y-1.5 pt-2 border-t border-gray-100">
            <p><span className="font-medium text-gray-700">Category:</span> {donation?.foodCategory}</p>
            <p><span className="font-medium text-gray-700">Available Until:</span> {donation?.availableUntilDateTime ? new Date(donation.availableUntilDateTime).toLocaleString() : 'N/A'}</p>
            <p><span className="font-medium text-gray-700">Preparation Date:</span> {donation?.preparationDateTime ? new Date(donation.preparationDateTime).toLocaleString() : 'N/A'}</p>
            {donation?.dietaryInfo && (
              <p><span className="font-medium text-gray-700">Dietary:</span> {donation.dietaryInfo.join(', ')}</p>
            )}
            {donation?.handlingInstructions && (
              <p><span className="font-medium text-gray-700">Handling:</span> {donation.handlingInstructions}</p>
            )}
          </div>
        </Card>

        {/* Pickup & Contact Details */}
        <Card className="p-5 space-y-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
              Pickup & Coordination
            </span>
            <h3 className="text-lg font-bold text-[#1F2924] mt-1">Location Details</h3>
          </div>

          <div className="text-xs text-[#475569] space-y-1.5 pt-2 border-t border-gray-100">
            <p className="font-medium text-gray-800">
              📍 {request.pickupLocation?.address || donation?.pickupLocation?.address || 'Pickup location address'}
            </p>
            <p className="text-gray-600">
              City: {request.pickupLocation?.city || donation?.pickupLocation?.city || 'Local area'}
            </p>
            <p>
              <span className="font-medium text-gray-700">Recipient NGO:</span> {request.recipientId?.name || 'Recipient Organization'}
            </p>
            <p>
              <span className="font-medium text-gray-700">Recipient Contact:</span> {request.contactPerson} ({request.contactNumber})
            </p>
            {request.additionalInstructions && (
              <div className="p-2 bg-gray-50 rounded border border-gray-200 mt-2">
                <span className="font-semibold text-gray-700">Instructions:</span> {request.additionalInstructions}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Checklist Inspection Section */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#1F2924]">
              Donor Safety & Handling Checklist
            </h2>
            <p className="text-xs text-[#68736D]">
              Inspect the donor's checklist affirmations upon arrival at the pickup location.
            </p>
          </div>
          <Badge variant={checklist?.isCompleted ? 'success' : 'neutral'}>
            {checklist?.isCompleted ? 'All Verified ✓' : 'Inspection Required'}
          </Badge>
        </div>

        {checklist?.items && checklist.items.length > 0 ? (
          <div className="space-y-2 mb-4">
            {checklist.items.map((item, idx) => (
              <label
                key={idx}
                className="flex items-start gap-3 p-3 bg-gray-50 hover:bg-gray-100/70 rounded-lg cursor-pointer transition-colors border border-gray-200"
              >
                <input
                  type="checkbox"
                  checked={Boolean(item.verifiedByRepresentative)}
                  onChange={() => handleToggleChecklistItem(idx)}
                  disabled={isCompleted}
                  className="mt-0.5 rounded border-gray-300 text-[#2F6B4F] focus:ring-[#2F6B4F]"
                />
                <div className="text-xs">
                  <span className="font-medium text-gray-800">{item.item}</span>
                  {item.isMandatory && (
                    <span className="ml-2 text-[10px] uppercase font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                      Mandatory
                    </span>
                  )}
                </div>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-500 italic mb-4">Standard food hygiene and safe packaging verification.</p>
        )}

        {!isCompleted && (
          <Button
            type="button"
            variant="secondary"
            onClick={handleSaveChecklist}
            disabled={checklistSaving}
            className="text-xs"
          >
            {checklistSaving ? 'Saving Checklist...' : 'Record Checklist Verification'}
          </Button>
        )}
      </Card>

      {/* QR Confirmation / Collection Completion */}
      {!isCompleted ? (
        <Card className="p-6 border-2 border-emerald-400">
          <div className="mb-4">
            <h2 className="text-base font-bold text-emerald-950">
              Confirm & Complete Collection
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">
              Enter the QR security token or scan code presented by the recipient/donor to verify active claim and finalize handoff.
            </p>
          </div>

          <form onSubmit={handleConfirmCollection} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                QR Security Token <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={qrTokenInput}
                onChange={(e) => setQrTokenInput(e.target.value)}
                placeholder="Paste or enter 48-char QR security token"
                className="w-full px-3 py-2 text-xs font-mono border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-gray-50"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Beneficiaries Served Estimate
                </label>
                <input
                  type="number"
                  value={beneficiariesEstimate}
                  onChange={(e) => setBeneficiariesEstimate(e.target.value)}
                  placeholder={`Default: ${donation?.quantity || 10}`}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Collection Notes (Optional)
                </label>
                <input
                  type="text"
                  value={verificationNotes}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                  placeholder="e.g. Clean handoff, food in fresh condition"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2">
              <Button
                type="submit"
                variant="primary"
                disabled={verifying || !qrTokenInput}
                className="flex-1"
              >
                {verifying ? 'Verifying Collection...' : 'Confirm Collection'}
              </Button>
              {qrTokenInput && (
                <Link
                  to={`/qr/verify?token=${encodeURIComponent(qrTokenInput.trim())}`}
                  className="px-4 py-2 bg-emerald-100 hover:bg-emerald-200 text-[#047857] text-xs font-bold rounded-md flex items-center justify-center gap-1 transition"
                >
                  Inspect Full QR Verification Screen →
                </Link>
              )}
            </div>
          </form>
        </Card>
      ) : (
        <Card className="p-6 text-center">
          <div className="text-emerald-700 font-bold text-sm mb-1">
            Mission Successfully Completed
          </div>
          <p className="text-xs text-gray-600 mb-4">
            This collection has been verified and registered on the blockchain/database records.
          </p>
          <Link to="/volunteer/dashboard">
            <Button variant="primary">Return to Dashboard</Button>
          </Link>
        </Card>
      )}
    </div>
  );
}

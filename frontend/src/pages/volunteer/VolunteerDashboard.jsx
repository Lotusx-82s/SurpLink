import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';
import { useRealtimeEvent } from '../../hooks/useRealtimeSync';

export default function VolunteerDashboard() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [activeChecklist, setActiveChecklist] = useState(null);
  const [availableRequests, setAvailableRequests] = useState([]);
  const [stats, setStats] = useState({ completedAssignments: 0, totalCollectedKg: 0, totalBeneficiaries: 0 });
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const fetchDashboardData = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      setActionError('');
      const [dashRes, availRes] = await Promise.all([
        axios.get('/api/volunteer/dashboard'),
        axios.get('/api/volunteer-requests/available'),
      ]);

      setProfile(dashRes.data.profile);
      setActiveAssignment(dashRes.data.activeAssignment);
      setActiveChecklist(dashRes.data.activeChecklist);
      setStats(dashRes.data.stats || { completedAssignments: 0, totalCollectedKg: 0, totalBeneficiaries: 0 });
      setAvailableRequests(availRes.data.availableRequests || []);
    } catch (err) {
      console.error('Failed to load volunteer dashboard:', err);
      setActionError(err.response?.data?.message || 'Failed to load volunteer dashboard data.');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(true);
  }, []);

  // Real-time synchronization: Instantly remove volunteer request when any volunteer accepts it
  useRealtimeEvent(
    ['VOLUNTEER_REQUEST_ACCEPTED', 'VOLUNTEER_REQUEST_CREATED', 'VISIBILITY_CHANGE'],
    (event) => {
      if (event.type === 'VOLUNTEER_REQUEST_ACCEPTED' && event.requestId) {
        // Instantly remove request from available list on all volunteers' dashboards
        setAvailableRequests((prev) => prev.filter((r) => (r._id || r.id)?.toString() !== event.requestId.toString()));
      } else if (event.type === 'VOLUNTEER_REQUEST_CREATED' || event.type === 'VISIBILITY_CHANGE') {
        fetchDashboardData(false);
      }
    }
  );

  // Background active synchronization polling (every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchDashboardData(false);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleAvailability = async () => {
    if (!profile) return;
    const newStatus = profile.status === 'AVAILABLE' ? 'OFFLINE' : 'AVAILABLE';
    setStatusUpdating(true);
    setActionError('');
    setActionSuccess('');

    try {
      const res = await axios.put('/api/volunteer/availability', { status: newStatus });
      setProfile((prev) => ({ ...prev, status: res.data.status }));
      setActionSuccess(`Status changed to ${res.data.status}.`);
      // Refresh available requests
      const availRes = await axios.get('/api/volunteer-requests/available');
      setAvailableRequests(availRes.data.availableRequests || []);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to update availability.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleAcceptAssignment = async (requestId) => {
    setActionError('');
    setActionSuccess('');
    try {
      const res = await axios.post(`/api/volunteer-requests/${requestId}/accept`);
      setActionSuccess('Assignment accepted! You are now assigned to collect this donation.');
      // Remove immediately from available list in state
      setAvailableRequests((prev) => prev.filter((r) => (r._id || r.id)?.toString() !== requestId.toString()));
      fetchDashboardData(false);
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'VOLUNTEER_REQUEST_ALREADY_ACCEPTED' || err.response?.status === 409) {
        setActionError('VOLUNTEER_REQUEST_ALREADY_ACCEPTED: This volunteer request is no longer available or was already accepted by another volunteer.');
        // Remove immediately from available list in state
        setAvailableRequests((prev) => prev.filter((r) => (r._id || r.id)?.toString() !== requestId.toString()));
        setTimeout(() => {
          fetchDashboardData(false);
        }, 1500);
      } else {
        setActionError(err.response?.data?.message || 'Failed to accept request.');
      }
    }
  };

  const handleDeclineRequest = async (requestId) => {
    setActionError('');
    try {
      await axios.post(`/api/volunteer-requests/${requestId}/decline`);
      setAvailableRequests((prev) => prev.filter((r) => r._id !== requestId));
      setActionSuccess('Request declined.');
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to decline request.');
    }
  };

  if (loading) {
    return <LoadingState message="Loading your volunteer portal..." />;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Header Profile & Availability Banner */}
      <div className="bg-white border border-[#DDE3DD] rounded-xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[#1F2924]">
              Welcome, {profile?.fullName || user?.name || 'Volunteer'}
            </h1>
            <Badge
              variant={
                profile?.status === 'AVAILABLE'
                  ? 'success'
                  : profile?.status === 'BUSY'
                  ? 'warning'
                  : 'neutral'
              }
            >
              ● {profile?.status || 'UNKNOWN'}
            </Badge>
          </div>
          <p className="text-sm text-[#475569] mt-1">
            Community Volunteer Assistance Mode &bull; {profile?.city || 'Local area'} &bull;{' '}
            {profile?.serviceRadius || 15} km service radius &bull; Mode: {profile?.transportationCapability || 'BIKE'}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Button
            type="button"
            variant={profile?.status === 'AVAILABLE' ? 'secondary' : 'primary'}
            onClick={handleToggleAvailability}
            disabled={statusUpdating || profile?.status === 'BUSY'}
          >
            {statusUpdating
              ? 'Updating...'
              : profile?.status === 'AVAILABLE'
              ? 'Go Offline'
              : profile?.status === 'BUSY'
              ? 'On Active Mission'
              : 'Go Online (Available)'}
          </Button>

          <Link to="/volunteer/profile">
            <Button variant="secondary">Edit Profile</Button>
          </Link>
          <Link to="/volunteer/history">
            <Button variant="secondary">History</Button>
          </Link>
        </div>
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

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="text-center p-5">
          <div className="text-3xl font-extrabold text-[#2F6B4F]">
            {stats.completedAssignments}
          </div>
          <div className="text-xs uppercase tracking-wider text-[#68736D] font-semibold mt-1">
            Completed Pickups
          </div>
          <p className="text-xs text-[#475569] mt-2">Verified food collections delivered</p>
        </Card>

        <Card className="text-center p-5">
          <div className="text-3xl font-extrabold text-[#2F6B4F]">
            {stats.totalCollectedKg} <span className="text-base font-normal text-gray-500">kg</span>
          </div>
          <div className="text-xs uppercase tracking-wider text-[#68736D] font-semibold mt-1">
            Food Rescued
          </div>
          <p className="text-xs text-[#475569] mt-2">Surplus food prevented from waste</p>
        </Card>

        <Card className="text-center p-5">
          <div className="text-3xl font-extrabold text-[#2F6B4F]">
            {stats.totalBeneficiaries}
          </div>
          <div className="text-xs uppercase tracking-wider text-[#68736D] font-semibold mt-1">
            Meals & Beneficiaries
          </div>
          <p className="text-xs text-[#475569] mt-2">People reached through connected food</p>
        </Card>
      </div>

      {/* ACTIVE ASSIGNMENT SECTION (If Assigned) */}
      {activeAssignment && (
        <div className="bg-emerald-50/70 border-2 border-emerald-500 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200 pb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-700 text-white rounded">
                Active Collection Mission
              </span>
              <h2 className="text-xl font-bold text-emerald-950 mt-2">
                {activeAssignment.donationId?.foodName || 'Assigned Food Donation'}
              </h2>
              <p className="text-xs text-emerald-800">
                Quantity: {activeAssignment.donationId?.quantity} {activeAssignment.donationId?.unit} &bull;{' '}
                Category: {activeAssignment.donationId?.foodCategory}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link to={`/volunteer/assignment/${activeAssignment._id}`}>
                <Button variant="primary">
                  Manage & Complete Pickup &rarr;
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-emerald-900">
            <div className="bg-white/90 p-4 rounded-lg border border-emerald-200">
              <div className="font-semibold text-emerald-950 mb-1 flex items-center gap-1.5">
                <span>📍</span> Pickup Location (Donor)
              </div>
              <p className="font-medium text-gray-800">
                {activeAssignment.pickupLocation?.address || activeAssignment.donationId?.pickupLocation?.address || 'Address provided upon acceptance'}
              </p>
              <p className="text-gray-600">
                City: {activeAssignment.pickupLocation?.city || activeAssignment.donationId?.pickupLocation?.city || 'Local'}
              </p>
              <p className="text-gray-600 mt-1">
                Pickup Window: {activeAssignment.pickupStartTime || 'Scheduled time'} - {activeAssignment.pickupEndTime || 'End of window'}
              </p>
            </div>

            <div className="bg-white/90 p-4 rounded-lg border border-emerald-200">
              <div className="font-semibold text-emerald-950 mb-1 flex items-center gap-1.5">
                <span>🏢</span> Recipient Organization
              </div>
              <p className="font-medium text-gray-800">
                {activeAssignment.recipientOrgName || activeAssignment.recipientId?.name || 'Recipient Organization'}
              </p>
              <p className="text-gray-600">
                Contact: {activeAssignment.contactPerson || 'Assigned Coordinator'} ({activeAssignment.contactNumber || 'Contact on file'})
              </p>
              <p className="text-gray-600 mt-1">
                Reason: {activeAssignment.reason?.replace(/_/g, ' ') || 'Volunteer assistance requested'}
              </p>
            </div>
          </div>

          {activeAssignment.additionalInstructions && (
            <div className="p-3 bg-white/80 rounded border border-emerald-200 text-xs text-emerald-900">
              <span className="font-semibold">Special Instructions:</span> {activeAssignment.additionalInstructions}
            </div>
          )}
        </div>
      )}

      {/* AVAILABLE REQUESTS SECTION */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1F2924]">
              Available Volunteer Requests ({availableRequests.length})
            </h2>
            <p className="text-xs text-[#68736D]">
              NGOs and recipient organizations requesting community volunteer pickup assistance.
            </p>
          </div>
          <Button variant="secondary" onClick={fetchDashboardData} disabled={loading}>
            Refresh
          </Button>
        </div>

        {availableRequests.length === 0 ? (
          <EmptyState
            title="No assistance requests right now"
            description="When recipient organizations request volunteer pickup assistance in your area, they will appear here."
            actionText="Refresh Requests"
            onAction={fetchDashboardData}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableRequests.map((req) => (
              <Card key={req._id} className="p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {req.reason?.replace(/_/g, ' ') || 'Assistance Requested'}
                      </span>
                      <h3 className="text-base font-bold text-[#1F2924] mt-1">
                        {req.donationId?.foodName || 'Surplus Food'}
                      </h3>
                    </div>
                    <Badge variant="neutral">
                      {req.donationId?.quantity} {req.donationId?.unit}
                    </Badge>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#475569] my-3">
                    <p className="flex items-center gap-1.5">
                      <span className="font-medium text-gray-700">For:</span> {req.recipientOrgName || req.recipientId?.name || 'Recipient Organization'}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <span className="font-medium text-gray-700">Pickup Area:</span> {req.pickupLocation?.city || 'Local area'} {req.pickupLocation?.address ? `(${req.pickupLocation.address})` : ''}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <span className="font-medium text-gray-700">Date & Window:</span> {new Date(req.pickupDate || req.requestedAt).toLocaleDateString()} {req.pickupStartTime ? `[${req.pickupStartTime} - ${req.pickupEndTime}]` : ''}
                    </p>
                    {req.additionalInstructions && (
                      <p className="italic text-gray-500 bg-gray-50 p-2 rounded border border-gray-100">
                        &ldquo;{req.additionalInstructions}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#DDE3DD] flex items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => handleDeclineRequest(req._id)}
                    className="text-xs"
                  >
                    Decline
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => handleAcceptAssignment(req._id)}
                    disabled={Boolean(activeAssignment)}
                    className="text-xs"
                  >
                    Accept Assignment
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useState, useContext } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Table from '../../components/Table';
import Modal from '../../components/Modal';
import Input from '../../components/Input';
import Select from '../../components/Select';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';

const SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'users', label: 'Users', icon: '👥' },
  { id: 'donors', label: 'Donors', icon: '🍲' },
  { id: 'recipients', label: 'Recipients', icon: '🏢' },
  { id: 'donations', label: 'Donations', icon: '📦' },
  { id: 'claims', label: 'Claims', icon: '📋' },
  { id: 'collections', label: 'Collections', icon: '✓' },
  { id: 'verification', label: 'Verification', icon: '🛡️' },
  { id: 'analytics', label: 'Analytics', icon: '📈' },
  { id: 'leaderboard', label: 'Leaderboard', icon: '🏆' },
  { id: 'reports', label: 'Reports', icon: '🚩' },
  { id: 'audit-logs', label: 'Audit Logs', icon: '📜' },
];

export default function AdminDashboard() {
  const { user } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();

  // Active section from URL or default to 'dashboard'
  const activeSection = searchParams.get('section') || 'dashboard';
  const setActiveSection = (sec) => {
    setSearchParams({ section: sec });
  };

  // Global loading & alert states
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ error: '', success: '' });

  // Data states for all 12 sections
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [donors, setDonors] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [donations, setDonations] = useState([]);
  const [claims, setClaims] = useState([]);
  const [collections, setCollections] = useState([]);
  const [verificationData, setVerificationData] = useState({ individualDonors: [], certifiedDonors: [], recipients: [] });
  const [analytics, setAnalytics] = useState(null);
  const [leaderboard, setLeaderboard] = useState({ topDonors: [], topRecipients: [] });
  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Filters
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');

  const [donorTypeFilter, setDonorTypeFilter] = useState('ALL');
  const [donorVerifFilter, setDonorVerifFilter] = useState('ALL');

  const [recipientTypeFilter, setRecipientTypeFilter] = useState('ALL');
  const [recipientVerifFilter, setRecipientVerifFilter] = useState('ALL');

  const [donationStatusFilter, setDonationStatusFilter] = useState('ALL');
  const [donationSearch, setDonationSearch] = useState('');

  const [claimStatusFilter, setClaimStatusFilter] = useState('ALL');
  const [reportStatusFilter, setReportStatusFilter] = useState('ALL');

  // Modals state for admin actions
  const [statusModalUser, setStatusModalUser] = useState(null);
  const [statusReason, setStatusReason] = useState('');
  const [updatingUserStatus, setUpdatingUserStatus] = useState(false);

  const [verifyModalTarget, setVerifyModalTarget] = useState(null); // { type, id, name, currentStatus }
  const [verifyActionStatus, setVerifyActionStatus] = useState('VERIFIED');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [updatingVerify, setUpdatingVerify] = useState(false);

  const [cancelModalDonation, setCancelModalDonation] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [updatingDonation, setUpdatingDonation] = useState(false);

  const [reportModalItem, setReportModalItem] = useState(null);
  const [reportNewStatus, setReportNewStatus] = useState('RESOLVED');
  const [reportNotes, setReportNotes] = useState('');
  const [updatingReport, setUpdatingReport] = useState(false);

  const [detailsModalItem, setDetailsModalItem] = useState(null);

  // Fetch section data based on active section
  const fetchCurrentSectionData = async () => {
    setLoading(true);
    setFeedback({ error: '', success: '' });

    try {
      if (activeSection === 'dashboard') {
        const res = await axios.get('/api/admin/overview');
        setOverview(res.data.metrics);
      } else if (activeSection === 'users') {
        const res = await axios.get('/api/admin/users', {
          params: { role: userRoleFilter, status: userStatusFilter, search: userSearch },
        });
        setUsers(res.data.users || []);
      } else if (activeSection === 'donors') {
        const res = await axios.get('/api/admin/donors', {
          params: { donorType: donorTypeFilter, verificationStatus: donorVerifFilter },
        });
        setDonors(res.data.donors || []);
      } else if (activeSection === 'recipients') {
        const res = await axios.get('/api/admin/recipients', {
          params: { recipientType: recipientTypeFilter, verificationStatus: recipientVerifFilter },
        });
        setRecipients(res.data.recipients || []);
      } else if (activeSection === 'donations') {
        const res = await axios.get('/api/admin/donations', {
          params: { status: donationStatusFilter, search: donationSearch },
        });
        setDonations(res.data.donations || []);
      } else if (activeSection === 'claims') {
        const res = await axios.get('/api/admin/claims', {
          params: { status: claimStatusFilter },
        });
        setClaims(res.data.claims || []);
      } else if (activeSection === 'collections') {
        const res = await axios.get('/api/admin/collections');
        setCollections(res.data.collections || []);
      } else if (activeSection === 'verification') {
        const res = await axios.get('/api/admin/verification');
        setVerificationData(res.data || { individualDonors: [], certifiedDonors: [], recipients: [] });
      } else if (activeSection === 'analytics') {
        const res = await axios.get('/api/admin/analytics');
        setAnalytics(res.data);
      } else if (activeSection === 'leaderboard') {
        const res = await axios.get('/api/admin/leaderboard');
        setLeaderboard(res.data || { topDonors: [], topRecipients: [] });
      } else if (activeSection === 'reports') {
        const res = await axios.get('/api/admin/reports', {
          params: { status: reportStatusFilter },
        });
        setReports(res.data.reports || []);
      } else if (activeSection === 'audit-logs') {
        const res = await axios.get('/api/admin/audit-logs');
        setAuditLogs(res.data.logs || []);
      }
    } catch (err) {
      console.error(`Error loading admin section [${activeSection}]:`, err);
      setFeedback({ error: err.response?.data?.message || `Failed to load ${activeSection} data.`, success: '' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentSectionData();
  }, [
    activeSection,
    userRoleFilter,
    userStatusFilter,
    donorTypeFilter,
    donorVerifFilter,
    recipientTypeFilter,
    recipientVerifFilter,
    donationStatusFilter,
    claimStatusFilter,
    reportStatusFilter,
  ]);

  // Handle Search triggers
  const handleUserSearchSubmit = (e) => {
    e.preventDefault();
    fetchCurrentSectionData();
  };

  const handleDonationSearchSubmit = (e) => {
    e.preventDefault();
    fetchCurrentSectionData();
  };

  // Admin Actions with Audit Logging
  const handleConfirmUserStatus = async () => {
    if (!statusModalUser) return;
    setUpdatingUserStatus(true);
    setFeedback({ error: '', success: '' });

    const newStatus = statusModalUser.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await axios.patch(`/api/admin/users/${statusModalUser._id}/status`, {
        status: newStatus,
        reason: statusReason,
      });

      setFeedback({ error: '', success: `User status changed to ${newStatus}. Action recorded in audit log.` });
      setStatusModalUser(null);
      setStatusReason('');
      fetchCurrentSectionData();
    } catch (err) {
      setFeedback({ error: err.response?.data?.message || 'Failed to update user status.', success: '' });
    } finally {
      setUpdatingUserStatus(false);
    }
  };

  const handleConfirmVerification = async () => {
    if (!verifyModalTarget) return;
    setUpdatingVerify(true);
    setFeedback({ error: '', success: '' });

    try {
      await axios.post('/api/admin/verification/review', {
        targetType: verifyModalTarget.type,
        targetId: verifyModalTarget.id,
        status: verifyActionStatus,
        notes: verifyNotes,
      });

      setFeedback({ error: '', success: `Verification updated to ${verifyActionStatus}. Action recorded in audit log.` });
      setVerifyModalTarget(null);
      setVerifyNotes('');
      fetchCurrentSectionData();
    } catch (err) {
      setFeedback({ error: err.response?.data?.message || 'Failed to update verification.', success: '' });
    } finally {
      setUpdatingVerify(false);
    }
  };

  const handleConfirmCancelDonation = async () => {
    if (!cancelModalDonation) return;
    setUpdatingDonation(true);
    setFeedback({ error: '', success: '' });

    try {
      await axios.patch(`/api/admin/donations/${cancelModalDonation._id}/status`, {
        status: 'CANCELLED',
        reason: cancelReason,
      });

      setFeedback({ error: '', success: 'Donation listing cancelled. Action recorded in audit log.' });
      setCancelModalDonation(null);
      setCancelReason('');
      fetchCurrentSectionData();
    } catch (err) {
      setFeedback({ error: err.response?.data?.message || 'Failed to cancel donation.', success: '' });
    } finally {
      setUpdatingDonation(false);
    }
  };

  const handleConfirmReportResolution = async () => {
    if (!reportModalItem) return;
    setUpdatingReport(true);
    setFeedback({ error: '', success: '' });

    try {
      await axios.patch(`/api/admin/reports/${reportModalItem._id}`, {
        status: reportNewStatus,
        notes: reportNotes,
      });

      setFeedback({ error: '', success: `Report marked as ${reportNewStatus}. Action recorded in audit log.` });
      setReportModalItem(null);
      setReportNotes('');
      fetchCurrentSectionData();
    } catch (err) {
      setFeedback({ error: err.response?.data?.message || 'Failed to update report.', success: '' });
    } finally {
      setUpdatingReport(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#DDE3DD] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🛡️</span>
            <h1 className="text-2xl font-bold text-[#1F2924]">FOODLINK Administration Portal</h1>
            <Badge variant="primary">ADMIN ONLY</Badge>
          </div>
          <p className="text-xs text-[#68736D] mt-1">
            Real-time platform governance, entity verification, surplus food tracking, and security audit log.
          </p>
        </div>

        <div className="text-xs text-gray-500 bg-gray-50 px-3 py-2 rounded-lg border border-gray-200">
          Authenticated Administrator: <strong className="text-gray-800">{user?.name || user?.email}</strong>
        </div>
      </div>

      {/* Navigation Pills Bar (All 12 Sections) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
        {SECTIONS.map((sec) => {
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#2F6B4F] text-white shadow-sm'
                  : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <span>{sec.icon}</span>
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {/* Feedback Messages */}
      {feedback.error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-lg">
          {feedback.error}
        </div>
      )}
      {feedback.success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 rounded-lg">
          {feedback.success}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. DASHBOARD OVERVIEW SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'dashboard' && (
        <div className="space-y-6">
          {loading ? (
            <LoadingState message="Loading platform overview..." />
          ) : !overview ? (
            <EmptyState title="No records found." description="Platform overview metrics are not currently available." />
          ) : (
            <>
              {/* Primary KPI Metrics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4 border-l-4 border-l-[#2F6B4F]">
                  <div className="text-xs uppercase font-semibold text-[#68736D]">Total Rescued Food</div>
                  <div className="text-2xl font-extrabold text-[#2F6B4F] mt-1">
                    {overview.totalRescuedKg} <span className="text-xs font-normal text-gray-500">kg</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">Surplus diverted from landfill</p>
                </Card>

                <Card className="p-4 border-l-4 border-l-emerald-600">
                  <div className="text-xs uppercase font-semibold text-[#68736D]">Beneficiaries Served</div>
                  <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                    ~{overview.totalBeneficiaries}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">Estimated meal beneficiaries</p>
                </Card>

                <Card className="p-4 border-l-4 border-l-amber-500">
                  <div className="text-xs uppercase font-semibold text-[#68736D]">Food Listings</div>
                  <div className="text-2xl font-extrabold text-amber-700 mt-1">
                    {overview.totalDonations}{' '}
                    <span className="text-xs font-normal text-gray-500">({overview.activeDonations} active)</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">Surplus posted by donors</p>
                </Card>

                <Card className="p-4 border-l-4 border-l-purple-500">
                  <div className="text-xs uppercase font-semibold text-[#68736D]">Completed Pickups</div>
                  <div className="text-2xl font-extrabold text-purple-700 mt-1">
                    {overview.completedCollections}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">Verified handovers completed</p>
                </Card>
              </div>

              {/* Secondary Platform Counts */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <span className="text-xs text-gray-500 block">Total Users</span>
                  <span className="text-lg font-bold text-gray-900">{overview.totalUsers}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <span className="text-xs text-gray-500 block">Donors (Org/Indiv)</span>
                  <span className="text-lg font-bold text-gray-900">{overview.totalDonors}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <span className="text-xs text-gray-500 block">Recipients (NGO/Inst)</span>
                  <span className="text-lg font-bold text-gray-900">{overview.totalRecipients}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <span className="text-xs text-gray-500 block">Community Volunteers</span>
                  <span className="text-lg font-bold text-purple-700">{overview.totalVolunteers}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-gray-200">
                  <span className="text-xs text-gray-500 block">Pending Verifications</span>
                  <span className={`text-lg font-bold ${overview.pendingVerifications > 0 ? 'text-amber-600' : 'text-gray-900'}`}>
                    {overview.pendingVerifications}
                  </span>
                </div>
              </div>

              {/* Action shortcuts */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
                <h3 className="text-sm font-bold text-gray-900">Administrative Quick Access</h3>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setActiveSection('verification')} className="text-xs">
                    🛡️ Pending Verifications ({overview.pendingVerifications})
                  </Button>
                  <Button variant="secondary" onClick={() => setActiveSection('reports')} className="text-xs">
                    🚩 Open Reports ({overview.openReports})
                  </Button>
                  <Button variant="secondary" onClick={() => setActiveSection('users')} className="text-xs">
                    👥 User Management
                  </Button>
                  <Button variant="secondary" onClick={() => setActiveSection('audit-logs')} className="text-xs">
                    📜 System Audit Logs ({overview.auditLogsCount})
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. USERS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-200">
            {/* Filters */}
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-xs font-semibold text-gray-700">Role:</label>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="ALL">All Roles</option>
                <option value="DONOR">Donor</option>
                <option value="RECIPIENT">Recipient</option>
                <option value="VOLUNTEER">Volunteer</option>
                <option value="ADMIN">Admin</option>
              </select>

              <label className="text-xs font-semibold text-gray-700 ml-2">Status:</label>
              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value)}
                className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>

            {/* Search */}
            <form onSubmit={handleUserSearchSubmit} className="flex gap-2">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email..."
                className="text-xs border border-gray-300 rounded px-3 py-1.5 w-48"
              />
              <Button type="submit" variant="secondary" className="text-xs py-1">
                Search
              </Button>
            </form>
          </div>

          {loading ? (
            <LoadingState message="Loading users..." />
          ) : users.length === 0 ? (
            <EmptyState title="No records found." description="No registered users match your criteria." />
          ) : (
            <Table headers={['Name', 'Email & Phone', 'Role & Subtype', 'Account Status', 'Verification', 'Registered', 'Actions']}>
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3 font-semibold text-gray-900">{u.name || 'N/A'}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{u.email}</div>
                    <div className="text-[11px] text-gray-500">{u.phone || 'No phone'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.role === 'ADMIN' ? 'error' : u.role === 'DONOR' ? 'primary' : 'neutral'}>
                      {u.role}
                    </Badge>
                    {(u.donorType || u.recipientType) && (
                      <div className="text-[10px] text-gray-500 mt-0.5">{u.donorType || u.recipientType}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.accountStatus === 'ACTIVE' ? 'success' : 'error'}>
                      {u.accountStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {u.aadhaarVerified ? (
                      <span className="text-emerald-700 font-semibold text-[11px]">✓ Verified</span>
                    ) : (
                      <span className="text-gray-400 text-[11px]">Unverified</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {u.role !== 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModalUser(u);
                          setStatusReason('');
                        }}
                        className={`text-xs font-semibold px-2 py-1 rounded cursor-pointer ${
                          u.accountStatus === 'ACTIVE'
                            ? 'text-red-700 hover:bg-red-50'
                            : 'text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {u.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. DONORS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'donors' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-white p-4 rounded-xl border border-gray-200 flex-wrap">
            <label className="text-xs font-semibold text-gray-700">Donor Type:</label>
            <select
              value={donorTypeFilter}
              onChange={(e) => setDonorTypeFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All Types</option>
              <option value="CERTIFIED_ORGANIZATION">Certified Organization</option>
              <option value="INDIVIDUAL">Individual Donor</option>
            </select>

            <label className="text-xs font-semibold text-gray-700 ml-2">Verification:</label>
            <select
              value={donorVerifFilter}
              onChange={(e) => setDonorVerifFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All States</option>
              <option value="VERIFIED">Verified</option>
              <option value="PENDING">Pending</option>
              <option value="NOT_STARTED">Not Started</option>
              <option value="NOT_REQUIRED">Not Required</option>
            </select>
          </div>

          {loading ? (
            <LoadingState message="Loading donors..." />
          ) : donors.length === 0 ? (
            <EmptyState title="No records found." description="No donors match the selected filters." />
          ) : (
            <Table headers={['Donor Entity / Name', 'Category', 'Contact & City', 'Verification State', 'Activity (Total / Picked)', 'Status', 'Actions']}>
              {donors.map((d) => (
                <tr key={d._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900">{d.organizationName || d.fullName}</div>
                    {d.organizationType && (
                      <div className="text-[11px] text-gray-500">{d.organizationType}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={d.donorCategory === 'CERTIFIED_ORGANIZATION' ? 'primary' : 'neutral'}>
                      {d.donorCategory === 'CERTIFIED_ORGANIZATION' ? 'Certified Org' : 'Individual'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{d.email}</div>
                    <div>{d.city ? `📍 ${d.city}` : ''}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={d.verificationStatus === 'VERIFIED' ? 'success' : d.verificationStatus === 'PENDING' ? 'warning' : 'neutral'}>
                      {d.verificationStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    {d.totalDonations} total / {d.completedDonations} completed
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={d.accountStatus === 'ACTIVE' ? 'success' : 'error'}>
                      {d.accountStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setDetailsModalItem({ title: 'Donor Profile Details', data: d })}
                      className="text-xs text-[#2F6B4F] hover:underline font-semibold"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. RECIPIENTS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'recipients' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-white p-4 rounded-xl border border-gray-200 flex-wrap">
            <label className="text-xs font-semibold text-gray-700">Recipient Type:</label>
            <select
              value={recipientTypeFilter}
              onChange={(e) => setRecipientTypeFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All 12 Types</option>
              <option value="NGO">NGO</option>
              <option value="Orphanage">Orphanage</option>
              <option value="Old Age Home">Old Age Home</option>
              <option value="Government Hospital">Government Hospital</option>
              <option value="Private Hospital">Private Hospital</option>
              <option value="School">School</option>
              <option value="Government School">Government School</option>
              <option value="Shelter Home">Shelter Home</option>
              <option value="Community Center">Community Center</option>
              <option value="Food Relief Organization">Food Relief Organization</option>
              <option value="Charitable Trust">Charitable Trust</option>
              <option value="Other">Other</option>
            </select>

            <label className="text-xs font-semibold text-gray-700 ml-2">Verification:</label>
            <select
              value={recipientVerifFilter}
              onChange={(e) => setRecipientVerifFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All States</option>
              <option value="PENDING">Pending Review</option>
              <option value="VERIFIED">Verified</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {loading ? (
            <LoadingState message="Loading recipients..." />
          ) : recipients.length === 0 ? (
            <EmptyState title="No records found." description="No recipient organizations match the selected criteria." />
          ) : (
            <Table headers={['Organization Name', 'Type', 'Authorized Officer', 'Location', 'Beneficiaries', 'Verification', 'Activity', 'Actions']}>
              {recipients.map((r) => (
                <tr key={r._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3 font-semibold text-gray-900">{r.organizationName}</td>
                  <td className="px-4 py-3 text-gray-600">{r.recipientType}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{r.authorizedPersonName}</div>
                    <div className="text-[11px] text-gray-500">{r.email}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{r.city || 'Local area'}</td>
                  <td className="px-4 py-3 text-gray-700 font-medium">~{r.beneficiaryCount || 'N/A'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={r.verificationStatus === 'VERIFIED' ? 'success' : r.verificationStatus === 'PENDING' ? 'warning' : 'error'}>
                      {r.verificationStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-700 font-medium">
                    {r.totalClaims} claims / {r.completedCollections} pickups
                  </td>
                  <td className="px-4 py-3 flex gap-2 items-center">
                    <button
                      type="button"
                      onClick={() => setDetailsModalItem({ title: 'Recipient Organization Details', data: r })}
                      className="text-xs text-[#2F6B4F] hover:underline font-semibold"
                    >
                      View
                    </button>
                    {r.verificationStatus === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyModalTarget({ type: 'RECIPIENT', id: r._id, name: r.organizationName, currentStatus: r.verificationStatus });
                          setVerifyActionStatus('VERIFIED');
                          setVerifyNotes('');
                        }}
                        className="text-xs text-amber-700 font-semibold hover:underline"
                      >
                        Review
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. DONATIONS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'donations' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-200">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-700">Status:</label>
              <select
                value={donationStatusFilter}
                onChange={(e) => setDonationStatusFilter(e.target.value)}
                className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="ALL">All Status</option>
                <option value="AVAILABLE">Available</option>
                <option value="CLAIMED">Claimed</option>
                <option value="COLLECTED">Collected</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </div>

            <form onSubmit={handleDonationSearchSubmit} className="flex gap-2">
              <input
                type="text"
                value={donationSearch}
                onChange={(e) => setDonationSearch(e.target.value)}
                placeholder="Search food listing..."
                className="text-xs border border-gray-300 rounded px-3 py-1.5 w-48"
              />
              <Button type="submit" variant="secondary" className="text-xs py-1">
                Search
              </Button>
            </form>
          </div>

          {loading ? (
            <LoadingState message="Loading donations..." />
          ) : donations.length === 0 ? (
            <EmptyState title="No records found." description="No surplus food listings match your query." />
          ) : (
            <Table headers={['Food Listing', 'Donor', 'Quantity', 'Status', 'Pickup Window', 'Claimed By', 'Created', 'Actions']}>
              {donations.map((don) => (
                <tr key={don._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900">{don.foodName}</div>
                    <div className="text-[11px] text-gray-500">{don.category} ({don.foodType})</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {don.donorId?.name || don.donorId?.email || 'Donor'}
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    {don.quantity} {don.unit}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={don.status === 'AVAILABLE' ? 'primary' : don.status === 'COLLECTED' || don.status === 'COMPLETED' ? 'success' : don.status === 'CLAIMED' ? 'warning' : 'neutral'}>
                      {don.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {don.pickupDate} {don.pickupStartTime ? `(${don.pickupStartTime}-${don.pickupEndTime})` : ''}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {don.claimedBy?.name || 'Unclaimed'}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(don.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 flex gap-2 items-center">
                    <button
                      type="button"
                      onClick={() => setDetailsModalItem({ title: 'Donation Details', data: don })}
                      className="text-xs text-[#2F6B4F] hover:underline font-semibold"
                    >
                      Details
                    </button>
                    {['AVAILABLE', 'CLAIMED'].includes(don.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelModalDonation(don);
                          setCancelReason('');
                        }}
                        className="text-xs text-red-600 hover:underline font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. CLAIMS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'claims' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-white p-4 rounded-xl border border-gray-200">
            <label className="text-xs font-semibold text-gray-700">Claim Status:</label>
            <select
              value={claimStatusFilter}
              onChange={(e) => setClaimStatusFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All Status</option>
              <option value="CLAIMED">Claimed</option>
              <option value="COLLECTED">Collected</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          {loading ? (
            <LoadingState message="Loading claims..." />
          ) : claims.length === 0 ? (
            <EmptyState title="No records found." description="No claims have been initiated yet." />
          ) : (
            <Table headers={['Food Listing', 'Recipient Organization', 'Collection Mode', 'Representative / Volunteer', 'Scheduled Time', 'Status', 'Date']}>
              {claims.map((c) => (
                <tr key={c._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3 font-semibold text-gray-900">{c.donationId?.foodName || 'Listing'}</td>
                  <td className="px-4 py-3 text-gray-700">{c.recipientId?.name || c.recipientId?.email || 'Recipient'}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                      c.collectionMode === 'FOODLINK_VOLUNTEER'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                      {c.collectionMode === 'FOODLINK_VOLUNTEER' ? 'Mode B: Volunteer' : 'Mode A: Rep'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{c.volunteerId?.name || c.representative?.fullName || 'Representative'}</div>
                    <div className="text-[10px] text-gray-500">{c.volunteerId?.phone || c.representative?.contactNumber || ''}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {c.scheduledPickupTime ? new Date(c.scheduledPickupTime).toLocaleString() : 'N/A'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={c.status === 'COLLECTED' ? 'success' : c.status === 'CLAIMED' ? 'warning' : 'neutral'}>
                      {c.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. COLLECTIONS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'collections' && (
        <div className="space-y-4">
          {loading ? (
            <LoadingState message="Loading collection records..." />
          ) : collections.length === 0 ? (
            <EmptyState title="No records found." description="No completed collections have been recorded yet." />
          ) : (
            <Table headers={['Food Listing', 'Donor', 'Recipient', 'Quantity Rescued', 'Beneficiaries', 'Mode & Representative', 'Security Reference', 'Completed Timestamp']}>
              {collections.map((col) => (
                <tr key={col._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3 font-semibold text-gray-900">{col.donationId?.foodName || 'Listing'}</td>
                  <td className="px-4 py-3 text-gray-600">{col.donorId?.name || col.donorId?.email}</td>
                  <td className="px-4 py-3 text-gray-600">{col.recipientId?.name || col.recipientId?.email}</td>
                  <td className="px-4 py-3 font-bold text-emerald-800">{col.quantityCollected} {col.unit}</td>
                  <td className="px-4 py-3 font-medium text-gray-700">~{col.beneficiariesServedEstimate}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{col.representative?.representativeName || 'Representative'}</div>
                    <div className="text-[10px] text-gray-500">{col.collectionMode === 'FOODLINK_VOLUNTEER' ? 'Volunteer Handover' : 'Organization Representative'}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-gray-600">
                    {col.verificationReference?.slice(0, 16)}...
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(col.collectedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. VERIFICATION SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'verification' && (
        <div className="space-y-6">
          <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-950 leading-relaxed">
            <strong>Security & Privacy Architecture:</strong> In compliance with security standards, raw Aadhaar numbers are never stored in the database or exposed in this interface. Verification records display cryptographic session references and masked metadata only.
          </div>

          {loading ? (
            <LoadingState message="Loading verification records..." />
          ) : (
            <>
              {/* Individual Donors */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
                <h3 className="text-sm font-bold text-gray-900">Individual Donors (Aadhaar Verification Sessions)</h3>
                {verificationData.individualDonors.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <Table headers={['Donor Name', 'Contact Email & Phone', 'City', 'Verification State', 'Verification Reference', 'Timestamp', 'Action']}>
                    {verificationData.individualDonors.map((d) => (
                      <tr key={d._id} className="hover:bg-gray-50/70 text-xs">
                        <td className="px-4 py-3 font-semibold text-gray-900">{d.name}</td>
                        <td className="px-4 py-3 text-gray-600">{d.email} ({d.phone || 'No phone'})</td>
                        <td className="px-4 py-3 text-gray-600">{d.city || 'Local'}</td>
                        <td className="px-4 py-3">
                          <Badge variant={d.verificationStatus === 'VERIFIED' ? 'success' : d.verificationStatus === 'PENDING' ? 'warning' : 'neutral'}>
                            {d.verificationStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-gray-600">{d.verificationReference || 'None'}</td>
                        <td className="px-4 py-3 text-gray-500">{d.verificationTimestamp ? new Date(d.verificationTimestamp).toLocaleString() : 'N/A'}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyModalTarget({ type: 'DONOR', id: d._id, name: d.name, currentStatus: d.verificationStatus });
                              setVerifyActionStatus(d.verificationStatus === 'VERIFIED' ? 'REJECTED' : 'VERIFIED');
                              setVerifyNotes('');
                            }}
                            className="text-xs font-semibold text-[#2F6B4F] hover:underline"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </Table>
                )}
              </div>

              {/* Recipient Organizations */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
                <h3 className="text-sm font-bold text-gray-900">Recipient Organizations Review</h3>
                {verificationData.recipients.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <Table headers={['Organization', 'Type', 'Registration Number', 'Authorized Officer', 'State', 'Action']}>
                    {verificationData.recipients.map((r) => (
                      <tr key={r._id} className="hover:bg-gray-50/70 text-xs">
                        <td className="px-4 py-3 font-semibold text-gray-900">{r.organizationName}</td>
                        <td className="px-4 py-3 text-gray-600">{r.recipientType}</td>
                        <td className="px-4 py-3 font-mono text-gray-700">{r.registrationNumber || 'Not provided'}</td>
                        <td className="px-4 py-3 text-gray-600">{r.authorizedPersonName} ({r.email})</td>
                        <td className="px-4 py-3">
                          <Badge variant={r.verificationStatus === 'VERIFIED' ? 'success' : r.verificationStatus === 'PENDING' ? 'warning' : 'error'}>
                            {r.verificationStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyModalTarget({ type: 'RECIPIENT', id: r._id, name: r.organizationName, currentStatus: r.verificationStatus });
                              setVerifyActionStatus('VERIFIED');
                              setVerifyNotes('');
                            }}
                            className="text-xs font-semibold text-[#2F6B4F] hover:underline"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </Table>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 9. ANALYTICS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'analytics' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-4 rounded-xl border border-gray-200">
            <div>
              <h2 className="text-base font-bold text-gray-900">Platform Analytics & Aggregations</h2>
              <p className="text-xs text-gray-500">Live operational database records aggregated directly from MongoDB</p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold hover:bg-emerald-100 transition"
            >
              <span>Open Interactive Charts Dashboard</span>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>

          {loading ? (
            <LoadingState message="Loading analytics..." />
          ) : !analytics ? (
            <EmptyState title="No records found." description="Analytics data is not available." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Category Breakdown */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3">Surplus Food by Category</h3>
                {analytics.categoryBreakdown.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {analytics.categoryBreakdown.map((cat) => (
                      <div key={cat._id || 'Uncategorized'} className="flex justify-between items-center py-1.5 border-b border-gray-100">
                        <span className="font-medium text-gray-700">{cat._id || 'Other'}</span>
                        <div className="text-right">
                          <span className="font-bold text-gray-900">{cat.count} listings</span>
                          <span className="text-gray-500 ml-2">({cat.totalQty} units)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Status Breakdown */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3">Donation Lifecycle Breakdown</h3>
                {analytics.donationStatusBreakdown.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {analytics.donationStatusBreakdown.map((st) => (
                      <div key={st._id} className="flex justify-between items-center py-1.5 border-b border-gray-100">
                        <Badge variant="neutral">{st._id}</Badge>
                        <span className="font-bold text-gray-900">{st.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Recipient Types */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3">Recipient Organization Categories</h3>
                {analytics.recipientTypeBreakdown.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {analytics.recipientTypeBreakdown.map((rt) => (
                      <div key={rt._id} className="flex justify-between items-center py-1.5 border-b border-gray-100">
                        <span className="font-medium text-gray-700">{rt._id}</span>
                        <span className="font-bold text-gray-900">{rt.count} registered</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Donor Categories */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3">Donor Entity Categories</h3>
                {analytics.donorTypeBreakdown.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {analytics.donorTypeBreakdown.map((dt) => (
                      <div key={dt._id} className="flex justify-between items-center py-1.5 border-b border-gray-100">
                        <span className="font-medium text-gray-700">{dt._id === 'CERTIFIED_ORGANIZATION' ? 'Certified Food Organization' : 'Individual / Event Donor'}</span>
                        <span className="font-bold text-gray-900">{dt.count} donors</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 10. LEADERBOARD SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'leaderboard' && (
        <div className="space-y-6">
          {loading ? (
            <LoadingState message="Loading leaderboard..." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Top Donors */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-1.5">
                  <span>🏆</span> Top Donors (Real Verified Completed Pickups)
                </h3>
                {leaderboard.topDonors.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {leaderboard.topDonors.map((td, idx) => (
                      <div key={td._id} className="flex justify-between items-center py-2 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-500 w-5">#{idx + 1}</span>
                          <div>
                            <span className="font-semibold text-gray-900">{td.name || td.email}</span>
                            <span className="text-[10px] text-gray-500 ml-1.5">({td.city || 'City'})</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-[#2F6B4F]">{td.completedCollections} pickups</span>
                          <div className="text-[10px] text-gray-500">{td.totalQuantity} units rescued</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Top Recipients */}
              <Card className="p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-1.5">
                  <span>🏢</span> Top Recipients (Real Completed Collections)
                </h3>
                {leaderboard.topRecipients.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No records found.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {leaderboard.topRecipients.map((tr, idx) => (
                      <div key={tr._id} className="flex justify-between items-center py-2 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-500 w-5">#{idx + 1}</span>
                          <div>
                            <span className="font-semibold text-gray-900">{tr.name}</span>
                            <span className="text-[10px] text-gray-500 ml-1.5">({tr.recipientType})</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-[#2F6B4F]">{tr.completedCollections} collections</span>
                          <div className="text-[10px] text-gray-500">~{tr.totalBeneficiaries} served</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 11. REPORTS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'reports' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-white p-4 rounded-xl border border-gray-200">
            <label className="text-xs font-semibold text-gray-700">Report Status:</label>
            <select
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value)}
              className="text-xs border border-gray-300 rounded px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All Status</option>
              <option value="OPEN">Open</option>
              <option value="UNDER_INVESTIGATION">Under Investigation</option>
              <option value="RESOLVED">Resolved</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
          </div>

          {loading ? (
            <LoadingState message="Loading reports..." />
          ) : reports.length === 0 ? (
            <EmptyState title="No records found." description="No reports have been filed." />
          ) : (
            <Table headers={['Reported Item / Target', 'Target Type', 'Reported By', 'Reason & Details', 'Status', 'Date', 'Action']}>
              {reports.map((rep) => (
                <tr key={rep._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3 font-mono text-gray-700">{rep.targetId}</td>
                  <td className="px-4 py-3">
                    <Badge variant="neutral">{rep.targetType}</Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{rep.reporterId?.email || 'User'}</td>
                  <td className="px-4 py-3 text-gray-800">
                    <div className="font-semibold">{rep.reason}</div>
                    {rep.details && <div className="text-[11px] text-gray-500">{rep.details}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={rep.status === 'RESOLVED' ? 'success' : rep.status === 'OPEN' ? 'error' : 'warning'}>
                      {rep.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{new Date(rep.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {['OPEN', 'UNDER_INVESTIGATION'].includes(rep.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setReportModalItem(rep);
                          setReportNewStatus('RESOLVED');
                          setReportNotes('');
                        }}
                        className="text-xs font-semibold text-[#2F6B4F] hover:underline"
                      >
                        Action
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 12. AUDIT LOGS SECTION */}
      {/* ========================================================================= */}
      {activeSection === 'audit-logs' && (
        <div className="space-y-4">
          {loading ? (
            <LoadingState message="Loading audit trail..." />
          ) : auditLogs.length === 0 ? (
            <EmptyState title="No records found." description="No audit log entries exist." />
          ) : (
            <Table headers={['Timestamp', 'Action Executed', 'Initiated By', 'IP Address', 'Details']}>
              {auditLogs.map((log) => (
                <tr key={log._id} className="hover:bg-gray-50/70 text-xs">
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    <span className="font-mono text-[11px]">{log.action}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {log.userId?.name || log.userId?.email || 'System'}
                  </td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-[11px]">
                    {log.ipAddress || 'Internal'}
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">
                    {JSON.stringify(log.details || {})}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* CONFIRMATION MODALS (For Sensitive Admin Actions) */}
      {/* ========================================================================= */}

      {/* 1. User Status Modal */}
      {statusModalUser && (
        <Modal
          isOpen={Boolean(statusModalUser)}
          onClose={() => setStatusModalUser(null)}
          title={`Confirm User ${statusModalUser.accountStatus === 'ACTIVE' ? 'Suspension' : 'Activation'}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-gray-700">
              Are you sure you want to change account status for <strong>{statusModalUser.name}</strong> ({statusModalUser.email})?
            </p>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Administrative Rationale / Reason</label>
              <textarea
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Reason for suspension or activation (recorded in audit log)"
                rows={2}
                className="w-full p-2 border border-gray-300 rounded text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setStatusModalUser(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant={statusModalUser.accountStatus === 'ACTIVE' ? 'primary' : 'secondary'}
                onClick={handleConfirmUserStatus}
                disabled={updatingUserStatus}
              >
                {updatingUserStatus ? 'Updating...' : `Yes, ${statusModalUser.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'} Account`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 2. Verification Review Modal */}
      {verifyModalTarget && (
        <Modal
          isOpen={Boolean(verifyModalTarget)}
          onClose={() => setVerifyModalTarget(null)}
          title={`Review Verification: ${verifyModalTarget.name}`}
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Decision Status</label>
              <select
                value={verifyActionStatus}
                onChange={(e) => setVerifyActionStatus(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded text-xs bg-white"
              >
                <option value="VERIFIED">Approve & Verify (VERIFIED)</option>
                <option value="REJECTED">Reject Verification (REJECTED)</option>
                <option value="PENDING">Keep Pending (PENDING)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Decision Notes</label>
              <textarea
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
                placeholder="Reason or instructions for verification status decision"
                rows={2}
                className="w-full p-2 border border-gray-300 rounded text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setVerifyModalTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleConfirmVerification}
                disabled={updatingVerify}
              >
                {updatingVerify ? 'Recording...' : 'Submit Verification Decision'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 3. Cancel Donation Modal */}
      {cancelModalDonation && (
        <Modal
          isOpen={Boolean(cancelModalDonation)}
          onClose={() => setCancelModalDonation(null)}
          title="Cancel Surplus Food Listing"
        >
          <div className="space-y-4 text-xs">
            <p className="text-gray-700">
              Are you sure you want to cancel the listing &ldquo;{cancelModalDonation.foodName}&rdquo;?
            </p>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Cancellation Reason</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for administrative cancellation"
                rows={2}
                className="w-full p-2 border border-gray-300 rounded text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setCancelModalDonation(null)}>
                Keep Listing
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleConfirmCancelDonation}
                disabled={updatingDonation}
              >
                {updatingDonation ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 4. Report Action Modal */}
      {reportModalItem && (
        <Modal
          isOpen={Boolean(reportModalItem)}
          onClose={() => setReportModalItem(null)}
          title="Resolve / Dismiss Report"
        >
          <div className="space-y-4 text-xs">
            <p className="text-gray-700">
              Reason: <strong>{reportModalItem.reason}</strong>
            </p>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Update Status</label>
              <select
                value={reportNewStatus}
                onChange={(e) => setReportNewStatus(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded text-xs bg-white"
              >
                <option value="RESOLVED">Mark Resolved</option>
                <option value="DISMISSED">Dismiss Report</option>
                <option value="UNDER_INVESTIGATION">Under Investigation</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Action Notes</label>
              <textarea
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder="Details of investigation or actions taken"
                rows={2}
                className="w-full p-2 border border-gray-300 rounded text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setReportModalItem(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleConfirmReportResolution}
                disabled={updatingReport}
              >
                {updatingReport ? 'Updating...' : 'Save Decision'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 5. General Details Modal */}
      {detailsModalItem && (
        <Modal
          isOpen={Boolean(detailsModalItem)}
          onClose={() => setDetailsModalItem(null)}
          title={detailsModalItem.title}
        >
          <div className="max-h-96 overflow-y-auto space-y-2 text-xs">
            <pre className="p-3 bg-gray-50 border border-gray-200 rounded font-mono text-[11px] overflow-x-auto">
              {JSON.stringify(detailsModalItem.data, null, 2)}
            </pre>
            <div className="flex justify-end pt-2">
              <Button type="button" variant="secondary" onClick={() => setDetailsModalItem(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

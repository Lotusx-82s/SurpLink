import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Table from '../../components/Table';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [donations, setDonations] = useState([]);
  const [claims, setClaims] = useState([]);
  const [collections, setCollections] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [volunteerRequests, setVolunteerRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/admin/users').catch(() => ({ data: { users: [] } })),
      axios.get('/api/admin/donations').catch(() => ({ data: { donations: [] } })),
      axios.get('/api/admin/claims').catch(() => ({ data: { claims: [] } })),
      axios.get('/api/admin/collections').catch(() => ({ data: { collections: [] } })),
      axios.get('/api/admin/volunteers').catch(() => ({ data: { volunteers: [] } })),
      axios.get('/api/admin/volunteer-requests').catch(() => ({ data: { requests: [] } })),
    ])
      .then(([usersRes, donationsRes, claimsRes, collectionsRes, volRes, reqRes]) => {
        setUsers(usersRes.data.users || []);
        setDonations(donationsRes.data.donations || []);
        setClaims(claimsRes.data.claims || []);
        setCollections(collectionsRes.data.collections || []);
        setVolunteers(volRes.data.volunteers || []);
        setVolunteerRequests(reqRes.data.requests || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1F2924]">Platform Administration</h1>
        <p className="text-sm text-[#68736D] mt-1">
          Oversee registered entities, surplus food listings, claims, and verified collections
        </p>
      </div>

      {loading ? (
        <LoadingState message="Loading platform overview..." />
      ) : (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8">
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Registered Users</div>
              <div className="text-2xl font-bold text-[#1F2924] mt-1">{users.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Food Listings</div>
              <div className="text-2xl font-bold text-[#2F6B4F] mt-1">{donations.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Claims Initiated</div>
              <div className="text-2xl font-bold text-[#D99A2B] mt-1">{claims.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Collections</div>
              <div className="text-2xl font-bold text-[#3E8E5B] mt-1">{collections.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Volunteers</div>
              <div className="text-2xl font-bold text-purple-700 mt-1">{volunteers.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Volunteer Requests</div>
              <div className="text-2xl font-bold text-amber-700 mt-1">{volunteerRequests.length}</div>
            </Card>
          </div>

          {/* Users Table */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-3">Registered Users</h2>
            {users.length === 0 ? (
              <EmptyState title="No users registered yet." />
            ) : (
              <Table headers={['Email', 'Role', 'Email Verified', 'Created Date']}>
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1F2924]">{u.email}</td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === 'DONOR' ? 'primary' : 'neutral'}>
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className={u.isEmailVerified ? 'text-[#3E8E5B] font-semibold' : 'text-[#8A968F]'}>
                        {u.isEmailVerified ? 'Yes ✓' : 'No'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#68736D]">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </div>

          {/* Donations Table */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-3">Recent Surplus Food Listings</h2>
            {donations.length === 0 ? (
              <EmptyState title="No surplus food available right now." description="No surplus food listings exist in the system." />
            ) : (
              <Table headers={['Food Name', 'Category', 'Quantity', 'Status', 'Date']}>
                {donations.map((d) => (
                  <tr key={d._id} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1F2924]">{d.foodName}</td>
                    <td className="px-4 py-3 text-[#68736D]">{d.category}</td>
                    <td className="px-4 py-3 text-[#1F2924]">{d.quantity} {d.unit}</td>
                    <td className="px-4 py-3">
                      <Badge variant={d.status === 'AVAILABLE' ? 'success' : 'neutral'}>
                        {d.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[#68736D]">
                      {new Date(d.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </div>

          {/* Claims Table */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-3">Food Claims</h2>
            {claims.length === 0 ? (
              <EmptyState title="No claims yet." description="No claims have been initiated by recipient organizations." />
            ) : (
              <Table headers={['Food Listing', 'Recipient', 'Representative', 'Status', 'Date']}>
                {claims.map((c) => (
                  <tr key={c._id} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1F2924]">{c.donationId?.foodName || 'Listing'}</td>
                    <td className="px-4 py-3 text-[#68736D]">{c.recipientId?.email || 'Recipient'}</td>
                    <td className="px-4 py-3 text-[#1F2924]">{c.representative?.fullName || 'N/A'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={c.status === 'COLLECTED' ? 'success' : 'warning'}>{c.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-[#68736D]">{new Date(c.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </Table>
            )}
          </div>

          {/* Collections Table */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-3">Completed Collections</h2>
            {collections.length === 0 ? (
              <EmptyState title="No completed collections yet." description="No collections have been finalized through QR verification." />
            ) : (
              <Table headers={['Food Listing', 'Donor', 'Recipient', 'Quantity Collected', 'Completed At']}>
                {collections.map((col) => (
                  <tr key={col._id} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1F2924]">{col.donationId?.foodName || 'Listing'}</td>
                    <td className="px-4 py-3 text-[#68736D]">{col.donorId?.email || 'Donor'}</td>
                    <td className="px-4 py-3 text-[#68736D]">{col.recipientId?.email || 'Recipient'}</td>
                    <td className="px-4 py-3 text-[#1F2924]">{col.quantityCollected} {col.unit}</td>
                    <td className="px-4 py-3 text-[#68736D]">{new Date(col.collectedAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </Table>
            )}
          </div>

          {/* Volunteers Table */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-3">Community Volunteers</h2>
            {volunteers.length === 0 ? (
              <EmptyState title="No volunteers registered yet." description="Community volunteers who register to assist collections will be listed here." />
            ) : (
              <Table headers={['Volunteer Name', 'City', 'Service Radius', 'Transport', 'Status', 'Completed']}>
                {volunteers.map((v) => (
                  <tr key={v._id} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1F2924]">
                      {v.fullName} <span className="text-xs text-gray-500 font-normal">({v.phone})</span>
                    </td>
                    <td className="px-4 py-3 text-[#68736D]">{v.city || 'N/A'}</td>
                    <td className="px-4 py-3 text-[#68736D]">{v.serviceRadius || 15} km</td>
                    <td className="px-4 py-3 text-[#68736D]">{v.transportationCapability}</td>
                    <td className="px-4 py-3">
                      <Badge variant={v.status === 'AVAILABLE' ? 'success' : v.status === 'BUSY' ? 'warning' : 'neutral'}>
                        {v.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[#1F2924] font-semibold">{v.completedAssignments || 0}</td>
                  </tr>
                ))}
              </Table>
            )}
          </div>

          {/* Volunteer Requests Table */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-3">Volunteer Assistance Requests</h2>
            {volunteerRequests.length === 0 ? (
              <EmptyState title="No volunteer assistance requests yet." description="When recipient organizations request volunteer pickup assistance, they will appear here." />
            ) : (
              <Table headers={['Donation', 'Recipient', 'Reason', 'Assigned Volunteer', 'Status', 'Date']}>
                {volunteerRequests.map((vr) => (
                  <tr key={vr._id} className="hover:bg-[#F7F5EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1F2924]">{vr.donationId?.foodName || 'Listing'}</td>
                    <td className="px-4 py-3 text-[#68736D]">{vr.recipientId?.name || vr.recipientId?.email || 'Recipient'}</td>
                    <td className="px-4 py-3 text-[#68736D] text-xs">{vr.reason?.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 text-[#1F2924]">{vr.assignedVolunteerId?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={vr.status === 'COLLECTED' ? 'success' : vr.status === 'ACCEPTED' ? 'primary' : 'warning'}>
                        {vr.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[#68736D]">{new Date(vr.requestedAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </Table>
            )}
          </div>
        </>
      )}
    </div>
  );
}

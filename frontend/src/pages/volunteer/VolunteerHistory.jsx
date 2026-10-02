import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';

export default function VolunteerHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get('/api/volunteer/history');
      setHistory(res.data.history || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load collection history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  if (loading) {
    return <LoadingState message="Loading collection history..." />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/volunteer/dashboard" className="text-xs text-[#2F6B4F] hover:underline font-semibold flex items-center gap-1 mb-1">
            &larr; Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-[#1F2924]">
            My Collection History
          </h1>
          <p className="text-xs text-[#68736D]">
            Official record of surplus food collections you have assisted and completed.
          </p>
        </div>
        <Button variant="secondary" onClick={fetchHistory}>
          Refresh
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-sm font-medium text-red-700 rounded-lg">
          {error}
        </div>
      )}

      {history.length === 0 ? (
        <EmptyState
          title="No completed collections yet"
          description="Your completed food collections and pickup records will appear here."
          actionText="Find Available Requests"
          onAction={() => (window.location.href = '/volunteer/dashboard')}
        />
      ) : (
        <div className="space-y-4">
          {history.map((record) => (
            <Card key={record._id} className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3 mb-3">
                <div>
                  <h3 className="text-base font-bold text-[#1F2924]">
                    {record.donationId?.foodName || 'Food Collection'}
                  </h3>
                  <p className="text-xs text-[#68736D]">
                    Collected on {new Date(record.collectedAt).toLocaleString()}
                  </p>
                </div>
                <Badge variant="success">Completed ✓</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#475569]">
                <div>
                  <span className="font-semibold text-gray-700">Quantity Collected:</span>{' '}
                  {record.quantityCollected} {record.unit || 'units'}
                </div>
                <div>
                  <span className="font-semibold text-gray-700">Beneficiaries Impacted:</span>{' '}
                  ~{record.beneficiariesServedEstimate || record.quantityCollected} people
                </div>
                <div>
                  <span className="font-semibold text-gray-700">Recipient Org:</span>{' '}
                  {record.recipientId?.name || 'Recipient Organization'}
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs text-gray-500 gap-2">
                <span className="font-mono">
                  Ref: {record.verificationReference?.slice(0, 16)}...
                </span>
                {record.checklistAcknowledgement?.verified && (
                  <span className="text-emerald-700 font-medium">
                    ✓ Safety Checklist Acknowledged ({record.checklistAcknowledgement.itemsCheckedCount}/{record.checklistAcknowledgement.totalItemsCount})
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';

export default function MyDonations() {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get('/api/donations/my')
      .then((res) => setDonations(res.data.donations || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">My Surplus Food Listings</h1>
          <p className="text-sm text-[#68736D] mt-1">Track the lifecycle of your posted surplus food</p>
        </div>
        <Link to="/donor/add-food">
          <Button variant="primary">+ Post Food</Button>
        </Link>
      </div>

      {loading ? (
        <LoadingState message="Loading your donations..." />
      ) : donations.length === 0 ? (
        <EmptyState
          title="No surplus food listings created yet."
          description="When you list surplus food from your kitchen or event, it will appear here."
          action={
            <Link to="/donor/add-food">
              <Button variant="primary">Create First Listing</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {donations.map((item) => (
            <Card key={item._id} className="flex flex-col justify-between">
              <div>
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
                <p className="text-xs text-[#68736D] mb-3">{item.category}</p>
                <div className="text-sm text-[#1F2924] space-y-1 mb-4">
                  <p>
                    <span className="font-medium text-[#68736D]">Quantity:</span> {item.quantity} {item.unit}
                  </p>
                  <p>
                    <span className="font-medium text-[#68736D]">Pickup window:</span>{' '}
                    {new Date(item.pickupDateTime).toLocaleDateString()}{' '}
                    {new Date(item.pickupDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <p>
                    <span className="font-medium text-[#68736D]">Location:</span> {item.pickupAddress?.city || 'Local pickup'}
                  </p>
                </div>
              </div>

              {item.status === 'CLAIMED' && (
                <div className="mt-4 pt-3 border-t border-[#EBEFEB] text-xs text-[#966817] bg-[#FDF6EA] border border-[#F4DCAD] p-2.5 rounded">
                  Claimed by recipient organization. Waiting for representative pickup.
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

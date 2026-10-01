import React, { useState } from 'react';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';

export default function Contact() {
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-[#1F2924]">Contact Us</h1>
        <p className="mt-2 text-sm text-[#68736D]">
          Have inquiries regarding organization verification or food coordination? Reach out to our team.
        </p>
      </div>

      <Card>
        {submitted ? (
          <div className="text-center py-6">
            <div className="w-10 h-10 rounded-full bg-[#EBF5EE] text-[#3E8E5B] flex items-center justify-center mx-auto mb-3 font-bold border border-[#C6E4CF]">
              ✓
            </div>
            <h3 className="text-base font-semibold text-[#1F2924]">Message Received</h3>
            <p className="text-sm text-[#68736D] mt-1">
              Thank you for contacting FoodLink. Our team will review your query.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Input
              id="name"
              label="Your Name / Organization"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <Input
              id="email"
              type="email"
              label="Email Address"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
            <Input
              id="subject"
              label="Subject"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              required
            />
            <div className="mb-4">
              <label htmlFor="message" className="block text-sm font-medium text-[#1F2924] mb-1">
                Message <span className="text-[#C94C4C]">*</span>
              </label>
              <textarea
                id="message"
                rows={4}
                required
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] p-2.5 text-sm text-[#1F2924]"
              />
            </div>
            <Button type="submit" variant="primary">Send Message</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export default function InvoiceForm({ invoice, customers, onSubmit, onCancel, isLoading }) {
  const [formData, setFormData] = useState(invoice || {
    invoice_number: `INV-${Date.now()}`,
    customer_id: '',
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    billing_period_start: new Date().toISOString().split('T')[0],
    billing_period_end: '',
    issue_date: new Date().toISOString().split('T')[0],
    due_date: '',
    amount: 0,
    tax_amount: 0,
    total_amount: 0,
    status: 'draft',
    description: 'Monthly internet service',
  });

  const handleChange = (field, value) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      if (field === 'customer_id') {
        const customer = customers.find(c => c.id === value);
        if (customer) {
          updated.customer_name = customer.full_name;
          updated.customer_email = customer.email;
          updated.customer_phone = customer.phone;
          updated.amount = customer.monthly_fee || 0;
          updated.total_amount = updated.amount + updated.tax_amount;
        }
      }
      
      if (field === 'amount' || field === 'tax_amount') {
        updated.total_amount = (parseFloat(updated.amount) || 0) + (parseFloat(updated.tax_amount) || 0);
      }
      
      return updated;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {invoice && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
          <div className="grid md:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Invoice Number</p>
              <p className="font-semibold">{invoice.invoice_number}</p>
            </div>
            <div>
              <p className="text-slate-500">Status</p>
              <p className="font-semibold capitalize">{invoice.status}</p>
            </div>
            <div>
              <p className="text-slate-500">Created</p>
              <p className="font-semibold">{new Date(invoice.created_date).toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="customer_id">Customer *</Label>
          <Select 
            value={formData.customer_id} 
            onValueChange={(v) => handleChange('customer_id', v)}
            disabled={!!invoice}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select customer" />
            </SelectTrigger>
            <SelectContent>
              {customers.filter(c => c.status === 'active').map((customer) => (
                <SelectItem key={customer.id} value={customer.id}>
                  {customer.full_name} - {customer.bandwidth_plan_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status} onValueChange={(v) => handleChange('status', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="issue_date">Issue Date *</Label>
          <Input
            id="issue_date"
            type="date"
            value={formData.issue_date}
            onChange={(e) => handleChange('issue_date', e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_date">Due Date *</Label>
          <Input
            id="due_date"
            type="date"
            value={formData.due_date}
            onChange={(e) => handleChange('due_date', e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="billing_period_start">Billing Period Start</Label>
          <Input
            id="billing_period_start"
            type="date"
            value={formData.billing_period_start}
            onChange={(e) => handleChange('billing_period_start', e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="billing_period_end">Billing Period End</Label>
          <Input
            id="billing_period_end"
            type="date"
            value={formData.billing_period_end}
            onChange={(e) => handleChange('billing_period_end', e.target.value)}
          />
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="amount">Amount *</Label>
          <Input
            id="amount"
            type="number"
            step="0.01"
            value={formData.amount}
            onChange={(e) => handleChange('amount', parseFloat(e.target.value))}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tax_amount">Tax Amount</Label>
          <Input
            id="tax_amount"
            type="number"
            step="0.01"
            value={formData.tax_amount}
            onChange={(e) => handleChange('tax_amount', parseFloat(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="total_amount">Total Amount</Label>
          <Input
            id="total_amount"
            type="number"
            step="0.01"
            value={formData.total_amount}
            disabled
            className="bg-slate-100 font-bold"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => handleChange('description', e.target.value)}
          rows={3}
        />
      </div>

      {formData.status === 'paid' && (
        <div className="grid md:grid-cols-2 gap-4 bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="space-y-2">
            <Label htmlFor="payment_date">Payment Date</Label>
            <Input
              id="payment_date"
              type="date"
              value={formData.payment_date}
              onChange={(e) => handleChange('payment_date', e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment_reference">Payment Reference</Label>
            <Input
              id="payment_reference"
              value={formData.payment_reference}
              onChange={(e) => handleChange('payment_reference', e.target.value)}
              placeholder="Transaction ID"
            />
          </div>
        </div>
      )}

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="nav-gradient">
          {isLoading ? 'Saving...' : invoice ? 'Update Invoice' : 'Create Invoice'}
        </Button>
      </div>
    </form>
  );
}